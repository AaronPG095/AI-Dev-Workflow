import { evaluateMatchedPilot } from './pilot-eval.mjs';
import { summarizeCrossSystemEvents } from './event-ledger.mjs';

function summarizePlan(planId, events) {
  const costUsd = events.reduce((sum, event) => (
    Number.isFinite(event?.costUsd) ? sum + event.costUsd : sum
  ), 0);
  const latencyValues = events
    .map((event) => event?.metadata?.latencyMs)
    .filter((value) => Number.isFinite(value) && value >= 0);
  let latencyMs;
  if (latencyValues.length > 0) {
    latencyMs = latencyValues.reduce((sum, value) => sum + value, 0);
  } else {
    let minTimestamp = Infinity;
    let maxTimestamp = -Infinity;
    for (const event of events) {
      const timestamp = Date.parse(event?.timestamp);
      if (!Number.isFinite(timestamp)) continue;
      minTimestamp = Math.min(minTimestamp, timestamp);
      maxTimestamp = Math.max(maxTimestamp, timestamp);
    }
    latencyMs = minTimestamp === Infinity ? 0 : Math.max(0, maxTimestamp - minTimestamp);
  }

  return {
    planId,
    costUsd: Number(costUsd.toFixed(6)),
    latencyMs: Math.max(0, latencyMs),
    passed: events.length > 0 && !events.some((event) => (
      event?.type === 'review-block' || event?.metadata?.failed === true
    )),
    privacyViolation: events.some((event) => (
      event?.metadata?.privacyViolation === true
      || (event?.metadata?.privacy === 'local' && event?.metadata?.usedCloud === true)
    )),
  };
}

export function buildPairsFromLedger(events = [], { baselinePlanIds = [], integratedPlanIds = [] } = {}) {
  if (!Array.isArray(events) || !Array.isArray(baselinePlanIds) || !Array.isArray(integratedPlanIds)) {
    throw new TypeError('events, baselinePlanIds, and integratedPlanIds must be arrays');
  }
  if (baselinePlanIds.length !== integratedPlanIds.length) {
    throw new TypeError('baselinePlanIds and integratedPlanIds must have equal lengths');
  }

  const grouped = new Map();
  for (const event of events) {
    const planId = event?.plan_id ?? event?.planId;
    if (!grouped.has(planId)) grouped.set(planId, []);
    grouped.get(planId).push(event);
  }

  return baselinePlanIds.map((baselinePlanId, index) => ({
    baseline: summarizePlan(baselinePlanId, grouped.get(baselinePlanId) || []),
    integrated: summarizePlan(integratedPlanIds[index], grouped.get(integratedPlanIds[index]) || []),
  }));
}

export function runPairedPilot({ pairs, events, baselinePlanIds, integratedPlanIds, thresholds = {} } = {}) {
  const resolvedPairs = Array.isArray(pairs)
    ? pairs
    : buildPairsFromLedger(events || [], { baselinePlanIds, integratedPlanIds });
  return {
    ...evaluateMatchedPilot(resolvedPairs, thresholds),
    pairs: resolvedPairs,
    ...(Array.isArray(events) ? { ledgerSummary: summarizeCrossSystemEvents(events) } : {}),
  };
}

export function renderPilotReportMarkdown(result, { title = 'Paired Pilot Evaluation Report', date = '2026-12-22' } = {}) {
  const baseline = result?.baseline || {};
  const integrated = result?.integrated || {};
  const deltas = result?.deltas || {};
  const reasons = Array.isArray(result?.reasons) ? result.reasons : [];
  const lines = [
    `# ${title}`,
    '',
    `Date: ${date}`,
    '',
    `**Decision: ${result?.decision || 'unknown'}**`,
    '',
    '## Reasons',
    ...(reasons.length > 0 ? reasons.map((reason) => `- ${reason}`) : ['- None']),
    '',
    '## Results',
    '',
    '| Metric | Baseline | Integrated |',
    '| --- | ---: | ---: |',
    `| Cost USD | ${baseline.costUsd ?? 0} | ${integrated.costUsd ?? 0} |`,
    `| Latency ms | ${baseline.latencyMs ?? 0} | ${integrated.latencyMs ?? 0} |`,
    `| Correctness Rate | ${baseline.correctnessRate ?? 0} | ${integrated.correctnessRate ?? 0} |`,
    '',
    '## Deltas',
    '',
    `- costSavingsPct: ${deltas.costSavingsPct ?? 0}%`,
    `- latencyDeltaPct: ${deltas.latencyDeltaPct ?? 0}%`,
    `- correctnessDelta: ${deltas.correctnessDelta ?? 0}`,
    `- Privacy violations: ${result?.privacyViolations ?? 0}`,
    `- Pair count: ${result?.pairCount ?? 0}`,
    '',
  ];
  return lines.join('\n');
}
