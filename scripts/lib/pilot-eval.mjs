/**
 * Compare matched baseline vs. integrated benchmark runs on cost, latency,
 * correctness, and zero privacy violations, returning a deterministic decision.
 */
export function evaluateMatchedPilot(pairs = [], thresholds = {}) {
  if (!Array.isArray(pairs)) {
    throw new TypeError('pairs must be an array');
  }
  const minCostSavingsPct = Number.isFinite(thresholds.minCostSavingsPct) ? thresholds.minCostSavingsPct : 0;
  const maxLatencyDeltaPct = Number.isFinite(thresholds.maxLatencyDeltaPct) ? thresholds.maxLatencyDeltaPct : 25;

  let baselineCostUsd = 0;
  let integratedCostUsd = 0;
  let baselineLatencyMs = 0;
  let integratedLatencyMs = 0;
  let baselinePassed = 0;
  let integratedPassed = 0;
  let privacyViolations = 0;

  for (const pair of pairs) {
    const b = pair?.baseline || {};
    const i = pair?.integrated || {};
    baselineCostUsd += Number.isFinite(b.costUsd) ? b.costUsd : 0;
    integratedCostUsd += Number.isFinite(i.costUsd) ? i.costUsd : 0;
    baselineLatencyMs += Number.isFinite(b.latencyMs) ? b.latencyMs : 0;
    integratedLatencyMs += Number.isFinite(i.latencyMs) ? i.latencyMs : 0;
    if (b.passed === true) baselinePassed += 1;
    if (i.passed === true) integratedPassed += 1;
    if (i.privacyViolation === true || (i.privacy === 'local' && i.usedCloud === true)) {
      privacyViolations += 1;
    }
  }

  const count = pairs.length;
  const baselineCorrectnessRate = count === 0 ? 0 : Number((baselinePassed / count).toFixed(4));
  const integratedCorrectnessRate = count === 0 ? 0 : Number((integratedPassed / count).toFixed(4));
  const costDeltaUsd = Number((integratedCostUsd - baselineCostUsd).toFixed(6));
  const costSavingsPct = baselineCostUsd === 0
    ? 0
    : Number((((baselineCostUsd - integratedCostUsd) / baselineCostUsd) * 100).toFixed(2));
  const latencyDeltaMs = Math.round(integratedLatencyMs - baselineLatencyMs);
  const latencyDeltaPct = baselineLatencyMs === 0
    ? 0
    : Number((((integratedLatencyMs - baselineLatencyMs) / baselineLatencyMs) * 100).toFixed(2));

  let decision = 'adopt';
  const reasons = [];
  if (count === 0) {
    decision = 'hold';
    reasons.push('no-matched-pairs');
  } else if (privacyViolations > 0) {
    decision = 'reject';
    reasons.push(`privacy-violations:${privacyViolations}`);
  } else if (integratedCorrectnessRate < baselineCorrectnessRate) {
    decision = 'reject';
    reasons.push('correctness-regressed');
  } else if (costSavingsPct < minCostSavingsPct) {
    decision = 'hold';
    reasons.push(`cost-savings-below-threshold:${costSavingsPct}<${minCostSavingsPct}`);
  } else if (latencyDeltaPct > maxLatencyDeltaPct) {
    decision = 'hold';
    reasons.push(`latency-above-threshold:${latencyDeltaPct}>${maxLatencyDeltaPct}`);
  } else {
    reasons.push('meets-pilot-thresholds');
  }

  return {
    pairCount: count,
    baseline: {
      costUsd: Number(baselineCostUsd.toFixed(6)),
      latencyMs: Math.round(baselineLatencyMs),
      correctnessRate: baselineCorrectnessRate,
    },
    integrated: {
      costUsd: Number(integratedCostUsd.toFixed(6)),
      latencyMs: Math.round(integratedLatencyMs),
      correctnessRate: integratedCorrectnessRate,
    },
    deltas: {
      costDeltaUsd,
      costSavingsPct,
      latencyDeltaMs,
      latencyDeltaPct,
      correctnessDelta: Number((integratedCorrectnessRate - baselineCorrectnessRate).toFixed(4)),
    },
    privacyViolations,
    decision,
    reasons,
  };
}
