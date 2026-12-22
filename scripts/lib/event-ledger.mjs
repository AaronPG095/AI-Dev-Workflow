import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const EVENT_SOURCES = new Set(['adw', 'context-plane', 'router']);
export const DEFAULT_EVENT_LEDGER_PATH = '.adw/events.jsonl';

/**
 * Append one normalized cross-system event to a local JSONL ledger (strictly append-only).
 */
export function appendEvent(ledgerPath, event = {}) {
  if (!ledgerPath || typeof ledgerPath !== 'string') {
    throw new TypeError('ledgerPath must be a non-empty string');
  }
  const source = String(event.source || '').trim().toLowerCase();
  if (!EVENT_SOURCES.has(source)) {
    throw new TypeError(`Invalid event source "${source}" (expected adw, context-plane, or router)`);
  }
  const type = String(event.type || '').trim();
  if (!type) {
    throw new TypeError('event.type must be a non-empty string');
  }
  const normalized = {
    timestamp: event.timestamp || new Date().toISOString(),
    source,
    type,
    session_id: event.session_id ?? event.sessionId ?? null,
    plan_id: event.plan_id ?? event.planId ?? null,
    phase: event.phase ?? 'idle',
    ...(Number.isFinite(event.costUsd) ? { costUsd: event.costUsd } : {}),
    ...(typeof event.cacheHit === 'boolean' ? { cacheHit: event.cacheHit } : {}),
    ...(typeof event.correction === 'boolean' ? { correction: event.correction } : {}),
    ...(typeof event.refetch === 'boolean' ? { refetch: event.refetch } : {}),
    ...(event.metadata && typeof event.metadata === 'object' ? { metadata: event.metadata } : {}),
  };
  mkdirSync(dirname(ledgerPath), { recursive: true });
  appendFileSync(ledgerPath, `${JSON.stringify(normalized)}\n`, 'utf8');
  return normalized;
}

/**
 * Read all events from a local JSONL event ledger. Missing files return [].
 * Malformed JSONL lines are safely skipped.
 */
export function readEvents(ledgerPath) {
  if (!ledgerPath || !existsSync(ledgerPath)) return [];
  const raw = readFileSync(ledgerPath, 'utf8');
  const events = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') events.push(parsed);
    } catch {
      // Skip malformed JSONL lines so observability reads fail gracefully.
    }
  }
  return events;
}

const OTEL_OP_BY_SOURCE = {
  adw: 'invoke_agent',
  'context-plane': 'execute_tool',
  router: 'chat',
};

/**
 * Map normalized ledger events to OpenTelemetry GenAI (`gen_ai.*`) span objects.
 * Defaults to strict `NO_CONTENT` capture; pass `captureContent: 'SPAN_ONLY'` to include message fields.
 */
export function exportOtelGenAiSpans(
  events = [],
  { captureContent = 'NO_CONTENT', serviceName = 'adw', planId } = {},
) {
  if (!Array.isArray(events)) {
    throw new TypeError('events must be an array');
  }
  const filtered = planId === undefined
    ? events
    : events.filter((e) => (e?.plan_id ?? e?.planId) === planId);
  const includeContent = captureContent === 'SPAN_ONLY';

  return filtered.map((e) => {
    const source = String(e?.source || 'adw').toLowerCase();
    const op = OTEL_OP_BY_SOURCE[source] || 'invoke_agent';
    const meta = e?.metadata && typeof e.metadata === 'object' ? e.metadata : {};
    const attributes = {
      'gen_ai.operation.name': op,
      'gen_ai.agent.name': serviceName,
      'adw.source': source,
      'adw.event_type': String(e?.type || 'unknown'),
      'adw.phase': String(e?.phase || 'idle'),
    };
    const pid = e?.plan_id ?? e?.planId;
    if (pid != null) attributes['adw.plan_id'] = String(pid);
    const sid = e?.session_id ?? e?.sessionId;
    if (sid != null) attributes['gen_ai.agent.id'] = String(sid);
    if (typeof meta.provider === 'string' && meta.provider) attributes['gen_ai.provider.name'] = meta.provider;
    if (typeof meta.model === 'string' && meta.model) attributes['gen_ai.request.model'] = meta.model;
    if (Number.isFinite(meta.inputTokens ?? meta.input_tokens)) {
      attributes['gen_ai.usage.input_tokens'] = meta.inputTokens ?? meta.input_tokens;
    }
    if (Number.isFinite(meta.outputTokens ?? meta.output_tokens)) {
      attributes['gen_ai.usage.output_tokens'] = meta.outputTokens ?? meta.output_tokens;
    }
    if (Number.isFinite(meta.cacheReadInputTokens ?? meta.cache_read_input_tokens)) {
      attributes['gen_ai.usage.cache_read.input_tokens'] = meta.cacheReadInputTokens ?? meta.cache_read_input_tokens;
    }
    if (Number.isFinite(e?.costUsd)) attributes['adw.cost_usd'] = e.costUsd;
    if (typeof e?.cacheHit === 'boolean') attributes['adw.cache_hit'] = e.cacheHit;
    if (includeContent) {
      if (meta.inputMessages !== undefined) attributes['gen_ai.input.messages'] = JSON.stringify(meta.inputMessages);
      if (meta.outputMessages !== undefined) attributes['gen_ai.output.messages'] = JSON.stringify(meta.outputMessages);
    }
    const modelSuffix = attributes['gen_ai.request.model'] ? ` ${attributes['gen_ai.request.model']}` : '';
    return {
      name: `${op}${modelSuffix}`,
      serviceName,
      timestamp: e?.timestamp || null,
      attributes,
    };
  });
}

/**
 * Join ADW, ContextPlane, and Router events and compute end-to-end observability metrics.
 */
export function summarizeCrossSystemEvents(events = [], { planId } = {}) {
  if (!Array.isArray(events)) {
    throw new TypeError('events must be an array');
  }
  const filtered = planId === undefined
    ? events
    : events.filter((e) => (e?.plan_id ?? e?.planId) === planId);

  const eventCountsBySource = { adw: 0, 'context-plane': 0, router: 0 };
  const sessionIds = new Set();
  let totalCostUsd = 0;
  let routerCalls = 0;
  let cacheHits = 0;
  let contextFetches = 0;
  let refetches = 0;
  let adwSteps = 0;
  let corrections = 0;

  for (const e of filtered) {
    const src = e?.source;
    if (src && Object.hasOwn(eventCountsBySource, src)) eventCountsBySource[src] += 1;
    const sid = e?.session_id ?? e?.sessionId;
    if (sid) sessionIds.add(sid);
    if (Number.isFinite(e?.costUsd)) totalCostUsd += e.costUsd;

    if (src === 'router') {
      routerCalls += 1;
      if (e.cacheHit === true) cacheHits += 1;
    }
    if (src === 'context-plane') {
      contextFetches += 1;
      if (e.refetch === true || e.type === 'refetch') refetches += 1;
    }
    if (src === 'adw') {
      adwSteps += 1;
      if (e.correction === true || e.type === 'correction' || e.type === 'review-block') corrections += 1;
    }
  }

  return {
    ...(planId !== undefined ? { planId } : {}),
    totalEvents: filtered.length,
    joinedSessions: sessionIds.size,
    eventCountsBySource,
    totalCostUsd: Number(totalCostUsd.toFixed(6)),
    cacheHitRate: routerCalls === 0 ? 0 : Number((cacheHits / routerCalls).toFixed(4)),
    refetchRate: contextFetches === 0 ? 0 : Number((refetches / contextFetches).toFixed(4)),
    correctionRate: adwSteps === 0 ? 0 : Number((corrections / adwSteps).toFixed(4)),
  };
}
