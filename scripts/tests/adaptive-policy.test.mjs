import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePolicyCandidate } from '../lib/adaptive-policy.mjs';

const baseline = { name: 'baseline', contextTokens: 8000, preferLocal: true };
const candidate = { name: 'adaptive-v1', contextTokens: 12000, preferLocal: true };

test('evaluatePolicyCandidate holds baseline when optIn is false', () => {
  const res = evaluatePolicyCandidate({
    baseline,
    candidate,
    metrics: { correctnessRate: 1, correctionRate: 0, refetchRate: 0, costUsd: 0.01, privacyViolations: 0 },
    optIn: false,
  });
  assert.equal(res.action, 'hold');
  assert.equal(res.rolledBack, false);
  assert.deepEqual(res.activePolicy, baseline);
  assert.deepEqual(res.reasons, ['opt-in-disabled']);
});

test('evaluatePolicyCandidate promotes candidate when opted in and all thresholds pass', () => {
  const res = evaluatePolicyCandidate({
    baseline,
    candidate,
    metrics: { correctnessRate: 1, correctionRate: 0.05, refetchRate: 0.1, costUsd: 0.05, privacyViolations: 0 },
    thresholds: { minCorrectnessRate: 1, maxCorrectionRate: 0.1, maxRefetchRate: 0.2, maxCostUsd: 0.1 },
    optIn: true,
  });
  assert.equal(res.action, 'promote');
  assert.equal(res.rolledBack, false);
  assert.deepEqual(res.activePolicy, candidate);
});

test('evaluatePolicyCandidate rolls back automatically on degradation or privacy violation', () => {
  const res = evaluatePolicyCandidate({
    baseline,
    candidate,
    metrics: { correctnessRate: 0.9, correctionRate: 0.25, refetchRate: 0.5, costUsd: 0.2, privacyViolations: 1 },
    thresholds: { minCorrectnessRate: 1, maxCorrectionRate: 0.1, maxRefetchRate: 0.2, maxCostUsd: 0.1 },
    optIn: true,
  });
  assert.equal(res.action, 'rollback');
  assert.equal(res.rolledBack, true);
  assert.deepEqual(res.activePolicy, baseline);
  assert.equal(res.reasons.length, 5);
});
