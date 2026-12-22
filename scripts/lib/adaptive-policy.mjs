/**
 * Evaluate an opt-in sandbox phase-adaptive policy candidate against a baseline
 * policy using predeclared thresholds, automatically rolling back on degradation.
 */
export function evaluatePolicyCandidate({
  baseline,
  candidate,
  metrics = {},
  thresholds = {},
  optIn = false,
} = {}) {
  if (!baseline || typeof baseline !== 'object') {
    throw new TypeError('baseline policy must be an object');
  }
  if (!candidate || typeof candidate !== 'object') {
    throw new TypeError('candidate policy must be an object');
  }

  const maxCorrectionRate = Number.isFinite(thresholds.maxCorrectionRate) ? thresholds.maxCorrectionRate : 0.1;
  const maxRefetchRate = Number.isFinite(thresholds.maxRefetchRate) ? thresholds.maxRefetchRate : 0.2;
  const maxCostUsd = Number.isFinite(thresholds.maxCostUsd) ? thresholds.maxCostUsd : Infinity;
  const minCorrectnessRate = Number.isFinite(thresholds.minCorrectnessRate) ? thresholds.minCorrectnessRate : 1;

  if (!optIn) {
    return {
      action: 'hold',
      rolledBack: false,
      activePolicy: baseline,
      reasons: ['opt-in-disabled'],
    };
  }

  const failures = [];
  if ((metrics.privacyViolations ?? 0) > 0) {
    failures.push(`privacy-violations:${metrics.privacyViolations}`);
  }
  if (Number.isFinite(metrics.correctnessRate) && metrics.correctnessRate < minCorrectnessRate) {
    failures.push(`correctness-below-threshold:${metrics.correctnessRate}<${minCorrectnessRate}`);
  }
  if (Number.isFinite(metrics.correctionRate) && metrics.correctionRate > maxCorrectionRate) {
    failures.push(`correction-rate-above-threshold:${metrics.correctionRate}>${maxCorrectionRate}`);
  }
  if (Number.isFinite(metrics.refetchRate) && metrics.refetchRate > maxRefetchRate) {
    failures.push(`refetch-rate-above-threshold:${metrics.refetchRate}>${maxRefetchRate}`);
  }
  if (Number.isFinite(metrics.costUsd) && metrics.costUsd > maxCostUsd) {
    failures.push(`cost-above-threshold:${metrics.costUsd}>${maxCostUsd}`);
  }

  if (failures.length > 0) {
    return {
      action: 'rollback',
      rolledBack: true,
      activePolicy: baseline,
      reasons: failures,
    };
  }

  return {
    action: 'promote',
    rolledBack: false,
    activePolicy: candidate,
    reasons: ['meets-adaptive-policy-thresholds'],
  };
}
