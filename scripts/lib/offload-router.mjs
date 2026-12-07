export const OFFLOAD_TIERS = ['deterministic', 'ollama', 'verified-free', 'luna', 'sol'];

const DETERMINISTIC_TASKS = new Set(['log_trim', 'format', 'lint', 'extract_json', 'diff_stat']);
const MECHANICAL_TASKS = new Set(['commit_msg', 'classify', 'summarize', 'extract', 'pr_summary', 'explain', 'draft_tests', 'boilerplate']);

/**
 * Resolve the lowest-cost, privacy-compliant execution tier for a task.
 * Pipeline: deterministic -> ollama -> verified-free -> luna -> sol.
 * @param {{ task?: string, privacy?: 'local' | 'non_sensitive', complexity?: 'low' | 'medium' | 'high', available?: Record<string, boolean> }} [opts]
 */
export function resolveOffloadTier({
  task = 'summarize',
  privacy = 'non_sensitive',
  complexity = 'low',
  available = { deterministic: true, ollama: true, 'verified-free': true, luna: true, sol: true },
} = {}) {
  const isAvailable = (tier) => available[tier] !== false;

  if (DETERMINISTIC_TASKS.has(task) && isAvailable('deterministic')) {
    return { tier: 'deterministic', reason: `deterministic transform for ${task}` };
  }

  if (privacy === 'local') {
    if (isAvailable('ollama')) {
      return { tier: 'ollama', reason: 'privacy=local restricts to local Ollama' };
    }
    return { tier: 'blocked', reason: 'privacy=local and local Ollama is unavailable' };
  }

  if (complexity === 'low' || MECHANICAL_TASKS.has(task)) {
    for (const tier of ['ollama', 'verified-free', 'luna', 'sol']) {
      if (isAvailable(tier)) {
        return { tier, reason: `mechanical/low-complexity offload for ${task}` };
      }
    }
  }

  if (complexity === 'medium') {
    for (const tier of ['luna', 'sol']) {
      if (isAvailable(tier)) {
        return { tier, reason: `medium-complexity task routed to ${tier}` };
      }
    }
  }

  if (isAvailable('sol')) {
    return { tier: 'sol', reason: `high-complexity or fallback routed to sol` };
  }
  return { tier: 'blocked', reason: 'no available tier' };
}
