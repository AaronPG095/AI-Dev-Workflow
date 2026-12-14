/**
 * Evaluate and improve ADW itself for Milestone 4.0.0 (Phases 27-30):
 * - correlateTraceEvents()
 * - benchmarkWorkflowVariants()
 * - evaluateOfflineCandidate()
 * - stageOptInUpgrade()
 */

export function correlateTraceEvents({ spans = [] } = {}) {
  const seenRetries = new Set();
  const linked = [];
  const unknown = [];
  for (const s of spans) {
    if (s.retryId) {
      if (seenRetries.has(s.retryId)) continue;
      seenRetries.add(s.retryId);
    }
    const clean = { traceId: s.traceId || null, stage: s.stage || 'unknown', cost: s.cost || 0 };
    if (clean.traceId) linked.push(clean);
    else unknown.push(clean);
  }
  return { linked, unknown };
}

export function benchmarkWorkflowVariants({ baseline = {}, candidate = {} } = {}) {
  return {
    baseline: { failures: baseline.failures || 0, elapsedMs: baseline.elapsedMs || 0, cost: baseline.cost || 0, interventions: baseline.interventions || 0 },
    candidate: { failures: candidate.failures || 0, elapsedMs: candidate.elapsedMs || 0, cost: candidate.cost || 0, interventions: candidate.interventions || 0 },
  };
}

export function evaluateOfflineCandidate({ skippedChecks = [], cost = 0, budget = 100, failures = 0 } = {}) {
  if (skippedChecks.length > 0) return { accepted: false, reason: 'skipped-required-checks', skippedChecks };
  if (cost > budget) return { accepted: false, reason: 'budget-exceeded' };
  if (failures > 0) return { accepted: false, reason: 'task-failures' };
  return { accepted: true, reason: 'ok' };
}

export function stageOptInUpgrade({ qualityScore = 1, minQuality = 0.9, cost = 0, maxCost = 100, sampleSize = 0, minSample = 5, separateDecision = false } = {}) {
  if (sampleSize < minSample) return { status: 'hold', reason: 'insufficient-sample', rolledBack: false };
  if (qualityScore < minQuality || cost > maxCost) return { status: 'rolled-back', reason: 'threshold-breached', rolledBack: true };
  if (!separateDecision) return { status: 'pending-decision', reason: 'requires-separate-decision', rolledBack: false };
  return { status: 'ready', reason: 'ok', rolledBack: false };
}

export function runSelfImprovementCycle({ failureCase = '', skippedChecks = [], cost = 0, budget = 100, failures = 0 } = {}) {
  const evalRes = evaluateOfflineCandidate({ skippedChecks, cost, budget, failures });
  if (!evalRes.accepted) {
    return { promoted: false, staged: false, reason: evalRes.reason, regressionFixture: failureCase || null };
  }
  return { promoted: false, staged: true, reason: 'staged-opt-in', regressionFixture: failureCase || null };
}
