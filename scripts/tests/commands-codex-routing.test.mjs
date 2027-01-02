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
  const allCmdSrc = ['plan-ops.mjs', 'plan-lifecycle.mjs', 'review-ship.mjs', 'ship-ops.mjs', 'workspace-ops.mjs', 'workspace-advanced.mjs', 'workspace-eval.mjs', 'fleet-roadmap.mjs']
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
  assert.equal(parseCodexReviewOutput('VERDICT: pass|warn|block\nSUMMARY: x').verdict, null);
  assert.equal(parseCodexReviewOutput('VERDICT: pass (maybe)\nSUMMARY: x').verdict, null);
  assert.equal(parseCodexReviewOutput('VERDICT:\npass\nSUMMARY: x').verdict, null);
  assert.equal(parseCodexReviewOutput('VERDICT: warn\nSUMMARY: x').verdict, 'warn');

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

test('pack --test exits non-zero when the configured verify command fails', (t) => {
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    verify: { test: 'node -e "process.exit(1)"' },
  });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  const result = f.run('pack', ['--test']);
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /Result: FAIL/);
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
    agentsMdLines: 2,
    contextDiagnostic: {
      estimatedConfigBytes: {
        agentsMdBytes: Buffer.byteLength(agents),
        globalSkillMdBytes: 31 * Buffer.byteLength('# A skill\n') + Buffer.byteLength('# Duplicate copy\n'),
        totalEstimatedBytes: Buffer.byteLength(agents) + 31 * Buffer.byteLength('# A skill\n') + Buffer.byteLength('# Duplicate copy\n'),
      },
      mcpServerCount: 1,
      observedInjectedTokens: 'UNKNOWN',
      basis: 'config-estimate-only',
    },
    warnings: [
      'Turn-1 bloat: more than 8 enabled plugins.',
      'Diagnostic: more than 30 global skills (config count only; observed injected tokens UNKNOWN).',
    ],
  });
  const text = run([]);
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /Enabled plugins \(10\):.*github@openai-curated/);
  assert.match(text.stdout, /Duplicate skills: skill-0/);
  assert.match(text.stdout, /Config estimate: 341 bytes \(observed injected tokens: UNKNOWN\)/);
  assert.equal(readFileSync(configPath, 'utf8'), original);
  assert.equal(existsSync(backupPath), false);

  const deduped = run(['--dedupe-skills', '--json']);
  assert.equal(deduped.status, 0, deduped.stderr);
  const dedupeReport = JSON.parse(deduped.stdout);
  assert.deepEqual(dedupeReport.duplicateSkills, ['skill-0']);
  assert.deepEqual(dedupeReport.removedDuplicateSkills, ['skill-0']);
  assert.equal(dedupeReport.contextDiagnostic.estimatedConfigBytes.globalSkillMdBytes, 31 * Buffer.byteLength('# A skill\n'));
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
  for (const term of ['RED', 'YELLOW', 'GREEN', 'No-New-Surface-Area', '--adversarial', '--save', 'Scope: full-repo', 'Working Tree:', 'PASS', 'FAIL', 'UNKNOWN', 'N/A', 'supported-platform', 'infra/flaky', 'cancelled runs', 'optional experimental platforms']) {
    assert.ok(healthSkill.includes(term), `repo-health missing ${term}`);
  }
  assert.match(healthSkill, /matrix/i, 'repo-health missing CI matrix classification');

  const eraSkill = readFileSync(join(root, '.agents/skills/era-architect/SKILL.md'), 'utf8');
  for (const term of ['repo-health', 'RED', 'YELLOW', 'GREEN', 'Hard-stop', 'Scope: full-repo', 'Working Tree: clean', 'clean', 'Strategic Challenge', 'paradigm shift', 'diminishing returns', 'expand vs contract', 'feature sprawl', 'real constraint', 'primary outcome metric', '3 ranked bottlenecks', 'proxy', 'Invert the architecture', 'strongest counterargument', 'keep/deepen/freeze/delete', 'smallest decisive experiment', 'success threshold', 'kill criterion', 'complexity budget', 'never implies expansion', 'Live CI overrides stale local', 'simpler alternative', 'zero new phases', '--challenge-only', 'no execution card', 'roadmap seeding', 'file writes', 'Maintain / defer / housekeeping']) {
    assert.ok(eraSkill.includes(term), `era-architect missing ${term}`);
  }
  assert.match(eraSkill, /≤7 days/);
  assert.match(eraSkill, /^- \*\*`RED`.*skip external feature research/im);
  assert.match(eraSkill, /^- \*\*`YELLOW`.*GREEN.*re-audit exit gate/im);
  assert.doesNotMatch(eraSkill, /5[–-]10\+ phases|Scale & Autonomy/);
  for (let i = 1; i <= 7; i += 1) {
    assert.ok(eraSkill.includes(`| **${i}** |`), `era-architect missing decision option ${i}`);
  }
  for (const term of ['/adw-loop', 'Antigravity native', '(Codex)', '/grill-me-list', '/adw-compass', 'Reply with a number']) {
    assert.ok(eraSkill.includes(term), `era-architect missing ${term}`);
  }
  assert.match(eraSkill, /\| \*\*7\*\* \| \*\*Maintain \/ defer \/ housekeeping\*\*/);
  assert.doesNotMatch(eraSkill, /\*\(Recommended/);
  assert.match(eraSkill, /external research only where it could materially change/i);

  const improveSkill = readFileSync(join(root, '.agents/skills/recursive-improve/SKILL.md'), 'utf8');
  assert.match(improveSkill, /Stabilize-First Priority Rule/i);
  assert.match(improveSkill, /repo-health/);
  assert.match(improveSkill, /auto-selected in `loop` mode/i);
  assert.match(improveSkill, /`P0`\/`P1`/);
});

test('adw-era documents challenge-only as diagnostic-only in generated mirrored wrappers', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'slash-era-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  generateSlashSkills({ rootDir: root });
  const agentSkill = readFileSync(join(root, '.agents/skills/adw-era/SKILL.md'), 'utf8');
  const claudeSkill = readFileSync(join(root, '.claude/skills/adw-era/SKILL.md'), 'utf8');
  assert.equal(agentSkill, claudeSkill);
  for (const needle of ['--challenge-only', 'diagnostic only', 'no execution card', 'roadmap seeding', 'file writes']) {
    assert.ok(agentSkill.includes(needle), `adw-era missing ${needle}`);
  }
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
