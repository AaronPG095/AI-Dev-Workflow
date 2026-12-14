/**
 * Coordinated delivery across repositories for Milestone 3.7.0 (Phases 23-26):
 * - scheduleSharedWork()
 * - integrateParallelChanges()
 * - containPartialFailures()
 * - proveFullPath()
 */

export function scheduleSharedWork({ providerPassed = false, consumers = [], maxWorkers = 2, reportedSpend = null, spendCeiling = 100 } = {}) {
  if (reportedSpend === null || reportedSpend === undefined) {
    return { status: 'paused', reason: 'missing-usage-data', scheduled: [] };
  }
  if (reportedSpend > spendCeiling) {
    return { status: 'paused', reason: 'spend-ceiling-exceeded', scheduled: [] };
  }
  if (!providerPassed) {
    return { status: 'waiting', reason: 'provider-not-passed', scheduled: [] };
  }
  return { status: 'running', scheduled: consumers.slice(0, maxWorkers), queued: consumers.slice(maxWorkers) };
}

export function integrateParallelChanges({ changedUpstream, dependents = {}, cachedResults = {} } = {}) {
  const affected = new Set(dependents[changedUpstream] || []);
  const invalidated = [];
  const reused = [];
  for (const [repo, res] of Object.entries(cachedResults)) {
    if (repo === changedUpstream || affected.has(repo)) invalidated.push(repo);
    else reused.push({ repo, res });
  }
  return { invalidated, reused };
}

export function containPartialFailures({ failedConsumer = null, recoveryApproved = false } = {}) {
  if (!failedConsumer) {
    return { blockOldFieldRemoval: false, allowUnrelatedFinish: true, recoveryWriteAllowed: true };
  }
  return {
    blockOldFieldRemoval: true,
    allowUnrelatedFinish: true,
    recoveryWriteAllowed: Boolean(recoveryApproved),
    failedConsumer,
  };
}

export function proveFullPath({ repos = [] } = {}) {
  const prs = new Set();
  for (const r of repos) {
    if (!r.reviewGateIntact) return { ok: false, reason: 'review-gate-broken', repo: r.name };
    if (prs.has(r.prId)) return { ok: false, reason: 'duplicate-pr', prId: r.prId };
    prs.add(r.prId);
  }
  return { ok: true, repoCount: repos.length, prCount: prs.size };
}

export function runFleetCampaign({ repos = [], spend = 0, spendCeiling = 100, completedRepos = [] } = {}) {
  if (spend > spendCeiling) return { status: 'paused', reason: 'spend-ceiling-exceeded', remaining: repos };
  const done = new Set(completedRepos);
  const remaining = repos.filter((r) => !done.has(r));
  return { status: remaining.length === 0 ? 'completed' : 'running', remaining, completed: Array.from(done) };
}
