import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runRoadmapLoop } from '../lib/roadmap-loop.mjs';
import { createLoopCircuitBreaker } from '../lib/loop-circuit-breaker.mjs';
import {
  ATTESTATION_SCHEMA_VERSION,
  ADW_PREDICATE_TYPE,
  IN_TOTO_STATEMENT_TYPE,
  buildInTotoStatement,
  buildGateAttestation,
  verifyGateAttestation,
} from '../lib/gate-attestation.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const ticketCli = join(repoRoot, 'scripts', 'ticket.mjs');
const spawnTicket = (cwd, args) => spawnSync(process.execPath, [ticketCli, ...args], { cwd, encoding: 'utf8' });

test('createLoopCircuitBreaker trips on iterations, tokens, cost, and consecutive repeats', () => {
  const iterBreaker = createLoopCircuitBreaker({ maxIterations: 2 });
  assert.equal(iterBreaker.record().tripped, false);
  assert.equal(iterBreaker.record().tripped, false);
  const trippedIter = iterBreaker.record();
  assert.equal(trippedIter.tripped, true);
  assert.match(trippedIter.reason, /^max-iterations:/);

  const tokenBreaker = createLoopCircuitBreaker({ maxTokens: 100 });
  assert.equal(tokenBreaker.record({ tokens: 60 }).tripped, false);
  assert.match(tokenBreaker.record({ tokens: 50 }).reason, /^max-tokens:/);

  const costBreaker = createLoopCircuitBreaker({ maxCostUsd: 0.05 });
  assert.equal(costBreaker.record({ costUsd: 0.03 }).tripped, false);
  assert.match(costBreaker.record({ costUsd: 0.03 }).reason, /^max-cost-usd:/);

  const repeatBreaker = createLoopCircuitBreaker({ maxConsecutiveRepeats: 3 });
  assert.equal(repeatBreaker.record({ error: 'E_FAIL' }).tripped, false);
  assert.equal(repeatBreaker.record({ error: 'E_FAIL' }).tripped, false);
  assert.match(repeatBreaker.record({ error: 'E_FAIL' }).reason, /^repeated-signature:3/);
});

test('buildGateAttestation and verifyGateAttestation detect tampering', () => {
  const planContent = '# Plan\n- [x] AC1 verified\n';
  const att = buildGateAttestation({
    planPath: 'docs/plans/Test.plan.md',
    planContent,
    commitSha: 'abc1234',
    reviewerId: 'rev-1',
    verdict: 'pass',
    testSummary: { total: 10, passed: 10 },
    sarifStatus: 'pass',
    timestamp: '2026-12-23T00:00:00Z',
  });
  assert.equal(att.schemaVersion, ATTESTATION_SCHEMA_VERSION);
  assert.deepEqual(verifyGateAttestation(att, { planContent }), { ok: true, errors: [] });

  const tampered = { ...att, review: { ...att.review, verdict: 'warn' } };
  const bad = verifyGateAttestation(tampered, { planContent });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join(' '), /attestationSha256 mismatch/);

  const badPlan = verifyGateAttestation(att, { planContent: '# Changed\n' });
  assert.equal(badPlan.ok, false);
  assert.match(badPlan.errors.join(' '), /planSha256 mismatch/);
});

test('verifyGateAttestation is invariant to nested test summary key order', () => {
  const attestation = buildGateAttestation({
    planPath: 'docs/plans/Test.plan.md',
    testSummary: { suites: { unit: { passed: 3, failed: 0 }, integration: { passed: 2 } } },
    timestamp: '2026-12-23T00:00:00Z',
  });
  const reordered = {
    ...attestation,
    tests: { suites: { integration: { passed: 2 }, unit: { failed: 0, passed: 3 } } },
  };
  assert.equal(verifyGateAttestation(reordered).ok, true);
});

test('buildInTotoStatement and verifyGateAttestation validate envelopes and bindings', () => {
  const planContent = '# Provenance plan\n';
  const commitSha = 'deadbeef';
  const attestation = buildGateAttestation({ planPath: 'docs/plans/Test.plan.md', planContent, commitSha });
  const statement = buildInTotoStatement(attestation);
  assert.equal(statement._type, IN_TOTO_STATEMENT_TYPE);
  assert.equal(statement.predicateType, ADW_PREDICATE_TYPE);
  assert.deepEqual(verifyGateAttestation(statement, { planContent, commitSha }), { ok: true, errors: [] });
  assert.match(verifyGateAttestation(statement, { planContent, commitSha: '' }).errors.join(' '), /commitSha/);
  assert.match(verifyGateAttestation(attestation, { planContent, commitSha: '' }).errors.join(' '), /commitSha/);

  const tamperedPredicate = { ...statement, predicate: { ...attestation, review: { verdict: 'warn' } } };
  assert.match(verifyGateAttestation(tamperedPredicate).errors.join(' '), /attestationSha256 mismatch/);
  const tamperedSubject = { ...statement, subject: [{ ...statement.subject[0], digest: { sha256: 'bad' } }] };
  assert.match(verifyGateAttestation(tamperedSubject).errors.join(' '), /subject\[0\]\.digest\.sha256 mismatch/);
  assert.match(verifyGateAttestation({ ...statement, _type: 'wrong' }).errors.join(' '), /unexpected in-toto _type/);
  assert.match(verifyGateAttestation({ ...statement, predicateType: 'wrong' }).errors.join(' '), /unexpected predicateType/);
  assert.match(verifyGateAttestation(statement, { planContent: '# Changed\n' }).errors.join(' '), /planSha256 mismatch/);
  assert.match(verifyGateAttestation(statement, { commitSha: 'cafebabe' }).errors.join(' '), /commitSha mismatch/);
  assert.throws(() => buildInTotoStatement({}), /planPath and planSha256/);
});

test('runRoadmapLoop retries identical failures until the circuit breaker trips', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-repeats-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  let calls = 0;
  const result = await runRoadmapLoop(root, {
    run: true,
    max: 5,
    maxRetriesPerPlan: 4,
    maxConsecutiveRepeats: 3,
    ledgerPath: join(root, 'ledger.jsonl'),
    selectQueue: () => ({ state: 'ready', nextPlan: { rel: 'docs/plans/A.plan.md' }, ready: [{ plan: 'docs/plans/A.plan.md' }] }),
    execute: async () => {
      calls++;
      return { ok: false, stage: 'run', error: new Error('same failure') };
    },
  });
  assert.equal(calls, 3);
  assert.equal(result.stoppedReason, 'circuit-breaker');
  assert.equal(result.breaker.consecutiveRepeats, 3);
});

test('runRoadmapLoop continues to the next unmerged plan when continueOnError is enabled', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-continue-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const plans = ['A', 'B'].map((name) => ({ plan: `docs/plans/${name}.plan.md` }));
  const result = await runRoadmapLoop(root, {
    run: true,
    continueOnError: true,
    ledgerPath: join(root, 'ledger.jsonl'),
    selectQueue: () => ({ state: 'ready', nextPlan: plans[0], ready: plans }),
    execute: async (_root, plan) => plan.rel.endsWith('/A.plan.md')
      ? { ok: false, plan: plan.rel, stage: 'run', error: new Error('A failed') }
      : { ok: true, merged: true, plan: plan.rel },
  });
  assert.deepEqual(result.executions.map((entry) => entry.plan), [
    'docs/plans/A.plan.md', 'docs/plans/B.plan.md',
  ]);
  assert.equal(result.stoppedReason, 'no-unmerged-plan');
});

test('runRoadmapLoop skips dependent plans on failure and normalizes transient error paths', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'roadmap-loop-deps-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const plans = [
    { plan: 'docs/plans/A.plan.md' },
    { plan: 'docs/plans/B.plan.md', dependsOn: ['docs/plans/A.plan.md'] },
    { plan: 'docs/plans/C.plan.md', dependsOn: ['docs/plans/B.plan.md'] },
    { plan: 'docs/plans/D.plan.md' },
  ];
  const depResult = await runRoadmapLoop(root, {
    run: true,
    continueOnError: true,
    ledgerPath: join(root, 'ledger-deps.jsonl'),
    selectQueue: () => ({ state: 'ready', nextPlan: plans[0], ready: plans }),
    execute: async (_root, plan) => plan.rel.endsWith('/A.plan.md')
      ? { ok: false, plan: plan.rel, stage: 'run', error: new Error('A failed') }
      : { ok: true, merged: true, plan: plan.rel },
  });
  assert.deepEqual(depResult.executions.map((entry) => entry.plan), [
    'docs/plans/A.plan.md', 'docs/plans/D.plan.md',
  ]);

  let attempt = 0;
  const sigResult = await runRoadmapLoop(root, {
    run: true,
    maxRetriesPerPlan: 3,
    maxConsecutiveRepeats: 2,
    ledgerPath: join(root, 'ledger-sig.jsonl'),
    selectQueue: () => ({ state: 'ready', nextPlan: plans[0], ready: [plans[0]] }),
    execute: async () => {
      attempt++;
      const runId = attempt === 1 ? 'a1b2c3d4' : 'e5f60718';
      return { ok: false, stage: 'run', error: new Error(`failed at /repo/.worktrees/roadmap-foo-${runId}`) };
    },
  });
  assert.equal(attempt, 2);
  assert.equal(sigResult.stoppedReason, 'circuit-breaker');

  let cleanupCalls = 0;
  const cleanupResult = await runRoadmapLoop(root, {
    run: true,
    maxRetriesPerPlan: 3,
    ledgerPath: join(root, 'ledger-cleanup.jsonl'),
    selectQueue: () => ({ state: 'ready', nextPlan: plans[0], ready: [plans[0]] }),
    execute: async () => {
      cleanupCalls++;
      return { ok: false, merged: true, stage: 'cleanup', plan: plans[0].plan, error: new Error('remove failed') };
    },
  });
  assert.equal(cleanupCalls, 1);
  assert.equal(cleanupResult.stoppedReason, 'failed');

  // Resuming after a persisted merged cleanup failure must not re-run the merged plan.
  let resumedCalls = 0;
  const resumedResult = await runRoadmapLoop(root, {
    run: true,
    ledgerPath: join(root, 'ledger-cleanup.jsonl'),
    selectQueue: () => ({ state: 'ready', nextPlan: plans[0], ready: [plans[0]] }),
    execute: async () => { resumedCalls++; return { ok: true, merged: true, plan: plans[0].plan }; },
  });
  assert.equal(resumedCalls, 0);
  assert.equal(resumedResult.stoppedReason, 'no-unmerged-plan');

  // Ambiguous merge-stage failure must stop without blind retry.
  let mergeFailCalls = 0;
  const mergeFailResult = await runRoadmapLoop(root, {
    run: true,
    maxRetriesPerPlan: 3,
    ledgerPath: join(root, 'ledger-merge-fail.jsonl'),
    selectQueue: () => ({ state: 'ready', nextPlan: plans[0], ready: [plans[0]] }),
    execute: async () => {
      mergeFailCalls++;
      return { ok: false, stage: 'merge', plan: plans[0].plan, error: new Error('closeout failed after merge') };
    },
  });
  assert.equal(mergeFailCalls, 1);
  assert.equal(mergeFailResult.stoppedReason, 'failed');

  // Resuming after an ambiguous merge-stage failure must require reconciliation and block dependents.
  let reconcileCalls = 0;
  const reconcileResult = await runRoadmapLoop(root, {
    run: true,
    ledgerPath: join(root, 'ledger-merge-fail.jsonl'),
    selectQueue: () => ({ state: 'ready', nextPlan: plans[0], ready: plans }),
    execute: async (_root, plan) => { reconcileCalls++; return { ok: true, merged: true, plan: plan.rel }; },
  });
  assert.equal(reconcileCalls, 1);
  assert.equal(reconcileResult.executions[0].plan, 'docs/plans/D.plan.md');
  assert.equal(reconcileResult.stoppedReason, 'needs-reconcile');
});

test('check --attest emits verifiable adw-attestation/v1 JSON for a closed-out plan', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adw-attest-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git(['init', '-b', 'main']);
  git(['config', 'user.email', 'test@example.com']);
  git(['config', 'user.name', 'Test']);
  mkdirSync(join(dir, 'docs', 'plans'), { recursive: true });
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  writeFileSync(join(dir, 'scripts', 'ticket.config.json'), JSON.stringify({
    prefix: 'TST',
    tracker: 'local',
    plansDir: 'docs/plans',
    protectedBranches: ['main'],
    captureSources: ['Codex', 'Gemini', 'Claude'],
    requireReview: true,
    requireReviewProvenance: false,
    roadmap: { enforce: false },
  }), 'utf8');
  git(['add', '.']);
  git(['commit', '-m', 'init']);
  git(['checkout', '-b', 'feat/attest']);

  const planPath = 'docs/plans/TST-Plan-Attest-2026-12.plan.md';
  writeFileSync(join(dir, planPath), [
    '---',
    'title: Plan - Feature: Attest Test',
    'ticket: local://TST:TST-Plan-Attest-2026-12',
    'status: in-progress',
    'reviewSession: rev-session-test',
    'agent: Gemini',
    'branch: feat/attest',
    '---',
    '# Attest Test',
    '',
    '## Summary',
    'Test check --attest output.',
    '',
    '## Acceptance criteria',
    '- [x] AC1: Works verified(test): ok',
    '',
    '## Steps',
    '- [x] Step 1 (AC1)',
    '',
    '## Progress log',
  ].join('\n'), 'utf8');
  git(['add', planPath]);
  git(['commit', '-m', 'add plan']);
  execFileSync(
    process.execPath,
    [ticketCli, 'review', planPath, '--agent', 'Codex', '--reviewer-id', 'rev-session-test', '--verdict', 'pass', '--summary', 'looks good'],
    { cwd: dir, encoding: 'utf8' },
  );
  git(['add', planPath]);
  git(['commit', '-m', 'record review']);

  const out = execFileSync(
    process.execPath,
    [ticketCli, 'check', planPath, '--attest', '--no-roadmap'],
    { cwd: dir, encoding: 'utf8' },
  );
  const parsed = JSON.parse(out);
  assert.equal(parsed.schemaVersion, ATTESTATION_SCHEMA_VERSION);
  assert.equal(parsed.planPath, planPath);
  assert.equal(parsed.review.reviewerId, 'rev-session-test');
  assert.equal(verifyGateAttestation(parsed).ok, true);

  const inTotoOut = execFileSync(
    process.execPath,
    [ticketCli, 'check', planPath, '--attest', '--format', 'in-toto', '--no-roadmap'],
    { cwd: dir, encoding: 'utf8' },
  );
  const inToto = JSON.parse(inTotoOut);
  assert.equal(inToto._type, IN_TOTO_STATEMENT_TYPE);
  assert.equal(verifyGateAttestation(inToto).ok, true);
  const bogus = spawnTicket(dir, ['check', planPath, '--attest', '--format', 'bogus', '--no-roadmap']);
  assert.notEqual(bogus.status, 0);

  const adwFile = join(dir, 'attestation-adw.json');
  const inTotoFile = join(dir, 'attestation-in-toto.json');
  const tamperedFile = join(dir, 'attestation-tampered.json');
  const invalidFile = join(dir, 'attestation-invalid.json');
  writeFileSync(adwFile, JSON.stringify(parsed), 'utf8');
  writeFileSync(inTotoFile, JSON.stringify(inToto), 'utf8');
  writeFileSync(tamperedFile, JSON.stringify({ ...parsed, planSha256: 'tampered' }), 'utf8');
  writeFileSync(invalidFile, '{invalid json', 'utf8');
  for (const file of [adwFile, inTotoFile]) {
    const verified = spawnTicket(dir, ['check', planPath, '--verify-attestation', file, '--no-roadmap']);
    assert.equal(verified.status, 0, verified.stderr || verified.stdout);
    assert.equal(JSON.parse(verified.stdout).ok, true);
  }
  const tampered = spawnTicket(dir, ['check', planPath, '--verify-attestation', tamperedFile, '--no-roadmap']);
  assert.notEqual(tampered.status, 0);
  assert.match(tampered.stdout + tampered.stderr, /attestationSha256 mismatch|planSha256 mismatch/);
  const missing = spawnTicket(dir, ['check', planPath, '--verify-attestation', join(dir, 'missing.json'), '--no-roadmap']);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stdout + missing.stderr, /file does not exist/);
  const invalid = spawnTicket(dir, ['check', planPath, '--verify-attestation', invalidFile, '--no-roadmap']);
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stdout + invalid.stderr, /unable to read attestation JSON/);
});
