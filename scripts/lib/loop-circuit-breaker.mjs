/**
 * In-loop economic and repetition circuit breaker for autonomous agent loops.
 * Trips on hard iteration, token, cost, or consecutive identical repeat limits.
 */
export function createLoopCircuitBreaker({
  maxIterations = 25,
  maxTokens = Infinity,
  maxCostUsd = Infinity,
  maxConsecutiveRepeats = 3,
} = {}) {
  let iterations = 0;
  let totalTokens = 0;
  let totalCostUsd = 0;
  let lastKey = '';
  let consecutiveRepeats = 0;

  function record({ tokens = 0, costUsd = 0, signature = '', error = '' } = {}) {
    iterations += 1;
    if (Number.isFinite(tokens) && tokens > 0) totalTokens += tokens;
    if (Number.isFinite(costUsd) && costUsd > 0) totalCostUsd = Number((totalCostUsd + costUsd).toFixed(6));

    const repeatKey = String(signature || error || '').trim();
    if (repeatKey && repeatKey === lastKey) {
      consecutiveRepeats += 1;
    } else {
      lastKey = repeatKey;
      consecutiveRepeats = repeatKey ? 1 : 0;
    }

    let reason = null;
    if (Number.isFinite(maxIterations) && iterations > maxIterations) {
      reason = `max-iterations:${iterations}>${maxIterations}`;
    } else if (Number.isFinite(maxTokens) && totalTokens > maxTokens) {
      reason = `max-tokens:${totalTokens}>${maxTokens}`;
    } else if (Number.isFinite(maxCostUsd) && totalCostUsd > maxCostUsd) {
      reason = `max-cost-usd:${totalCostUsd}>${maxCostUsd}`;
    } else if (repeatKey && Number.isFinite(maxConsecutiveRepeats) && consecutiveRepeats >= maxConsecutiveRepeats) {
      reason = `repeated-signature:${consecutiveRepeats}`;
    }

    return {
      tripped: reason !== null,
      reason,
      stats: { iterations, totalTokens, totalCostUsd, consecutiveRepeats },
    };
  }

  function snapshot() {
    return { iterations, totalTokens, totalCostUsd, consecutiveRepeats };
  }

  return { record, snapshot };
}
