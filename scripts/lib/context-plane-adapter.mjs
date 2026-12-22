import { validateExecutionContext } from './execution-context.mjs';

const DEFAULT_MAX_TOKENS = 12000;

function estimateTokens(value) {
  return Math.ceil(Buffer.byteLength(String(value), 'utf8') / 4);
}

function budgetFor(context, maxTokens) {
  const requested = maxTokens === undefined || !Number.isFinite(maxTokens)
    ? DEFAULT_MAX_TOKENS
    : Math.max(0, Math.floor(maxTokens));
  const contractBudget = context.budget?.context_tokens;
  return Number.isFinite(contractBudget) && contractBudget >= 0
    ? Math.min(requested, Math.floor(contractBudget))
    : requested;
}

function truncateToTokens(text, maxTokens) {
  const source = String(text ?? '');
  if (estimateTokens(source) <= maxTokens) return { text: source, truncated: false };
  const maxBytes = maxTokens * 4;
  let end = Math.min(source.length, maxBytes);
  while (end > 0 && Buffer.byteLength(source.slice(0, end), 'utf8') > maxBytes) end -= 1;
  if (end > 0 && /[\uD800-\uDBFF]/.test(source[end - 1])) end -= 1;
  return { text: source.slice(0, end).trimEnd(), truncated: true };
}

function contextError(context) {
  const result = validateExecutionContext(context);
  if (!result.ok) throw new TypeError(`Invalid adw-context/v1 context: ${result.errors.join('; ')}`);
}

/** Build a deterministic, budgeted request payload for ContextPlane tools. */
export function buildBoundedContextRequest({
  context,
  query = '',
  maxTokens = DEFAULT_MAX_TOKENS,
  path,
  focus_files,
  depth,
  limit,
} = {}) {
  contextError(context);
  const budget = budgetFor(context, maxTokens);
  const bounded = truncateToTokens(query, budget);
  const request = {
    query: bounded.text,
    maxTokens: budget,
    executionContext: context,
    ...(path ? { path } : {}),
    ...(Array.isArray(focus_files) ? { focus_files: [...focus_files] } : {}),
    ...(Number.isInteger(depth) ? { depth } : {}),
    ...(Number.isInteger(limit) ? { limit } : {}),
  };
  const usedTokens = estimateTokens(bounded.text);
  const gaps = bounded.truncated ? [{ type: 'truncation', reason: 'request-exceeded-token-budget', omitted: 'query-tail' }] : [];
  const ledger = [{ type: 'request', session_id: context.session_id, plan_id: context.plan_id, maxTokens: budget, usedTokens }];
  for (const gap of gaps) ledger.push({ ...gap, type: 'gap', gap_type: gap.type, session_id: context.session_id, plan_id: context.plan_id });
  return {
    degraded: false,
    request,
    usage: { maxTokens: budget, usedTokens, truncated: bounded.truncated },
    ledger,
    gaps,
  };
}

function extractEntries(pack) {
  if (Array.isArray(pack)) return pack;
  if (Array.isArray(pack?.entries)) return pack.entries;
  if (Array.isArray(pack?.results)) return pack.results;
  const entries = [];
  for (const key of ['repo_map', 'maps', 'impact', 'impact_summary', 'symbols', 'review_pack']) {
    if (pack?.[key] === undefined || pack[key] === null) continue;
    const values = Array.isArray(pack[key]) ? pack[key] : [pack[key]];
    for (const value of values) entries.push({ type: key, ...((value && typeof value === 'object') ? value : { content: value }) });
  }
  if (entries.length) return entries;
  if (typeof pack?.content === 'string') return [{ type: 'context', content: pack.content }];
  if (Array.isArray(pack?.content)) return pack.content.map((item) => ({ type: 'context', content: item?.text ?? item }));
  return [];
}

function safeStringify(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function entryType(entry) {
  return typeof entry?.type === 'string' && entry.type.trim() ? entry.type : 'context';
}

function fitEntry(type, source, maxTokens) {
  const fits = (content) => estimateTokens(JSON.stringify({ type, content })) <= maxTokens;
  if (!fits('')) return null;
  let low = 0;
  let high = source.length;
  let best = '';
  while (low <= high) {
    let middle = Math.floor((low + high) / 2);
    if (middle > 0 && /[\uD800-\uDBFF]/.test(source[middle - 1])) middle -= 1;
    const candidate = source.slice(0, middle);
    if (fits(candidate)) {
      best = candidate;
      low = Math.floor((low + high) / 2) + 1;
    } else {
      high = middle - 1;
    }
  }
  return { entry: { type, content: best }, truncated: best.length < source.length };
}

/** Normalize and budget a ContextPlane pack while returning appendable ledger records. */
export function summarizeContextPack({
  context,
  pack,
  available = true,
  maxTokens = DEFAULT_MAX_TOKENS,
} = {}) {
  contextError(context);
  if (!available) {
    return {
      degraded: true,
      reason: 'context-plane-unavailable',
      entries: [],
      gaps: [{ type: 'availability', reason: 'context-plane-unavailable' }],
      ledger: [{ type: 'gap', session_id: context.session_id, plan_id: context.plan_id, reason: 'context-plane-unavailable' }],
      usage: { maxTokens: budgetFor(context, maxTokens), usedTokens: 0, truncated: false },
    };
  }

  const budget = budgetFor(context, maxTokens);
  let remaining = budget;
  const entries = [];
  const gaps = Array.isArray(pack?.gaps)
    ? pack.gaps.map((gap) => ({
      type: typeof gap?.type === 'string' ? gap.type : 'provider',
      source: 'provider',
      reason: String(gap?.reason || gap?.type || 'context-plane-gap'),
    }))
    : [];
  const sourceEntries = extractEntries(pack);
  for (let index = 0; index < sourceEntries.length; index += 1) {
    const source = sourceEntries[index];
    if (remaining <= 0) {
      gaps.push({ type: 'truncation', reason: 'context-pack-exceeded-token-budget', index });
      continue;
    }
    const type = entryType(source);
    const text = safeStringify(source);
    const fitted = fitEntry(type, text, remaining);
    if (!fitted) {
      gaps.push({ type: 'truncation', reason: 'context-pack-entry-excluded-by-token-budget', index });
      continue;
    }
    entries.push(fitted.entry);
    remaining -= estimateTokens(JSON.stringify(fitted.entry));
    if (fitted.truncated) gaps.push({ type: 'truncation', reason: 'context-pack-entry-truncated', index });
  }

  const usedTokens = budget - remaining;
  const ledger = [{ type: 'usage', session_id: context.session_id, plan_id: context.plan_id, maxTokens: budget, usedTokens, entryCount: entries.length }];
  for (const gap of gaps) ledger.push({ ...gap, type: 'gap', gap_type: gap.type, session_id: context.session_id, plan_id: context.plan_id });
  return {
    degraded: false,
    entries,
    gaps,
    ledger,
    usage: { maxTokens: budget, usedTokens, truncated: gaps.some((gap) => gap.type === 'truncation') },
  };
}
