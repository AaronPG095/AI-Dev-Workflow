/**
 * Select takeover candidate deterministically:
 * 1. Verified handoff plan
 * 2. Matching current branch
 * 3. Single candidate; otherwise report ambiguous competing candidates
 */
export function selectTakeoverCandidate({ candidates = [], handoff = null, currentBranch = '' } = {}) {
  if (handoff?.verified && handoff?.plan) {
    const byHandoff = candidates.find((c) => c.path === handoff.plan || (handoff.ticket && c.ticket === handoff.ticket));
    if (byHandoff) return { selected: byHandoff, ambiguous: false, reason: 'verified-handoff', candidates };
  }
  if (currentBranch && currentBranch !== '(detached)') {
    const byBranch = candidates.filter((c) => c.branch === currentBranch);
    if (byBranch.length === 1) return { selected: byBranch[0], ambiguous: false, reason: 'matching-branch', candidates };
    if (byBranch.length > 1) return { selected: null, ambiguous: true, reason: 'multiple-branch-matches', candidates: byBranch };
  }
  if (candidates.length === 1) return { selected: candidates[0], ambiguous: false, reason: 'single-candidate', candidates };
  if (candidates.length > 1) return { selected: null, ambiguous: true, reason: 'competing-candidates', candidates };
  return { selected: null, ambiguous: false, reason: 'none', candidates: [] };
}

/**
 * Resolve the next action for `$adw-continue`.
 * @param {{ plan?: { path: string, approved?: boolean, openSteps?: string[] } | null, nextApprovedPlan?: { path: string } | null, nextReadyItem?: string | null, hasConflicts?: boolean }} opts
 */
export function resolveContinueAction({
  plan = null,
  nextApprovedPlan = null,
  nextReadyItem = null,
  hasConflicts = false,
} = {}) {
  if (hasConflicts) {
    return { action: 'stop', reason: 'git-conflicts' };
  }
  if (plan) {
    if (plan.approved === false) {
      return { action: 'stop', reason: 'missing-approval', plan: plan.path };
    }
    const openSteps = Array.isArray(plan.openSteps) ? plan.openSteps : [];
    if (openSteps.length > 0) {
      return { action: 'resume', plan: plan.path, command: `node scripts/ticket.mjs resume ${plan.path}`, nextStep: openSteps[0] };
    }
  }
  if (nextApprovedPlan) {
    return { action: 'resume-next', plan: nextApprovedPlan.path, command: `node scripts/ticket.mjs resume ${nextApprovedPlan.path}` };
  }
  if (nextReadyItem) {
    return { action: 'propose', item: nextReadyItem };
  }
  return { action: 'stop', reason: 'no-approved-work' };
}

/**
 * Create a versioned ADW handoff record shared across Antigravity, Codex, Claude, and Cursor.
 */
export function createHandoffRecord({
  planKey,
  branch,
  head,
  lastVerifiedStep = null,
  nextAction = '',
  blockers = [],
  client = 'codex',
  tokenHudContext = null,
} = {}) {
  return {
    schemaVersion: 1,
    client,
    planKey: String(planKey || ''),
    branch: String(branch || ''),
    head: String(head || ''),
    lastVerifiedStep,
    nextAction: String(nextAction || ''),
    blockers: Array.isArray(blockers) ? blockers : [],
    ...(tokenHudContext ? { tokenHudContext } : {}),
    createdAt: new Date().toISOString(),
  };
}

/**
 * Recheck a handoff record against current Git branch and HEAD.
 */
export function recheckHandoffAgainstGit(record, { branch = '', head = '' } = {}) {
  if (!record || typeof record !== 'object') {
    return { valid: false, stale: true, reason: 'missing-record' };
  }
  const staleBranch = Boolean(record.branch && branch && record.branch !== branch);
  const staleHead = Boolean(record.head && head && record.head !== head);
  if (staleBranch || staleHead) {
    return {
      valid: false,
      stale: true,
      reason: staleBranch ? 'branch-mismatch' : 'head-mismatch',
    };
  }
  return { valid: true, stale: false, reason: 'ok' };
}

/**
 * Detect queue exhaustion: distinguish blocked, held, and completed work.
 * Offer `$adw-era` only when the approved queue is exhausted.
 */
export function detectQueueExhaustion({ plans = [] } = {}) {
  const blocked = plans.filter((p) => p.status === 'blocked');
  const held = plans.filter((p) => p.status === 'held');
  const completed = plans.filter((p) => p.status === 'completed' || p.status === 'merged');
  const active = plans.filter((p) => p.status === 'approved' || p.status === 'in-progress');
  const exhausted = active.length === 0 && blocked.length === 0 && held.length === 0;
  return {
    exhausted,
    offerAdwEra: exhausted,
    autoPromote: false,
    counts: {
      active: active.length,
      blocked: blocked.length,
      held: held.length,
      completed: completed.length,
    },
  };
}

export async function takeover(ctx) {
  const { git, allPlans, architectureBlueprints, section, execFileSync, repoRoot } = ctx;
  const branch = git(['symbolic-ref', '--short', 'HEAD'], { allowFail: true }) || '(detached)';
  const divergence = git(['rev-list', '--left-right', '--count', 'origin/main...HEAD'], {
    allowFail: true,
  });
  const [behind, ahead] = divergence.split(/\s+/);
  const worktrees = git(['worktree', 'list'], { allowFail: true });
  const status = git(['--no-optional-locks', 'status', '--porcelain', '--untracked-files=all'], {
    allowFail: true,
  });
  const dirtyCount = status ? status.split(/\r?\n/).length : 0;
  const activePlans = allPlans().filter((plan) => plan.meta.status === 'in-progress');
  const activeBlueprints = architectureBlueprints().filter((blueprint) => blueprint.status === 'active');
  
  console.log('=== Session Takeover Brief ===');
  const rebaseMerge = git(['rev-parse', '--git-path', 'rebase-merge'], { allowFail: true });
  const rebaseApply = git(['rev-parse', '--git-path', 'rebase-apply'], { allowFail: true });
  console.log(`Branch: ${branch}`);
  console.log(`Rebase paths: merge=${rebaseMerge || 'none'}, apply=${rebaseApply || 'none'}`);
  console.log(`origin/main: ${divergence ? `${behind} behind, ${ahead} ahead` : 'comparison unavailable'}`);
  console.log(`Worktrees:\n${worktrees || '  (unavailable)'}`);
  console.log(`Dirty files: ${dirtyCount}`);
  console.log('Open PRs:');
  try {
    const pulls = JSON.parse(execFileSync('gh', ['pr', 'list', '--state', 'open', '--json', 'number,title,headRefName'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }));
    if (!pulls.length) console.log('  (none)');
    for (const pr of pulls) console.log(`  #${pr.number} ${pr.title} (${pr.headRefName})`);
  } catch {
    console.log('  (unavailable via gh)');
  }
  console.log('Active plans:');
  if (!activePlans.length) console.log('  (none)');
  for (const plan of activePlans) {
    const latest = (section(plan.body, 'Progress log') || '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .at(-1);
    console.log(`  ${plan.rel} (${plan.meta.branch || 'branch unset'})`);
    console.log(`    Latest progress: ${latest || '(none)'}`);
  }
  console.log('Active blueprints:');
  if (!activeBlueprints.length) console.log('  (none)');
  for (const blueprint of activeBlueprints) console.log(`  ${blueprint.rel}`);
  
  const currentPlan = activePlans.find((plan) => plan.meta.branch === branch)
    || activePlans.find((plan) => !plan.meta.branch);
  if (currentPlan) {
    console.log(`Recommended next: Read ${currentPlan.rel} and continue at its first open step or verify it for review.`);
  } else if (activePlans.length) {
    const plan = activePlans[0];
    console.log(`Recommended next: Read ${plan.rel} and locate its branch ${plan.meta.branch} in the worktree list.`);
  } else {
    console.log(`Recommended next: ${dirtyCount ? 'Inspect the dirty files with git status --short.' : 'Run node scripts/ticket.mjs ready to find a plan to start.'}`);
  }
}
