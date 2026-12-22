import { createHash } from 'node:crypto';
import { assertLocalPrivacy, validateExecutionContext } from './execution-context.mjs';

function normalizePrompt(prompt) {
  return String(prompt ?? '').replace(/\r\n?/g, '\n').trim();
}

function makeCacheKey({ context, task, prompt }) {
  const identity = JSON.stringify({
    schema_version: context.schema_version,
    revision: context.revision ?? 'unknown',
    task: String(task ?? '').trim(),
    privacy: context.privacy,
    prompt: normalizePrompt(prompt),
  });
  return createHash('sha256').update(identity, 'utf8').digest('hex');
}

/** Build a Router request carrying validated ADW context and a revision-aware cache key. */
export function buildRouterRequest({ context, task, prompt = '', localAvailable = false, ...options } = {}) {
  const validation = validateExecutionContext(context);
  if (!validation.ok) {
    throw new TypeError(`Invalid adw-context/v1 context: ${validation.errors.join('; ')}`);
  }

  const privacy = assertLocalPrivacy(context, { localAvailable });
  if (!privacy.ok) {
    return { ok: false, blocked: true, reason: 'local-unavailable', allowCloudFallback: false };
  }
  if (options.privacy !== undefined && options.privacy !== context.privacy) {
    throw new TypeError('Router request privacy must match executionContext.privacy');
  }
  if (context.privacy === 'local' && options.allowCloudFallback === true) {
    throw new TypeError('Local privacy forbids cloud fallback');
  }

  const normalizedPrompt = normalizePrompt(prompt);
  return {
    ok: true,
    ...options,
    privacy: context.privacy,
    allowCloudFallback: context.privacy === 'local' ? false : options.allowCloudFallback,
    task: String(task ?? '').trim(),
    prompt: normalizedPrompt,
    executionContext: context,
    cacheKey: makeCacheKey({ context, task, prompt: normalizedPrompt }),
  };
}

function firstFinite(...values) {
  return values.find((value) => Number.isFinite(value)) ?? 0;
}

function isCacheHit(record) {
  return record?.cacheHit === true || record?.cache_hit === true || record?.cached === true;
}

function isLocalCall(record) {
  const provider = record?.provider ?? record?.route ?? record?.source ?? record?.tier;
  return ['local', 'ollama'].includes(String(provider ?? '').toLowerCase()) || record?.local === true;
}

/** Aggregate Router usage records for one plan, accepting common snake_case and camelCase fields. */
export function attributeInferenceUsage(records = [], { planId } = {}) {
  if (!Array.isArray(records)) throw new TypeError('records must be an array');
  const matching = records.filter((record) => {
    const recordPlan = record?.planId ?? record?.plan_id ?? record?.executionContext?.plan_id;
    return planId === undefined || recordPlan === planId;
  });

  let cacheHits = 0;
  let totalCostUsd = 0;
  let promptTokens = 0;
  let completionTokens = 0;
  let localCalls = 0;
  for (const record of matching) {
    if (isCacheHit(record)) cacheHits += 1;
    totalCostUsd += firstFinite(record?.costUsd, record?.cost_usd, record?.usage?.costUsd, record?.usage?.cost_usd);
    promptTokens += firstFinite(record?.promptTokens, record?.prompt_tokens, record?.usage?.promptTokens, record?.usage?.prompt_tokens);
    completionTokens += firstFinite(record?.completionTokens, record?.completion_tokens, record?.usage?.completionTokens, record?.usage?.completion_tokens);
    if (isLocalCall(record)) localCalls += 1;
  }

  const totalCalls = matching.length;
  return {
    ...(planId !== undefined ? { planId } : {}),
    totalCalls,
    cacheHits,
    cacheHitRate: totalCalls === 0 ? 0 : cacheHits / totalCalls,
    totalCostUsd,
    promptTokens,
    completionTokens,
    localCalls,
    cloudCalls: totalCalls - localCalls,
  };
}
