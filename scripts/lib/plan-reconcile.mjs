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
export function reconcilePlans({ plans = [], prs = [], gitLog = [] } = {}) {
  const merged = [];
  const candidates = [];
  const unknown = [];
  const hasEvidence = prs.length > 0 || gitLog.length > 0;

  for (const plan of plans) {
    const ticket = String(plan.ticket || '').trim();
    const branch = String(plan.branch || '').trim();

    const matchedPr = prs.find((pr) => {
      const isMerged = pr.state === 'MERGED' || Boolean(pr.mergedAt);
      if (!isMerged) return false;
      if (branch && pr.headRefName === branch) return true;
      if (ticket && pr.title && pr.title.includes(ticket)) return true;
      return false;
    });

    const matchedCommit = !matchedPr
      ? gitLog.find((c) => {
          const subj = String(c.subject || '');
          if (ticket && subj.includes(ticket)) return true;
          if (branch && subj.includes(branch)) return true;
          // Squash-merge subject pattern: "feat(scope): title (#123)"
          if (branch && subj.includes(branch.replace(/^(?:feat|fix|chore|docs)\//, '').replace(/-/g, ' '))) return true;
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
