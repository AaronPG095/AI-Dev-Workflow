import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMatchedPilot } from '../lib/pilot-eval.mjs';

test('evaluateMatchedPilot adopts when cost improves with equal correctness and zero privacy violations', () => {
  const report = evaluateMatchedPilot([
    {
      task: 't1',
      baseline: { costUsd: 0.1, latencyMs: 1000, passed: true },
      integrated: { costUsd: 0.06, latencyMs: 900, passed: true, privacy: 'local', usedCloud: false },
    },
    {
      task: 't2',
      baseline: { costUsd: 0.1, latencyMs: 1000, passed: true },
      integrated: { costUsd: 0.04, latencyMs: 1100, passed: true, privacy: 'non_sensitive', usedCloud: true },
    },
  ], { minCostSavingsPct: 20, maxLatencyDeltaPct: 10 });

  assert.equal(report.decision, 'adopt');
  assert.equal(report.privacyViolations, 0);
  assert.equal(report.deltas.costSavingsPct, 50);
  assert.equal(report.deltas.latencyDeltaPct, 0);
  assert.equal(report.deltas.correctnessDelta, 0);
});

test('evaluateMatchedPilot rejects on any privacy violation or correctness regression', () => {
  const privacyFail = evaluateMatchedPilot([
    {
      task: 't1',
      baseline: { costUsd: 0.1, latencyMs: 1000, passed: true },
      integrated: { costUsd: 0.01, latencyMs: 500, passed: true, privacy: 'local', usedCloud: true },
    },
  ]);
  assert.equal(privacyFail.decision, 'reject');
  assert.equal(privacyFail.privacyViolations, 1);

  const correctnessFail = evaluateMatchedPilot([
    {
      task: 't1',
      baseline: { costUsd: 0.1, latencyMs: 1000, passed: true },
      integrated: { costUsd: 0.01, latencyMs: 500, passed: false },
    },
  ]);
  assert.equal(correctnessFail.decision, 'reject');
  assert.ok(correctnessFail.reasons.includes('correctness-regressed'));
});

test('evaluateMatchedPilot holds on empty pairs or missed cost/latency thresholds', () => {
  assert.equal(evaluateMatchedPilot([]).decision, 'hold');
  const slow = evaluateMatchedPilot([
    {
      task: 't1',
      baseline: { costUsd: 0.1, latencyMs: 1000, passed: true },
      integrated: { costUsd: 0.08, latencyMs: 1500, passed: true },
    },
  ], { minCostSavingsPct: 10, maxLatencyDeltaPct: 20 });
  assert.equal(slow.decision, 'hold');
  assert.ok(slow.reasons[0].startsWith('latency-above-threshold'));
});
