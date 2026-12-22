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
 */
export function readEvents(ledgerPath) {
  if (!ledgerPath || !existsSync(ledgerPath)) return [];
  const raw = readFileSync(ledgerPath, 'utf8');
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));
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
