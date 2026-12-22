import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, existsSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { scripts, defaultNotionConfig, fixture, repository } from './helpers.mjs';
import { syncRoadmapPlan, checkRoadmapPlanSynced, parseActiveMilestonePhases, lintRoadmap, compactRoadmap } from '../lib/roadmap-sync.mjs';
import { selectRoadmapLoopQueue, executeRoadmapPlan, runRoadmapLoop, runFleetRoadmapLoop, readLoopLedger, appendLoopLedger, captureRatchetBaseline, evaluateRatchetGate } from '../lib/roadmap-loop.mjs';
import { verifyRecallEntryJit } from '../lib/stats-lessons.mjs';
import { evaluateSkills, runTaskEvals, formatTaskEvalReport } from '../lib/eval-harness.mjs';
import { resolveOffloadTier } from '../lib/offload-router.mjs';
import { isPlaceholderReviewerId, findLocalCodexSession, parseCodexReviewOutput } from '../lib/codex-review.mjs';
import { COMMAND_GROUPS, SLASH_COMMANDS, KNOWN_COMMANDS, generateSlashSkills } from '../lib/command-registry.mjs';
import { renderStatsDashboardHtml } from '../lib/commands/stats.mjs';
import { loadCanonicalCodexProfile, resolveCodexProfile, resolveCodexDispatch } from '../lib/codex-routing.mjs';

test('canonical Codex resolver inherits exact policy and blocks drift', () => {
  const canonical = loadCanonicalCodexProfile();
  assert.deepEqual(canonical.models, {
    planner: 'gpt-6.3-astra', builder: 'gpt-6-luna', fixer: 'gpt-6-luna', reviewer: 'gpt-6.3-astra',
  });
  assert.deepEqual(canonical.reasoning, {
    planner: 'medium', builder: 'medium', fixer: 'medium', reviewer: 'medium',
  });
  assert.equal(Object.hasOwn(canonical, 'complexExecution'), false);
  assert.equal(Object.hasOwn(canonical, 'escalation'), false);
  assert.equal(Object.hasOwn(canonical, 'optIn'), false);

  const inherited = resolveCodexProfile({ targetConfig: { agentic: { models: { planner: 'unrelated' } } } });
  assert.deepEqual(inherited, canonical);
  assert.deepEqual(resolveCodexProfile({ targetConfig: { agentic: { modelProfiles: { codex: structuredClone(canonical) } } } }), canonical);
  for (const malformed of [null, 'invalid', []]) {
    assert.throws(
      () => resolveCodexProfile({ targetConfig: { agentic: { modelProfiles: { codex: malformed } } } }),
      /agentic\.modelProfiles\.codex.*target scripts\/ticket\.config\.json.*expected an object with models, reasoning and offload/,
    );
  }

  const partial = structuredClone(canonical);
  delete partial.reasoning.builder;
  assert.throws(() => resolveCodexProfile({ targetConfig: { agentic: { modelProfiles: { codex: partial } } } }), /reasoning\.builder.*target scripts\/ticket\.config\.json.*expected "medium"/);
  const conflict = structuredClone(canonical);
  conflict.models.reviewer = 'gpt-6.2-sol';
  assert.throws(() => resolveCodexProfile({ targetConfig: { agentic: { modelProfiles: { codex: conflict } } } }), /models\.reviewer.*expected "gpt-6\.3-astra"/);
  for (const field of ['complexExecution', 'escalation', 'optIn']) {
    const legacy = { ...structuredClone(canonical), [field]: { model: 'gpt-6.2-sol', reasoning: 'high' } };
    assert.throws(() => resolveCodexProfile({ targetConfig: { agentic: { modelProfiles: { codex: legacy } } } }), new RegExp(`\\.${field}.*expected absent`));
  }
  assert.throws(() => resolveCodexProfile({ targetConfig: {}, canonicalConfigPath: join(tmpdir(), 'missing-codex-policy.json') }), /canonical Codex policy unavailable/);
  assert.throws(() => loadCanonicalCodexProfile(join(tmpdir(), 'missing-codex-policy.json')), /canonical Codex policy unavailable/);
});

test('Codex dispatch resolver requires scoped current approval and separates requested from observed evidence', () => {
  const targetConfig = JSON.parse(readFileSync(join(scripts, 'ticket.config.json'), 'utf8'));
  const base = {
    role: 'builder', task: 'implement parser change', targetConfig,
    adapter: 'native_subagent', revision: 'abc1234', now: '2026-12-13T10:00:00.000Z',
  };
  const canonical = resolveCodexDispatch(base);
  assert.equal(canonical.model, 'gpt-6-luna');
  assert.equal(canonical.reasoning, 'medium');
  assert.deepEqual(canonical.requested, { model: 'gpt-6-luna', reasoning: 'medium' });
  assert.deepEqual(canonical.observed, { model: null, reasoning: null, source: 'none', status: 'unavailable' });
  assert.equal(canonical.adapter, 'native_subagent');
  assert.equal(canonical.revision, 'abc1234');

  const observed = resolveCodexDispatch({
    ...base, adapter: 'codex_exec', observed: { model: 'gpt-6-luna', reasoning: 'medium', source: 'codex_exec_args', status: 'attested' },
  });
  assert.deepEqual(observed.observed, { model: 'gpt-6-luna', reasoning: 'medium', source: 'codex_exec_args', status: 'reported' });

  const approval = {
    approvedBy: 'user', approvalId: 'approval-1234', task: base.task, role: 'builder',
    model: 'gpt-6.3-astra', reasoning: 'medium', expiresAt: '2026-12-13T11:00:00.000Z',
  };
  const requested = { model: approval.model, reasoning: approval.reasoning };
  assert.throws(() => resolveCodexDispatch({ ...base, requested }), /approval|override|exception/i);
  const exception = resolveCodexDispatch({ ...base, requested, approval });
  assert.equal(exception.model, approval.model);
  assert.equal(exception.reasoning, approval.reasoning);
  assert.deepEqual(exception.exception, {
    approvalId: approval.approvalId, approvedBy: 'user', task: approval.task, role: approval.role,
    model: approval.model, reasoning: approval.reasoning, expiresAt: approval.expiresAt,
  });
  for (const invalid of [
    { ...approval, task: 'different task' },
    { ...approval, role: 'fixer' },
    { ...approval, reasoning: 'unsupported' },
    { ...approval, expiresAt: '2026-12-13T09:59:59.000Z' },
    { ...approval, approvedBy: '' },
  ]) {
    assert.throws(() => resolveCodexDispatch({ ...base, requested, approval: invalid }), /approval|override|exception/i);
  }
  assert.throws(() => resolveCodexDispatch({ ...base, requested, approval: { ...approval, expiresAt: base.now } }), /expired|expiry|approval/i);
  assert.throws(() => resolveCodexDispatch({ ...base, requested: { ...requested, model: 'gpt-7-unknown' }, approval: { ...approval, model: 'gpt-7-unknown' } }), /supported|unknown|model/i);
  assert.throws(() => resolveCodexDispatch({ ...base, requested: { ...requested, reasoning: 'bogus' }, approval: { ...approval, reasoning: 'bogus' } }), /effort|reasoning|unsupported/i);
  const mismatch = resolveCodexDispatch({
    ...base, observed: { model: 'gpt-6.3-astra', reasoning: 'medium', source: 'runtime', status: 'attested' },
  });
  assert.equal(mismatch.observed.status, 'mismatch');
});

test('adw-mcp exposes roadmap_status, loop, and codex_audit actions', () => {
  const mcpSource = readFileSync(join(scripts, 'mcp/adw-mcp.mjs'), 'utf8');
  assert.ok(mcpSource.includes("'roadmap_status'"));
  assert.ok(mcpSource.includes("'loop'"));
  assert.ok(mcpSource.includes("'codex_audit'"));
  assert.ok(mcpSource.includes("'codex-audit'"));
});

test('generateSlashSkills writes mirrored skills with $ARGUMENTS pass-through', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'slash-gen-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const written = generateSlashSkills({ rootDir: root });
  assert.equal(written.length, SLASH_COMMANDS.length * 2);
  const agentSkill = readFileSync(join(root, '.agents/skills/adw-help/SKILL.md'), 'utf8');
  const claudeSkill = readFileSync(join(root, '.claude/skills/adw-help/SKILL.md'), 'utf8');
  assert.equal(agentSkill, claudeSkill);
  assert.ok(agentSkill.includes('$ARGUMENTS'));
});

test('command-registry exports COMMAND_GROUPS, SLASH_COMMANDS, and KNOWN_COMMANDS', () => {
  assert.ok(KNOWN_COMMANDS.has('help'));
  assert.ok(KNOWN_COMMANDS.has('eval'));
  assert.ok(SLASH_COMMANDS.some((s) => s.name === 'adw-help'));
  assert.ok(Array.isArray(COMMAND_GROUPS.Lifecycle));
  const allCmdSrc = ['plan-ops.mjs', 'review-ship.mjs', 'workspace-ops.mjs', 'fleet-roadmap.mjs']
    .map((f) => readFileSync(join(scripts, 'lib/commands', f), 'utf8'))
    .join('\n');
  const aliases = new Set(['loop', 'audit']);
  for (const cmd of KNOWN_COMMANDS) {
    assert.ok(
      aliases.has(cmd) || allCmdSrc.includes(`async ${cmd}()`) || allCmdSrc.includes(`async '${cmd}'()`),
      `command-registry entry "${cmd}" must exist in command modules`,
    );
  }
});

test('adw help prints grouped CLI commands and /adw-* slash commands', () => {
  const out = execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'help'], { encoding: 'utf8' });
  assert.ok(out.includes('ADW CLI Commands:'));
  assert.ok(out.includes('ADW Slash Commands:'));
  assert.ok(out.includes('/adw-help'));
});

test('wired CLI flags: stats --ui --once, route --task --json, and loop --fleet --json', () => {
  const statsOut = execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'stats', '--ui', '--once'], { encoding: 'utf8' });
  assert.ok(statsOut.includes('ADW Live Telemetry Dashboard'));

  const routeOut = execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'route', '--task', 'log_trim', '--json'], { encoding: 'utf8' });
  const routeJson = JSON.parse(routeOut);
  assert.equal(routeJson.tier, 'deterministic');

  const loopOut = execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'loop', '--fleet', '--json'], { encoding: 'utf8' });
  const loopJson = JSON.parse(loopOut);
  assert.ok(Array.isArray(loopJson.results));
});

test('renderStatsDashboardHtml renders stats JSON and loop ledger rows', () => {
  const html = renderStatsDashboardHtml({
    stats: { tokensSaved: 12000 },
    ledger: [{ ts: '2026-12-07T18:00:00Z', plan: 'docs/plans/a.plan.md', status: 'merged', reason: 'ok' }],
  });
  assert.ok(html.includes('ADW Live Telemetry Dashboard'));
  assert.ok(html.includes('12000'));
  assert.ok(html.includes('docs/plans/a.plan.md'));
});

test('codex-review helpers parse output, reject placeholders, and locate local sessions', (t) => {
  const parsed = parseCodexReviewOutput('session id: 01a25164-149f-483d-9acb-5a5ebb86b2ea\nVERDICT: pass\nSUMMARY: Looks clean.');
  assert.equal(parsed.sessionId, '01a25164-149f-483d-9acb-5a5ebb86b2ea');
  assert.equal(parsed.verdict, 'pass');
  assert.equal(parsed.summary, 'Looks clean.');

  assert.equal(isPlaceholderReviewerId('codex-sol'), true);
  assert.equal(isPlaceholderReviewerId('self'), true);
  assert.equal(isPlaceholderReviewerId('01a25164-149f-483d-9acb-5a5ebb86b2ea'), false);
  assert.equal(isPlaceholderReviewerId('subagent-8888'), false);

  const codexHome = mkdtempSync(join(tmpdir(), 'codex-home-'));
  t.after(() => rmSync(codexHome, { recursive: true, force: true }));
  const sessDir = join(codexHome, 'sessions', '2026', '12', '08');
  mkdirSync(sessDir, { recursive: true });
  writeFileSync(join(sessDir, 'rollout-01a25164-149f-483d-9acb-5a5ebb86b2ea.jsonl'), '{"type":"session_meta","timestamp":"2026-12-08T11:00:00Z"}\n');
  assert.equal(findLocalCodexSession('01a25164-149f-483d-9acb-5a5ebb86b2ea', codexHome).found, true);
  assert.equal(findLocalCodexSession('2026', codexHome).found, false);
  assert.equal(findLocalCodexSession('rollout', codexHome).found, false);
  assert.equal(findLocalCodexSession('missing-session-id', codexHome).found, false);
});

test('review CLI rejects placeholder --reviewer-id and CODEX_THREAD_ID self-review', (t) => {
  const repo = fixture(t);
  const cfgPath = join(repo.root, 'scripts/ticket.config.json');
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  cfg.requireReviewProvenance = true;
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
  execFileSync('git', ['init'], { cwd: repo.root, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repo.root, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repo.root, stdio: 'ignore' });
  execFileSync('git', ['add', '-A'], { cwd: repo.root, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: repo.root, stdio: 'ignore' });
  const planPath = join(repo.root, 'docs/plans/ADW-Plan-Prov-Test.plan.md');
  writeFileSync(planPath, '---\ntitle: Plan - Feature: Prov\nstatus: in-progress\nagent: Codex\n---\n# Prov\n\n## Acceptance criteria\n\n- [x] AC1: Done verified: ok\n');
  assert.throws(
    () => execFileSync(
      process.execPath,
      [join(repo.root, 'scripts/ticket.mjs'), 'review', planPath, '--agent', 'Codex', '--reviewer-id', 'codex-sol', '--verdict', 'pass', '--summary', 'test'],
      { cwd: repo.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ),
    /placeholder --reviewer-id "codex-sol" rejected/,
  );
  assert.throws(
    () => execFileSync(
      process.execPath,
      [join(repo.root, 'scripts/ticket.mjs'), 'review', planPath, '--agent', 'Codex', '--reviewer-id', 'sess-1234', '--verdict', 'pass', '--summary', 'test'],
      { cwd: repo.root, encoding: 'utf8', env: { ...process.env, CODEX_THREAD_ID: 'sess-1234' }, stdio: ['ignore', 'pipe', 'pipe'] },
    ),
    /matches current session ID/,
  );
  assert.throws(
    () => execFileSync(
      process.execPath,
      [join(repo.root, 'scripts/ticket.mjs'), 'review', planPath, '--agent', 'Gemini', '--verdict', 'pass', '--summary', 'test'],
      { cwd: repo.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ),
    /review provenance required/,
  );
  const codexHome = mkdtempSync(join(tmpdir(), 'codex-prov-'));
  t.after(() => rmSync(codexHome, { recursive: true, force: true }));
  const sessDir = join(codexHome, 'sessions', '2026', '12', '08');
  mkdirSync(sessDir, { recursive: true });
  writeFileSync(join(sessDir, 'rollout-subagent-8888.jsonl'), '{"type":"session_meta","timestamp":"2026-12-08T11:00:00Z","plan":"docs/plans/ADW-Plan-Prov-Test.plan.md","msg":"VERDICT: pass"}\n');
  const ok = execFileSync(
    process.execPath,
    [join(repo.root, 'scripts/ticket.mjs'), 'review', planPath, '--agent', 'Codex', '--reviewer-id', 'subagent-8888', '--verdict', 'pass', '--summary', 'test'],
    { cwd: repo.root, encoding: 'utf8', env: { ...process.env, CODEX_HOME: codexHome }, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  assert.ok(ok.includes('Review (pass) recorded'));
});

test('evaluateSkills validates SKILL.md frontmatter, links, and CLI refs', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'eval-harness-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const okDir = join(root, '.agents', 'skills', 'ok-skill');
  const badDir = join(root, '.agents', 'skills', 'bad-skill');
  mkdirSync(okDir, { recursive: true });
  mkdirSync(badDir, { recursive: true });
  writeFileSync(join(okDir, 'ref.md'), '# Ref\n');
  writeFileSync(join(okDir, 'SKILL.md'), '---\nname: ok-skill\ndescription: Good skill\n---\nSee [ref](ref.md) and `adw eval`.\n');
  writeFileSync(join(badDir, 'SKILL.md'), '---\nname: bad-skill\n---\nSee [missing](missing.md) and `adw nonexistent-cmd`.\n');
  const report = evaluateSkills({ rootDir: root });
  assert.equal(report.total, 2);
  assert.equal(report.passed, 1);
  assert.equal(report.failed, 1);
});

test('runTaskEvals and CLI eval flags (--lint, --tasks, default) work', () => {
  const repoRootDir = join(scripts, '..');
  const report = runTaskEvals({ rootDir: repoRootDir });
  assert.equal(report.total, 8);
  assert.equal(report.passed, 8);
  assert.equal(report.failed, 0);
  const text = formatTaskEvalReport(report);
  assert.ok(text.includes('Task Eval: 8/8 passed, 0 failed'));

  const ticketCli = join(scripts, 'ticket.mjs');
  const defaultOut = execFileSync(process.execPath, [ticketCli, 'eval'], { cwd: repoRootDir, encoding: 'utf8' });
  assert.ok(defaultOut.includes('Skill Eval:'));
  const lintOut = execFileSync(process.execPath, [ticketCli, 'eval', '--lint'], { cwd: repoRootDir, encoding: 'utf8' });
  assert.ok(lintOut.includes('Skill Eval:'));
  const tasksJson = JSON.parse(execFileSync(process.execPath, [ticketCli, 'eval', '--tasks', '--json'], { cwd: repoRootDir, encoding: 'utf8' }));
  assert.equal(tasksJson.total, 8);
  assert.equal(tasksJson.passed, 8);
  assert.ok(tasksJson.results.some((r) => r.task === 'codex-installation-parity' && r.status === 'pass'));
});

test('reconcilePlans matches ticket/branch to merged PRs and squash commits, excluding merged from candidates', async () => {
  const { reconcilePlans } = await import('../lib/plan-reconcile.mjs');
  const res = reconcilePlans({
    plans: [
      { path: 'a.plan.md', devTicketKey: 'ADW-101', branch: 'feat/alpha' },
      { path: 'b.plan.md', ticket: 'ADW-102' },
      { path: 'c.plan.md', ticket: 'ADW-10', branch: 'feat/gamma' },
      { path: 'd.plan.md' },
    ],
    prs: [{ number: 101, headRefName: 'feat/alpha', state: 'MERGED' }],
    gitLog: [{ sha: 'abc1234', subject: 'feat: squash ADW-102 (#102)' }],
  });
  assert.equal(res.merged.length, 2);
  assert.equal(res.candidates.length, 1);
  assert.equal(res.candidates[0].path, 'c.plan.md');
  assert.equal(res.unknown.length, 1);
  assert.equal(res.unknown[0].path, 'd.plan.md');
  const noEvidence = reconcilePlans({ plans: [{ path: 'e.plan.md', ticket: 'ADW-200' }] });
  assert.equal(noEvidence.unknown.length, 1);
});

test('selectTakeoverCandidate prefers verified handoff or matching branch and flags ambiguity', async () => {
  const { selectTakeoverCandidate } = await import('../lib/commands/takeover.mjs');
  const candidates = [
    { path: 'a.plan.md', branch: 'feat/a', updatedAt: '2026-12-01' },
    { path: 'b.plan.md', branch: 'feat/b', updatedAt: '2026-12-10' },
  ];
  const byHandoff = selectTakeoverCandidate({ candidates, handoff: { verified: true, plan: 'a.plan.md' }, currentBranch: 'feat/b' });
  assert.equal(byHandoff.selected.path, 'a.plan.md');
  assert.equal(byHandoff.ambiguous, false);

  const byBranch = selectTakeoverCandidate({ candidates, currentBranch: 'feat/a' });
  assert.equal(byBranch.selected.path, 'a.plan.md');

  const amb = selectTakeoverCandidate({ candidates, currentBranch: 'main' });
  assert.equal(amb.selected, null);
  assert.equal(amb.ambiguous, true);
  assert.equal(amb.candidates.length, 2);
});

test('resolveContinueAction resumes first open step, falls back to next approved, and stops on conflicts/unapproved', async () => {
  const { resolveContinueAction } = await import('../lib/commands/takeover.mjs');
  const res = resolveContinueAction({ plan: { path: 'a.plan.md', approved: true, openSteps: ['Step 1', 'Step 2'] } });
  assert.equal(res.action, 'resume');
  assert.equal(res.nextStep, 'Step 1');

  const next = resolveContinueAction({ plan: { path: 'a.plan.md', approved: true, openSteps: [] }, nextApprovedPlan: { path: 'b.plan.md' } });
  assert.equal(next.action, 'resume-next');
  assert.equal(next.plan, 'b.plan.md');

  const conflict = resolveContinueAction({ plan: { path: 'a.plan.md', approved: true, openSteps: ['Step 1'] }, hasConflicts: true });
  assert.equal(conflict.action, 'stop');
  assert.equal(conflict.reason, 'git-conflicts');

  const unapproved = resolveContinueAction({ plan: { path: 'a.plan.md', approved: false, openSteps: ['Step 1'] } });
  assert.equal(unapproved.action, 'stop');
  assert.equal(unapproved.reason, 'missing-approval');
});

test('Phase 4-6: standardized handoff, client switch replay, and queue exhaustion detection', async () => {
  const { createHandoffRecord, recheckHandoffAgainstGit, detectQueueExhaustion, selectTakeoverCandidate, resolveContinueAction } = await import('../lib/commands/takeover.mjs');
  const { reconcilePlans } = await import('../lib/plan-reconcile.mjs');

  // 1. Standardized handoff + stale git recheck
  const rec = createHandoffRecord({
    planKey: 'ADW-301',
    branch: 'feat/handoff',
    head: 'abc1234',
    lastVerifiedStep: 'Step 1',
    nextAction: 'Step 2',
    client: 'antigravity',
    tokenHudContext: 'context-only',
  });
  assert.equal(rec.schemaVersion, 1);
  assert.equal(recheckHandoffAgainstGit(rec, { branch: 'feat/handoff', head: 'abc1234' }).stale, false);
  assert.equal(recheckHandoffAgainstGit(rec, { branch: 'feat/handoff', head: 'def5678' }).stale, true);

  // 2. Replay client switches: unfinished plan, multiple candidates, merged work, offline PR, interrupted rebase
  const reconciled = reconcilePlans({
    plans: [{ path: 'done.plan.md', ticket: 'ADW-1', branch: 'feat/done' }, { path: 'open.plan.md', ticket: 'ADW-2', branch: 'feat/open' }],
    prs: [{ number: 1, headRefName: 'feat/done', state: 'MERGED' }],
  });
  assert.equal(reconciled.candidates.length, 1);
  const picked = selectTakeoverCandidate({ candidates: reconciled.candidates, currentBranch: 'feat/open' });
  assert.equal(picked.selected.path, 'open.plan.md');
  assert.equal(resolveContinueAction({ plan: { path: 'open.plan.md', approved: true, openSteps: ['Step 2'] }, hasConflicts: true }).action, 'stop');

  // 3. Queue exhaustion
  assert.equal(detectQueueExhaustion({ plans: [{ status: 'blocked' }, { status: 'completed' }] }).offerAdwEra, false);
  assert.equal(detectQueueExhaustion({ plans: [{ status: 'completed' }] }).offerAdwEra, true);
});

test('updateReadmeMilestone idempotently updates Release status in README.md', async () => {
  const { updateReadmeMilestone } = await import('../lib/commands/release.mjs');
  const root = mkdtempSync(join(tmpdir(), 'adw-readme-'));
  const readmePath = join(root, 'README.md');
  writeFileSync(readmePath, '# Repo\n\n**Release status:** `0.9.0` is shipped.\n');
  const first = updateReadmeMilestone({ readmePath, version: '3.1.0', goal: 'Switch clients cleanly.' });
  assert.equal(first.updated, true);
  assert.ok(readFileSync(readmePath, 'utf8').includes('`3.1.0` is shipped — Switch clients cleanly.'));
  const second = updateReadmeMilestone({ readmePath, version: '3.1.0', goal: 'Switch clients cleanly.' });
  assert.equal(second.updated, false);
  rmSync(root, { recursive: true, force: true });
});

test('Milestone 3.2: claimPlanWriter and recoverInterruptedCloseout', async () => {
  const { claimPlanWriter, releasePlanWriter, recoverInterruptedCloseout } = await import('../lib/roadmap-loop.mjs');
  const reg = new Map();
  assert.equal(claimPlanWriter({ planKey: 'ADW-1', client: 'codex', registry: reg }).claimed, true);
  assert.equal(claimPlanWriter({ planKey: 'ADW-1', client: 'antigravity', registry: reg }).claimed, false);
  assert.equal(claimPlanWriter({ planKey: 'ADW-2', client: 'antigravity', registry: reg }).claimed, true);
  assert.equal(releasePlanWriter({ planKey: 'ADW-1', client: 'codex', registry: reg }).released, true);
  assert.equal(claimPlanWriter({ planKey: 'ADW-1', client: 'antigravity', registry: reg }).claimed, true);

  assert.equal(recoverInterruptedCloseout({ prMerged: null, commitSha: '' }).action, 'stop');
  assert.equal(recoverInterruptedCloseout({ prMerged: true, commitSha: 'abc123', trackerUpdated: false }).action, 'retry-tracker-update');
  assert.equal(recoverInterruptedCloseout({ prMerged: true, commitSha: 'abc123', trackerUpdated: true }).action, 'noop');
});

test('Milestone 3.3: computeContinuationStats deduplicates restarts and excludes prompt/handoff text', async () => {
  const { computeContinuationStats } = await import('../lib/commands/stats.mjs');
  const res = computeContinuationStats({
    attempts: [
      { attemptId: 'a1', status: 'completed', reason: 'ok', prompt: 'secret', handoffText: 'secret' },
      { attemptId: 'a1', status: 'completed', reason: 'ok' },
      { attemptId: 'a2', status: 'blocked', reason: 'conflicts' },
      { attemptId: 'a3', status: 'recovered', reason: 'stale-head' },
    ],
  });
  assert.equal(res.total, 3);
  assert.equal(res.completed, 1);
  assert.equal(res.blocked, 1);
  assert.equal(res.recovered, 1);
  assert.equal(JSON.stringify(res).includes('secret'), false);
});

test('Milestone 3.4: delivery-planner captures outcome, maps impact, rejects cycles, and reports orphans', async () => {
  const { captureOutcomeSpec, mapFederatedImpact, compareDeliveryStrategies, draftWorkBreakdown } = await import('../lib/delivery-planner.mjs');
  assert.equal(captureOutcomeSpec({ scenarios: ['S1'], conflicts: ['C1'] }).compatible, false);
  const impact = mapFederatedImpact({ declaredDeps: [{ repo: 'api' }], contextPlaneEdges: [{ repo: 'web', confirmed: false }] });
  assert.equal(impact.incompleteCoverage, true);
  assert.equal(impact.affected.length, 2);
  assert.equal(compareDeliveryStrategies({ nodes: ['A', 'B'], edges: [['A', 'B'], ['B', 'A']] }).ok, false);
  assert.equal(compareDeliveryStrategies({ nodes: ['A', 'B'], edges: [['A', 'B']] }).ok, true);
  const bd = draftWorkBreakdown({ scenarios: ['S1', 'S2'], drafts: [{ scenario: 'S1', pr: 'PR-1' }] });
  assert.deepEqual(bd.orphanRequirements, ['S2']);
  assert.equal(bd.ticketsCreated, 0);
});

test('Milestone 3.5: durable-session history, scoped permissions, checkpoint transfer, and ops view', async () => {
  const { rebuildDurableHistory, verifyScopedPermission, transferPlanCheckpoint, buildLocalOpsView } = await import('../lib/durable-session.mjs');
  const hist = rebuildDurableHistory([
    { eventId: 'e1', type: 'decision' },
    { eventId: 'e1', type: 'decision' },
    { eventId: 'e2', type: 'attempt' },
  ]);
  assert.equal(hist.decisions.length, 1);
  assert.equal(hist.attempts.length, 1);

  assert.equal(verifyScopedPermission({ approval: { scope: 's1', revision: 'r1', actions: ['merge'] }, scope: 's1', revision: 'r1', action: 'merge' }).allowed, true);
  assert.equal(verifyScopedPermission({ approval: { scope: 's1', revoked: true }, scope: 's1' }).allowed, false);

  const reg = new Map([['ADW-1', { planKey: 'ADW-1', owner: 'antigravity' }]]);
  assert.equal(transferPlanCheckpoint({ planKey: 'ADW-1', fromClient: 'antigravity', toClient: 'codex', currentHead: 'abc', expectedHead: 'abc', registry: reg }).transferred, true);
  assert.equal(transferPlanCheckpoint({ planKey: 'ADW-1', fromClient: 'antigravity', toClient: 'claude', currentHead: 'abc', expectedHead: 'abc', registry: reg }).transferred, false);

  const ops = buildLocalOpsView({ plans: [{ path: 'a.plan.md', owner: 'codex' }], ledger: [1] });
  assert.equal(ops.plans[0].owner, 'codex');
  assert.equal(ops.ledgerCount, 1);
});

test('Milestone 3.6: verifiable-evidence provenance, review provenance, contracts, and release rehearsal', async () => {
  const { createProvenanceRecord, verifyProvenanceRecord, verifyReviewProvenance, checkContractCompatibility, rehearseRelease } = await import('../lib/verifiable-evidence.mjs');
  const inputs = { revision: 'sha1', acceptanceCriteria: ['AC1'], env: { node: '22' }, resultDigest: 'ok' };
  const rec = createProvenanceRecord(inputs);
  assert.equal(verifyProvenanceRecord(rec, inputs).ok, true);
  assert.equal(verifyProvenanceRecord(rec, { ...inputs, revision: 'sha2' }).ok, false);

  assert.equal(verifyReviewProvenance({ review: { reviewerId: 'codex', authenticated: true, revision: 'sha1' }, authorId: 'gemini', currentRevision: 'sha1' }).ok, true);
  assert.equal(verifyReviewProvenance({ review: { reviewerId: 'gemini', authenticated: true, revision: 'sha1' }, authorId: 'gemini', currentRevision: 'sha1' }).reason, 'self-review');
  assert.equal(verifyReviewProvenance({ review: { reviewerId: 'codex', authenticated: true, revision: 'sha0' }, authorId: 'gemini', currentRevision: 'sha1' }).reason, 'stale-approval');

  const compat = checkContractCompatibility({ providerFields: ['id'], consumers: [{ name: 'web', requiredFields: ['id', 'email'] }] });
  assert.equal(compat.compatible, false);
  assert.equal(compat.breaking[0].consumer, 'web');

  assert.equal(rehearseRelease({ verifiedResults: [1], rollbackOk: false, forwardFixRequired: true }).recoveryStrategy, 'forward-fix');
});

test('Milestone 3.7: coordinated-delivery scheduling, invalidation, containment, and full-path proof', async () => {
  const { scheduleSharedWork, integrateParallelChanges, containPartialFailures, proveFullPath } = await import('../lib/coordinated-delivery.mjs');
  assert.equal(scheduleSharedWork({ providerPassed: true, consumers: ['a'], reportedSpend: null }).status, 'paused');
  assert.equal(scheduleSharedWork({ providerPassed: true, consumers: ['a', 'b', 'c'], maxWorkers: 2, reportedSpend: 10 }).scheduled.length, 2);

  const integ = integrateParallelChanges({ changedUpstream: 'api', dependents: { api: ['web'] }, cachedResults: { api: 'ok', web: 'ok', docs: 'ok' } });
  assert.deepEqual(integ.invalidated, ['api', 'web']);
  assert.equal(integ.reused.length, 1);

  const cont = containPartialFailures({ failedConsumer: 'web', recoveryApproved: false });
  assert.equal(cont.blockOldFieldRemoval, true);
  assert.equal(cont.recoveryWriteAllowed, false);

  assert.equal(proveFullPath({ repos: [{ name: 'api', prId: 1, reviewGateIntact: true }, { name: 'web', prId: 2, reviewGateIntact: true }] }).ok, true);
});

test('Milestone 4.0: adw-self-eval tracing, benchmarking, offline eval, and staged upgrade', async () => {
  const { correlateTraceEvents, benchmarkWorkflowVariants, evaluateOfflineCandidate, stageOptInUpgrade } = await import('../lib/adw-self-eval.mjs');
  const tr = correlateTraceEvents({
    spans: [
      { traceId: 't1', stage: 'plan', retryId: 'r1', prompt: 'secret' },
      { traceId: 't1', stage: 'plan', retryId: 'r1' },
      { stage: 'unlinked' },
    ],
  });
  assert.equal(tr.linked.length, 1);
  assert.equal(tr.unknown.length, 1);
  assert.equal(JSON.stringify(tr).includes('secret'), false);

  const bm = benchmarkWorkflowVariants({ baseline: { failures: 1 }, candidate: { failures: 0 } });
  assert.equal(bm.candidate.failures, 0);

  assert.equal(evaluateOfflineCandidate({ skippedChecks: ['review'] }).accepted, false);
  assert.equal(evaluateOfflineCandidate({ skippedChecks: [], cost: 50, budget: 100, failures: 0 }).accepted, true);

  assert.equal(stageOptInUpgrade({ qualityScore: 0.5, minQuality: 0.9, sampleSize: 10, minSample: 5 }).rolledBack, true);
  assert.equal(stageOptInUpgrade({ qualityScore: 0.95, minQuality: 0.9, sampleSize: 10, minSample: 5, separateDecision: false }).status, 'pending-decision');
});

test('Milestone 4.1: thin-orchestrator codex_exec payload validation and prompt serialization', async () => {
  const { validateCodexExecPayload, buildThinOrchestratorDispatch } = await import('../lib/codex-routing.mjs');
  assert.equal(validateCodexExecPayload({ workdir: '', model: 'gpt-6-luna', reasoning_effort: 'medium', sandbox: 'workspace-write', prompt: 'hi' }).valid, false);
  const payload = buildThinOrchestratorDispatch({
    workdir: 'C:\\repo\\AI-Dev-Workflow',
    skillPaths: ['.agents/skills/era-architect/SKILL.md'],
    planPath: 'docs/plans/test.plan.md',
    instruction: 'Line A\nLine B',
  });
  assert.equal(payload.model, 'gpt-6-luna');
  assert.ok(payload.prompt.includes('Line A\nLine B'));
});

test('adw refresh --json reports AI-Dev-Workflow, local-llm-router, context-plane, and Reload Brief', () => {
  const out = execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'refresh', '--json'], {
    cwd: join(scripts, '..'),
    encoding: 'utf8',
  });
  const parsed = JSON.parse(out);
  assert.ok(Array.isArray(parsed.repos));
  assert.ok(parsed.repos.some((r) => r.name === 'AI-Dev-Workflow' && r.present === true));
  assert.ok(Array.isArray(parsed.reloadBrief) && parsed.reloadBrief.length >= 2);
});

test('Milestone 4.2: checkDownstreamDrift detects manifest file changes', async () => {
  const { checkDownstreamDrift } = await import('../lib/commands/review-ship.mjs');
  const hit = checkDownstreamDrift({ changedFiles: ['scripts\\lib\\codex-routing.mjs'], manifestFiles: ['scripts/lib/codex-routing.mjs'] });
  assert.equal(hit.syncNeeded, true);
  assert.equal(hit.command, 'node scripts/sync.mjs --remote');
  assert.equal(checkDownstreamDrift({ changedFiles: ['README.md'], manifestFiles: ['scripts/lib/codex-routing.mjs'] }).syncNeeded, false);
});

test('Milestone 4.3: runFleetCampaign respects spend ceiling and skips completed repos', async () => {
  const { runFleetCampaign } = await import('../lib/coordinated-delivery.mjs');
  assert.equal(runFleetCampaign({ repos: ['a', 'b'], spend: 150, spendCeiling: 100 }).status, 'paused');
  const res = runFleetCampaign({ repos: ['a', 'b'], spend: 20, spendCeiling: 100, completedRepos: ['a'] });
  assert.equal(res.status, 'running');
  assert.deepEqual(res.remaining, ['b']);
});

test('Milestone 4.4-4.6: dashboard payload, cross-client parity, and self-improvement cycle', async () => {
  const { buildDashboardPayload } = await import('../lib/commands/stats.mjs');
  const { verifyCrossClientParity } = await import('../lib/eval-harness.mjs');
  const { runSelfImprovementCycle } = await import('../lib/adw-self-eval.mjs');

  const dash = buildDashboardPayload({ stats: { totalPlans: 1 }, continuation: { total: 2 }, durableHistory: { totalEvents: 3 } });
  assert.equal(dash.liveRefreshMs, 5000);
  assert.equal(verifyCrossClientParity({ rootDir: join(scripts, '..') }).ok, true);
  assert.equal(runSelfImprovementCycle({ failureCase: 'f1', skippedChecks: ['review'] }).staged, false);
  assert.equal(runSelfImprovementCycle({ failureCase: 'f1', skippedChecks: [], cost: 10, budget: 100, failures: 0 }).staged, true);
});

test('fleet-snapshot.mjs outputs valid compact JSON and portfolio-compass skill meets <100 line gate', async (t) => {
  const { buildFleetSnapshot, collectPortfolioAdrs } = await import('../fleet-snapshot.mjs');
  const root = mkdtempSync(join(tmpdir(), 'adw-fleet-snap-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const repoA = join(root, 'RepoA');
  const repoB = join(root, 'RepoB');
  mkdirSync(join(repoA, 'docs', 'decisions'), { recursive: true });
  mkdirSync(join(repoB, 'docs', 'plans'), { recursive: true });
  execFileSync('git', ['init', '-b', 'main'], { cwd: repoA, stdio: 'pipe' });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repoA, stdio: 'pipe' });
  execFileSync('git', ['config', 'user.email', 'test@example.invalid'], { cwd: repoA, stdio: 'pipe' });
  writeFileSync(join(repoA, 'docs', 'decisions', 'ADR-005-portfolio-compass-test.md'), '# ADR 005: Portfolio Compass\n\n- **Status:** Accepted\n- **Date:** 2026-12-15\n\n## Decision\n- Close out RepoA.\n');
  execFileSync('git', ['add', '.'], { cwd: repoA, stdio: 'pipe' });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: repoA, stdio: 'pipe' });
  execFileSync('git', ['tag', 'v1.0.0'], { cwd: repoA, stdio: 'pipe' });

  execFileSync('git', ['init', '-b', 'feat/work'], { cwd: repoB, stdio: 'pipe' });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repoB, stdio: 'pipe' });
  execFileSync('git', ['config', 'user.email', 'test@example.invalid'], { cwd: repoB, stdio: 'pipe' });
  writeFileSync(join(repoB, 'docs', 'plans', 'RB-Plan-Work-2026-12.plan.md'), '---\ntitle: Plan - Work\nbranch: feat/work\nstatus: in-progress\n---\n- [ ] AC1\n');
  execFileSync('git', ['add', '.'], { cwd: repoB, stdio: 'pipe' });
  execFileSync('git', ['commit', '-m', 'wip'], { cwd: repoB, stdio: 'pipe' });
  writeFileSync(join(repoB, 'dirty.txt'), 'dirty\n');

  const out = execFileSync(process.execPath, [join(scripts, 'fleet-snapshot.mjs'), '--root', root], { encoding: 'utf8' });
  const snap = JSON.parse(out);
  assert.equal(snap.schemaVersion, 1);
  assert.equal(snap.wipSummary.doingCount, 1);
  assert.equal(snap.wipSummary.openPlanRepos, 1);
  assert.equal(snap.wipSummary.dirtyRepos, 1);
  assert.ok(snap.repos.some((r) => r.repo === 'RepoA' && r.latestTag === 'v1.0.0'));
  assert.equal(snap.portfolioAdrs.length, 1);

  const skillText = readFileSync(join(scripts, '..', '.agents', 'skills', 'portfolio-compass', 'SKILL.md'), 'utf8');
  assert.ok(skillText.split(/\r?\n/).length < 100, 'portfolio-compass SKILL.md must be < 100 lines');
  assert.match(skillText, /Use when/);
  assert.ok(skillText.includes('REFERENCE.md'));
});

test('Milestone 5.0: compactRoadmap archives older Shipped milestones when exceeding maxLines', async (t) => {
  const { compactRoadmap } = await import('../lib/roadmap-sync.mjs');
  const root = mkdtempSync(join(tmpdir(), 'adw-compact-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const roadmapPath = join(root, 'ROADMAP.md');
  const archivePath = join(root, 'ROADMAP-ARCHIVE.md');
  writeFileSync(
    roadmapPath,
    [
      '# Roadmap',
      '',
      '### 1.0.0',
      '- **Status:** Shipped',
      '- [x] Old 1',
      '### 2.0.0',
      '- **Status:** Shipped',
      '- [x] Old 2',
      '### 3.0.0',
      '- **Status:** Shipped',
      '- [x] Recent 3',
      '### 4.0.0',
      '- **Status:** In Progress',
      '- [ ] Active 4',
    ].join('\n'),
  );
  const res = compactRoadmap({ roadmapPath, archivePath, maxLines: 5, keepShipped: 1 });
  assert.equal(res.compacted, true);
  assert.equal(res.archivedCount, 2);
  assert.ok(readFileSync(archivePath, 'utf8').includes('### 1.0.0'));
  assert.ok(!readFileSync(roadmapPath, 'utf8').includes('### 1.0.0'));
  assert.ok(readFileSync(roadmapPath, 'utf8').includes('### 3.0.0'));
  assert.ok(readFileSync(roadmapPath, 'utf8').includes('### 4.0.0'));
});

test('compactRoadmap preserves following ## sections and writes every removed line to archive', async (t) => {
  const { compactRoadmap } = await import('../lib/roadmap-sync.mjs');
  const root = mkdtempSync(join(tmpdir(), 'adw-compact-h2-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const roadmapPath = join(root, 'ROADMAP.md');
  const archivePath = join(root, 'ROADMAP-ARCHIVE.md');
  const original = [
    '# Roadmap',
    '',
    '### 1.0.0',
    '- **Status:** Shipped',
    '- [x] Old 1',
    '',
    '## Approved Initiative',
    '- [ ] Keep this initiative',
    '',
    '## Backlog',
    '- [ ] Keep this backlog',
    '',
    '### 2.0.0',
    '- **Status:** Shipped',
    '- [x] Recent 2',
  ].join('\n');
  writeFileSync(roadmapPath, original, 'utf8');
  const res = compactRoadmap({ roadmapPath, archivePath, maxLines: 5, keepShipped: 1 });
  assert.equal(res.compacted, true);
  assert.equal(res.archivedCount, 1);
  const nextRoadmap = readFileSync(roadmapPath, 'utf8');
  const archive = readFileSync(archivePath, 'utf8');
  assert.ok(nextRoadmap.includes('## Approved Initiative'));
  assert.ok(nextRoadmap.includes('Keep this initiative'));
  assert.ok(nextRoadmap.includes('## Backlog'));
  assert.ok(nextRoadmap.includes('Keep this backlog'));
  assert.ok(nextRoadmap.includes('### 2.0.0'));
  assert.ok(!nextRoadmap.includes('### 1.0.0'));
  assert.ok(archive.includes('### 1.0.0'));
  assert.ok(archive.includes('- [x] Old 1'));
  for (const line of original.split('\n')) {
    if (line.trim() && !nextRoadmap.includes(line)) {
      assert.ok(archive.includes(line), `missing removed line in archive: ${line}`);
    }
  }
});

test('roadmap hygiene: ROADMAP.md and ROADMAP-ARCHIVE.md have clean UTF-8 and no control chars', () => {
  const repoRoot = join(import.meta.dirname, '..', '..');
  for (const rel of ['docs/ROADMAP.md', 'docs/archive/ROADMAP-ARCHIVE.md']) {
    const text = readFileSync(join(repoRoot, rel), 'utf8');
    assert.equal(
      /\u00e2\u20ac|\u00c2|\u00e2\u2030|[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text),
      false,
      `${rel} contains mojibake or unexpected control characters`,
    );
  }
});

test('evaluateResponseStyle validates links, filler openings, and placeholders', async () => {
  const { evaluateResponseStyle } = await import('../lib/eval-harness.mjs');
  assert.equal(evaluateResponseStyle('Done. See [eval-harness.mjs](file:///c:/repo/scripts/lib/eval-harness.mjs).').ok, true);
  assert.equal(evaluateResponseStyle('Sure! Here is the result.').ok, false);
  assert.equal(evaluateResponseStyle('Updated scripts/lib/eval-harness.mjs directly.').ok, false);
  assert.equal(evaluateResponseStyle('[TODO]').ok, false);
});

test('verifyLoopGuardrails enforces CI, independent review, Stop-hook, and forbids --admin/-X ours', async () => {
  const { verifyLoopGuardrails } = await import('../lib/roadmap-loop.mjs');
  const ok = verifyLoopGuardrails({
    mergeArgs: ['--squash', '--delete-branch'],
    hasIndependentReview: true,
    hasGreenCi: true,
    stopHookPassed: true,
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.violations, []);

  const bad = verifyLoopGuardrails({
    mergeArgs: ['--admin', '-X', 'ours'],
    hasIndependentReview: false,
    hasGreenCi: false,
    stopHookPassed: false,
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.violations.length, 5);
});

test('tick --verify-cmd runs verification command and fails closed on non-zero exit', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'adw-tick-verify-'));
  t.after?.(() => rmSync(root, { recursive: true, force: true }));
  const planPath = join(root, 'test.plan.md');
  writeFileSync(planPath, '---\ntitle: Plan - Test\n---\n# Test\n\n## Acceptance criteria\n\n- [ ] AC1: passes\n- [ ] AC2: fails\n');
  const ticketCli = join(scripts, 'ticket.mjs');

  execFileSync(
    process.execPath,
    [ticketCli, 'tick', planPath, '1', '--verify-cmd', 'node -e "process.exit(0)"'],
    { cwd: root, encoding: 'utf8' }
  );
  const afterPass = readFileSync(planPath, 'utf8');
  assert.ok(afterPass.includes('- [x] AC1: passes'));
  assert.ok(afterPass.includes('verified(cmd):'));

  assert.throws(
    () => {
      execFileSync(
        process.execPath,
        [ticketCli, 'tick', planPath, '1', '--verify-cmd', 'node -e "process.stderr.write(\'FIXTURE_\' + \'FAIL\'); process.exit(1)"'],
        { cwd: root, encoding: 'utf8', stdio: 'pipe' }
      );
    },
    (err) => err?.status !== 0 && /verify command failed/i.test(String(err?.stderr || '')) && String(err?.stderr || '').includes('FIXTURE_FAIL')
  );
  assert.equal(readFileSync(planPath, 'utf8'), afterPass);
});

test('computeMeaningfulTelemetry computes rework, escaped defects, disagreement, and tokens/PR', async () => {
  const { computeMeaningfulTelemetry } = await import('../lib/commands/stats.mjs');
  const t = computeMeaningfulTelemetry({
    mergedPrs: 4,
    reworkCommits: 2,
    escapedDefects: 1,
    reviewerBlocks: 2,
    totalReviews: 8,
    totalTokens: 4000,
  });
  assert.equal(t.reworkRate, 0.5);
  assert.equal(t.escapedDefects, 1);
  assert.equal(t.reviewerDisagreementRate, 0.25);
  assert.equal(t.tokenCostPerMergedPr, 1000);

  const statsJson = JSON.parse(execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'stats', '--json'], { cwd: join(scripts, '..'), encoding: 'utf8' }));
  assert.ok(statsJson.telemetry);
  assert.equal(typeof statsJson.telemetry.reworkRate, 'number');
  assert.equal(typeof statsJson.telemetry.tokenCostPerMergedPr, 'number');
});

test('adw-hook uses resolveBranchScopedPlans across PreToolUse, SessionStart, and Stop', () => {
  const hookSource = readFileSync(join(scripts, 'hooks/adw-hook.mjs'), 'utf8');
  assert.ok(hookSource.includes('function resolveBranchScopedPlans('));
  const matches = hookSource.match(/resolveBranchScopedPlans\(/g) || [];
  assert.ok(matches.length >= 4);
});

test('resolveOffloadTier routes deterministic -> ollama -> verified-free -> luna -> sol with privacy gate', () => {
  assert.equal(resolveOffloadTier({ task: 'log_trim' }).tier, 'deterministic');
  assert.equal(resolveOffloadTier({ task: 'summarize', privacy: 'local' }).tier, 'ollama');
  assert.equal(resolveOffloadTier({ task: 'summarize', privacy: 'local', available: { ollama: false } }).tier, 'blocked');
  assert.equal(resolveOffloadTier({ task: 'summarize', available: { ollama: false } }).tier, 'verified-free');
  assert.equal(resolveOffloadTier({ task: 'refactor', complexity: 'medium' }).tier, 'luna');
  assert.equal(resolveOffloadTier({ task: 'architecture', complexity: 'high' }).tier, 'sol');
});

test('verifyRecallEntryJit classifies referenced paths', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'recall-jit-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'scripts/example.mjs'), '');
  assert.deepEqual(verifyRecallEntryJit(root, { text: 'See `scripts/example.mjs`' }), {
    status: 'verified', missingRefs: [],
  });
  assert.deepEqual(verifyRecallEntryJit(root, { snippet: 'See `docs/missing.md`' }), {
    status: 'stale', missingRefs: ['docs/missing.md'],
  });
  assert.deepEqual(verifyRecallEntryJit(root, { title: 'No path here' }), {
    status: 'unscoped', missingRefs: [],
  });
});

test('adw recall --verify-jit annotates JSON and text results', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  mkdirSync(join(f.root, 'scripts'), { recursive: true });
  writeFileSync(join(f.root, 'scripts/present.mjs'), '');
  mkdirSync(join(f.root, 'docs'), { recursive: true });
  writeFileSync(join(f.root, 'docs/lessons.md'), [
    '- 2026-01-01 | test | Found `scripts/present.mjs` for recall-marker',
    '- 2026-01-02 | test | Found `docs/missing.md` for recall-marker',
    '- 2026-01-03 | test | General recall-marker lesson',
  ].join('\n'));

  const json = f.run('recall', ['recall-marker', '--verify-jit', '--json'], [], { omitPlan: true });
  assert.equal(json.status, 0, json.stderr);
  const hits = JSON.parse(json.stdout);
  const lessonHits = hits.flatMap((hit) => hit.matches);
  assert.deepEqual(lessonHits.map((hit) => hit.jit.status), ['verified', 'stale', 'unscoped']);
  assert.deepEqual(lessonHits[1].jit.missingRefs, ['docs/missing.md']);

  const text = f.run('recall', ['recall-marker', '--verify-jit'], [], { omitPlan: true });
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /\[verified\]/);
  assert.match(text.stdout, /\[stale: docs\/missing\.md\]/);
  assert.match(text.stdout, /\[unscoped\]/);
});

test('ratchet gate accepts stable tests and rejects test or bundle regressions', () => {
  assert.deepEqual(evaluateRatchetGate({ passCount: 8, bundleOk: true }, { passCount: 8, bundleOk: true }), { ok: true });
  assert.deepEqual(evaluateRatchetGate({ passCount: 8, bundleOk: true }, { passCount: 7, bundleOk: true }), {
    ok: false, reason: 'passing test count regressed (7 < 8)',
  });
  assert.deepEqual(evaluateRatchetGate({ passCount: 8, bundleOk: true }, { passCount: 8, bundleOk: false }), {
    ok: false, reason: 'bundle sync regressed',
  });
  assert.deepEqual(captureRatchetBaseline('.', { measureRatchet: () => ({ passCount: 8, bundleOk: true }) }), {
    passCount: 8, bundleOk: true,
  });
});

test('adw loop previews the roadmap queue by default', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  writeFileSync(join(f.root, 'docs/ROADMAP.md'), [
    '# Roadmap', '', '## Active Milestone', '', '### 1.0', '',
    '#### Phase 1: Work', '- [ ] Example — `docs/plans/FO-Plan-Test.plan.md`', '',
  ].join('\n'));
  const result = f.run('loop', [], [], { omitPlan: true });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Roadmap Loop Preview/);
  assert.match(result.stdout, /FO-Plan-Test\.plan\.md/);
  assert.doesNotMatch(result.stdout, /Roadmap Loop progress/);
});

test('adw audit --json aliases codex-audit', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  const codexHome = join(f.root, '.codex-home');
  mkdirSync(codexHome, { recursive: true });
  writeFileSync(join(codexHome, 'config.toml'), 'model = "fixture-model"\n');
  const result = f.run('audit', ['--json'], [], {
    omitPlan: true,
    envOverrides: { CODEX_HOME: codexHome },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /unknown command/);
  assert.doesNotThrow(() => JSON.parse(result.stdout));
});

test('adw improve prints takeover, roadmap status, and recursive-improve scopes', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  writeFileSync(join(f.root, 'docs/ROADMAP.md'), [
    '# Roadmap', '', '## Active Milestone', '', '### 1.0', '',
    '#### Phase 1: Work', '- [ ] Example', '',
  ].join('\n'));
  const result = f.run('improve', [], [], { omitPlan: true });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Recursive Improve orientation/);
  assert.match(result.stdout, /Active Milestone/);
  assert.match(result.stdout, /recursive-improve.*slice, phase, milestone, or initiative scope/);
});

test('executeRoadmapPlan runs ordered stages and cleans its worktree', async () => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-success-'));
  const worktreePath = join(root, '.worktrees', 'test');
  const calls = [];
  const result = await executeRoadmapPlan(root, { rel: 'docs/plans/FO-Plan-Test.plan.md' }, {
    worktreePath,
    execCmd: async (...args) => calls.push(['git', ...args]),
    runAdw: async (stage) => calls.push(['adw', stage]),
  });
  assert.equal(result.ok, true);
  assert.equal(result.merged, true);
  assert.match(result.branch, /^feat\/roadmap-fo-plan-test-[a-f\d]{8}$/);
  assert.deepEqual(calls.filter(([kind]) => kind === 'adw').map(([, stage]) => stage), ['start', 'run', 'review', 'check', 'pr', 'merge']);
  assert.deepEqual(calls.filter(([kind]) => kind === 'git').map((call) => call[2]), [
    ['worktree', 'add', '-b', result.branch, '--', worktreePath, 'HEAD'],
    ['worktree', 'remove', '--force', '--', worktreePath],
  ]);
  rmSync(root, { recursive: true, force: true });
});

test('executeRoadmapPlan stops on failure, does not call merge, and cleans worktree', async () => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-failure-'));
  const worktreePath = join(root, '.worktrees', 'test');
  const calls = [];
  const result = await executeRoadmapPlan(root, { rel: 'docs/plans/FO-Plan-Test.plan.md' }, {
    worktreePath,
    execCmd: async (...args) => calls.push(['git', ...args]),
    runAdw: async (stage) => {
      calls.push(['adw', stage]);
      if (stage === 'review') throw new Error('review failed');
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.stage, 'review');
  assert.equal(result.plan, 'docs/plans/FO-Plan-Test.plan.md');
  assert.match(result.error.message, /review failed/);
  assert.deepEqual(calls.filter(([kind]) => kind === 'adw').map(([, stage]) => stage), ['start', 'run', 'review']);
  const branch = calls.find(([kind]) => kind === 'git')[2][3];
  assert.deepEqual(calls.filter(([kind]) => kind === 'git').map((call) => call[2]), [
    ['worktree', 'add', '-b', branch, '--', worktreePath, 'HEAD'],
    ['worktree', 'remove', '--force', '--', worktreePath],
  ]);
  rmSync(root, { recursive: true, force: true });
});

test('executeRoadmapPlan rejects a ratchet regression before PR or merge and cleans worktree', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-ratchet-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const calls = [];
  let measurements = 0;
  const result = await executeRoadmapPlan(root, { rel: 'docs/plans/FO-Plan-Test.plan.md' }, {
    worktreePath: join(root, '.worktrees', 'test'),
    execCmd: async (_command, args) => calls.push(['git', args]),
    runAdw: async (stage) => calls.push(['adw', stage]),
    measureRatchet: () => (++measurements === 1
      ? { passCount: 10, bundleOk: true }
      : { passCount: 9, bundleOk: true }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.stage, 'ratchet');
  assert.match(result.error.message, /regressed/);
  assert.deepEqual(calls.filter(([kind]) => kind === 'adw').map(([, stage]) => stage), ['start', 'run', 'review', 'check']);
  assert.deepEqual(calls.filter(([kind]) => kind === 'git').map(([, args]) => args[1]), ['add', 'remove']);
});

test('roadmap loop records ratchet rejection and stops before PR or merge', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-ratchet-ledger-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ledgerPath = join(root, 'ledger.jsonl');
  const calls = [];
  let measurements = 0;
  const result = await runRoadmapLoop(root, {
    run: true,
    ledgerPath,
    selectQueue: () => ({ state: 'ready', nextPlan: { rel: 'docs/plans/A.plan.md' }, ready: [{ plan: 'docs/plans/A.plan.md' }] }),
    measureRatchet: () => (++measurements === 1
      ? { passCount: 10, bundleOk: true }
      : { passCount: 9, bundleOk: true }),
    executeOptions: {
      worktreePath: join(root, '.worktrees', 'test'),
      execCmd: async (_command, args) => calls.push(['git', args]),
      runAdw: async (stage) => calls.push(['adw', stage]),
    },
  });
  assert.equal(result.stoppedReason, 'ratchet-rejected');
  assert.equal(result.executions[0].stage, 'ratchet');
  assert.equal(readLoopLedger(ledgerPath)[0].status, 'ratchet-rejected');
  assert.deepEqual(calls.filter(([kind]) => kind === 'adw').map(([, stage]) => stage), ['start', 'run', 'review', 'check']);
});

test('executeRoadmapPlan does not remove a target when worktree creation fails', async () => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-add-failure-'));
  const worktreePath = join(root, '.worktrees', 'occupied');
  const calls = [];
  const result = await executeRoadmapPlan(root, { rel: 'docs/plans/FO-Plan-Test.plan.md' }, {
    worktreePath,
    execCmd: async (_command, args) => {
      calls.push(args);
      throw new Error('target already exists');
    },
    runAdw: async () => assert.fail('stages must not run when worktree creation fails'),
  });
  assert.equal(result.ok, false);
  assert.equal(result.stage, 'worktree');
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(0, 3), ['worktree', 'add', '-b']);
  rmSync(root, { recursive: true, force: true });
});

test('roadmap loop runs only when --run is active and the queue is ready', async () => {
  const ledgerRoot = mkdtempSync(join(tmpdir(), 'roadmap-loop-ledger-'));
  let executions = 0;
  const roadmapText = [
    '## Active Milestone', '### 1.3.0', '#### Phase 2: Run Dispatch',
    '- [ ] Next â€” `docs/plans/Next.plan.md`',
  ].join('\n');
  const queue = selectRoadmapLoopQueue('.', {
    roadmapText,
    catalog: [{ rel: 'docs/plans/Next.plan.md', meta: { title: 'Next', status: 'planned' } }],
    resolveDependencyState: () => ({ deps: [], cycle: false }),
  });
  const opts = {
    selectQueue: () => queue,
    ledgerPath: join(ledgerRoot, 'ledger.jsonl'),
    execute: async (_root, plan) => { executions++; return { ok: true, plan: plan.rel }; },
  };
  assert.equal((await runRoadmapLoop('.', { ...opts, run: false })).executions.length, 0);
  assert.equal((await runRoadmapLoop('.', { ...opts, run: true, dryRun: true })).executions.length, 0);
  const result = await runRoadmapLoop('.', { ...opts, run: true });
  assert.equal(result.executions[0].ok, true);
  assert.equal(result.executions[0].plan, 'docs/plans/Next.plan.md');
  assert.equal(executions, 1);
  rmSync(ledgerRoot, { recursive: true, force: true });
});

test('roadmap loop executes multiple plans up to max and records merged ledger entries', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-max-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ledgerPath = join(root, 'ledger.jsonl');
  const plans = ['A', 'B', 'C'].map((name) => ({ rel: `docs/plans/${name}.plan.md` }));
  let selections = 0;
  const result = await runRoadmapLoop(root, {
    run: true, max: 2, ledgerPath,
    selectQueue: () => {
      selections++;
      const remaining = plans.slice(Math.min(selections - 1, 2));
      return { state: remaining.length ? 'ready' : 'complete', nextPlan: remaining[0] || null, ready: remaining.map((plan) => ({ plan: plan.rel, rel: plan.rel })) };
    },
    execute: async (_root, plan) => ({ ok: true, merged: true, plan: plan.rel }),
  });
  assert.equal(result.executions.length, 2);
  assert.equal(result.stoppedReason, 'max');
  assert.equal(selections, 3);
  assert.deepEqual(readLoopLedger(ledgerPath).map(({ plan, status }) => [plan, status]), [
    ['docs/plans/A.plan.md', 'merged'], ['docs/plans/B.plan.md', 'merged'],
  ]);
});

test('roadmap loop skips plans already merged in its ledger when resuming', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-resume-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ledgerPath = join(root, 'ledger.jsonl');
  appendLoopLedger(ledgerPath, { timestamp: new Date().toISOString(), plan: 'docs/plans/A.plan.md', status: 'merged' });
  let calls = 0;
  const result = await runRoadmapLoop(root, {
    run: true, max: 2, ledgerPath,
    selectQueue: () => ({ state: 'ready', nextPlan: { rel: 'docs/plans/A.plan.md' }, ready: [
      { plan: 'docs/plans/A.plan.md' }, { plan: 'docs/plans/B.plan.md' },
    ] }),
    execute: async (_root, plan) => { calls++; return { ok: true, merged: true, plan: plan.rel }; },
  });
  assert.equal(calls, 1);
  assert.equal(result.executions[0].plan, 'docs/plans/B.plan.md');
  assert.equal(readLoopLedger(ledgerPath).filter((entry) => entry.status === 'merged').length, 2);
});

test('roadmap loop stops and records quota exhaustion', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-quota-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ledgerPath = join(root, 'ledger.jsonl');
  const result = await runRoadmapLoop(root, {
    run: true, ledgerPath,
    selectQueue: () => ({ state: 'ready', nextPlan: { rel: 'docs/plans/A.plan.md' }, ready: [{ plan: 'docs/plans/A.plan.md' }] }),
    execute: async () => {
      const error = new Error('Command failed');
      error.stderr = 'usage limit reached';
      return { ok: false, stage: 'run', error };
    },
  });
  assert.equal(result.stoppedReason, 'quota');
  assert.equal(readLoopLedger(ledgerPath)[0].status, 'quota');
});

test('roadmap loop stops on failure and does not mark the plan merged', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-failure-ledger-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ledgerPath = join(root, 'ledger.jsonl');
  const result = await runRoadmapLoop(root, {
    run: true, ledgerPath,
    selectQueue: () => ({ state: 'ready', nextPlan: { rel: 'docs/plans/A.plan.md' }, ready: [{ plan: 'docs/plans/A.plan.md' }] }),
    execute: async () => ({ ok: false, stage: 'review', error: new Error('review failed') }),
  });
  assert.equal(result.stoppedReason, 'failed');
  assert.equal(readLoopLedger(ledgerPath)[0].status, 'failed');
  assert.equal(readLoopLedger(ledgerPath).some((entry) => entry.status === 'merged'), false);
});

test('roadmap loop queue selector returns ready, blocked, and complete states', () => {
  const roadmapText = [
    '## Active Milestone', '### 1.3.0', '#### Phase 2: Queue',
    '- [ ] Ready work — `docs/plans/Ready.plan.md`',
  ].join('\n');
  const readyPlan = { rel: 'docs/plans/Ready.plan.md', meta: { title: 'Ready', status: 'planned' } };
  const resolveDependencyState = () => ({ deps: [], cycle: false });
  const ready = selectRoadmapLoopQueue('.', { roadmapText, catalog: [readyPlan], resolveDependencyState });
  assert.equal(ready.state, 'ready');
  assert.equal(ready.nextPlan.rel, ready.ready[0].plan);
  assert.deepEqual(ready.phase, { name: 'Queue', index: 2 });

  const blocked = selectRoadmapLoopQueue('.', { roadmapText, catalog: [], resolveDependencyState });
  assert.equal(blocked.state, 'blocked');
  assert.equal(blocked.ready.length, 0);
  assert.equal(blocked.blocked[0].reason[0], 'plan file not found');

  const complete = selectRoadmapLoopQueue('.', {
    roadmapText: roadmapText.replace('- [ ]', '- [x]'),
    catalog: [readyPlan],
    resolveDependencyState,
  });
  assert.equal(complete.state, 'complete');
  assert.equal(complete.nextPlan, null);
  assert.deepEqual(complete.ready, []);
  assert.deepEqual(complete.blocked, []);
});


test('roadmap sync tracks start, blocks closeout until done, then permits check', (t) => {
  const f = fixture(t, 'status: draft\nticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    requireReview: false,
  });
  f.git('init', '-b', 'feat/roadmap-test');
  f.git('add', '.');
  f.git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'fixture');
  const roadmapPath = join(f.root, 'docs/ROADMAP.md');
  writeFileSync(
    roadmapPath,
    [
      '# Roadmap',
      '',
      '## Active Milestone',
      '',
      '### 1.0.0',
      '- **Status:** In Progress',
      '',
      '#### Phase 1: Work',
      '- [ ] Test — `docs/plans/FO-Plan-Test.plan.md`',
      '',
      '## Backlog',
      '',
    ].join('\n'),
  );

  const started = f.run('start');
  assert.equal(started.status, 0, started.stderr);
  assert.match(readFileSync(roadmapPath, 'utf8'), /- \[ \] Test \*\(in progress\)\* — `docs\/plans\/FO-Plan-Test\.plan\.md`/);

  const blocked = f.run('check');
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /adw roadmap sync docs\/plans\/FO-Plan-Test\.plan\.md --done/);

  const synced = f.run(
    'roadmap',
    ['sync', 'docs/plans/FO-Plan-Test.plan.md', '--done'],
    [],
    { omitPlan: true },
  );
  assert.equal(synced.status, 0, synced.stderr);
  assert.match(readFileSync(roadmapPath, 'utf8'), /- \[x\] Test — `docs\/plans\/FO-Plan-Test\.plan\.md`/);
  assert.doesNotMatch(readFileSync(roadmapPath, 'utf8'), /Test \*\(in progress\)\*/);

  const passed = f.run('check');
  assert.equal(passed.status, 0, passed.stderr);
  assert.match(passed.stdout, /closed out/);
});

test('roadmap matching respects path boundaries and insertion stays inside the last phase', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-sync-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const roadmapPath = join(root, 'docs/ROADMAP.md');
  writeFileSync(roadmapPath, [
    '## Active Milestone',
    '### 1.0.0',
    '#### Phase 1: Work',
    '- [ ] Similar — `docs/plans/FO-Plan-Test.plan.md.extra`',
    '#### Notes',
    'Phase notes.',
    '---',
    '## Backlog',
    '',
  ].join('\n'));

  syncRoadmapPlan(root, 'docs\\plans\\FO-Plan-Test.plan.md', 'Test Plan', 'in-progress');
  const text = readFileSync(roadmapPath, 'utf8');
  assert.match(text, /- \[ \] Similar — `docs\/plans\/FO-Plan-Test\.plan\.md\.extra`\n- \[ \] Test Plan \*\(in progress\)\* — `docs\/plans\/FO-Plan-Test\.plan\.md`\n#### Notes/);
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/FO-Plan-Test.plan.md', 'Feature').ok, false);
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Unlisted.plan.md', 'feature').ok, false);

  writeFileSync(roadmapPath, text.replace(
    '- [ ] Test Plan *(in progress)* — `docs/plans/FO-Plan-Test.plan.md`',
    '- [x] Test Plan — [plan](plans/FO-Plan-Test.plan.md)',
  ));
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/FO-Plan-Test.plan.md', 'Feature').ok, true);
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/FO-Plan-Test.plan.md', 'feature').ok, true);
});

test('roadmap plan checks ignore shipped milestone entries and status prints phase counts', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-phase-state-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const roadmapPath = join(root, 'docs/ROADMAP.md');
  const text = [
    '## Shipped Milestones',
    '### 1.2.0',
    '- [x] Test — `docs/plans/FO-Plan-Test.plan.md`',
    '## Active Milestone',
    '### 1.3.0',
    '#### Phase 1: Work',
    '- [ ] Test — `docs/plans/FO-Plan-Test.plan.md`',
    '- [x] Done — `docs/plans/Done.plan.md`',
    '#### Phase 2: Next',
    '- [ ] Later — `docs/plans/Later.plan.md`',
    '- [ ] Duplicate — `docs/plans/FO-Plan-Test.plan.md`',
    '## Backlog',
  ].join('\n');
  writeFileSync(roadmapPath, text);

  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/FO-Plan-Test.plan.md', 'Feature').ok, false);
  assert.deepEqual(parseActiveMilestonePhases(text), {
    milestone: '1.3.0',
    phases: [
      { index: 1, name: 'Work', items: [
        { checked: false, inProgress: false, text: 'Test — `docs/plans/FO-Plan-Test.plan.md`', planPath: 'docs/plans/FO-Plan-Test.plan.md' },
        { checked: true, inProgress: false, text: 'Done — `docs/plans/Done.plan.md`', planPath: 'docs/plans/Done.plan.md' },
      ] },
      { index: 2, name: 'Next', items: [
        { checked: false, inProgress: false, text: 'Later — `docs/plans/Later.plan.md`', planPath: 'docs/plans/Later.plan.md' },
        { checked: false, inProgress: false, text: 'Duplicate — `docs/plans/FO-Plan-Test.plan.md`', planPath: 'docs/plans/FO-Plan-Test.plan.md' },
      ] },
    ],
  });

  const f = fixture(t);
  writeFileSync(join(f.root, 'docs/ROADMAP.md'), text);
  const status = f.run('roadmap', ['status'], [], { omitPlan: true });
  assert.equal(status.status, 0, status.stderr);
  assert.match(status.stdout, /Phase: Work \[1\/2\]/);
  assert.match(status.stdout, /Phase: Next \[0\/2\]/);
});

test('roadmap sync inserts done items into a phase and updates the unchecked matching phase row', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-phase-sync-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const roadmapPath = join(root, 'docs/ROADMAP.md');
  writeFileSync(roadmapPath, [
    '## Active Milestone',
    '### 1.3.0',
    '#### Phase 1: Done',
    '- [ ] Duplicate — `docs/plans/FO-Plan-Test.plan.md`',
    '#### phase 2: Current',
    '- [ ] Duplicate — `docs/plans/FO-Plan-Test.plan.md`',
    '#### Phase Notes',
    '- [ ] Not a phase item — `docs/plans/Notes.plan.md`',
    '## Backlog',
  ].join('\n'));

  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/FO-Plan-Test.plan.md', 'Feature').ok, false);
  syncRoadmapPlan(root, 'docs/plans/FO-Plan-Test.plan.md', 'Duplicate', 'done');
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/FO-Plan-Test.plan.md', 'Feature').ok, true);
  syncRoadmapPlan(root, 'docs/plans/New.plan.md', 'New', 'done');
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/New.plan.md', 'Feature').ok, true);
  assert.match(readFileSync(roadmapPath, 'utf8'), /#### Phase 1: Done\n- \[x\] Duplicate/);
  assert.match(readFileSync(roadmapPath, 'utf8'), /#### phase 2: Current\n- \[x\] Duplicate/);
  assert.match(readFileSync(roadmapPath, 'utf8'), /#### phase 2: Current\n[\s\S]*- \[x\] New[^\n]*\n#### Phase Notes/);
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Notes.plan.md', 'Feature').ok, false);
});

test('roadmap parser finds the plan path after an unrelated link', () => {
  const parsed = parseActiveMilestonePhases([
    '## Active Milestone',
    '### 1.3.0',
    '#### Phase 1: Work',
    '- [ ] [PR](https://example.com/pr) — `docs/plans/Linked.plan.md`',
  ].join('\n'));
  assert.equal(parsed.phases[0].items[0].planPath, 'docs/plans/Linked.plan.md');
});

test('roadmap loop dry-run previews dependency order, max, stop condition, and blockers', (t) => {
  const f = fixture(t);
  const planPath = (name) => join(f.root, 'docs/plans', `${name}.plan.md`);
  const writePlan = (name, dependsOn = '') => writeFileSync(planPath(name), [
    '---', `title: ${name}`, 'status: planned', `dependsOn: ${dependsOn}`, '---',
    '# Plan', '', '## Acceptance criteria', '- [ ] Do thing',
  ].join('\n'));
  writePlan('FO-Plan-A', 'FO-Plan-B');
  writePlan('FO-Plan-B');
  writePlan('FO-Plan-C', 'Missing-Plan');
  writeFileSync(join(f.root, 'docs/ROADMAP.md'), [
    '## Active Milestone', '### 1.3.0', '#### Phase 2: Dry-run Roadmap Loop Preview',
    '- [ ] A — `docs/plans/FO-Plan-A.plan.md`',
    '- [ ] B — `docs/plans/FO-Plan-B.plan.md`',
    '- [ ] C — `docs/plans/FO-Plan-C.plan.md`',
    '- [ ] Unlinked work',
    '#### Phase 3: Later', '- [ ] Later — `docs/plans/Later.plan.md`',
    '## Backlog',
  ].join('\n'));

  const preview = f.run('roadmap', ['loop', '--dry-run', '--max', '1', '--until', 'codex-quota', '--json'], [], { omitPlan: true });
  assert.equal(preview.status, 0, preview.stderr);
  const result = JSON.parse(preview.stdout);
  assert.equal(result.activeMilestone, '1.3.0');
  assert.deepEqual(result.activePhase, { name: 'Dry-run Roadmap Loop Preview', index: 2 });
  assert.deepEqual(result.stop, { max: 1, until: 'codex-quota' });
  assert.deepEqual(result.ready.map((item) => item.plan), ['docs/plans/FO-Plan-B.plan.md']);
  assert.deepEqual(result.blocked, [
    { plan: null, title: 'Unlinked work', reason: ['roadmap item has no plan path'] },
    {
      plan: 'docs/plans/FO-Plan-C.plan.md',
      title: 'FO-Plan-C',
      reason: ['Missing-Plan'],
    },
  ]);

  const full = f.run('roadmap', ['loop', '--dry-run', '--until', 'milestone-done', '--json'], [], { omitPlan: true });
  assert.equal(full.status, 0, full.stderr);
  const fullResult = JSON.parse(full.stdout);
  assert.deepEqual(fullResult.stop, { max: null, until: 'milestone-done' });
  assert.deepEqual(fullResult.ready.map((item) => item.plan), [
    'docs/plans/FO-Plan-B.plan.md', 'docs/plans/FO-Plan-A.plan.md',
  ]);
  const text = f.run('roadmap', ['loop', '--dry-run'], [], { omitPlan: true });
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /Unlinked work — roadmap item has no plan path/);
  assert.doesNotMatch(text.stdout, /null —/);
  const missingMax = f.run('roadmap', ['loop', '--max'], [], { omitPlan: true });
  assert.equal(missingMax.status, 1);
  assert.match(missingMax.stderr, /--max must be a positive integer/);
  const missingUntil = f.run('roadmap', ['loop', '--until'], [], { omitPlan: true });
  assert.equal(missingUntil.status, 1);
  assert.match(missingUntil.stderr, /unknown --until value/);
});

test('roadmap loop --run is accepted and remains idle when no plan is ready', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.root, 'docs/ROADMAP.md'), [
    '## Active Milestone', '### 1.3.0', '#### Phase 2: Run Flag',
    '- [ ] Missing â€” `docs/plans/Missing.plan.md`', '## Backlog',
  ].join('\n'));
  const result = f.run('roadmap', ['loop', '--run', '--json'], [], { omitPlan: true });
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.deepEqual(payload.ready, []);
  assert.equal(payload.blocked[0].reason[0], 'plan file not found');
  assert.deepEqual(payload.loopProgress, { attempted: 0, merged: 0, failed: 0, stoppedReason: 'blocked' });
  const text = f.run('roadmap', ['loop', '--run'], [], { omitPlan: true });
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /Roadmap Loop progress: 0 plan\(s\), 0 merged, stopped: blocked/);
});

test('roadmap check distinguishes an absent roadmap from one removed at candidate head', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-removed-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Test.plan.md', 'Feature').ok, true);
  const removed = checkRoadmapPlanSynced(root, 'docs/plans/Test.plan.md', 'Feature', {
    roadmapText: '',
    baseRoadmapText: '## Active Milestone\n### 1.0.0\n',
    roadmapPresent: false,
    baseRoadmapPresent: true,
  });
  assert.equal(removed.ok, false);
  assert.match(removed.reason, /removed from the candidate head/);
  const emptyCandidate = checkRoadmapPlanSynced(root, 'docs/plans/Test.plan.md', 'Feature', {
    roadmapText: '', baseRoadmapText: '', roadmapPresent: true, baseRoadmapPresent: true,
  });
  assert.equal(emptyCandidate.ok, true);
  const emptyBaseRemoved = checkRoadmapPlanSynced(root, 'docs/plans/Test.plan.md', 'Feature', {
    roadmapText: '', baseRoadmapText: '', roadmapPresent: false, baseRoadmapPresent: true,
  });
  assert.equal(emptyBaseRemoved.ok, false);
});

test('overview command outputs table with repo branches and plans', (t) => {
  const f = fixture(t, 'status: in-progress\n');
  f.git('init', '-b', 'main');
  const r = f.run('overview', [], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Repo\s+Branch\s+Plan\s+Open\s+State/);
});

test('handoff and resume commands record and display multi-model handoff context', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: local://FO:FO-Plan-Test\nbranch: feat/test\n',
  );
  f.git('init', '-b', 'feat/test');
  f.git('add', '.');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'init',
  );

  const rHandoff = f.run(
    'handoff',
    [
      '--agent',
      'Gemini',
      '--done',
      'Implemented parser',
      '--next',
      'Run unit tests',
      '--open',
      'none',
    ],
    [],
    { omitPlan: true },
  );
  assert.equal(rHandoff.status, 0, rHandoff.stderr);
  assert.match(rHandoff.stdout, /=== Session Handoff Stamped ===/);
  assert.match(rHandoff.stdout, /Done:\s+Implemented parser/);
  assert.match(rHandoff.stdout, /Next:\s+Run unit tests/);

  const rResume = f.run('resume', [], [], { omitPlan: true });
  assert.equal(rResume.status, 0, rResume.stderr);
  assert.match(rResume.stdout, /=== Resuming Session ===/);
  assert.match(rResume.stdout, /Last Handoff:.*Implemented parser/);
});

test('adr command scaffolds in-repo architectural decision records', (t) => {
  const f = fixture(t);
  const r1 = f.run(
    'adr',
    ['"Use Native Child Process"', '--agent', 'Gemini'],
    [],
    { omitPlan: true },
  );
  assert.equal(r1.status, 0, r1.stderr);
  assert.match(
    r1.stdout,
    /Created ADR: docs\/decisions\/ADR-001-use-native-child-process\.md/,
  );

  const adrPath = join(
    f.root,
    'docs/decisions/ADR-001-use-native-child-process.md',
  );
  assert.equal(existsSync(adrPath), true);
  const content = readFileSync(adrPath, 'utf8');
  assert.match(content, /# ADR 001: Use Native Child Process/);
  assert.match(content, /Author:\*\* Gemini/);

  const r2 = f.run('adr', ['"Second Decision"'], [], { omitPlan: true });
  assert.equal(r2.status, 0, r2.stderr);
  assert.match(r2.stdout, /ADR-002-second-decision\.md/);
});

test('exec command runs shell commands across repositories', (t) => {
  const f = fixture(t);
  const r = f.run('exec', ['git --version'], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Repo\s+Status\s+Output/);
  assert.match(r.stdout, /git version/i);
});

test('pr command validates plan closeout and outputs PR body in dry-run mode', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: https://www.notion.so/test\nbranch: feat/pr-test\nreviewedBy: Gemini\nreviewVerdict: pass\n',
  );
  mkdirSync(join(f.root, '.github'));
  copyFileSync(
    join(scripts, '../.github/pull_request_template.md'),
    join(f.root, '.github/pull_request_template.md'),
  );
  f.git('init', '-b', 'feat/pr-test');
  f.git('add', '.');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'init',
  );

  const r = f.run('pr', ['--dry-run'], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /--- Dry Run: PR Title ---/);
  assert.match(r.stdout, /--- Dry Run: PR Body ---/);
  assert.match(r.stdout, /Test fixture/);
  assert.match(r.stdout, /Works verified: fixture/);
  assert.match(r.stdout, /Plan: docs\/plans\/FO-Plan-Test.plan.md/);
  assert.match(r.stdout, /Ticket: https:\/\/www.notion.so\/test/);
  assert.match(r.stdout, /Review: pass/);
  assert.match(r.stdout, /## What changed\s+Test fixture/);
  assert.match(r.stdout, /## Deferred\s+None\./);
});

test('doctor command reports repository diagnostics', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: https://www.notion.so/test\n',
  );
  f.git('init', '-b', 'main');
  f.git('add', '.');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'init',
  );
  const r = f.run('doctor', [], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /=== AI-Dev-Workflow Doctor/);
  assert.match(r.stdout, /Branch:\s+main/);
  assert.match(r.stdout, /Worktrees:/);
});

test('step command supports text output, --json, and role briefs', (t) => {
  const f = fixture(
    t,
    'branch: feat/test\n',
    [],
    {
      agentic: { maxRetries: 3, verifyTier: 'test' },
      verify: { test: 'node -e "console.log(\'test-ok\')"' },
    },
  );
  const planPath = join(f.root, 'docs/plans/FO-Plan-Test.plan.md');
  writeFileSync(
    planPath,
    `---\ntitle: Plan - Feature: Agentic Test\nstatus: in-progress\nbranch: feat/test\n---\n# Agentic Test\n\n## Summary\nAgentic summary\n\n## Acceptance criteria\n- [ ] Criterion 1\n\n## Steps\n- [ ] Step 1\n\n## Progress log\n- 2026-11-10 10:00 UTC, Codex (review: block): Missing edge case handling\n`,
  );

  // 1. Text output
  const rText = f.run('step', ['docs/plans/FO-Plan-Test.plan.md'], [], {
    omitPlan: true,
  });
  assert.equal(rText.status, 0, rText.stderr);
  assert.match(rText.stdout, /# Next Step Brief: Plan - Feature: Agentic Test/);
  assert.match(rText.stdout, /Target \[2\]: Step 1/);
  assert.match(rText.stdout, /Retry Budget: 3 attempt\(s\)/);

  // 2. JSON output
  const rJson = f.run('step', ['docs/plans/FO-Plan-Test.plan.md', '--json'], [], {
    omitPlan: true,
  });
  assert.equal(rJson.status, 0, rJson.stderr);
  const data = JSON.parse(rJson.stdout);
  assert.equal(data.nextStep.index, 2);
  assert.equal(data.nextStep.text, 'Step 1');
  assert.equal(data.maxRetries, 3);
  assert.equal(data.retryCount, 0);
  assert.equal(data.remainingSteps, 1);
  assert.equal(data.remainingCriteria, 1);

  // 3. Builder brief
  const rBuilder = f.run(
    'step',
    ['docs/plans/FO-Plan-Test.plan.md', '--role', 'builder'],
    [],
    { omitPlan: true },
  );
  assert.equal(rBuilder.status, 0, rBuilder.stderr);
  assert.match(rBuilder.stdout, /# Autonomous Builder Brief:/);
  assert.match(rBuilder.stdout, /Target: \[2\] Step 1/);
  assert.match(rBuilder.stdout, /## Completed Steps & Latest Progress/);
  assert.match(rBuilder.stdout, /Execution Protocol/);

  // 4. Reviewer brief
  const rReviewer = f.run(
    'step',
    ['docs/plans/FO-Plan-Test.plan.md', '--role', 'reviewer'],
    [],
    { omitPlan: true },
  );
  assert.equal(rReviewer.status, 0, rReviewer.stderr);
  assert.match(rReviewer.stdout, /# Adversarial Review Brief:/);
  assert.match(rReviewer.stdout, /ticket\.mjs pack "docs\/plans\/FO-Plan-Test\.plan\.md" --test/);

  // 5. Fixer brief
  const rFixer = f.run(
    'step',
    ['docs/plans/FO-Plan-Test.plan.md', '--role', 'fixer'],
    [],
    { omitPlan: true },
  );
  assert.equal(rFixer.status, 0, rFixer.stderr);
  assert.match(rFixer.stdout, /# Block-Fixer Brief:/);
  assert.match(rFixer.stdout, /Missing edge case handling/);
});

test('checkpoint command verifies, ticks checkbox, and creates git commit', (t) => {
  const f = fixture(
    t,
    'branch: feat/checkpoint-test\n',
    [],
    {
      verify: { test: 'node -e "console.log(\'chk-ok\')"' },
    },
  );
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  const planPath = join(f.root, 'docs/plans/FO-Plan-Test.plan.md');
  writeFileSync(
    planPath,
    `---\ntitle: Plan - Feature: Checkpoint Test\nstatus: in-progress\nbranch: main\n---\n# Checkpoint Test\n\n## Acceptance criteria\n- [ ] First criterion\n\n## Steps\n- [ ] First step\n`,
  );
  f.git('commit', '-am', 'add test plan');
  const skipped = f.run('checkpoint', ['--no-verify']);
  assert.equal(skipped.status, 1);
  assert.match(skipped.stderr, /checkpoint requires verification/);
  assert.doesNotMatch(skipped.plan, /- \[x\]/);
  const unknownTier = f.run('checkpoint', ['--tier', 'typo']);
  assert.equal(unknownTier.status, 1);
  assert.match(unknownTier.stderr, /checkpoint requires verification/);

  // Checkpoint criterion 1 (runs verify, adds verified stamp, and reports accurately re-indexed next item [1])
  const rChk1 = f.run(
    'checkpoint',
    ['docs/plans/FO-Plan-Test.plan.md', '1', '--commit'],
    [],
    { omitPlan: true },
  );
  assert.equal(rChk1.status, 0, rChk1.stderr);
  assert.match(rChk1.stdout, /✓ Ticked \[1\]: - \[x\] First criterion verified\(test\):/);
  assert.match(rChk1.stdout, /✓ Git checkpoint committed:/);
  assert.match(rChk1.stdout, /Next open item \[1\]: - \[ \] First step \(section: Steps\)/);

  const updatedPlan = readFileSync(planPath, 'utf8');
  assert.match(updatedPlan, /- \[x\] First criterion verified\(test\):/);

  // Default target alignment: calling checkpoint without index picks First step [1]
  const rDefault = f.run('step', ['docs/plans/FO-Plan-Test.plan.md'], [], {
    omitPlan: true,
  });
  assert.match(rDefault.stdout, /Target \[1\]: First step/);

  // Deterministic retry circuit breaker on failing verify
  writeFileSync(
    join(f.root, 'scripts/ticket.config.json'),
    JSON.stringify(
      {
        ...defaultNotionConfig,
        agentic: { maxRetries: 2, verifyTier: 'test' },
        verify: { test: 'node -e "process.exit(1)"' },
      },
      null,
      2,
    ),
  );

  // Attempt 1/2
  const rChkFail1 = f.run(
    'checkpoint',
    ['docs/plans/FO-Plan-Test.plan.md', '1'],
    [],
    { omitPlan: true },
  );
  assert.equal(rChkFail1.status, 1);
  assert.match(rChkFail1.stderr, /checkpoint verification failed \(attempt 1\/2:/);
  const planAfterFail1 = readFileSync(planPath, 'utf8');
  assert.match(planAfterFail1, /retryCount:\s*['"]?1['"]?/);

  // Attempt 2/2 -> Circuit breaker trips
  const rChkFail2 = f.run(
    'checkpoint',
    ['docs/plans/FO-Plan-Test.plan.md', '1'],
    [],
    { omitPlan: true },
  );
  assert.equal(rChkFail2.status, 1);
  assert.match(rChkFail2.stderr, /CIRCUIT BREAKER TRIPPED \(2\/2 failed verification attempts/);
  const exhausted = f.run('checkpoint');
  assert.equal(exhausted.status, 1);
  assert.match(exhausted.stderr, /CIRCUIT BREAKER TRIPPED \(2\/2/);
  assert.doesNotMatch(exhausted.stdout, /Running checkpoint verification/);
  assert.match(exhausted.plan, /retryCount: 2/);

  // Hygiene guardrail prevents checkpoint --commit with junk files
  writeFileSync(
    join(f.root, 'scripts/ticket.config.json'),
    JSON.stringify(
      {
        ...defaultNotionConfig,
        agentic: { maxRetries: 3, verifyTier: 'test' },
        verify: { test: 'node -e "console.log(\'pass\')"' },
        hygiene: { disallowedPatterns: ['.tmp'] },
      },
      null,
      2,
    ),
  );
  mkdirSync(join(f.root, '.tmp'), { recursive: true });
  writeFileSync(join(f.root, '.tmp/junk.txt'), 'garbage');

  const rHygieneBlock = f.run(
    'checkpoint',
    ['docs/plans/FO-Plan-Test.plan.md', '1', '--commit'],
    [],
    { omitPlan: true },
  );
  assert.equal(rHygieneBlock.status, 1);
  assert.match(rHygieneBlock.stderr, /checkpoint commit blocked by hygiene issues/);

  // Clean hygiene allows checkpoint (with no target index argument) to default to First step [1], pass, and clear retryCount
  rmSync(join(f.root, '.tmp'), { recursive: true, force: true });
  writeFileSync(join(f.root, 'scoped.mjs'), 'export const scoped = true;\n');
  writeFileSync(join(f.root, 'unrelated.txt'), 'Unrelated work.\n');
  f.git('add', 'scoped.mjs');
  const originalIndex = f.git('diff', '--cached');
  const beforeRejection = readFileSync(planPath, 'utf8');
  const hookPath = join(f.root, '.git', 'hooks', 'pre-commit');
  writeFileSync(hookPath, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const rejected = f.run('checkpoint', ['--commit']);
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /checkpoint commit rejected; plan restored/);
  assert.equal(readFileSync(planPath, 'utf8'), beforeRejection);
  assert.equal(f.git('diff', '--cached'), originalIndex);
  rmSync(hookPath);
  const rPass = f.run(
    'checkpoint',
    ['docs/plans/FO-Plan-Test.plan.md', '--commit'],
    [],
    { omitPlan: true },
  );
  assert.equal(rPass.status, 0, rPass.stderr);
  assert.match(rPass.stdout, /All criteria and steps in docs\/plans\/FO-Plan-Test\.plan\.md are now completed!/);
  const planAfterPass = readFileSync(planPath, 'utf8');
  assert.doesNotMatch(planAfterPass, /retryCount:/);
  assert.deepEqual(f.git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').split(/\r?\n/), [
    'docs/plans/FO-Plan-Test.plan.md',
    'scoped.mjs',
  ]);
  assert.equal(readFileSync(join(f.root, 'unrelated.txt'), 'utf8'), 'Unrelated work.\n');
});

test('run command executes outer-loop steps, self-heals on retry, invokes reviewer, and trips circuit breaker', (t) => {
  const f = fixture(
    t,
    'branch: feat/run-test\n',
    [],
    {
      agentic: { maxRetries: 2, verifyTier: 'test' },
      verify: { test: 'node verify.mjs' },
    },
  );
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  writeFileSync(
    join(f.root, 'verify.mjs'),
    `import { readFileSync } from 'node:fs';
const state = readFileSync('state.txt', 'utf8').trim();
if (state !== 'fixed') {
  console.error('STATE_ERR: expected fixed, got ' + state);
  process.exit(1);
}
console.log('VERIFY_OK');
`,
  );
  writeFileSync(join(f.root, 'state.txt'), 'broken\n');
  writeFileSync(
    join(f.root, 'runner.mjs'),
    `import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const stdinText = readFileSync(0, 'utf8');
const promptFile = process.env.ADW_PROMPT_FILE;
if (!promptFile || !existsSync(promptFile)) throw new Error('missing ADW_PROMPT_FILE');
const fileText = readFileSync(promptFile, 'utf8');
if (stdinText !== fileText) throw new Error('stdin mismatch with ADW_PROMPT_FILE');
appendFileSync('.git/prompt-paths.log', promptFile + '\\n');
const role = process.env.ADW_ROLE;
if (role === 'builder') {
  if (/## Last Verification Failure/.test(fileText)) {
    writeFileSync('state.txt', 'fixed\\n');
    execFileSync('git', ['add', 'state.txt']);
  }
} else if (role === 'reviewer') {
  execFileSync(process.execPath, [
    'scripts/ticket.mjs', 'review', process.env.ADW_PLAN,
    '--agent', 'Gemini', '--verdict', 'pass', '--summary', 'Supervisor auto-review pass',
  ], { stdio: 'inherit' });
}
`,
  );
  const planPath = join(f.root, 'docs/plans/FO-Plan-Run.plan.md');
  writeFileSync(
    planPath,
    `---\ntitle: Plan - Feature: Supervisor Loop\nstatus: in-progress\nbranch: feat/run-test\n---\n# Supervisor Loop\n\n## Summary\nOuter loop supervisor test\n\n## Acceptance criteria\n- [ ] Self-heals via failure context\n\n## Steps\n- [ ] Fix state file\n`,
  );
  f.git('add', '.');
  f.git('commit', '-m', 'initial');

  // Dry-run leaves disk untouched
  const dry = f.run('run', ['docs/plans/FO-Plan-Run.plan.md', '--dry-run'], [], { omitPlan: true });
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /=== Dry-Run Agentic Supervisor ===/);
  assert.equal(existsSync(join(f.root, '.git/prompt-paths.log')), false);

  // Full supervisor run: attempt 1 fails verify -> injects STATE_ERR -> attempt 2 fixes & commits -> item 2 completes -> reviewer stamps pass
  const res = f.run(
    'run',
    ['docs/plans/FO-Plan-Run.plan.md', '--cmd', 'node runner.mjs', '--commit'],
    [],
    { omitPlan: true },
  );
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /Run complete: docs\/plans\/FO-Plan-Run\.plan\.md finished/);
  const finalPlan = readFileSync(planPath, 'utf8');
  assert.doesNotMatch(finalPlan, /- \[ \]/);
  assert.match(finalPlan, /reviewVerdict: pass/);
  assert.equal(readFileSync(join(f.root, 'state.txt'), 'utf8').trim(), 'fixed');
  const loggedPromptPaths = readFileSync(join(f.root, '.git/prompt-paths.log'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  assert.equal(loggedPromptPaths.length, 4); // 2 attempts for step + 1 criterion + 1 reviewer
  for (const p of loggedPromptPaths) assert.equal(existsSync(p), false);

  // Circuit breaker trips cleanly when failing reaches maxRetries
  writeFileSync(join(f.root, 'state.txt'), 'broken\n');
  writeFileSync(
    planPath,
    `---\ntitle: Plan - Feature: Breaker\nstatus: in-progress\nbranch: feat/run-test\n---\n# Breaker\n\n## Acceptance criteria\n- [ ] Never passes\n\n## Steps\n- [ ] Step 1\n`,
  );
  const broken = f.run(
    'run',
    ['docs/plans/FO-Plan-Run.plan.md', '--cmd', 'node -e "0"'],
    [],
    { omitPlan: true },
  );
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /CIRCUIT BREAKER TRIPPED \(2\/2/);
  assert.match(readFileSync(planPath, 'utf8'), /retryCount: 2/);
});

test('run reopens a runner-ticked final step when verification fails', (t) => {
  const f = fixture(t, '', [], {
    agentic: { maxRetries: 2, verifyTier: 'test' },
    verify: { test: 'node verify.cjs' },
  });
  const pending = readFileSync(f.plan, 'utf8').replace('- [x] Implement', '- [ ] Implement');
  writeFileSync(f.plan, pending);
  writeFileSync(join(f.root, 'verify.cjs'), "process.exit(require('node:fs').existsSync('repaired') ? 0 : 1);");
  writeFileSync(join(f.root, 'runner.cjs'), `
const fs = require('node:fs');
const plan = process.env.ADW_PLAN;
const brief = fs.readFileSync(0, 'utf8');
let body = fs.readFileSync(plan, 'utf8');
if (process.env.ADWFIX_REORDER && !body.includes('- [ ] Other')) {
  body = body.replace('- [ ] Implement', '- [ ] Other\\n- [ ] Implement');
}
if (process.env.ADWFIX_REPAIR && brief.includes('Last Verification Failure')) fs.writeFileSync('repaired', '');
fs.writeFileSync(plan, body.replace('- [ ] Implement', '- [x] Implement'));
`);
  const args = ['--cmd', 'node runner.cjs', '--no-review'];
  const blocked = f.run('run', args);
  assert.notEqual(blocked.status, 0);
  assert.match(blocked.stderr, /CIRCUIT BREAKER TRIPPED \(2\/2/);
  assert.doesNotMatch(blocked.stdout, /Run complete/);
  assert.match(blocked.plan, /- \[ \] Implement/);
  assert.equal([...blocked.stdout.matchAll(/target \[1\]: Implement/g)].length, 2);

  writeFileSync(f.plan, pending);
  const repaired = f.run('run', args, [], { envOverrides: { ADWFIX_REPAIR: '1' } });
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.match(repaired.stdout, /Run complete/);
  assert.match(repaired.plan, /- \[x\] Implement/);
  assert.doesNotMatch(repaired.plan, /retryCount/);

  rmSync(join(f.root, 'repaired'));
  writeFileSync(f.plan, pending);
  const reordered = f.run('run', [...args, '--max-steps', '2'], [], {
    envOverrides: { ADWFIX_REPAIR: '1', ADWFIX_REORDER: '1' },
  });
  assert.match(reordered.stderr, /max-steps limit/);
  assert.equal([...reordered.stdout.matchAll(/target \[[12]\]: Implement/g)].length, 2);
  assert.match(reordered.plan, /- \[ \] Other\n- \[x\] Implement/);

  writeFileSync(f.plan, pending);
  writeFileSync(join(f.root, 'verify.cjs'), `
require('node:fs').appendFileSync('docs/plans/FO-Plan-Test.plan.md', '\\n## Notes\\nVerifier note\\n');
process.exit(1);
`);
  const changed = f.run('run', args);
  assert.notEqual(changed.status, 0);
  assert.match(changed.stderr, /verification changed the plan; the target was reopened/);
  assert.match(changed.plan, /- \[ \] Implement/);
  assert.match(changed.plan, /Verifier note/);
});

test('T2.7: lesson capture, ship --retro, recall --lessons, review --prompt, and step reviewer lessons', (t) => {
  const f = fixture(
    t,
    'ticket: local://FO:FO-Plan-Test\nreviewVerdict: pass\nreviewedBy: Other\n',
    [],
    { tracker: 'local', requireReview: false, verifyCommand: 'node -e "process.exit(0)"' },
  );
  // Close out plan so ship passes
  const planPath = join(f.root, 'docs/plans/FO-Plan-Test.plan.md');
  writeFileSync(
    planPath,
    readFileSync(planPath, 'utf8')
      .replace('## Summary', '## Summary\nGuard cache timeout.\n')
      .replace('- [ ] First criterion', '- [x] First criterion verified: test')
      .replace('- [ ] First step', '- [x] First step'),
  );

  // 1. Capture standalone lesson
  const l1 = f.run(
    'lesson',
    ['Always escape PowerShell && in scripts', '--tags', 'windows,cli', '--plan', 'docs/plans/FO-Plan-Test.plan.md'],
    [],
    { omitPlan: true },
  );
  assert.equal(l1.status, 0, l1.stderr);
  const lessonsContent = readFileSync(join(f.root, 'docs/lessons.md'), 'utf8');
  assert.match(lessonsContent, /windows, cli · docs\/plans\/FO-Plan-Test\.plan\.md \| Always escape PowerShell && in scripts/);

  // 2. ship --retro records the takeaway in the plan without changing the shared lessons file.
  const shipRes = f.run('ship', [
    '--pr',
    'https://github.com/example/repo/pull/99',
    '--retro',
    'Cache timeout tests need fake timers to avoid flake',
  ]);
  assert.equal(shipRes.status, 0, shipRes.stderr);
  assert.match(shipRes.plan, /Retrospective \(retro\): Cache timeout tests need fake timers/);
  assert.equal(readFileSync(join(f.root, 'docs/lessons.md'), 'utf8'), lessonsContent);
  assert.equal(f.run('lesson', ['Cache timeout tests need fake timers to avoid flake']).status, 0);

  // 3. recall searches docs/lessons.md and recall --lessons filters strictly
  const recallAll = f.run('recall', ['Cache'], [], { omitPlan: true });
  assert.equal(recallAll.status, 0, recallAll.stderr);
  assert.match(recallAll.stdout, /\[Lesson\] docs\/lessons\.md/);

  const recallLessonsOnly = f.run('recall', ['--lessons'], [], { omitPlan: true });
  assert.equal(recallLessonsOnly.status, 0, recallLessonsOnly.stderr);
  assert.match(recallLessonsOnly.stdout, /\[Lesson\] docs\/lessons\.md/);
  assert.doesNotMatch(recallLessonsOnly.stdout, /\[Plan\]/);

  // 4. review --prompt and step --role reviewer surface relevant lessons
  const promptRes = f.run('review', ['--prompt']);
  assert.equal(promptRes.status, 0, promptRes.stderr);
  assert.match(promptRes.stdout, /## Recent & Relevant Lessons/);
  assert.match(promptRes.stdout, /Cache timeout tests need fake timers/);
  assert.match(promptRes.stdout, /Start with the review packet/);
  assert.match(promptRes.stdout, /specific correctness concern unresolved.*relevant caller, test, symbol, or diff hunk read-only/i);
  assert.match(promptRes.stdout, /## Verdict Stamp Instructions\nFor pass or warn, a reviewer using the same client identity.*--reviewer-id/);
  assert.match(promptRes.stdout, /review "docs\/plans\/FO-Plan-Test\.plan\.md".*--reviewer-id <independent-session-id>.*--verdict <pass\|warn\|block>/);
  assert.match(promptRes.stdout, /pack "docs\/plans\/FO-Plan-Test\.plan\.md" --test/);

  const stepReviewer = f.run('step', ['--role', 'reviewer']);
  assert.equal(stepReviewer.status, 0, stepReviewer.stderr);
  assert.match(stepReviewer.stdout, /## Recent & Relevant Lessons/);
  assert.match(stepReviewer.stdout, /Cache timeout tests need fake timers/);
  assert.match(stepReviewer.stdout, /Start with the review packet/);
  assert.match(stepReviewer.stdout, /specific correctness concern unresolved.*relevant caller, test, symbol, or diff hunk read-only/i);
  assert.match(stepReviewer.stdout, /## Verdict Command\nFor pass or warn, a reviewer using the same client identity.*--reviewer-id/);
  assert.match(stepReviewer.stdout, /review "docs\/plans\/FO-Plan-Test\.plan\.md".*--reviewer-id <independent-session-id>.*--verdict <pass\|warn\|block>/);
  assert.match(stepReviewer.stdout, /pack "docs\/plans\/FO-Plan-Test\.plan\.md" --test/);

  const stepFixer = f.run('step', ['--role', 'fixer']);
  assert.equal(stepFixer.status, 0, stepFixer.stderr);
  assert.match(stepFixer.stdout, /finding addressed, the change made, and verification result and evidence.*independent reviewer for a fresh verdict/i);
  assert.match(stepFixer.stdout, /Do not stamp the review verdict yourself/);
  assert.doesNotMatch(stepFixer.stdout, /review .*--verdict pass/);
});

test('codex-audit reports, applies lean, and restores in an isolated Codex home', (t) => {
  const f = fixture(t);
  const home = join(f.root, 'home');
  const codexHome = join(f.root, 'codex');
  const configPath = join(codexHome, 'config.toml');
  const backupPath = configPath + '.bak';
  const core = [
    'github@openai-curated', 'notion@openai-curated',
    'vercel@openai-curated', 'codex-app-tools@openai-bundled',
  ];
  const extras = ['one', 'two', 'three', 'four'];
  const agents = '# Répertoire\n';
  for (const [dir, count] of [[join(codexHome, 'skills', '.system'), 16], [join(home, '.agents', 'skills'), 15]]) {
    for (let index = 0; index < count; index++) {
      const skill = join(dir, 'skill-' + index);
      mkdirSync(skill, { recursive: true });
      writeFileSync(join(skill, 'SKILL.md'), '# A skill\n');
    }
  }
  writeFileSync(join(codexHome, 'skills', 'README.md'), 'not a skill\n');
  writeFileSync(join(codexHome, 'AGENTS.md'), agents);
  mkdirSync(join(codexHome, 'skills', 'skill-0'), { recursive: true });
  writeFileSync(join(codexHome, 'skills', 'skill-0', 'SKILL.md'), '# Duplicate copy\n');
  const untouched = [
    '[mcp_servers."local.server"] # named server',
    'enabled = true',
    'args = [',
    '  "--quiet",',
    ']',
    '[mcp_servers."local.server".env]',
    'model = "not the default model"',
    '[mcp_servers]',
    "remote.url = 'https://example.invalid/mcp'",
    'remote.enabled = false',
  ];
  const original = [
    'model = "test-model" # default',
    "model_reasoning_effort = 'high'",
    'instructions = """',
    '[plugins."fake"]',
    'enabled = true',
    '"""',
    "empty_instructions = ''''''",
    '',
    ...core.flatMap((name) => ['[plugins."' + name + '"]', 'enabled = true']),
    ...extras.flatMap((name) => ["[ plugins . '" + name + "' ]", '  enabled  =  true # keep this']),
    '[plugins."implicit"]',
    '[plugins."already-disabled"]',
    'enabled = false',
    '[plugins]',
    '"extra.dotted".enabled = true',
    ...untouched,
  ].join('\r\n');
  writeFileSync(configPath, original);
  const run = (options) => f.run('codex-audit', options, [], {
    omitPlan: true,
    envOverrides: { HOME: home, USERPROFILE: home, CODEX_HOME: codexHome, ADW_GLOBAL: '1' },
  });

  const audit = run(['--json']);
  assert.equal(audit.status, 0, audit.stderr);
  assert.deepEqual(JSON.parse(audit.stdout), {
    model: 'test-model',
    model_reasoning_effort: 'high',
    enabledPluginCount: 10,
    enabledPlugins: [...core, ...extras, 'implicit', 'extra.dotted'],
    disabledPluginCount: 1,
    mcpServerCount: 1,
    mcpServers: ['local.server'],
    globalSkillCount: 32,
    duplicateSkills: ['skill-0'],
    removedDuplicateSkills: [],
    agentsMdBytes: Buffer.byteLength(agents),
    warnings: [
      'Turn-1 bloat: more than 8 enabled plugins.',
      'Turn-1 bloat: more than 30 global skills.',
    ],
  });
  const text = run([]);
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /Enabled plugins \(10\):.*github@openai-curated/);
  assert.match(text.stdout, /Duplicate skills: skill-0/);
  assert.equal(readFileSync(configPath, 'utf8'), original);
  assert.equal(existsSync(backupPath), false);

  const deduped = run(['--dedupe-skills', '--json']);
  assert.equal(deduped.status, 0, deduped.stderr);
  const dedupeReport = JSON.parse(deduped.stdout);
  assert.deepEqual(dedupeReport.duplicateSkills, ['skill-0']);
  assert.deepEqual(dedupeReport.removedDuplicateSkills, ['skill-0']);
  assert.equal(existsSync(join(codexHome, 'skills', 'skill-0')), false);
  assert.equal(existsSync(join(codexHome, 'skills', '.system', 'skill-0', 'SKILL.md')), true);

  const missingBackup = run(['--apply', '--profile', 'restore']);
  assert.equal(missingBackup.status, 1);
  assert.match(missingBackup.stderr, /backup config\.toml\.bak is missing/);
  assert.equal(readFileSync(configPath, 'utf8'), original);
  assert.equal(run(['--profile', 'lean']).status, 1);

  const leanArgs = ['--apply', '--profile', 'lean', '--json'];
  mkdirSync(backupPath);
  const invalidBackup = run(leanArgs);
  assert.equal(invalidBackup.status, 1);
  assert.match(invalidBackup.stderr, /config\.toml\.bak must be a regular file/);
  assert.equal(readFileSync(configPath, 'utf8'), original);
  rmSync(backupPath, { recursive: true });

  const lean = run(leanArgs);
  assert.equal(lean.status, 0, lean.stderr);
  const leanReport = JSON.parse(lean.stdout);
  assert.equal(leanReport.appliedProfile, 'lean');
  assert.deepEqual(leanReport.enabledPlugins, core);
  assert.equal(leanReport.disabledPluginCount, 7);
  const expected = original.replaceAll('  enabled  =  true # keep this', '  enabled  =  false # keep this')
    .replace('[plugins."implicit"]\r\n', '[plugins."implicit"]\r\nenabled = false\r\n')
    .replace('"extra.dotted".enabled = true', '"extra.dotted".enabled = false');
  assert.equal(readFileSync(configPath, 'utf8'), expected);
  assert.equal(readFileSync(backupPath, 'utf8'), original);
  assert.equal(run(leanArgs).status, 0);
  assert.equal(readFileSync(configPath, 'utf8'), expected);
  assert.equal(readFileSync(backupPath, 'utf8'), original);

  const restore = run(['--apply', '--profile', 'restore', '--json']);
  assert.equal(restore.status, 0, restore.stderr);
  assert.equal(JSON.parse(restore.stdout).appliedProfile, 'restore');
  assert.equal(readFileSync(configPath, 'utf8'), original);
  assert.equal(readFileSync(backupPath, 'utf8'), original);

  const inlineConfig = 'plugins = { extra = { enabled = true } }\n';
  writeFileSync(configPath, inlineConfig);
  const inlineAudit = run(['--json']);
  assert.equal(inlineAudit.status, 0, inlineAudit.stderr);
  assert.match(JSON.parse(inlineAudit.stdout).warnings[0], /could not read some plugins settings/);
  const inlineLean = run(leanArgs);
  assert.equal(inlineLean.status, 1);
  assert.match(inlineLean.stderr, /lean requires plugin sections or dotted enabled settings/);
  assert.equal(readFileSync(configPath, 'utf8'), inlineConfig);

  const defaultCodexHome = join(home, '.codex');
  mkdirSync(defaultCodexHome);
  writeFileSync(join(defaultCodexHome, 'config.toml'), 'model = "fallback-model"\n');
  for (const homeValue of [home, '']) {
    const fallback = f.run('codex-audit', ['--json'], [], {
      omitPlan: true,
      envOverrides: { HOME: homeValue, USERPROFILE: home, CODEX_HOME: '' },
    });
    assert.equal(fallback.status, 0, fallback.stderr);
    const report = JSON.parse(fallback.stdout);
    assert.equal(report.model, 'fallback-model');
    assert.equal(report.globalSkillCount, 15);
    assert.equal(report.agentsMdBytes, 0);
  }
});

test('route --client codex exposes the -m flag in JSON and text', (t) => {
  const f = fixture(t, '', [], { agentic: { modelProfiles: { codex: {
    models: { planner: 'gpt-6.3-astra', builder: 'gpt-6-luna', fixer: 'gpt-6-luna', reviewer: 'gpt-6.3-astra' },
    reasoning: { planner: 'medium', builder: 'medium', fixer: 'medium', reviewer: 'medium' },
    offload: { privacy: 'local', tasks: ['commit_msg', 'log_trim', 'classify'] },
  } } } });
  const args = ['--client', 'codex', '--role', 'planner'];
  const options = { omitPlan: true };
  const json = f.run('route', [...args, '--json'], [], options);
  assert.equal(json.status, 0, json.stderr);
  assert.equal(JSON.parse(json.stdout).cliModelFlag, '-m gpt-6.3-astra');
  const text = f.run('route', [...args, '--text'], [], options);
  assert.equal(text.status, 0, text.stderr);
  assert.equal(text.stdout.trim(), '-m gpt-6.3-astra');
});

test('role-to-model routing: config defaults, step/prime/review --prompt/run --dry-run, ADW_MODEL, and review --model', (t) => {
  const repoRoot = dirname(scripts);
  const expectedModels = {
    planner: 'gemini-4-neon-medium',
    builder: 'gemini-4-hydrogen-medium',
    fixer: 'gemini-4-hydrogen-medium',
    reviewer: 'gemini-4-neon-low',
  };
  const codex = {
    models: {
      planner: 'gpt-6.3-astra',
      builder: 'gpt-6-luna',
      fixer: 'gpt-6-luna',
      reviewer: 'gpt-6.3-astra',
    },
    reasoning: { planner: 'medium', builder: 'medium', fixer: 'medium', reviewer: 'medium' },
    offload: { privacy: 'local', tasks: ['commit_msg', 'log_trim', 'classify'] },
  };
  for (const relCfg of ['scripts/ticket.config.json', 'ticket.config.example.json']) {
    const fullCfg = join(repoRoot, relCfg);
    if (!existsSync(fullCfg)) continue;
    const cfg = JSON.parse(readFileSync(fullCfg, 'utf8'));
    assert.deepEqual(cfg.agentic?.models, expectedModels, `${relCfg} agentic.models`);
    if (relCfg === 'ticket.config.example.json' || cfg.prefix === 'ADW') {
      assert.deepEqual(cfg.agentic?.modelProfiles?.codex, codex, `${relCfg} Codex profile`);
    }
  }
  const manifest = JSON.parse(readFileSync(join(scripts, 'workflow-manifest.json'), 'utf8'));
  assert.deepEqual(manifest.starterConfig?.agentic?.models, expectedModels, 'starterConfig agentic.models');
  assert.deepEqual(manifest.starterConfig?.agentic?.modelProfiles?.codex, codex);

  // 1. Configured agentic.models surfaces across step, step --json, prime, review --prompt, run --dry-run
  const f = fixture(
    t,
    'ticket: local://FO:FO-Plan-Test\nagent: Gemini\n',
    [],
    {
      tracker: 'local',
      verify: { test: 'node -e "process.exit(0)"' },
      agentic: { maxRetries: 2, verifyTier: 'test', models: expectedModels, modelProfiles: { codex } },
    },
  );
  writeFileSync(
    join(f.root, 'docs/plans/FO-Plan-Test.plan.md'),
    [
      '---',
      'title: Plan - Feature: Role Routing',
      'ticket: local://FO:FO-Plan-Test',
      'status: in-progress',
      'agent: Gemini',
      '---',
      '# Role Routing',
      '',
      '## Summary',
      'Test role model routing.',
      '',
      '## Context',
      '- scripts/ticket.mjs',
      '',
      '## Open questions',
      'None',
      '',
      '## Acceptance criteria',
      '- [ ] AC1: Works',
      '',
      '## Steps',
      '- [ ] Step 1 (AC1)',
      '',
      '## Progress log',
    ].join('\n'),
  );
  f.git('init', '-b', 'feat/role-test');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  for (const [role, model] of Object.entries(codex.models)) {
    const res = f.run('route', ['--client', 'Codex', '--role', role]);
    assert.equal(res.status, 0, res.stderr);
    const { executionContext, ...routeBody } = JSON.parse(res.stdout);
    assert.deepEqual(routeBody, {
      client: 'codex',
      role,
      model,
      cliModelFlag: '-m ' + model,
      reasoning: codex.reasoning[role],
      offload: codex.offload,
    });
    assert.equal(executionContext.schema_version, 'adw-context/v1');
  }
  const dispatchFile = join(f.root, 'handoff.md');
  const handoff = 'Implement the scoped change.\n';
  writeFileSync(dispatchFile, handoff);
  const dispatched = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_01',
  ], undefined, { omitPlan: true });
  assert.equal(dispatched.status, 0, dispatched.stderr);
  const dispatch = JSON.parse(dispatched.stdout);
  assert.equal(dispatch.model, codex.models.builder);
  assert.equal(dispatch.reasoning, codex.reasoning.builder);
  assert.deepEqual(dispatch.nativeSpawnArgs, {
    task_name: 'builder_01',
    message: handoff,
    fork_turns: 'none',
    model: codex.models.builder,
    reasoning_effort: codex.reasoning.builder,
  });
  assert.deepEqual(dispatch.receipt, {
    requested: {
      role: 'builder', taskName: 'builder_01',
      model: codex.models.builder, reasoning: codex.reasoning.builder,
    },
    escalated: false,
    exceptionReason: null,
    handoffUtf8Bytes: Buffer.byteLength(handoff, 'utf8'),
    observed: {
      workerId: 'unverified', model: 'unverified', reasoning: 'unverified',
      firstInput: { tokens: 'unverified', source: 'unverified' },
    },
  });
  assert.equal(JSON.stringify(dispatch.receipt).includes(handoff), false);

  writeFileSync(dispatchFile, 'é'.repeat(2001));
  const oversized = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_02',
  ], undefined, { omitPlan: true });
  assert.notEqual(oversized.status, 0);
  assert.match(oversized.stderr, /4000/);
  assert.equal(oversized.stdout, '');
  const excepted = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_03',
    '--reason', 'User approved this larger handoff for a necessary specification.',
  ], undefined, { omitPlan: true });
  assert.equal(excepted.status, 0, excepted.stderr);
  assert.equal(JSON.parse(excepted.stdout).receipt.handoffUtf8Bytes, 4002);
  assert.equal(
    JSON.parse(excepted.stdout).receipt.exceptionReason,
    'User approved this larger handoff for a necessary specification.',
  );
  writeFileSync(dispatchFile, handoff);
  const noReasonForEscalation = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_04', '--escalate',
  ], undefined, { omitPlan: true });
  assert.notEqual(noReasonForEscalation.status, 0);
  assert.match(noReasonForEscalation.stderr, /requires --reason/);
  const escalated = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_05',
    '--escalate', '--reason', 'Routine route hit a documented blocker.',
  ], undefined, { omitPlan: true });
  assert.notEqual(escalated.status, 0);
  assert.match(escalated.stderr, /no escalation model configured/);
  const unsupportedDispatch = f.run('route', [
    '--client', 'antigravity', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_06',
  ], undefined, { omitPlan: true });
  assert.notEqual(unsupportedDispatch.status, 0);
  assert.match(unsupportedDispatch.stderr, /only supported with --client codex/);

  const missingFileValue = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file',
  ], undefined, { omitPlan: true });
  assert.notEqual(missingFileValue.status, 0);
  assert.match(missingFileValue.stderr, /--file requires a value/);
  const missingTaskName = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
  ], undefined, { omitPlan: true });
  assert.notEqual(missingTaskName.status, 0);
  assert.match(missingTaskName.stderr, /requires --task-name/);
  const invalidTaskName = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'Builder-07',
  ], undefined, { omitPlan: true });
  assert.notEqual(invalidTaskName.status, 0);
  assert.match(invalidTaskName.stderr, /lowercase letters, digits, and underscores/);
  const duplicateFile = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_08', '--file', dispatchFile,
  ], undefined, { omitPlan: true });
  assert.notEqual(duplicateFile.status, 0);
  assert.match(duplicateFile.stderr, /accepts --file only once/);
  const swallowedEscalation = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_09', '--reason', '--escalate',
  ], undefined, { omitPlan: true });
  assert.notEqual(swallowedEscalation.status, 0);
  assert.match(swallowedEscalation.stderr, /--reason requires a value/);

  writeFileSync(dispatchFile, Buffer.from([0xc3, 0x28]));
  const invalidUtf8 = f.run('route', [
    '--client', 'codex', '--role', 'builder', '--file', dispatchFile,
    '--task-name', 'builder_10',
  ], undefined, { omitPlan: true });
  assert.notEqual(invalidUtf8.status, 0);
  assert.match(invalidUtf8.stderr, /valid UTF-8/);
  rmSync(dispatchFile);

  const antigravity = f.run('route', ['--client', 'antigravity', '--role', 'planner']);
  assert.equal(antigravity.status, 0, antigravity.stderr);
  const { executionContext: agCtx, ...agBody } = JSON.parse(antigravity.stdout);
  assert.deepEqual(agBody, {
    client: 'antigravity',
    role: 'planner',
    model: expectedModels.planner,
  });
  assert.equal(agCtx.schema_version, 'adw-context/v1');
  const unknown = f.run('route', ['--client', 'unknown', '--role', 'planner']);
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.stderr, /no usable agentic\.modelProfiles entry/);

  for (const [role, model] of Object.entries(expectedModels)) {
    const res = f.run('step', ['--role', role]);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, new RegExp(`Model:\\s+${model}`));
    const jsonRes = f.run('step', ['--role', role, '--json']);
    assert.equal(jsonRes.status, 0, jsonRes.stderr);
    const parsed = JSON.parse(jsonRes.stdout);
    assert.equal(parsed.role, role);
    assert.equal(parsed.model, model);
  }
  const plannerRes = f.run('step', ['--role', 'planner']);
  assert.match(plannerRes.stdout, /# Planner Brief:/);
  assert.match(plannerRes.stdout, /## Planning Protocol/);

  const primeRes = f.run('prime');
  assert.equal(primeRes.status, 0, primeRes.stderr);
  assert.match(
    primeRes.stdout,
    /Models:\s+planner=gemini-4-neon-medium \| builder=gemini-4-hydrogen-medium \| reviewer=gemini-4-neon-low \| fixer=gemini-4-hydrogen-medium/,
  );

  const reviewPromptRes = f.run('review', ['--prompt']);
  assert.equal(reviewPromptRes.status, 0, reviewPromptRes.stderr);
  assert.match(reviewPromptRes.stdout, /Model:\s+gemini-4-neon-low/);

  const dryRunRes = f.run('run', ['--cmd', 'node -e ""', '--dry-run']);
  assert.equal(dryRunRes.status, 0, dryRunRes.stderr);
  assert.match(dryRunRes.stdout, /Models:\s+planner=gemini-4-neon-medium/);
  assert.match(dryRunRes.stdout, /Model:\s+gemini-4-hydrogen-medium/);
  const codexStep = f.run('step', ['--client', 'codex', '--role', 'builder', '--json']);
  assert.equal(codexStep.status, 0, codexStep.stderr);
  assert.equal(JSON.parse(codexStep.stdout).model, codex.models.builder);
  const codexReview = f.run('review', ['--client', 'codex', '--prompt']);
  assert.equal(codexReview.status, 0, codexReview.stderr);
  assert.ok(codexReview.stdout.includes(`Model: ${codex.models.reviewer}`));

  // 2. ADW_MODEL propagation in run for builder and reviewer
  const envLogDir = mkdtempSync(join(tmpdir(), 'adw-env-'));
  t.after(() => rmSync(envLogDir, { recursive: true, force: true }));
  const envLog = join(envLogDir, 'adw-env.jsonl');
  const runnerScript = join(f.root, 'runner.mjs');
  writeFileSync(
    runnerScript,
    `import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
appendFileSync(${JSON.stringify(envLog)}, JSON.stringify({ role: process.env.ADW_ROLE, model: process.env.ADW_MODEL }) + '\\n');
const planPath = process.env.ADW_PLAN;
if (process.env.ADW_ROLE === 'reviewer') {
  execFileSync(process.execPath, ['scripts/ticket.mjs', 'review', planPath, '--agent', 'Codex', '--model', process.env.ADW_MODEL || '', '--verdict', 'pass', '--summary', 'Runner verified']);
}
`,
  );
  // Ensure clean tree for review fingerprint
  f.git('add', 'runner.mjs');
  f.git('commit', '-m', 'add runner');
  const runRes = f.run('run', ['--cmd', `node ${JSON.stringify(runnerScript)}`]);
  assert.equal(runRes.status, 0, `${runRes.stdout}\n${runRes.stderr}`);
  const envEntries = readFileSync(envLog, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));
  assert.deepEqual(
    envEntries.filter((e) => e.role === 'builder').map((e) => e.model),
    ['gemini-4-hydrogen-medium', 'gemini-4-hydrogen-medium'],
  );
  assert.deepEqual(
    envEntries.filter((e) => e.role === 'reviewer').map((e) => e.model),
    ['gemini-4-neon-low'],
  );

  // 3. review --model records reviewModel and progress log tag, and omitting --model stays backward-compatible
  const planAfterRun = readFileSync(join(f.root, 'docs/plans/FO-Plan-Test.plan.md'), 'utf8');
  assert.match(planAfterRun, /reviewModel: gemini-4-neon-low/);
  assert.match(planAfterRun, /\(review: pass\): Runner verified \(model: gemini-4-neon-low\)/);

  const plainRev = f.run('review', [
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'No model flag',
  ]);
  assert.equal(plainRev.status, 0, plainRev.stderr);
  assert.doesNotMatch(plainRev.plan, /reviewModel:/);
  assert.match(plainRev.plan, /\(review: pass\): No model flag$/m);

  // 4. Omitting agentic.models omits Model/Models lines cleanly
  const fNoModels = fixture(
    t,
    'ticket: local://FO:FO-Plan-Test\nagent: Gemini\n',
    [],
    { tracker: 'local', verify: { test: 'node -e "process.exit(0)"' } },
  );
  fNoModels.git('init', '-b', 'feat/no-models');
  fNoModels.git('config', 'user.name', 'Test');
  fNoModels.git('config', 'user.email', 'test@example.invalid');
  fNoModels.git('add', '.');
  fNoModels.git('commit', '-m', 'init');

  for (const role of ['planner', 'builder', 'reviewer', 'fixer']) {
    const res = fNoModels.run('step', ['--role', role]);
    assert.equal(res.status, 0, res.stderr);
    assert.doesNotMatch(res.stdout, /^Model:/m);
    const jRes = fNoModels.run('step', ['--role', role, '--json']);
    assert.equal(jRes.status, 0, jRes.stderr);
    assert.equal('model' in JSON.parse(jRes.stdout), false);
  }
  const primeNoModels = fNoModels.run('prime');
  assert.equal(primeNoModels.status, 0, primeNoModels.stderr);
  assert.doesNotMatch(primeNoModels.stdout, /^Models:/m);
  const revPromptNoModels = fNoModels.run('review', ['--prompt']);
  assert.equal(revPromptNoModels.status, 0, revPromptNoModels.stderr);
  assert.doesNotMatch(revPromptNoModels.stdout, /^Model:/m);
  const dryRunNoModels = fNoModels.run('run', ['--cmd', 'node -e ""', '--dry-run']);
  assert.equal(dryRunNoModels.status, 0, dryRunNoModels.stderr);
  assert.doesNotMatch(dryRunNoModels.stdout, /^Models:/m);
  assert.doesNotMatch(dryRunNoModels.stdout, /^Model:/m);
});

test('K1: lean AGENTS.md budget, progressive agentic-workflow refs, batch tick, verify --quiet, pack --compact, and doctor/stats --compact', async (t) => {
  // 1. renderDevProcessSection stays under 2000 chars and agentic-workflow SKILL.md < 2500 chars
  const { patchAgentsMd, renderDevProcessSection } = await import('../sync.mjs');
  const rootDir = dirname(scripts);
  const { prefix, noPlan } = JSON.parse(readFileSync(join(scripts, 'ticket.config.json'), 'utf8'));
  const sectionConfig = { prefix, ...noPlan };
  const renderedModes = [
    renderDevProcessSection(sectionConfig),
    renderDevProcessSection({ ...sectionConfig, universal: true }),
  ];
  for (const rendered of renderedModes) {
    assert.ok(rendered.length < 2000, `Expected <2000 chars, got ${rendered.length}`);
    assert.match(rendered, /^HARD STOPS: NEVER edit code on protectedBranches or without an active plan; NEVER hand-edit \.plan\.md checkboxes; NEVER self-review\./m);
    assert.match(rendered, /grill-me.*grill-me-list.*continue/);
    assert.match(rendered, /Before requesting plan approval on every new project/);
    assert.match(rendered, /Offer again at consequential decisions and name the decision/);
  }
  const agents = readFileSync(join(rootDir, 'AGENTS.md'), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  assert.equal(patchAgentsMd(agents, basename(rootDir), sectionConfig).trimEnd(), agents);
  const agenticSkill = readFileSync(join(rootDir, '.agents/skills/agentic-workflow/SKILL.md'), 'utf8');
  assert.ok(agenticSkill.length < 2500, `Expected router <2500 chars, got ${agenticSkill.length}`);
  for (const ref of ['level-a.md', 'level-b.md', 'level-c.md']) {
    assert.ok(existsSync(join(rootDir, '.agents/skills/agentic-workflow/references', ref)));
    assert.ok(existsSync(join(rootDir, '.claude/skills/agentic-workflow/references', ref)));
  }

  // 2. Batch tick (1,2 and --all-steps)
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    requireReview: false,
    verify: {
      fast: 'node -e "console.log(\'noisy-pass-output\')"',
      fail: 'node -e "console.error(\'boom-tail\'); process.exit(1)"',
    },
  });
  writeFileSync(
    f.plan,
    [
      '---',
      'title: Plan - Feature: Batch Tick',
      'ticket: local://FO:FO-Plan-Test',
      'status: in-progress',
      '---',
      '# Batch Tick',
      '',
      '## Summary',
      'Test batch tick.',
      '',
      '## Acceptance criteria',
      '- [ ] AC1: First',
      '- [ ] AC2: Second',
      '',
      '## Steps',
      '- [ ] Step A',
      '- [ ] Step B',
      '',
    ].join('\n'),
  );
  const batchCriteria = f.run('tick', ['1,2', '--verified', 'batch test ok']);
  assert.equal(batchCriteria.status, 0, batchCriteria.stderr);
  assert.match(batchCriteria.stdout, /Ticked 2 item\(s\).*\[1, 2\]/);

  const batchSteps = f.run('tick', ['--all-steps']);
  assert.equal(batchSteps.status, 0, batchSteps.stderr);
  assert.match(batchSteps.stdout, /Ticked 2 item\(s\)/);
  assert.match(batchSteps.stdout, /All criteria and steps in the plan are now completed!/);

  // 3. verify --quiet suppresses noisy stdout on pass and prints tail on fail
  const vQuietPass = f.run('verify', ['--tier', 'fast', '--quiet'], [], { omitPlan: true });
  assert.equal(vQuietPass.status, 0, vQuietPass.stderr);
  assert.match(vQuietPass.stdout, /✓ Verification \(fast\) passed/);
  assert.doesNotMatch(vQuietPass.stdout, /noisy-pass-output/);

  const vQuietFail = f.run('verify', ['--tier', 'fail', '--quiet'], [], { omitPlan: true });
  assert.notEqual(vQuietFail.status, 0);
  assert.match(vQuietFail.stderr, /boom-tail/);

  // 4. pack --compact truncates large files tightly (40/150)
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');
  const bigLines = Array.from({ length: 80 }, (_, i) => `export const v${i} = ${i};`).join('\n');
  writeFileSync(join(f.root, 'big.js'), `${bigLines}\n`);
  f.git('add', 'big.js');
  const packCompact = f.run('pack', ['--compact']);
  assert.equal(packCompact.status, 0, packCompact.stderr);
  assert.match(packCompact.stdout, /truncated/);

  // 5. doctor --compact & stats --compact
  const docCompact = f.run('doctor', ['--compact'], [], { omitPlan: true });
  assert.equal(docCompact.status, 0, docCompact.stderr);
  assert.match(docCompact.stdout, /Repo\s+Branch\s+Sync\s+Inv\s+Status/);

  const statsCompact = f.run('stats', ['--compact'], [], { omitPlan: true });
  assert.equal(statsCompact.status, 0, statsCompact.stderr);
  assert.match(statsCompact.stdout, /Repo\s+Plans\s+Cycle\(med\)\s+Pass%\s+Escaped/);
});

test('Milestone 5.1: computeWasteTelemetry reports roadmapLines, staleInProgressPlans, and reviewBlockRatePct', async (t) => {
  const { computeWasteTelemetry } = await import('../lib/commands/stats.mjs');
  const tmpDir = mkdtempSync(join(tmpdir(), 'adw-waste-'));
  t.after(() => rmSync(tmpDir, { recursive: true, force: true }));
  mkdirSync(join(tmpDir, 'docs'), { recursive: true });
  writeFileSync(join(tmpDir, 'docs', 'ROADMAP.md'), 'line\n'.repeat(160), 'utf8');

  const w = computeWasteTelemetry(
    {
      byStatus: { 'in-progress': 12 },
      reviews: { blockRate: 25.3 },
      escapedDefects: [{ id: 1 }, { id: 2 }],
    },
    tmpDir,
  );
  assert.equal(w.roadmapLines, 161);
  assert.equal(w.roadmapNeedsCompact, true);
  assert.equal(w.staleInProgressPlans, 12);
  assert.equal(w.reviewBlockRatePct, 25.3);
  assert.equal(w.escapedDefects, 2);
});

test('Milestone 5.2: hygiene.mjs artifactPatterns and isArtifact match disallowed patterns', async () => {
  const { artifactPatterns, isArtifact } = await import('../lib/hygiene.mjs');
  const patterns = artifactPatterns({ hygiene: { disallowedPatterns: ['*.log'] } });
  assert.equal(isArtifact('coverage/lcov.info', patterns), true);
  assert.equal(isArtifact('debug.log', patterns), true);
  assert.equal(isArtifact('scripts/ticket.mjs', patterns), false);
});

test('repo-health and adw-health are registered, mirrored, and wired into era-architect and recursive-improve', async () => {
  const { SLASH_COMMANDS } = await import('../lib/command-registry.mjs');
  const root = dirname(scripts);
  const entry = SLASH_COMMANDS.find((cmd) => cmd.name === 'adw-health');
  assert.ok(entry, 'Expected adw-health in SLASH_COMMANDS');
  assert.match(entry.instruction, /repo-health/);

  for (const rel of ['repo-health/SKILL.md', 'adw-health/SKILL.md', 'era-architect/SKILL.md', 'recursive-improve/SKILL.md']) {
    const a = readFileSync(join(root, '.agents/skills', rel));
    const c = readFileSync(join(root, '.claude/skills', rel));
    assert.deepEqual(a, c, `${rel} must be byte-identical across .agents and .claude`);
  }

  const healthSkill = readFileSync(join(root, '.agents/skills/repo-health/SKILL.md'), 'utf8');
  for (const term of ['RED', 'YELLOW', 'GREEN', 'No-New-Surface-Area', '--adversarial', '--save', 'Scope: full-repo', 'Working Tree:']) {
    assert.ok(healthSkill.includes(term), `repo-health missing ${term}`);
  }

  const eraSkill = readFileSync(join(root, '.agents/skills/era-architect/SKILL.md'), 'utf8');
  for (const term of ['repo-health', 'RED', 'YELLOW', 'GREEN', 'Hard-stop', 'Scope: full-repo', 'Working Tree: clean', 'clean']) {
    assert.ok(eraSkill.includes(term), `era-architect missing ${term}`);
  }
  assert.match(eraSkill, /≤7 days/);
  assert.match(eraSkill, /^- \*\*`RED`.*skip external feature research/im);
  assert.match(eraSkill, /^- \*\*`YELLOW`.*GREEN.*re-audit exit gate/im);

  const improveSkill = readFileSync(join(root, '.agents/skills/recursive-improve/SKILL.md'), 'utf8');
  assert.match(improveSkill, /Stabilize-First Priority Rule/i);
  assert.match(improveSkill, /repo-health/);
  assert.match(improveSkill, /auto-selected in `loop` mode/i);
  assert.match(improveSkill, /`P0`\/`P1`/);
});

test('stabilization regressions: ticket-done workflow expression, .adw ignore/exclude, and global slash-command linking', async (t) => {
  const { SLASH_COMMANDS } = await import('../lib/command-registry.mjs');
  const root = dirname(scripts);
  const isCanonicalRepo = existsSync(join(root, 'scripts/install-global.mjs'));

  // AC2 (portable): review-ship.mjs excludes untracked .adw/ even without .gitignore.
  const f = fixture(t, '# Demo\n\n- [x] AC1: ok verified: manual\n', [], { allowSelfReview: true, requireReviewProvenance: false });
  execFileSync('git', ['init', '-b', 'main'], { cwd: f.root, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: f.root, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.invalid'], { cwd: f.root, stdio: 'ignore' });
  execFileSync('git', ['add', '.'], { cwd: f.root, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: f.root, stdio: 'ignore' });
  execFileSync('git', ['checkout', '-b', 'feat/adw-ignore'], { cwd: f.root, stdio: 'ignore' });
  mkdirSync(join(f.root, '.adw'), { recursive: true });
  writeFileSync(join(f.root, '.adw/adw-refresh-state.json'), '{"ok":true}\n', 'utf8');
  const rev = spawnSync(
    process.execPath,
    [join(scripts, 'ticket.mjs'), 'review', 'docs/plans/FO-Plan-Test.plan.md', '--agent', 'Codex', '--reviewer-id', 'test-reviewer-1', '--verdict', 'pass', '--summary', 'allows untracked .adw'],
    { cwd: f.root, encoding: 'utf8' },
  );
  assert.equal(rev.status, 0, rev.stderr || rev.stdout);
  assert.doesNotMatch(`${rev.stdout}\n${rev.stderr}`, /review omits untracked files/);

  // Canonical-only checks (files not distributed in downstream bundles).
  if (!isCanonicalRepo) return;

  // AC1: ticket-done.yml uses pull_request (not pull_request_target) and no bare `inputs.`.
  const ticketDone = readFileSync(join(root, '.github/workflows/ticket-done.yml'), 'utf8');
  assert.match(ticketDone, /^\s*pull_request:/m);
  assert.doesNotMatch(ticketDone, /pull_request_target:/);
  assert.match(ticketDone, /github\.event\.inputs\.pr\s*\|\|\s*github\.event\.pull_request\.number/);
  assert.doesNotMatch(ticketDone, /\$\{\{\s*inputs\./);

  // AC2: canonical .gitignore ignores .adw/.
  const gitignore = readFileSync(join(root, '.gitignore'), 'utf8');
  assert.match(gitignore, /^\.adw\/$/m);

  // AC3: install-global.mjs links every SLASH_COMMANDS entry in an isolated home, preserves unmanaged dirs, and sync.mjs preserves extra user files.
  const fakeHome = mkdtempSync(join(tmpdir(), 'adw-home-'));
  t.after(() => rmSync(fakeHome, { recursive: true, force: true }));
  const isolatedEnv = { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, ADW_SKIP_NPM: '1' };
  const unmanagedFile = join(fakeHome, '.claude/skills/adw-help/custom.txt');
  mkdirSync(dirname(unmanagedFile), { recursive: true });
  writeFileSync(unmanagedFile, 'keep me\n', 'utf8');
  const firstInstall = spawnSync(process.execPath, [join(scripts, 'install-global.mjs')], { cwd: root, encoding: 'utf8', env: isolatedEnv });
  assert.notEqual(firstInstall.status, 0, 'incomplete install with unmanaged conflict must exit nonzero');
  assert.match(`${firstInstall.stdout}\n${firstInstall.stderr}`, /\[SKIP\].*adw-help.*not a managed link/);
  assert.equal(readFileSync(unmanagedFile, 'utf8'), 'keep me\n');
  rmSync(dirname(unmanagedFile), { recursive: true, force: true });

  const installOk = spawnSync(process.execPath, [join(scripts, 'install-global.mjs')], { cwd: root, encoding: 'utf8', env: isolatedEnv });
  assert.equal(installOk.status, 0, installOk.stderr || installOk.stdout);
  const checkOk = spawnSync(process.execPath, [join(scripts, 'install-global.mjs'), '--check'], { cwd: root, encoding: 'utf8', env: isolatedEnv });
  assert.equal(checkOk.status, 0, checkOk.stderr || checkOk.stdout);
  for (const cmd of SLASH_COMMANDS) {
    assert.match(checkOk.stdout, new RegExp(`\\[OK\\].*\\\\${cmd.name}|\\[OK\\].*/${cmd.name}`));
  }
  const uninstallOk = spawnSync(process.execPath, [join(scripts, 'install-global.mjs'), '--uninstall'], { cwd: root, encoding: 'utf8', env: isolatedEnv });
  assert.equal(uninstallOk.status, 0, uninstallOk.stderr || uninstallOk.stdout);
  assert.equal(existsSync(join(fakeHome, '.claude/skills/adw-health')), false);

  // Every SLASH_COMMANDS wrapper must be registered in workflow-manifest.json for both skill trees.
  const manifest = JSON.parse(readFileSync(join(scripts, 'workflow-manifest.json'), 'utf8'));
  for (const cmd of SLASH_COMMANDS) {
    assert.ok(manifest.copy.includes(`.agents/skills/${cmd.name}/SKILL.md`), `manifest missing .agents/skills/${cmd.name}/SKILL.md`);
    assert.ok(manifest.copy.includes(`.claude/skills/${cmd.name}/SKILL.md`), `manifest missing .claude/skills/${cmd.name}/SKILL.md`);
  }

  const syncRoot = mkdtempSync(join(tmpdir(), 'adw-sync-preserve-'));
  t.after(() => rmSync(syncRoot, { recursive: true, force: true }));
  mkdirSync(join(syncRoot, 'scripts'), { recursive: true });
  writeFileSync(join(syncRoot, 'scripts/ticket.config.json'), JSON.stringify({ prefix: 'TST', tracker: 'local' }), 'utf8');
  const customContent = '# Custom user skill\n';
  for (const cmd of SLASH_COMMANDS) {
    const dir = join(syncRoot, '.agents/skills', cmd.name);
    mkdirSync(dir, { recursive: true });
    if (cmd.name === 'adw-loop') {
      // (b) modified wrapper should be preserved
      writeFileSync(join(dir, 'SKILL.md'), customContent, 'utf8');
    } else if (cmd.name === 'adw-era') {
      // (c) canonical SKILL.md with extra user file should be preserved
      writeFileSync(join(dir, 'SKILL.md'), readFileSync(join(root, '.agents/skills', cmd.name, 'SKILL.md')));
      writeFileSync(join(dir, 'notes.md'), 'user notes\n', 'utf8');
    } else {
      // (a) canonical-only wrapper should be removed
      writeFileSync(join(dir, 'SKILL.md'), readFileSync(join(root, '.agents/skills', cmd.name, 'SKILL.md')));
    }
  }
  // (d) symlinked ancestor (.claude/skills -> external dir) must never delete external matching wrappers.
  const externalSkills = mkdtempSync(join(tmpdir(), 'adw-external-skills-'));
  t.after(() => rmSync(externalSkills, { recursive: true, force: true }));
  mkdirSync(join(externalSkills, 'adw-health'), { recursive: true });
  mkdirSync(join(externalSkills, 'dev-workflow'), { recursive: true });
  writeFileSync(join(externalSkills, 'adw-health/SKILL.md'), readFileSync(join(root, '.claude/skills/adw-health/SKILL.md')));
  writeFileSync(join(externalSkills, 'dev-workflow/SKILL.md'), readFileSync(join(root, '.claude/skills/dev-workflow/SKILL.md')));
  mkdirSync(join(syncRoot, '.claude'), { recursive: true });
  symlinkSync(externalSkills, join(syncRoot, '.claude/skills'), process.platform === 'win32' ? 'junction' : 'dir');
  const syncRun = spawnSync(process.execPath, [join(scripts, 'sync.mjs'), syncRoot, '--universal'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(syncRun.status, 0, syncRun.stderr || syncRun.stdout);
  for (const cmd of SLASH_COMMANDS) {
    if (cmd.name === 'adw-loop') {
      assert.equal(readFileSync(join(syncRoot, '.agents/skills/adw-loop/SKILL.md'), 'utf8'), customContent);
    } else if (cmd.name === 'adw-era') {
      assert.equal(readFileSync(join(syncRoot, '.agents/skills/adw-era/notes.md'), 'utf8'), 'user notes\n');
    } else {
      assert.equal(existsSync(join(syncRoot, '.agents/skills', cmd.name)), false, `expected ${cmd.name} to be cleaned up`);
    }
  }
  assert.equal(existsSync(join(externalSkills, 'adw-health/SKILL.md')), true, 'symlinked ancestor must not allow deleting external skill');
  assert.equal(existsSync(join(externalSkills, 'dev-workflow/SKILL.md')), true, 'symlinked ancestor must not allow deleting external core skill');

  // Standalone bootstrap: sync.mjs copied alone (like install.sh / install.ps1) must run cleanly offline and clean slash wrappers in --universal mode.
  const standaloneDir = mkdtempSync(join(tmpdir(), 'adw-sync-standalone-'));
  const standaloneTarget = mkdtempSync(join(tmpdir(), 'adw-sync-target-'));
  t.after(() => {
    rmSync(standaloneDir, { recursive: true, force: true });
    rmSync(standaloneTarget, { recursive: true, force: true });
  });
  copyFileSync(join(scripts, 'sync.mjs'), join(standaloneDir, 'sync.mjs'));
  mkdirSync(join(standaloneTarget, 'scripts'), { recursive: true });
  mkdirSync(join(standaloneTarget, '.agents/skills/adw-health'), { recursive: true });
  writeFileSync(join(standaloneTarget, '.agents/skills/adw-health/SKILL.md'), readFileSync(join(root, '.agents/skills/adw-health/SKILL.md')));
  writeFileSync(join(standaloneTarget, 'scripts/ticket.config.json'), JSON.stringify({ prefix: 'STD', tracker: 'local' }), 'utf8');
  const standaloneRun = spawnSync(process.execPath, [join(standaloneDir, 'sync.mjs'), standaloneTarget, '--remote', '--universal'], {
    cwd: standaloneDir,
    encoding: 'utf8',
    env: { ...process.env, ADW_TEST_SYNC_SOURCE: root },
  });
  assert.equal(standaloneRun.status, 0, standaloneRun.stderr || standaloneRun.stdout);
  assert.doesNotMatch(`${standaloneRun.stdout}\n${standaloneRun.stderr}`, /ERR_MODULE_NOT_FOUND/);
  assert.equal(existsSync(join(standaloneTarget, '.agents/skills/adw-health')), false, 'standalone --remote --universal must clean canonical slash wrappers');
});

test('roadmap lint accepts canonical v2 and maintenance state', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-lint-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const valid = `## Current Status\n- **Latest shipped:** 1.0.0\n## Active Milestone\n### 1.1.0 — Active\n- **Status:** In Progress\n- **Goal:** Goal\n- **Done when:** Done\n- [ ] Plan — \`docs/plans/Next.plan.md\`\n## Upcoming Milestones\n### 1.2.0 — Next\n- **Status:** Planned\n## Recently Shipped\n### 1.0.0 — Shipped\n- **Status:** Shipped\n## Backlog (Unassigned)\n`;
  assert.equal(lintRoadmap({ root, roadmapText: valid }).ok, true);
  assert.equal(lintRoadmap({ root, roadmapText: valid.replace('### 1.1.0 — Active', '- None currently active.').replace('- **Goal:** Goal\n- **Done when:** Done\n', '').replace('- [ ] Plan — `docs/plans/Next.plan.md`\n', '') }).ok, true);
});

test('roadmap lint hard errors competing roots, duplicate IDs, and invalid status', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-lint-hard-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const valid = `## Current Status\n- **Latest shipped:** 1.0.0\n## Active Milestone\n### 1.1.0 — Active\n- **Status:** In Progress\n- **Goal:** Goal\n- **Done when:** Done\n## Upcoming Milestones\n### 1.1.0 — Duplicate\n- **Status:** Planned\n## Recently Shipped\n### M32 — Old\n- **Status:** Shipped\n## Backlog (Unassigned)\n`;
  assert.ok(lintRoadmap({ root, roadmapText: valid }).errors.some((e) => /Duplicate milestone ID/.test(e)));
  assert.ok(lintRoadmap({ root, roadmapText: valid.replace('In Progress', 'Active') }).errors.some((e) => /Invalid or missing status/.test(e)));
  writeFileSync(join(root, 'ROADMAP.md'), 'competing', 'utf8');
  assert.ok(lintRoadmap({ root, roadmapText: valid }).errors.some((e) => /Competing root/.test(e)));
});

test('roadmap lint warns by default and errors in strict mode for structure, plan links, and line budget', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-lint-mode-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const malformed = `## Active Milestone\n### 1.1.0 — Active\n- **Status:** In Progress\n- **Goal:** Goal\n- **Done when:** Done\n- [ ] unlinked work\n` + '\n'.repeat(150);
  const normal = lintRoadmap({ root, roadmapText: malformed });
  assert.equal(normal.errors.length, 0);
  assert.ok(normal.warnings.length >= 3);
  const strict = lintRoadmap({ root, roadmapText: malformed, strict: true });
  assert.ok(strict.errors.length >= 4);
  assert.ok(lintRoadmap({ root, roadmapText: malformed, config: { roadmap: { lint: 'strict' } } }).errors.some((e) => /unchecked active deliverable/i.test(e)));
});

test('roadmap lint checks version config and compactRoadmap recognizes semantic IDs', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-lint-version-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const roadmapText = `## Current Status\n- **Latest shipped:** 1.0.0\n## Active Milestone\n### 1.1.0 — Active\n- **Status:** In Progress\n- **Goal:** Goal\n- **Done when:** Done\n## Upcoming Milestones\n### M32 — Next\n- **Status:** Planned\n## Recently Shipped\n### 1.0.0 — Shipped\n- **Status:** Shipped\n## Backlog (Unassigned)\n`;
  const aligned = lintRoadmap({ root, roadmapText, config: { versioning: { enabled: true, currentVersion: '1.0.0', activeTrain: '1.1.0' } } });
  assert.equal(aligned.errors.length, 0);
  assert.ok(lintRoadmap({ root, roadmapText, config: { versioning: { enabled: true, currentVersion: '9.0.0', activeTrain: '9.1.0' } } }).warnings.length >= 2);
  const roadmapPath = join(root, 'docs/ROADMAP.md');
  const archivePath = join(root, 'docs/archive/ROADMAP-ARCHIVE.md');
  mkdirSync(join(root, 'docs'), { recursive: true });
  writeFileSync(roadmapPath, `## Recently Shipped\n### 5.1.0 — Title\n- **Status:** Shipped\n### M32 — Title\n- **Status:** Shipped\n### 1.0.0 — Old\n- **Status:** Shipped\n`, 'utf8');
  assert.equal(compactRoadmap({ roadmapPath, archivePath, maxLines: 1, keepShipped: 2 }).archivedCount, 1);
  assert.match(readFileSync(archivePath, 'utf8'), /### 1\.0\.0 — Old/);
  assert.match(readFileSync(roadmapPath, 'utf8'), /### 5\.1\.0 — Title/);
  assert.match(readFileSync(roadmapPath, 'utf8'), /### M32 — Title/);
});

test('roadmap lint CLI supports JSON and strict flags', (t) => {
  const f = fixture(t, '', [], { roadmap: { lint: 'strict' } });
  const roadmap = `## Current Status\n- **Latest shipped:** 1.0.0\n## Active Milestone\n### 1.1.0 — Active\n- **Status:** In Progress\n- **Goal:** Goal\n- **Done when:** Done\n## Upcoming Milestones\n### 1.2.0 — Next\n- **Status:** Planned\n## Recently Shipped\n### 1.0.0 — Old\n- **Status:** Shipped\n## Backlog (Unassigned)\n`;
  writeFileSync(join(f.root, 'docs/ROADMAP.md'), roadmap, 'utf8');
  const result = f.run('roadmap', ['lint', '--strict', '--json'], [], { omitPlan: true });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).ok, true);
});

test('universal ticket CLI resolves a configured repository from cwd without ADW_GLOBAL', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'ticket-cwd-root-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'scripts'), { recursive: true });
  execFileSync('git', ['init', '-b', 'main'], { cwd: root, stdio: 'ignore' });
  const targetConfig = JSON.parse(readFileSync(join(scripts, 'ticket.config.json'), 'utf8'));
  targetConfig.versioning.roadmapPath = 'docs/TARGET-ROADMAP.md';
  writeFileSync(join(root, 'scripts/ticket.config.json'), JSON.stringify(targetConfig), 'utf8');
  const result = spawnSync(process.execPath, [join(scripts, 'ticket.mjs'), 'roadmap', 'lint', '--json'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, ADW_GLOBAL: '', ADW_REPO_ROOT: '' },
  });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stdout).roadmapPath, 'docs/TARGET-ROADMAP.md');
});

test('roadmap sync and strict plan checks honor configured paths and fail closed only when configured', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-path-config-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const custom = join(root, 'docs/CUSTOM.md');
  writeFileSync(custom, [
    '## Active Milestone', '### 1.1.0 — Active', '- **Status:** In Progress', '- **Goal:** Goal', '- **Done when:** Done',
    '- [ ] Work — `docs/plans/Work.plan.md`',
  ].join('\n'), 'utf8');
  const config = { versioning: { roadmapPath: 'docs/CUSTOM.md' }, roadmap: { lint: 'strict' } };
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Work.plan.md', 'Feature', { config }).ok, false);
  syncRoadmapPlan(root, 'docs/plans/Work.plan.md', 'Work', 'done', config);
  assert.match(readFileSync(custom, 'utf8'), /- \[x\] Work/);
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Work.plan.md', 'Feature', { config }).ok, true);
  writeFileSync(join(root, 'ROADMAP.md'), 'root competitor', 'utf8');
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Work.plan.md', 'Feature', { config: { roadmap: { lint: 'strict' } } }).ok, false);
  const absentRoot = mkdtempSync(join(tmpdir(), 'roadmap-absent-default-'));
  t.after(() => rmSync(absentRoot, { recursive: true, force: true }));
  assert.equal(checkRoadmapPlanSynced(absentRoot, 'docs/plans/Work.plan.md', 'Feature', { config: { roadmap: { lint: 'strict' } } }).ok, true);
  assert.equal(checkRoadmapPlanSynced(absentRoot, 'docs/plans/Work.plan.md', 'Feature', { config: { roadmap: { lint: 'strict' } }, roadmapText: '## Current Status\n', roadmapPresent: true }).ok, false);
});

test('generateSlashSkills produces enriched mirrored adw-loop playbook', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'slash-loop-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  generateSlashSkills({ rootDir: root });
  const agentSkill = readFileSync(join(root, '.agents/skills/adw-loop/SKILL.md'), 'utf8');
  const claudeSkill = readFileSync(join(root, '.claude/skills/adw-loop/SKILL.md'), 'utf8');
  assert.equal(agentSkill, claudeSkill);
  for (const needle of ['$ARGUMENTS', '--until', 'agentic.runnerCmd', '.git/adw-loop-ledger.jsonl', 'recursive-improve', '--admin']) {
    assert.ok(agentSkill.includes(needle), `expected adw-loop SKILL.md to include "${needle}"`);
  }
});

test('ticket.mjs run without runnerCmd emits actionable fallback error', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'run-missing-cmd-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs/plans'), { recursive: true });
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'scripts/ticket.config.json'), JSON.stringify({
    prefix: 'TST',
    tracker: 'local',
    verifyCommand: 'node -e "process.exit(0)"',
    verify: { test: 'node -e "process.exit(0)"' },
  }), 'utf8');
  const planPath = join(root, 'docs/plans/TST-Plan-Demo-2026-12.plan.md');
  writeFileSync(planPath, [
    '---',
    'title: Plan - Feature: Demo',
    'status: in-progress',
    'ticket: local://TST:Demo',
    '---',
    '# Demo',
    '## Acceptance criteria',
    '- [ ] AC1: Works',
    '## Steps',
    '- [ ] Do it (AC1)',
  ].join('\n'), 'utf8');
  const res = spawnSync(process.execPath, [join(scripts, 'ticket.mjs'), 'run', 'docs/plans/TST-Plan-Demo-2026-12.plan.md'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ADW_REPO_ROOT: root, ADW_GLOBAL: '1' },
  });
  assert.notEqual(res.status, 0);
  const out = `${res.stdout}\n${res.stderr}`;
  for (const needle of ['run requires --cmd', 'agentic.runnerCmd', 'level-a.md', 'recursive-improve']) {
    assert.ok(out.includes(needle), `expected error output to include "${needle}", got: ${out}`);
  }
});

test('generateSlashSkills enriches adw-audit, adw-eval, adw-stats, adw-takeover, and adw-improve', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'slash-enriched-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  generateSlashSkills({ rootDir: root });
  const expectations = {
    'adw-audit': ['$ARGUMENTS', '--apply', '--dedupe-skills', 'explicit user OK'],
    'adw-eval': ['$ARGUMENTS', '--lint', '--tasks', '--strict'],
    'adw-stats': ['$ARGUMENTS', '--fleet', '--codex', '--all-overlaps'],
    'adw-takeover': ['$ARGUMENTS', 'takeover', 'resume', 'prime'],
    'adw-improve': ['$ARGUMENTS', 'recursive-improve', 'ignores scope/loop tokens'],
  };
  for (const [name, needles] of Object.entries(expectations)) {
    const agent = readFileSync(join(root, '.agents/skills', name, 'SKILL.md'), 'utf8');
    const claude = readFileSync(join(root, '.claude/skills', name, 'SKILL.md'), 'utf8');
    assert.equal(agent, claude, `${name} should be mirrored identically`);
    for (const needle of needles) {
      assert.ok(agent.includes(needle), `expected ${name} SKILL.md to include "${needle}"`);
    }
  }
});

test('Slice 3: adw loop accepts client-agnostic quota stop condition alongside codex-quota', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'loop-quota-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs/plans'), { recursive: true });
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'scripts/ticket.config.json'), JSON.stringify({
    prefix: 'TST',
    tracker: 'local',
    roadmap: { enforce: true },
  }), 'utf8');
  writeFileSync(join(root, 'docs/ROADMAP.md'), [
    '## Current Status',
    '- **Latest shipped:** 1.0.0',
    '- **Active milestone:** 1.1.0',
    '## Active Milestone',
    '### 1.1.0 — Active',
    '- **Status:** In Progress',
    '- **Goal:** Goal',
    '- **Done when:** Done',
    '#### Phase 1: Test',
    '- [ ] Item — `docs/plans/TST-Plan-A.plan.md`',
    '## Upcoming Milestones',
    '## Recently Shipped',
    '## Backlog (Unassigned)',
  ].join('\n'), 'utf8');
  const res = spawnSync(process.execPath, [join(scripts, 'ticket.mjs'), 'roadmap', 'loop', '--dry-run', '--until', 'quota', '--json'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ADW_REPO_ROOT: root, ADW_GLOBAL: '1' },
  });
  assert.equal(res.status, 0, res.stderr || res.stdout);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.stop.until, 'quota');
});

test('Slice 3: client-agnostic adw-loop 3-mode routing and dynamic reviewer routing in core skills', () => {
  const root = dirname(scripts);
  const adwLoop = readFileSync(join(root, '.agents/skills/adw-loop/SKILL.md'), 'utf8');
  assert.match(adwLoop, /Run autonomous roadmap\/improvement loop/);
  for (const needle of ['Orchestrator / In-Session Mode', 'Headless CLI Mode', 'Audit-First Mode', '--until phase-done|milestone-done|quota|codex-quota', 'research']) {
    assert.ok(adwLoop.includes(needle), `adw-loop missing "${needle}"`);
  }
  const repoHealth = readFileSync(join(root, '.agents/skills/repo-health/SKILL.md'), 'utf8');
  const compass = readFileSync(join(root, '.agents/skills/portfolio-compass/SKILL.md'), 'utf8');
  const compassRef = readFileSync(join(root, '.agents/skills/portfolio-compass/REFERENCE.md'), 'utf8');
  for (const [name, content] of [['repo-health', repoHealth], ['portfolio-compass', compass], ['portfolio-compass/REFERENCE', compassRef]]) {
    assert.ok(!content.includes('gpt-6.3-astra'), `${name} must not hardcode gpt-6.3-astra`);
    assert.ok(content.includes('ticket.mjs route --client codex --role reviewer'), `${name} must use ticket.mjs route`);
  }
  const quickReview = readFileSync(join(root, '.agents/skills/quick-review/SKILL.md'), 'utf8');
  const devWorkflow = readFileSync(join(root, '.agents/skills/dev-workflow/SKILL.md'), 'utf8');
  assert.ok(quickReview.includes('review --codex'));
  assert.ok(devWorkflow.includes('review --codex'));
  assert.ok(devWorkflow.includes('invoke_subagent'));
  const levelA = readFileSync(join(root, '.agents/skills/agentic-workflow/references/level-a.md'), 'utf8');
  assert.ok(levelA.includes('%ADW_MODEL%'));
});

test('Slice 4: evaluateSkills warns on thin wrappers and hardcoded model IDs, fails on mirror drift, passes repo root strict', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'eval-gates-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const makeSkill = (base, name, content) => {
    const dir = join(root, base, 'skills', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), content, 'utf8');
  };
  const thin = '---\nname: adw-foo\ndescription: Do foo\n---\n\n# /adw-foo\n\nDo foo\n\nRun `node scripts/ticket.mjs stats $ARGUMENTS`.\n';
  const help = '---\nname: adw-help\ndescription: List commands\n---\n\n# /adw-help\n\nList commands\n\nRun `node scripts/ticket.mjs help $ARGUMENTS`.\n';
  const hardcoded = '---\nname: my-skill\ndescription: Hardcoded model\n---\n\nRun with `gpt-6.3-astra`.\n';
  const drifted = '---\nname: drifted\ndescription: Mirror test\n---\n\n# Drifted\n\nAgent copy.\n';

  makeSkill('.agents', 'adw-foo', thin);
  makeSkill('.claude', 'adw-foo', thin);
  makeSkill('.agents', 'adw-help', help);
  makeSkill('.claude', 'adw-help', help);
  makeSkill('.agents', 'my-skill', hardcoded);
  makeSkill('.claude', 'my-skill', hardcoded);
  makeSkill('.agents', 'drifted', drifted);

  const report = evaluateSkills({ rootDir: root });
  const byName = Object.fromEntries(report.results.map((r) => [r.skill, r]));
  assert.equal(byName['adw-foo'].status, 'warn');
  assert.match(byName['adw-foo'].warnings.join(' '), /Thin 1-line/);
  assert.equal(byName['adw-help'].status, 'pass');
  assert.equal(byName['my-skill'].status, 'warn');
  assert.match(byName['my-skill'].warnings.join(' '), /Hardcoded Codex model ID/);
  assert.equal(byName.drifted.status, 'fail');
  assert.match(byName.drifted.errors.join(' '), /Mirror drift/);

  const repoReport = evaluateSkills({ rootDir: dirname(scripts) });
  assert.equal(repoReport.failed, 0, JSON.stringify(repoReport.results.filter((r) => r.status === 'fail')));
  assert.equal(repoReport.warned, 0, JSON.stringify(repoReport.results.filter((r) => r.status === 'warn')));
  assert.equal(repoReport.passed, repoReport.total);
});

test('promoteCompletedMilestone moves finished milestone to Recently Shipped and promotes next upcoming', async (t) => {
  const { promoteCompletedMilestone } = await import('../lib/roadmap-sync.mjs');
  const root = mkdtempSync(join(tmpdir(), 'rm-promote-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const rmPath = join(root, 'docs/ROADMAP.md');

  // Open item -> no-op
  writeFileSync(rmPath, [
    '## Current Status',
    '- **Latest shipped:** 1.0.0',
    '- **Active milestone:** 1.1.0 (Alpha).',
    '## Active Milestone',
    '### 1.1.0 — Alpha',
    '- **Status:** In Progress',
    '- **Goal:** G',
    '- **Done when:** D',
    '- [ ] Still open — `docs/plans/A.plan.md`',
    '## Upcoming Milestones',
    '### 1.2.0 — Beta',
    '- **Status:** Planned',
    '- **Goal:** G2',
    '- **Done when:** D2',
    '## Recently Shipped',
    '### 1.0.0 — Base',
    '- **Status:** Shipped',
    '## Backlog (Unassigned)',
  ].join('\n'), 'utf8');
  assert.equal(promoteCompletedMilestone(root).promoted, false);

  // All checked + upcoming -> promote 1.1.0 to Recently Shipped and 1.2.0 to Active Milestone
  writeFileSync(rmPath, readFileSync(rmPath, 'utf8').replace('- [ ] Still open', '- [x] Still open'), 'utf8');
  const res1 = promoteCompletedMilestone(root);
  assert.equal(res1.promoted, true);
  assert.equal(res1.shipped, '1.1.0');
  const after1 = readFileSync(rmPath, 'utf8');
  assert.match(after1, /\*\*Latest shipped:\*\* 1\.1\.0 \(Alpha\)\./);
  assert.match(after1, /\*\*Active milestone:\*\* 1\.2\.0 \(Beta\)\./);
  assert.match(after1, /### 1\.2\.0 — Beta[\s\S]*?- \*\*Status:\*\* In Progress/);
  assert.match(after1, /## Recently Shipped[\s\S]*?### 1\.1\.0 — Alpha[\s\S]*?- \*\*Status:\*\* Shipped/);

  // Complete 1.2.0 with no upcoming -> None currently active.
  writeFileSync(rmPath, after1.replace('- **Done when:** D2', '- **Done when:** D2\n- [x] Done — `docs/plans/B.plan.md`'), 'utf8');
  const res2 = promoteCompletedMilestone(root);
  assert.equal(res2.promoted, true);
  assert.equal(res2.shipped, '1.2.0');
  const after2 = readFileSync(rmPath, 'utf8');
  assert.match(after2, /## Active Milestone\s+- None currently active\./);
  assert.match(after2, /\*\*Active milestone:\*\* None currently active\./);
});

test('syncRoadmapPlan skips empty active milestone and already-shipped done plans and preserves metadata bullets', async (t) => {
  const { syncRoadmapPlan } = await import('../lib/roadmap-sync.mjs');
  const root = mkdtempSync(join(tmpdir(), 'rm-sync-guard-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const rmPath = join(root, 'docs/ROADMAP.md');

  // Empty active milestone -> done is a no-op
  const emptyActive = [
    '## Current Status',
    '- **Latest shipped:** 1.0.0',
    '- **Active milestone:** None currently active.',
    '## Active Milestone',
    '- None currently active.',
    '## Recently Shipped',
    '### 1.0.0 — Base',
    '- **Status:** Shipped',
  ].join('\n');
  writeFileSync(rmPath, emptyActive, 'utf8');
  assert.deepEqual(syncRoadmapPlan(root, 'docs/plans/A.plan.md', 'Plan A', 'done'), { ok: true, changed: false });
  assert.equal(readFileSync(rmPath, 'utf8'), emptyActive);

  // Already shipped -> done is a no-op even with active milestone
  const withActive = [
    '## Current Status',
    '- **Latest shipped:** 1.0.0',
    '- **Active milestone:** 1.1.0 (Next).',
    '## Active Milestone',
    '### 1.1.0 — Next',
    '- **Status:** In Progress',
    '- **Goal:** G',
    '- **Done when:** D',
    '## Recently Shipped',
    '### 1.0.0 — Base',
    '- **Status:** Shipped',
    '- [x] Already Done — `docs/plans/Shipped.plan.md`',
  ].join('\n');
  writeFileSync(rmPath, withActive, 'utf8');
  assert.deepEqual(syncRoadmapPlan(root, 'docs/plans/Shipped.plan.md', 'Already Done', 'done'), { ok: true, changed: false });

  // Inserting new item places it AFTER milestone metadata bullets, never before Status
  assert.deepEqual(syncRoadmapPlan(root, 'docs/plans/New.plan.md', 'New Item', 'in-progress'), { ok: true, changed: true });
  const afterInsert = readFileSync(rmPath, 'utf8');
  assert.match(afterInsert, /### 1\.1\.0 — Next\n- \*\*Status:\*\* In Progress\n- \*\*Goal:\*\* G\n- \*\*Done when:\*\* D\n- \[ \] New Item \*\(in progress\)\* — `docs\/plans\/New\.plan\.md`/);
});

test('Phase 2 runtime wiring: stats --ledger, eval --pilot/--policy, and route --context-query/--router-prompt', async (t) => {
  const { appendEvent } = await import('../lib/event-ledger.mjs');
  const root = mkdtempSync(join(tmpdir(), 'adw-wire-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ticketCli = join(scripts, 'ticket.mjs');

  // 1. event-ledger via stats --ledger
  const ledgerPath = join(root, 'events.jsonl');
  appendEvent(ledgerPath, { source: 'adw', type: 'step', session_id: 's1', plan_id: 'P1', correction: false });
  appendEvent(ledgerPath, { source: 'router', type: 'call', session_id: 's1', plan_id: 'P1', costUsd: 0.02, cacheHit: true });
  appendEvent(ledgerPath, { source: 'context-plane', type: 'fetch', session_id: 's1', plan_id: 'P1', refetch: false });
  const ledgerOut = JSON.parse(execFileSync(
    process.execPath,
    [ticketCli, 'stats', '--ledger', '--ledger-path', ledgerPath, '--plan', 'P1', '--json'],
    { cwd: join(scripts, '..'), encoding: 'utf8' },
  ));
  assert.equal(ledgerOut.totalEvents, 3);
  assert.equal(ledgerOut.joinedSessions, 1);
  assert.equal(ledgerOut.cacheHitRate, 1);
  assert.equal(ledgerOut.totalCostUsd, 0.02);

  // 2. pilot-eval via eval --pilot
  const pilotFile = join(root, 'pilot.json');
  writeFileSync(pilotFile, JSON.stringify({
    pairs: [
      { baseline: { costUsd: 0.1, latencyMs: 1000, passed: true }, integrated: { costUsd: 0.05, latencyMs: 900, passed: true } },
    ],
    thresholds: { minCostSavingsPct: 10, maxLatencyDeltaPct: 25 },
  }), 'utf8');
  const pilotOut = JSON.parse(execFileSync(
    process.execPath,
    [ticketCli, 'eval', '--pilot', pilotFile, '--json'],
    { cwd: join(scripts, '..'), encoding: 'utf8' },
  ));
  assert.equal(pilotOut.decision, 'adopt');
  assert.equal(pilotOut.deltas.costSavingsPct, 50);

  // 3. adaptive-policy via eval --policy (fail-closed rollback on missing metrics)
  const policyFile = join(root, 'policy.json');
  writeFileSync(policyFile, JSON.stringify({
    baseline: { name: 'base' },
    candidate: { name: 'cand' },
    metrics: {},
    thresholds: { minCorrectnessRate: 1, maxCorrectionRate: 0.1, maxRefetchRate: 0.2, maxCostUsd: 0.1 },
    optIn: true,
  }), 'utf8');
  const policyOut = JSON.parse(execFileSync(
    process.execPath,
    [ticketCli, 'eval', '--policy', policyFile, '--json'],
    { cwd: join(scripts, '..'), encoding: 'utf8' },
  ));
  assert.equal(policyOut.action, 'rollback');
  assert.equal(policyOut.rolledBack, true);

  // 4. context-plane-adapter + inference-adapter via route --context-query / --router-prompt
  const routeOut = JSON.parse(execFileSync(
    process.execPath,
    [ticketCli, 'route', '--task', 'summarize', '--privacy', 'non_sensitive', '--context-query', 'hello world', '--router-prompt', 'summarize diff', '--max-tokens', '64', '--json'],
    { cwd: join(scripts, '..'), encoding: 'utf8' },
  ));
  assert.equal(routeOut.contextRequest.degraded, false);
  assert.equal(routeOut.contextRequest.usage.maxTokens, 64);
  assert.equal(routeOut.routerRequest.ok, true);
  assert.match(routeOut.routerRequest.cacheKey, /^[a-f0-9]{64}$/);
});

test('Milestone 7.0 CLI polish: stats --ledger --otel, eval --report guard, and route --max-tokens validation', async (t) => {
  const { appendEvent } = await import('../lib/event-ledger.mjs');
  const root = mkdtempSync(join(tmpdir(), 'adw-m7-0-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ticketCli = join(scripts, 'ticket.mjs');

  const ledgerPath = join(root, 'events.jsonl');
  appendEvent(ledgerPath, { source: 'router', type: 'call', session_id: 's1', plan_id: 'P1', costUsd: 0.01, metadata: { model: 'gpt-6-luna', inputTokens: 10 } });
  const otelOut = JSON.parse(execFileSync(
    process.execPath,
    [ticketCli, 'stats', '--ledger', '--otel', '--ledger-path', ledgerPath, '--json'],
    { cwd: join(scripts, '..'), encoding: 'utf8' },
  ));
  assert.equal(otelOut.captureContent, 'NO_CONTENT');
  assert.equal(otelOut.spanCount, 1);
  assert.equal(otelOut.spans[0].attributes['gen_ai.operation.name'], 'chat');

  const reportOnly = spawnSync(
    process.execPath,
    [ticketCli, 'eval', '--report', join(root, 'out.md')],
    { cwd: join(scripts, '..'), encoding: 'utf8' },
  );
  assert.notEqual(reportOnly.status, 0);
  assert.match(reportOnly.stderr + reportOnly.stdout, /--report requires --pilot/);

  const badTokens = spawnSync(
    process.execPath,
    [ticketCli, 'route', '--task', 'summarize', '--context-query', 'hi', '--max-tokens', 'abc'],
    { cwd: join(scripts, '..'), encoding: 'utf8' },
  );
  assert.notEqual(badTokens.status, 0);
  assert.match(badTokens.stderr + badTokens.stdout, /non-negative integer/);
});
