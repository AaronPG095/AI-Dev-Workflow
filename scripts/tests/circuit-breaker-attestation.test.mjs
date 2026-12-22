import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLoopCircuitBreaker } from '../lib/loop-circuit-breaker.mjs';
import {
  ATTESTATION_SCHEMA_VERSION,
  buildGateAttestation,
  verifyGateAttestation,
} from '../lib/gate-attestation.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const ticketCli = join(repoRoot, 'scripts', 'ticket.mjs');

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
    [ticketCli, 'review', planPath, '--agent', 'Codex', '--reviewer-id', 'rev-test', '--verdict', 'pass', '--summary', 'looks good'],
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
  assert.equal(verifyGateAttestation(parsed).ok, true);
});
