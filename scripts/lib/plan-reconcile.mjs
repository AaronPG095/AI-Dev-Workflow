/**
 * Reconcile plans against PRs and Git history (including squash merges).
 * Read-only: never mutates plan files or remote state.
 */

/**
 * @typedef {{ path: string, ticket?: string, branch?: string }} PlanRef
 * @typedef {{ number?: number, headRefName?: string, state?: string, mergedAt?: string, title?: string }} PrRef
 * @typedef {{ sha?: string, subject?: string }} GitCommitRef
 */

/**
 * Reconcile plans against merged PRs and git commits.
 * @param {{ plans: PlanRef[], prs?: PrRef[], gitLog?: GitCommitRef[] }} opts
 * @returns {{ merged: Array<any>, candidates: Array<any>, unknown: Array<any> }}
 */
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasExactToken(haystack, token) {
  if (!haystack || !token) return false;
  const re = new RegExp(`(?:^|[^A-Za-z0-9_./-])${escapeRegExp(token)}(?=$|[^A-Za-z0-9_./-])`);
  return re.test(String(haystack));
}

export function reconcilePlans({ plans = [], prs = [], gitLog = [] } = {}) {
  const merged = [];
  const candidates = [];
  const unknown = [];
  const hasEvidence = prs.length > 0 || gitLog.length > 0;

  for (const plan of plans) {
    const ticket = String(plan.devTicketKey || plan.ticket || '').trim();
    const branch = String(plan.branch || '').trim();

    const matchedPr = prs.find((pr) => {
      const isMerged = pr.state === 'MERGED' || Boolean(pr.mergedAt);
      if (!isMerged) return false;
      if (branch && pr.headRefName === branch) return true;
      if (ticket && hasExactToken(pr.title, ticket)) return true;
      return false;
    });

    const matchedCommit = !matchedPr
      ? gitLog.find((c) => {
          const subj = String(c.subject || '');
          if (ticket && hasExactToken(subj, ticket)) return true;
          if (branch && hasExactToken(subj, branch)) return true;
          return false;
        })
      : null;

    if (matchedPr || matchedCommit) {
      merged.push({
        ...plan,
        status: 'merged',
        evidence: matchedPr ? `pr:${matchedPr.number || matchedPr.headRefName}` : `git:${matchedCommit.sha || matchedCommit.subject}`,
      });
    } else if (!hasEvidence || (!ticket && !branch)) {
      unknown.push({ ...plan, status: 'unknown', reason: !hasEvidence ? 'no-pr-or-git-evidence' : 'missing-ticket-and-branch' });
    } else {
      candidates.push({ ...plan, status: 'candidate' });
    }
  }

  return { merged, candidates, unknown };
}
