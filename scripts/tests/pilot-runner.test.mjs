import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPairsFromLedger,
  renderPilotReportMarkdown,
  runPairedPilot,
} from '../lib/pilot-runner.mjs';

test('buildPairsFromLedger creates paired summaries from plan IDs', () => {
  const events = [
    { plan_id: 'base', costUsd: 0.1, timestamp: '2026-01-01T00:00:00Z' },
    { planId: 'base', costUsd: 0.2, timestamp: '2026-01-01T00:00:01Z' },
    { planId: 'int', costUsd: 0.1, metadata: { latencyMs: 400 } },
  ];
  const [pair] = buildPairsFromLedger(events, { baselinePlanIds: ['base'], integratedPlanIds: ['int'] });
  assert.deepEqual(pair.baseline, {
    planId: 'base', costUsd: 0.3, latencyMs: 1000, passed: true, privacyViolation: false,
  });
  assert.deepEqual(pair.integrated, {
    planId: 'int', costUsd: 0.1, latencyMs: 400, passed: true, privacyViolation: false,
  });
});

test('buildPairsFromLedger validates arrays and equal plan ID lengths', () => {
  assert.throws(() => buildPairsFromLedger([], { baselinePlanIds: ['base'], integratedPlanIds: [] }), TypeError);
  assert.throws(() => buildPairsFromLedger({}, { baselinePlanIds: [], integratedPlanIds: [] }), TypeError);
});

test('buildPairsFromLedger marks privacy violations and review blocks', () => {
  const [pair] = buildPairsFromLedger([
    { planId: 'base', type: 'complete' },
    { planId: 'int', type: 'complete', metadata: { privacy: 'local', usedCloud: true } },
    { planId: 'int', type: 'review-block' },
  ], { baselinePlanIds: ['base'], integratedPlanIds: ['int'] });
  assert.equal(pair.baseline.passed, true);
  assert.equal(pair.integrated.passed, false);
  assert.equal(pair.integrated.privacyViolation, true);
});

test('buildPairsFromLedger sums metadata latency, fails on metadata.failed, and handles empty plans', () => {
  const [pair, emptyPair] = buildPairsFromLedger([
    { planId: 'base', timestamp: '2026-01-01T00:00:00Z', metadata: { latencyMs: 120 } },
    { planId: 'base', timestamp: '2026-01-01T00:00:10Z', metadata: { latencyMs: 80 } },
    { planId: 'int', metadata: { failed: true } },
  ], { baselinePlanIds: ['base', 'empty'], integratedPlanIds: ['int', 'empty-int'] });
  assert.equal(pair.baseline.latencyMs, 200);
  assert.equal(pair.integrated.passed, false);
  assert.equal(emptyPair.baseline.passed, false);
  assert.equal(emptyPair.integrated.passed, false);
});

test('runPairedPilot accepts direct pairs and returns evaluator output', () => {
  const pairs = [{
    baseline: { costUsd: 0.1, latencyMs: 1000, passed: true },
    integrated: { costUsd: 0.05, latencyMs: 900, passed: true },
  }];
  const result = runPairedPilot({ pairs });
  assert.equal(result.decision, 'adopt');
  assert.equal(result.pairs, pairs);
  assert.equal(result.deltas.costSavingsPct, 50);
});

test('runPairedPilot derives pairs and summarizes ledger events', () => {
  const events = [
    { source: 'adw', type: 'complete', planId: 'base', costUsd: 0.1 },
    { source: 'adw', type: 'complete', planId: 'int', costUsd: 0.05 },
  ];
  const result = runPairedPilot({ events, baselinePlanIds: ['base'], integratedPlanIds: ['int'] });
  assert.equal(result.decision, 'adopt');
  assert.equal(result.pairs.length, 1);
  assert.equal(result.ledgerSummary.totalEvents, 2);
});

test('runPairedPilot rejects a ledger-derived privacy violation', () => {
  const events = [
    { planId: 'base', type: 'complete' },
    { planId: 'int', type: 'complete', metadata: { privacyViolation: true } },
  ];
  const result = runPairedPilot({ events, baselinePlanIds: ['base'], integratedPlanIds: ['int'] });
  assert.equal(result.decision, 'reject');
  assert.equal(result.privacyViolations, 1);
});

test('renderPilotReportMarkdown includes decision, table, deltas, and counts', () => {
  const markdown = renderPilotReportMarkdown({
    decision: 'adopt', reasons: ['meets-pilot-thresholds'],
    baseline: { costUsd: 1, latencyMs: 100, correctnessRate: 1 },
    integrated: { costUsd: 0.5, latencyMs: 90, correctnessRate: 1 },
    deltas: { costSavingsPct: 50, latencyDeltaPct: -10, correctnessDelta: 0 },
    privacyViolations: 0, pairCount: 2,
  });
  assert.match(markdown, /^# Paired Pilot Evaluation Report/m);
  assert.match(markdown, /\*\*Decision: adopt\*\*/);
  assert.match(markdown, /\| Cost USD \| 1 \| 0\.5 \|/);
  assert.match(markdown, /costSavingsPct: 50%/);
  assert.match(markdown, /Pair count: 2/);
});
