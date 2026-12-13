/**
 * Delivery planner for Milestone 3.4.0 (Phases 11-14):
 * - captureOutcomeSpec()
 * - mapFederatedImpact()
 * - compareDeliveryStrategies()
 * - draftWorkBreakdown()
 */

export function captureOutcomeSpec({ scenarios = [], exclusions = [], constraints = [], unresolved = [], conflicts = [] } = {}) {
  return {
    scenarios,
    exclusions,
    constraints,
    unresolved,
    compatible: conflicts.length === 0,
    conflicts,
  };
}

export function mapFederatedImpact({ declaredDeps = [], contextPlaneEdges = [], sourceRevision = '' } = {}) {
  const affected = new Map();
  for (const d of declaredDeps) {
    affected.set(d.repo, { repo: d.repo, kind: 'confirmed', reason: d.reason || 'declared-dependency' });
  }
  for (const e of contextPlaneEdges) {
    if (!affected.has(e.repo)) {
      affected.set(e.repo, { repo: e.repo, kind: e.confirmed ? 'confirmed' : 'guess', reason: e.reason || 'contextplane-impact' });
    }
  }
  return {
    sourceRevision,
    incompleteCoverage: !sourceRevision,
    affected: Array.from(affected.values()),
  };
}

export function compareDeliveryStrategies({ nodes = [], edges = [] } = {}) {
  // Detect cycles via Kahn's algorithm
  const inDegree = new Map(nodes.map((n) => [n, 0]));
  const adj = new Map(nodes.map((n) => [n, []]));
  for (const [from, to] of edges) {
    if (!adj.has(from)) adj.set(from, []);
    adj.get(from).push(to);
    inDegree.set(to, (inDegree.get(to) || 0) + 1);
  }
  const q = nodes.filter((n) => (inDegree.get(n) || 0) === 0);
  const order = [];
  while (q.length) {
    const cur = q.shift();
    order.push(cur);
    for (const nxt of adj.get(cur) || []) {
      inDegree.set(nxt, inDegree.get(nxt) - 1);
      if (inDegree.get(nxt) === 0) q.push(nxt);
    }
  }
  if (order.length !== nodes.length) {
    return { ok: false, reason: 'cycle-detected', order: [] };
  }
  return {
    ok: true,
    order,
    strategies: [
      { name: 'coordinated-release', parallelizable: false, criticalPathLength: order.length },
      { name: 'backward-compatible-migration', parallelizable: true, criticalPathLength: order.length },
    ],
  };
}

export function draftWorkBreakdown({ scenarios = [], drafts = [] } = {}) {
  const covered = new Set(drafts.map((d) => d.scenario));
  const orphanRequirements = scenarios.filter((s) => !covered.has(s));
  return {
    drafts,
    orphanRequirements,
    ticketsCreated: 0,
  };
}
