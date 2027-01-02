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

test('adw help prints grouped CLI commands and /adw-* slash commands', () => {
  const out = execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'help'], { encoding: 'utf8' });
  assert.ok(out.includes('ADW CLI Commands:'));
  assert.ok(out.includes('ADW Slash Commands:'));
  assert.ok(out.includes('/adw-help'));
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
  const { computeMeaningfulTelemetry, printRepoStatsReport } = await import('../lib/commands/stats.mjs');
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

  for (const input of [{}, { totalTokens: null }, { totalTokens: undefined }, { totalTokens: Number.NaN }, { totalTokens: '' }, { totalTokens: false }]) {
    assert.equal(computeMeaningfulTelemetry({ mergedPrs: 2, ...input }).tokenCostPerMergedPr, null);
  }
  assert.equal(computeMeaningfulTelemetry({ mergedPrs: 2, totalTokens: 1000 }).tokenCostPerMergedPr, 500);
  assert.equal(computeMeaningfulTelemetry({ mergedPrs: 2, totalTokens: 0 }).tokenCostPerMergedPr, 0);
  assert.equal(computeMeaningfulTelemetry({ mergedPrs: 0, totalTokens: 1000 }).tokenCostPerMergedPr, 0);

  const emptyCodexHome = mkdtempSync(join(tmpdir(), 'adw-empty-codex-'));
  try {
    const emptyCodexStats = JSON.parse(execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'stats', '--codex', '--json'], {
      cwd: join(scripts, '..'),
      env: { ...process.env, CODEX_HOME: emptyCodexHome },
      encoding: 'utf8',
    }));
    assert.equal(emptyCodexStats.codex.sessions.sessionCount, 0);
    assert.equal(emptyCodexStats.telemetry.tokenCostPerMergedPr, null);
  } finally {
    rmSync(emptyCodexHome, { recursive: true, force: true });
  }

  const statsJson = JSON.parse(execFileSync(process.execPath, [join(scripts, 'ticket.mjs'), 'stats', '--json'], { cwd: join(scripts, '..'), encoding: 'utf8' }));
  assert.ok(statsJson.telemetry);
  assert.equal(typeof statsJson.telemetry.reworkRate, 'number');
  assert.equal(statsJson.telemetry.tokenCostPerMergedPr, null);

  const output = [];
  const originalLog = console.log;
  try {
    console.log = (line) => output.push(String(line));
    printRepoStatsReport({ ...statsJson, telemetry: { ...statsJson.telemetry, tokenCostPerMergedPr: null } });
  } finally {
    console.log = originalLog;
  }
  assert.ok(output.some((line) => line.includes('tokens/PR=UNKNOWN')));
});

test('adw-hook uses resolveBranchScopedPlans across PreToolUse, SessionStart, and Stop', () => {
  const hookSource = readFileSync(join(scripts, 'hooks/adw-hook.mjs'), 'utf8');
  assert.ok(hookSource.includes('function resolveBranchScopedPlans('));
  const matches = hookSource.match(/resolveBranchScopedPlans\(/g) || [];
  assert.ok(matches.length >= 4);
});

test('overview command outputs table with repo branches and plans', (t) => {
  const f = fixture(t, 'status: in-progress\n');
  f.git('init', '-b', 'main');
  const r = f.run('overview', [], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Repo\s+Branch\s+Plan\s+Open\s+State/);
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

test('AC1/AC2/AC3: init sibling auto-registration, doctor --fleet unregistered warning, and archived in-progress exclusion', async (t) => {
  const { createRepoStats } = await import('../lib/repo-stats.mjs');
  const { computeWasteTelemetry } = await import('../lib/commands/stats.mjs');
  const { init: initCommand } = await import('../lib/commands/init.mjs');
  const { createWorkspaceEvalOps } = await import('../lib/commands/workspace-eval.mjs');
  const base = mkdtempSync(join(tmpdir(), 'adw-fleet-guard-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));

  // --- AC3: collectRepoStats excludes archived in-progress plans from activeInProgressPlans ---
  const statsRepo = join(base, 'StatsRepo');
  mkdirSync(join(statsRepo, 'docs', 'plans', 'archive', '2026-11'), { recursive: true });
  writeFileSync(
    join(statsRepo, 'docs', 'plans', 'archive', '2026-11', 'Old.plan.md'),
    '---\ntitle: Old\nstatus: in-progress\n---\n# Old\n',
    'utf8',
  );
  writeFileSync(
    join(statsRepo, 'docs', 'plans', 'Active.plan.md'),
    '---\ntitle: Active\nstatus: in-progress\n---\n# Active\n',
    'utf8',
  );
  const { collectRepoStats } = createRepoStats({
    repoRoot: statsRepo,
    config: { plansDir: 'docs/plans' },
    worktreePlan: (full, rootDir) => {
      const raw = readFileSync(full, 'utf8');
      const status = raw.match(/^status:\s*(.+)$/m)?.[1]?.trim() || 'draft';
      return { rel: full.slice(rootDir.length + 1).replace(/\\/g, '/'), meta: { status }, body: raw };
    },
    worktreeGit: () => '',
    readRepoConfig: () => ({ plansDir: 'docs/plans' }),
    loadLessons: () => [],
  });
  const statsOut = collectRepoStats(statsRepo, { days: 0 });
  assert.equal(statsOut.byStatus['in-progress'], 2);
  assert.equal(statsOut.activeInProgressPlans, 1);
  assert.equal(computeWasteTelemetry(statsOut, statsRepo).staleInProgressPlans, 1);

  // --- AC1: init registers sibling repo in workflow ticket.config.local.json (and skips non-sibling) ---
  const fakeWorkflow = join(base, 'AI-Dev-Workflow');
  const sibling = join(base, 'NewSibling');
  const nonSibling = join(base, 'nested', 'OtherRepo');
  for (const d of [fakeWorkflow, sibling, nonSibling]) mkdirSync(join(d, 'scripts'), { recursive: true });
  mkdirSync(join(fakeWorkflow, 'docs'), { recursive: true });
  writeFileSync(join(fakeWorkflow, 'docs', '_ROADMAP.template.md'), '# Roadmap\n', 'utf8');
  writeFileSync(join(fakeWorkflow, 'scripts', 'ticket.config.local.json'), JSON.stringify({ knownRepos: ['AI-Dev-Workflow'] }, null, 2), 'utf8');
  writeFileSync(join(sibling, 'scripts', 'ticket.config.json'), JSON.stringify({ prefix: 'NS' }), 'utf8');
  writeFileSync(join(nonSibling, 'scripts', 'ticket.config.json'), JSON.stringify({ prefix: 'OR' }), 'utf8');
  const runInitFor = async (targetDir) => {
    const pathMod = await import('node:path');
    const fsMod = await import('node:fs');
    await initCommand({
      opts: { prefix: undefined, tools: 'none', nonInteractive: true, files: [] },
      rest: ['--tools', 'none', '--non-interactive'],
      fail: (msg) => { throw new Error(msg); },
      git: () => targetDir,
      process: { ...process, env: { ...process.env, ADW_REPO_ROOT: targetDir } },
      resolve: pathMod.resolve, basename: pathMod.basename, join: pathMod.join, dirname: pathMod.dirname,
      existsSync: fsMod.existsSync, readFileSync: fsMod.readFileSync, writeFileSync: fsMod.writeFileSync,
      mkdirSync: fsMod.mkdirSync, statSync: fsMod.statSync, lstatSync: fsMod.lstatSync,
      homedir: () => base, workflowRoot: fakeWorkflow, here: join(fakeWorkflow, 'scripts'),
      spawnSync: () => ({ status: 0 }),
      renderRoadmap: (tpl) => tpl,
    });
  };
  await runInitFor(sibling);
  await runInitFor(nonSibling);
  const updatedLocal = JSON.parse(readFileSync(join(fakeWorkflow, 'scripts', 'ticket.config.local.json'), 'utf8'));
  assert.deepEqual(updatedLocal.knownRepos, ['AI-Dev-Workflow', 'NewSibling']);

  // --- AC2: doctor --fleet warns about unregistered sibling ADW repo ---
  const unregistered = join(base, 'UnregRepo');
  mkdirSync(join(unregistered, '.git'), { recursive: true });
  writeFileSync(join(unregistered, 'AGENTS.md'), '# Unreg\n\n## Development process\n', 'utf8');
  const logs = [];
  const evalCmds = {};
  const fsMod = await import('node:fs');
  const pathMod = await import('node:path');
  createWorkspaceEvalOps({
    opts: { fleet: true, compact: true },
    workflowRoot: fakeWorkflow, repoRoot: fakeWorkflow, config: {},
    existsSync: fsMod.existsSync, readdirSync: fsMod.readdirSync, readFileSync: fsMod.readFileSync,
    join: pathMod.join, dirname: pathMod.dirname, resolve: pathMod.resolve, basename: pathMod.basename,
    getKnownRepoDirs: () => [fakeWorkflow],
    printTable: () => {},
    console: { log: (...a) => logs.push(a.join(' ')), warn: () => {}, error: () => {} },
    execFileSync: () => '',
    runInvariants: () => ({ passed: true, total: 0, failures: [] }),
    resolvePrePushVerifyTier: () => null,
    isRequireReview: () => true,
    isAllowSelfReview: () => false,
    getVerifyTiers: () => ({}),
    ctx: {}, process,
  }, evalCmds);
  await evalCmds.doctor();
  assert.ok(logs.some((line) => line.includes('Unregistered ADW repo(s): UnregRepo')), `Expected unregistered warning, got: ${logs.join('\n')}`);
});

test('Watchlist AC1/AC2/AC3: defect noise filter, AGENTS.md bloat guardrail, and reviewBlockReasons', async (t) => {
  const { isNoiseFileForDefects } = await import('../lib/stats-lessons.mjs');
  const { createRepoStats } = await import('../lib/repo-stats.mjs');
  const base = mkdtempSync(join(tmpdir(), 'adw-watchlist-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));

  // AC1: ADW metadata everywhere; vendored ADW scripts only in downstream repos (prefix !== 'ADW')
  assert.equal(isNoiseFileForDefects('.github/workflows/plan-check.yml', { prefix: 'ADW' }), true);
  assert.equal(isNoiseFileForDefects('.cursor/rules/adw-workflow.mdc', { prefix: 'FO' }), true);
  assert.equal(isNoiseFileForDefects('scripts/ticket.mjs', { prefix: 'FO' }), true);
  assert.equal(isNoiseFileForDefects('scripts/lib/markdown-plan.mjs', { prefix: 'FO' }), true);
  assert.equal(isNoiseFileForDefects('scripts/ticket.mjs', { prefix: 'ADW' }), false);

  // AC2: codexAudit records agentsMdLines and warns above 60 lines / 6 KB
  const codexHome = join(base, 'codex-home');
  mkdirSync(codexHome, { recursive: true });
  writeFileSync(join(codexHome, 'config.toml'), 'model = "gpt-6.2-sol"\nmodel_reasoning_effort = "medium"\n', 'utf8');
  writeFileSync(join(codexHome, 'AGENTS.md'), 'rule line\n'.repeat(65), 'utf8');
  const ticketCli = join(scripts, 'ticket.mjs');
  const auditEnv = { ...process.env, HOME: base, USERPROFILE: base, CODEX_HOME: codexHome, ADW_GLOBAL: '1' };
  const auditReport = JSON.parse(execFileSync(process.execPath, [ticketCli, 'audit', '--json'], { env: auditEnv, encoding: 'utf8' }));
  assert.ok(auditReport.agentsMdLines > 60);
  assert.ok(auditReport.warnings.includes('Turn-1 bloat: global AGENTS.md exceeds 60 lines / 6 KB.'));

  writeFileSync(join(codexHome, 'AGENTS.md'), 'lean rule\n'.repeat(20), 'utf8');
  const leanReport = JSON.parse(execFileSync(process.execPath, [ticketCli, 'audit', '--json'], { env: auditEnv, encoding: 'utf8' }));
  assert.equal(leanReport.agentsMdLines, 21);
  assert.equal(leanReport.warnings.includes('Turn-1 bloat: global AGENTS.md exceeds 60 lines / 6 KB.'), false);

  // AC3: collectRepoStats aggregates top reviewBlockReasons with reviewer/model tags stripped
  const repoDir = join(base, 'StatsBlocks');
  mkdirSync(join(repoDir, 'docs', 'plans'), { recursive: true });
  writeFileSync(
    join(repoDir, 'docs', 'plans', 'PlanA.plan.md'),
    [
      '---', 'title: PlanA', 'status: shipped', '---', '# PlanA', '', '## Progress log',
      '- 2027-01-01 10:00 UTC, Codex (review: block): Missing test coverage. [reviewer: abc-123] (model: gpt-6.3-astra)',
      '- 2027-01-01 11:00 UTC, Codex (review: block): Missing test coverage. (model: gpt-6.3-astra)',
      '- 2027-01-01 12:00 UTC, Gemini (review: block): Unbounded receipt size.',
    ].join('\n'),
    'utf8',
  );
  const { collectRepoStats } = createRepoStats({
    repoRoot: repoDir,
    config: { plansDir: 'docs/plans' },
    worktreePlan: (full, rootDir) => {
      const raw = readFileSync(full, 'utf8');
      return { rel: full.slice(rootDir.length + 1).replace(/\\/g, '/'), meta: { status: 'shipped' }, body: raw };
    },
    worktreeGit: () => '',
    readRepoConfig: () => ({ plansDir: 'docs/plans' }),
    loadLessons: () => [],
  });
  const s = collectRepoStats(repoDir, { days: 0 });
  assert.deepEqual(s.reviewBlockReasons, [
    { reason: 'Missing test coverage.', count: 2 },
    { reason: 'Unbounded receipt size.', count: 1 },
  ]);
});

test('Outcome Attribution AC1/AC2: firstCommitDateByFile fallback, cycleTimeDays.coverage, and recentSelfReviews', async (t) => {
  const { createRepoStats } = await import('../lib/repo-stats.mjs');
  const base = mkdtempSync(join(tmpdir(), 'adw-outcome-attribution-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const repoDir = join(base, 'StatsRepo');
  mkdirSync(join(repoDir, 'docs', 'plans', 'archive', '2026-01'), { recursive: true });

  const oldDate = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);
  const sameDay = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  const plans = [
    ['PlanWithGitDates.plan.md', 'shipped', '# Plan with git dates\n', ''],
    ['PlanWithoutGitDates.plan.md', 'merged', '# Plan without git dates\n', ''],
    ['SameDayFallback.plan.md', 'shipped', '# Same-day fallback\n', `completedAt: ${sameDay}\n`],
    ['IncompleteWithDates.plan.md', 'in-progress', '# Incomplete with dates\n', `startedAt: ${sameDay}\ncompletedAt: ${sameDay}\n`],
    ['archive/2026-01/OldReview.plan.md', 'draft', `# Old review\n\n## Progress log\n- ${oldDate} Codex [self-review: legacy]\n`, `completedAt: ${oldDate}\n`],
    ['RecentReview.plan.md', 'draft', '# Recent review\n\n## Progress log\n- Codex [self-review: test]\n', ''],
  ];
  for (const [rel, status, body, extraMeta] of plans) {
    const full = join(repoDir, 'docs', 'plans', rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, `---\ntitle: ${rel}\nstatus: ${status}\n${extraMeta}---\n${body}`, 'utf8');
  }

  const recentCommit = new Date(Date.now() - 2 * 86400000).toISOString();
  const firstCommit = new Date(Date.now() - 4 * 86400000).toISOString();
  const sameDayCommit = `${sameDay}T14:30:00.000Z`;
  const gitOutput = [
    `__COMMIT__newer|${recentCommit}|finish plan`,
    'docs/plans/PlanWithGitDates.plan.md',
    `__COMMIT__older|${firstCommit}|start plan`,
    'docs/plans/PlanWithGitDates.plan.md',
    `__COMMIT__sameday|${sameDayCommit}|same day start`,
    'docs/plans/SameDayFallback.plan.md',
  ].join('\n');
  const { collectRepoStats } = createRepoStats({
    repoRoot: repoDir,
    config: { plansDir: 'docs/plans' },
    worktreePlan: (full, rootDir) => {
      const raw = readFileSync(full, 'utf8');
      const rel = full.slice(rootDir.length + 1).replace(/\\/g, '/');
      return {
        rel,
        meta: {
          status: raw.match(/^status:\s*(.+)$/m)?.[1]?.trim() || 'draft',
          startedAt: raw.match(/^startedAt:\s*(.+)$/m)?.[1]?.trim(),
          completedAt: raw.match(/^completedAt:\s*(.+)$/m)?.[1]?.trim(),
        },
        body: raw,
      };
    },
    worktreeGit: (_dir, args) => args[0] === 'log' ? gitOutput : '',
    readRepoConfig: () => ({ plansDir: 'docs/plans' }),
    loadLessons: () => [],
  });

  const statsOut = collectRepoStats(repoDir, { days: 90 });
  assert.deepEqual(statsOut.cycleTimeDays.samples, [0, 2]);
  assert.deepEqual(statsOut.cycleTimeDays.coverage, { measured: 2, totalCompleted: 3, pct: 66.7 });
  assert.equal(statsOut.reviews.selfReviews, 2);
  assert.equal(statsOut.reviews.recentSelfReviews, 1);
});

test('Milestone 13.4: stale reviewSelfReason is ignored when the progress log has an independent review', async (t) => {
  const { createRepoStats } = await import('../lib/repo-stats.mjs');
  const base = mkdtempSync(join(tmpdir(), 'adw-review-integrity-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const statsForPlan = (name, content) => {
    const repoDir = join(base, name);
    const plansDir = join(repoDir, 'docs', 'plans');
    mkdirSync(plansDir, { recursive: true });
    writeFileSync(join(plansDir, `${name}.plan.md`), content, 'utf8');
    const { collectRepoStats } = createRepoStats({
      repoRoot: repoDir,
      config: { plansDir: 'docs/plans' },
      worktreePlan: (full, rootDir) => {
        const raw = readFileSync(full, 'utf8');
        const meta = Object.fromEntries(
          [...raw.matchAll(/^(status|reviewVerdict|reviewSelfReason):\s*(.+)$/gm)].map((match) => [match[1], match[2].trim()]),
        );
        return { rel: full.slice(rootDir.length + 1).replace(/\\/g, '/'), meta, body: raw };
      },
      worktreeGit: () => '',
      readRepoConfig: () => ({ plansDir: 'docs/plans' }),
      loadLessons: () => [],
    });
    return collectRepoStats(repoDir, { days: 0 });
  };

  const independentReview = statsForPlan(
    'IndependentReview',
    '---\ntitle: IndependentReview\nstatus: shipped\nreviewSelfReason: stale reason\n---\n# Independent review\n\n## Progress log\n- 2027-01-01 10:00 UTC, Codex (review: pass): Looks good. [reviewer: abc12345]\n',
  );
  assert.equal(independentReview.reviews.selfReviews, 0);

  const metadataOnlySelfReview = statsForPlan(
    'MetadataOnlySelfReview',
    '---\ntitle: MetadataOnlySelfReview\nstatus: shipped\nreviewVerdict: pass\nreviewSelfReason: solo fix\n---\n# Metadata-only self review\n',
  );
  assert.equal(metadataOnlySelfReview.reviews.selfReviews, 1);
});

test('Milestone 13.1: metaStartMs stays isolated from firstCommitDateByFile fallback in escaped-defect attribution', async (t) => {
  const { createRepoStats } = await import('../lib/repo-stats.mjs');
  const base = mkdtempSync(join(tmpdir(), 'adw-defect-attribution-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const repoDir = join(base, 'StatsRepo');
  mkdirSync(join(repoDir, 'docs', 'plans'), { recursive: true });

  const anchorMs = Date.now();
  const day = (offset) => new Date(anchorMs - offset * 86400000).toISOString();
  const featurePath = 'docs/plans/Feature.plan.md';
  const bugPath = 'docs/plans/Bug.plan.md';
  writeFileSync(join(repoDir, featurePath), '---\ntitle: Plan - Feature: Example\nstatus: shipped\ntype: feature\n---\n# Feature\n', 'utf8');
  writeFileSync(join(repoDir, bugPath), '---\ntitle: Plan - Bug: Example\nstatus: shipped\ntype: bug\n---\n# Bug\n', 'utf8');

  const gitOutput = [
    `__COMMIT__bug-end|${day(8)}|finish bug plan`, bugPath, 'src/shared.js',
    `__COMMIT__bug-start|${day(10)}|start bug plan`, bugPath,
    `__COMMIT__feature|${day(24)}|finish feature plan`, featurePath, 'src/shared.js',
  ].join('\n');
  const { collectRepoStats } = createRepoStats({
    repoRoot: repoDir,
    config: { plansDir: 'docs/plans' },
    worktreePlan: (full, rootDir) => {
      const raw = readFileSync(full, 'utf8');
      const rel = full.slice(rootDir.length + 1).replace(/\\/g, '/');
      return {
        rel,
        meta: {
          title: raw.match(/^title:\s*(.+)$/m)?.[1]?.trim(),
          status: raw.match(/^status:\s*(.+)$/m)?.[1]?.trim(),
          type: raw.match(/^type:\s*(.+)$/m)?.[1]?.trim(),
          completedAt: raw.match(/^completedAt:\s*(.+)$/m)?.[1]?.trim(),
        },
        body: raw,
      };
    },
    worktreeGit: (_dir, args) => args[0] === 'log' ? gitOutput : '',
    readRepoConfig: () => ({ plansDir: 'docs/plans' }),
    loadLessons: () => [],
  });

  assert.deepEqual(collectRepoStats(repoDir, { days: 90 }).escapedDefects, []);
});
