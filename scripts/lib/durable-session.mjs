/**
 * Durable session primitives for Milestone 3.5.0 (Phases 15-18):
 * - rebuildDurableHistory()
 * - verifyScopedPermission()
 * - transferPlanCheckpoint()
 * - buildLocalOpsView()
 */

export function rebuildDurableHistory(events = []) {
  const seen = new Set();
  const decisions = [];
  const attempts = [];
  const results = [];
  for (const ev of events) {
    if (!ev || (ev.eventId && seen.has(ev.eventId))) continue;
    if (ev.eventId) seen.add(ev.eventId);
    if (ev.type === 'decision') decisions.push(ev);
    else if (ev.type === 'attempt') attempts.push(ev);
    else if (ev.type === 'result') results.push(ev);
  }
  return { schemaVersion: 1, totalEvents: seen.size || events.length, decisions, attempts, results };
}

export function verifyScopedPermission({ approval, scope, revision, action, now = Date.now() } = {}) {
  if (!approval || approval.revoked) return { allowed: false, reason: 'revoked-or-missing' };
  if (approval.scope !== scope) return { allowed: false, reason: 'scope-mismatch' };
  if (approval.revision && revision && approval.revision !== revision) return { allowed: false, reason: 'revision-mismatch' };
  if (Array.isArray(approval.actions) && action && !approval.actions.includes(action)) return { allowed: false, reason: 'action-not-permitted' };
  const exp = approval.expiresAt ? Date.parse(approval.expiresAt) : Infinity;
  if (Number.isFinite(exp) && exp <= now) return { allowed: false, reason: 'expired' };
  return { allowed: true, reason: 'ok' };
}

export function transferPlanCheckpoint({ planKey, fromClient, toClient, currentHead, expectedHead, registry } = {}) {
  if (!planKey || !toClient || !registry) return { transferred: false, reason: 'invalid-args' };
  if (expectedHead && currentHead && expectedHead !== currentHead) return { transferred: false, reason: 'head-mismatch' };
  const cur = registry.get(planKey);
  if (cur && cur.owner !== fromClient) return { transferred: false, reason: 'not-current-owner' };
  const next = { planKey, owner: toClient, head: currentHead || expectedHead || '', transferredAt: new Date().toISOString() };
  registry.set(planKey, next);
  return { transferred: true, claim: next };
}

export function buildLocalOpsView({ plans = [], ledger = [], usageReportUrl = null } = {}) {
  return {
    plans: plans.map((p) => ({
      plan: p.path || p.plan,
      dependsOn: p.dependsOn || [],
      owner: p.owner || null,
      lastVerifiedStep: p.lastVerifiedStep || null,
      pendingDecisions: p.pendingDecisions || [],
    })),
    ledgerCount: ledger.length,
    usageReportUrl,
  };
}
