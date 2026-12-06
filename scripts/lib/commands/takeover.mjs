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
  console.log(`Branch: ${branch}`);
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
