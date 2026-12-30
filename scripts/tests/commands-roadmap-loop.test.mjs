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

test('adw-mcp exposes roadmap_status, loop, and codex_audit actions', () => {
  const mcpSource = readFileSync(join(scripts, 'mcp/adw-mcp.mjs'), 'utf8');
  assert.ok(mcpSource.includes("'roadmap_status'"));
  assert.ok(mcpSource.includes("'loop'"));
  assert.ok(mcpSource.includes("'codex_audit'"));
  assert.ok(mcpSource.includes("'codex-audit'"));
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
    guardrails: { hasIndependentReview: true, hasGreenCi: true, stopHookPassed: true },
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

test('executeRoadmapPlan fails closed at guardrails when evidence is omitted', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-guardrails-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const calls = [];
  const result = await executeRoadmapPlan(root, { rel: 'docs/plans/FO-Plan-Test.plan.md' }, {
    worktreePath: join(root, '.worktrees', 'test'),
    execCmd: async (...args) => calls.push(['git', ...args]),
    runAdw: async (stage) => calls.push(['adw', stage]),
  });
  assert.equal(result.ok, false);
  assert.equal(result.stage, 'guardrails');
  assert.match(result.error.message, /Missing independent review/);
  assert.deepEqual(calls.filter(([kind]) => kind === 'adw').map(([, stage]) => stage), ['start', 'run', 'review', 'check', 'pr']);
});

test('executeRoadmapPlan evaluates resolveGuardrails before merge', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-resolve-guardrails-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const calls = [];
  let resolved = false;
  const result = await executeRoadmapPlan(root, { rel: 'docs/plans/FO-Plan-Test.plan.md' }, {
    worktreePath: join(root, '.worktrees', 'test'),
    resolveGuardrails: async () => {
      resolved = true;
      return { hasIndependentReview: true, hasGreenCi: true, stopHookPassed: true };
    },
    execCmd: async (...args) => calls.push(['git', ...args]),
    runAdw: async (stage) => calls.push(['adw', stage]),
  });
  assert.equal(result.ok, true);
  assert.equal(resolved, true);
  assert.deepEqual(calls.filter(([kind]) => kind === 'adw').map(([, stage]) => stage), ['start', 'run', 'review', 'check', 'pr', 'merge']);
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
  writeFileSync(roadmapPath, [
    '## Active Milestone',
    '### 1.0.0',
    '- [x] Example — docs/plans/Example.plan.md',
    '## Backlog',
    '',
  ].join('\n'));
  assert.equal(checkRoadmapPlanSynced(root, 'plans/Example.plan.md', 'Feature').ok, true);
});

test('syncRoadmapPlan removes done standalone entries in maintenance mode', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-maintenance-done-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const roadmapPath = join(root, 'docs/ROADMAP.md');
  writeFileSync(roadmapPath, [
    '## Current Status',
    '- **Latest shipped:** 1.0.0',
    '- **Active milestone:** None currently active.',
    '## Active Milestone',
    '- None currently active.',
    '- [x] Example — `docs/plans/Example.plan.md`',
    '## Upcoming Milestones',
    '- None currently scheduled.',
    '## Recently Shipped',
    '### 1.0.0 — Base',
    '- **Status:** Shipped',
    '## Backlog (Unassigned)',
  ].join('\n'), 'utf8');

  assert.deepEqual(syncRoadmapPlan(root, 'docs/plans/Example.plan.md', 'Example', 'done'), { ok: true, changed: true });
  const after = readFileSync(roadmapPath, 'utf8');
  assert.match(after, /## Active Milestone\n- None currently active\./);
  assert.doesNotMatch(after.match(/## Active Milestone[\s\S]*?(?=^##\s|$)/m)?.[0] || '', /docs\/plans\/Example\.plan\.md/);
  const recentlyShipped = after.match(/## Recently Shipped\n([\s\S]*?)(?=^##\s|$)/m)?.[1] || '';
  assert.equal((recentlyShipped.match(/- \[x\].*`docs\/plans\/Example\.plan\.md`/g) || []).length, 1);
  assert.equal(lintRoadmap({ root, strict: true }).ok, true);
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Example.plan.md', 'Feature').ok, true);
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Example.plan.md', 'Process').ok, true);
  assert.equal(checkRoadmapPlanSynced(root, 'docs/plans/Example.plan.md', 'Refactor').ok, true);
});

test('roadmap shipped verification requires an exact path inside Recently Shipped', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-shipped-match-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const planPath = 'docs/plans/Example.plan.md';
  const roadmapText = (section, item) => [
    '## Active Milestone',
    '### 1.0.0',
    section,
    item,
    '## Backlog (Unassigned)',
  ].join('\n');
  assert.equal(checkRoadmapPlanSynced(root, planPath, 'Feature', {
    roadmapText: roadmapText('## Recently Shipped', '- [x] Example — `docs/plans/Example.plan.md.bak`'),
  }).ok, false);
  assert.equal(checkRoadmapPlanSynced(root, planPath, 'Feature', {
    roadmapText: roadmapText('## Standing Principles', '- [x] Example — `docs/plans/Example.plan.md`'),
  }).ok, false);
  assert.equal(checkRoadmapPlanSynced(root, planPath, 'Feature', {
    roadmapText: roadmapText('## Recently Shipped', '- [x] Example — `docs/plans/Example.plan.md`'),
  }).ok, true);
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
  assert.equal((readFileSync(roadmapPath, 'utf8').match(/docs\/plans\/FO-Plan-Test\.plan\.md/g) || []).length, 1);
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

test('roadmap lint accepts canonical v2 and maintenance state', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-lint-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const valid = `## Current Status\n- **Latest shipped:** 1.0.0\n## Active Milestone\n### 1.1.0 — Active\n- **Status:** In Progress\n- **Goal:** Goal\n- **Done when:** Done\n- [ ] Plan — \`docs/plans/Next.plan.md\`\n## Upcoming Milestones\n### 1.2.0 — Next\n- **Status:** Planned\n## Recently Shipped\n### 1.0.0 — Shipped\n- **Status:** Shipped\n## Backlog (Unassigned)\n`;
  assert.equal(lintRoadmap({ root, roadmapText: valid }).ok, true);
  assert.equal(lintRoadmap({ root, roadmapText: valid.replace('### 1.1.0 — Active', '- None currently active.').replace('- **Goal:** Goal\n- **Done when:** Done\n', '').replace('- [ ] Plan — `docs/plans/Next.plan.md`\n', '') }).ok, true);
});

test('roadmap lint rejects checklist items alongside the maintenance marker in strict mode', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-lint-maintenance-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const roadmapText = [
    '## Current Status',
    '## Active Milestone',
    '- None currently active.',
    '- [ ] Stray — `docs/plans/Stray.plan.md`',
    '## Upcoming Milestones',
    '## Recently Shipped',
    '## Backlog (Unassigned)',
  ].join('\n');
  const result = lintRoadmap({ root, roadmapText, strict: true });
  assert.equal(result.ok, false);
  assert.ok(result.errors.includes('Active Milestone cannot contain checklist items alongside - None currently active.'));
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

test('roadmap status distinguishes an inactive milestone from a missing section', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  const roadmapPath = join(f.root, 'docs/ROADMAP.md');
  writeFileSync(roadmapPath, '## Current Status\n## Active Milestone\n- None currently active.\n## Upcoming Milestones\n');
  const inactive = f.run('roadmap', ['status'], [], { omitPlan: true });
  assert.equal(inactive.status, 0, inactive.stderr);
  assert.match(inactive.stdout, /Roadmap: no active milestone\./);

  writeFileSync(roadmapPath, '## Current Status\n## Upcoming Milestones\n');
  const missing = f.run('roadmap', ['status'], [], { omitPlan: true });
  assert.equal(missing.status, 0, missing.stderr);
  assert.match(missing.stdout, /Roadmap: no ## Active Milestone section\./);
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

test('roadmap sync and promotion deduplicate plan paths across phases and shipped bullets', async (t) => {
  const { promoteCompletedMilestone } = await import('../lib/roadmap-sync.mjs');
  const root = mkdtempSync(join(tmpdir(), 'rm-sync-dedupe-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const rmPath = join(root, 'docs/ROADMAP.md');
  writeFileSync(rmPath, [
    '## Active Milestone',
    '### 9.0.0 — Stabilization',
    '#### Phase 1: Done',
    '- [x] Existing completed — `docs/plans/Existing.plan.md`',
    '#### Phase 2: More',
    '- [x] Same item elsewhere — `docs/plans/Existing.plan.md`',
    '## Upcoming Milestones',
    '- None currently scheduled.',
    '## Recently Shipped',
    '- [ ] Historical duplicate — `docs/plans/History.plan.md`',
    '- [x] Historical duplicate done — `docs/plans/History.plan.md`',
    '## Backlog (Unassigned)',
  ].join('\n'), 'utf8');

  assert.deepEqual(syncRoadmapPlan(root, 'docs/plans/Existing.plan.md', 'Existing', 'in-progress'), { ok: true, changed: false });
  const promoted = promoteCompletedMilestone(root);
  assert.equal(promoted.promoted, true);
  const roadmap = readFileSync(rmPath, 'utf8');
  const shipped = roadmap.slice(roadmap.indexOf('## Recently Shipped'), roadmap.indexOf('## Backlog'));
  assert.equal((shipped.match(/docs\/plans\/Existing\.plan\.md/g) || []).length, 1);
  assert.equal((shipped.match(/docs\/plans\/History\.plan\.md/g) || []).length, 1);
  assert.match(shipped, /- \[x\] Historical duplicate done/);
});

test('syncRoadmapPlan updates retained row before removing earlier duplicates', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'rm-sync-index-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  const rmPath = join(root, 'docs/ROADMAP.md');
  writeFileSync(rmPath, [
    '## Active Milestone',
    '### 9.0.0 — Stabilization',
    '- [x] Plan A duplicate — `docs/plans/A.plan.md`',
    '- [ ] Plan A open — `docs/plans/A.plan.md`',
    '- [ ] Plan B open — `docs/plans/B.plan.md`',
    '## Backlog (Unassigned)',
  ].join('\n'), 'utf8');

  assert.deepEqual(syncRoadmapPlan(root, 'docs/plans/A.plan.md', 'Plan A', 'done'), { ok: true, changed: true });
  const after = readFileSync(rmPath, 'utf8');
  assert.equal((after.match(/docs\/plans\/A\.plan\.md/g) || []).length, 1);
  assert.match(after, /- \[x\] Plan A open — `docs\/plans\/A\.plan\.md`/);
  assert.match(after, /- \[ \] Plan B open — `docs\/plans\/B\.plan\.md`/);
});

