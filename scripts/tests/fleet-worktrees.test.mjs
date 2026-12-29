import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, cpSync, rmSync, existsSync, readdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { join, basename } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { scripts, url, defaultNotionConfig, fixture, empty, repository, changedPlan, mergedPull, completionState } from './helpers.mjs';


test('worktree .env fallback reads NOTION_TOKEN from main checkout', (t) => {
  const f = fixture(t, `ticket: ${url}\npr: ${repository.url}/pull/1\n`, [completionState(), { body: {} }]);
  f.git('init', '-b', 'main');
  f.git('add', '.');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'base',
  );
  writeFileSync(
    join(f.root, '.env'),
    'NOTION_TOKEN="main-repo-secret-token"\n',
  );

  const wt = join(f.root, '.worktrees/wt-test');
  f.git('worktree', 'add', wt, '-b', 'feat/wt');
  const r = f.run('done', [], undefined, {
    envOverrides: { NOTION_TOKEN: '' },
    cwd: wt,
    github: [repository, mergedPull(1, f.git('rev-parse', 'HEAD')), [[changedPlan]]],
  });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.calls.map((call) => call.method), ['GET', 'PATCH']);
});

test('wt command lists worktrees and supports prune in dry-run mode', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: https://www.notion.so/test\n',
  );
  f.git('init', '-b', 'main');
  f.git('add', '.');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'init',
  );

  const rList = f.run('wt', ['list'], [], { omitPlan: true });
  assert.equal(rList.status, 0, rList.stderr);

  const rPrune = f.run('wt', ['prune', '--dry-run'], [], { omitPlan: true });
  assert.equal(rPrune.status, 0, rPrune.stderr);
  assert.match(rPrune.stdout, /Prune complete: 0 worktree\(s\) pruned\./);
});

test('switch command navigates to main checkout, creates worktrees, and supports --path', (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  // Switch to main
  const rMain = f.run('switch', ['main'], [], { omitPlan: true });
  assert.equal(rMain.status, 0, rMain.stderr);
  assert.match(rMain.stdout, /Already on main repository checkout/);

  // Switch to main with --path outputs raw repoRoot
  const rMainPath = f.run('switch', ['main', '--path'], [], { omitPlan: true });
  assert.equal(rMainPath.status, 0, rMainPath.stderr);
  assert.equal(rMainPath.stdout.trim(), f.root);

  // Create .env in root
  writeFileSync(join(f.root, '.env'), 'SECRET_TOKEN=xyz123\n');

  // Switch to plan creates worktree on-demand and propagates .env
  const rPlanSwitch = f.run('switch', [f.plan], [], { omitPlan: true });
  assert.equal(rPlanSwitch.status, 0, rPlanSwitch.stderr);
  assert.match(rPlanSwitch.stdout, /Created worktree at/);

  const wtDir = join(f.root, '.worktrees', 'test');
  assert.equal(existsSync(wtDir), true, 'worktree directory should exist');
  assert.equal(
    existsSync(join(wtDir, '.env')),
    true,
    'worktree should inherit .env',
  );

  // Switching again detects existing worktree
  const rPlanExisting = f.run('switch', [f.plan], [], { omitPlan: true });
  assert.equal(rPlanExisting.status, 0, rPlanExisting.stderr);
  assert.match(rPlanExisting.stdout, /Worktree exists at:/);

  // Switching with --path returns path
  const rPlanPath = f.run('switch', [f.plan, '--path'], [], { omitPlan: true });
  assert.equal(rPlanPath.status, 0, rPlanPath.stderr);
  assert.equal(rPlanPath.stdout.trim(), wtDir);

  // Switch with --no-create on non-existent branch fails
  const rNoCreate = f.run(
    'switch',
    ['non-existent-branch', '--no-create'],
    [],
    {
      omitPlan: true,
    },
  );
  assert.equal(rNoCreate.status, 1);
  assert.match(rNoCreate.stderr, /worktree does not exist/);
});

test('fleet dashboard and fleet --worktrees report multi-repo status', (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  // Dashboard table
  const rFleet = f.run('fleet', [], [], { omitPlan: true });
  assert.equal(rFleet.status, 0, rFleet.stderr);
  assert.match(rFleet.stdout, /=== Fleet Status Dashboard/);
  assert.match(
    rFleet.stdout,
    /Repo\s+Branch\s+Tree\s+WT\s+Active Plan\s+Review/,
  );

  // Worktrees listing
  const rWt = f.run('fleet', ['--worktrees'], [], { omitPlan: true });
  assert.equal(rWt.status, 0, rWt.stderr);
  assert.match(rWt.stdout, /main/);
});

test('fleet verify runs verification across repositories and reports summary', (t) => {
  const f = fixture(t, '', [], {
    verify: {
      test: 'node -e "console.log(\'fleet-verify-ok\')"',
    },
  });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  const rVerify = f.run('fleet', ['verify'], [], { omitPlan: true });
  assert.equal(rVerify.status, 0, rVerify.stderr);
  assert.match(rVerify.stdout, /=== Fleet Verification/);
  assert.match(rVerify.stdout, /PASS/);
  assert.match(rVerify.stdout, /Fleet Verification: \d+ passed/);
});

test('wave command renders dashboard status and spawns worktrees', (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  // Status check
  const rStatus = f.run('wave', ['--status'], [], { omitPlan: true });
  assert.equal(rStatus.status, 0, rStatus.stderr);
  assert.match(rStatus.stdout, /=== Wave Orchestration Dashboard ===/);

  // Spawn worktrees for planned plans
  const plan2 = join(f.root, 'docs/plans/FO-Plan-Wave-Worker.plan.md');
  writeFileSync(
    plan2,
    `---\ntitle: Plan - Feature: Wave Worker\nstatus: planned\nbranch: feat/wave-worker\n---\n# Wave Worker\n\n## Acceptance criteria\n- [ ] Criterion A\n\n## Steps\n- [ ] Step A\n`,
  );

  const rSpawn = f.run(
    'wave',
    ['docs/plans/FO-Plan-Wave-Worker.plan.md', '--spawn'],
    [],
    { omitPlan: true },
  );
  assert.equal(rSpawn.status, 0, rSpawn.stderr);
  assert.match(rSpawn.stdout, /=== Wave Orchestration: Spawning 1 Worktree/);
  assert.match(rSpawn.stdout, /Wave spawn complete: 1 worktree\(s\) active/);
  const wtDir = join(f.root, '.worktrees/wave-worker');
  assert.ok(existsSync(wtDir));

  // Verify plan doc was synced into worktree
  const wtPlanPath = join(wtDir, 'docs/plans/FO-Plan-Wave-Worker.plan.md');
  assert.ok(existsSync(wtPlanPath));

  // Simulate subagent progress in worktree
  writeFileSync(
    wtPlanPath,
    `---\ntitle: Plan - Feature: Wave Worker\nstatus: in-progress\nbranch: feat/wave-worker\nworktree: wave-worker\n---\n# Wave Worker\n\n## Acceptance criteria\n- [x] Criterion A verified: pass\n\n## Steps\n- [ ] Step A\n`,
  );

  // wave --status reads live worktree progress (1/2 completed)
  const rLive = f.run('wave', ['--status'], [], { omitPlan: true });
  assert.equal(rLive.status, 0, rLive.stderr);
  assert.match(rLive.stdout, /FO-Plan-Wave-Worker\s+feat\/wave-worker\s+\.worktrees\/wave-worker\s+1\/2/);

  // Closed plans filtering
  const planClosed = join(f.root, 'docs/plans/FO-Plan-Closed.plan.md');
  writeFileSync(
    planClosed,
    `---\ntitle: Plan - Feature: Closed\nstatus: done\nbranch: main\n---\n# Closed\n`,
  );
  const rFilter = f.run('wave', ['--status'], [], { omitPlan: true });
  assert.doesNotMatch(rFilter.stdout, /FO-Plan-Closed/);

  const rAll = f.run('wave', ['--status', '--all'], [], { omitPlan: true });
  assert.match(rAll.stdout, /FO-Plan-Closed/);
});

test("wave uses registered branches and keeps sibling worktree progress", (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  const planContent = (branch, complete = false) =>
    `---\ntitle: Plan - Feature: Worker\nstatus: in-progress\nbranch: ${branch}\nworktree: ${basename(f.root)}\n---\n` +
    `## Acceptance criteria\n- [${complete ? 'x' : ' '}] Criterion${complete ? ' verified: pass' : ''}\n\n` +
    `## Steps\n- [${complete ? 'x' : ' '}] Implement\n`;
  for (let i = 0; i < 6; i++)
    writeFileSync(join(f.root, `docs/plans/FO-Plan-Historical-${i}.plan.md`), planContent(`old/${i}`, true));
  const first = 'docs/plans/FO-Plan-One.plan.md';
  const second = 'docs/plans/FO-Plan-Two.plan.md';
  writeFileSync(join(f.root, first), planContent('feat/shared'));
  writeFileSync(join(f.root, second), planContent('fix/shared'));

  const dry = f.run('wave', ['--spawn', '--dry-run'], [], { omitPlan: true });
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /\[dry-run\] 2 worktree target\(s\)/);
  assert.doesNotMatch(dry.stdout, /Historical/);
  assert.equal(existsSync(join(f.root, '.worktrees')), false);

  const spawned = f.run('wave', ['--spawn'], [], { omitPlan: true });
  assert.equal(spawned.status, 0, spawned.stderr);
  const switched = (branch) => f.run('switch', [branch, '--path'], [], { omitPlan: true }).stdout.trim();
  const one = switched('feat/shared');
  const two = switched('fix/shared');
  assert.notEqual(one, two);
  assert.equal(readFileSync(join(f.root, first), 'utf8'), planContent('feat/shared'));
  const live = join(two, second);
  const progress = readFileSync(live, 'utf8').replace('- [ ] Implement', '- [x] Implement');
  writeFileSync(live, progress);
  const rerun = f.run('wave', [second, '--spawn'], [], { omitPlan: true });
  assert.equal(rerun.status, 0, rerun.stderr);
  assert.equal(readFileSync(live, 'utf8'), progress);

  const worker = [join(one, 'scripts/ticket.mjs')];
  const fromSibling = execFileSync(process.execPath, [...worker, 'wave', '--status'], {
    cwd: one, encoding: 'utf8',
  });
  assert.match(fromSibling, /FO-Plan-Two\s+fix\/shared\s+\.worktrees\/shared-\w+\s+1\/2/);
  const main = execFileSync(process.execPath, [...worker, 'switch', 'main', '--path'], {
    cwd: one, encoding: 'utf8',
  });
  assert.equal(main.trim(), f.root);
});

test("wt prune preserves dirty, locked, and invoking worktrees", (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  const parent = join(f.root, '.worktrees');
  for (const name of ['current', 'dirty', 'locked', 'clean']) {
    f.git('worktree', 'add', '-b', `feat/${name}`, join(parent, name));
  }
  f.git('worktree', 'lock', join(parent, 'locked'));
  writeFileSync(join(parent, 'dirty', 'untracked.txt'), 'preserve');
  const current = join(parent, 'current');
  const worker = [join(current, 'scripts/ticket.mjs'), 'wt', 'prune', '--all'];
  const dry = execFileSync(process.execPath, [...worker, '--dry-run'], { cwd: current, encoding: 'utf8' });
  assert.match(dry, /\[dry-run\] 1 worktree\(s\) eligible/);
  assert.equal(existsSync(join(parent, 'clean')), true);
  const result = execFileSync(process.execPath, worker, { cwd: current, encoding: 'utf8' });
  assert.match(result, /Prune complete: 1 worktree\(s\) pruned/);
  for (const name of ['current', 'dirty', 'locked']) assert.ok(existsSync(join(parent, name)));
  assert.equal(existsSync(join(parent, 'clean')), false);
});

test('wave --check and wave --prune verify and clean closed wave worktrees safely', (t) => {
  const f = fixture(
    t,
    '',
    [],
    {
      tracker: 'local',
      verify: { test: 'node -e "console.log(\'wave-test-ok\')"' },
      hygiene: { disallowedPatterns: ['.tmp', '.worktrees'] },
    },
  );
  rmSync(join(f.root, 'docs/plans/FO-Plan-Test.plan.md'), { force: true });
  writeFileSync(join(f.root, '.gitignore'), '.worktrees/\n');
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  const planPass = 'docs/plans/FO-Plan-Wave-Pass.plan.md';
  const planFail = 'docs/plans/FO-Plan-Wave-Fail.plan.md';
  writeFileSync(
    join(f.root, planFail),
    `---\ntitle: Plan - Feature: Wave Fail\nticket: local://FO:FO-Plan-Wave-Fail\nstatus: in-progress\nbranch: feat/wave-fail\n---\n# Wave Fail\n\n## Acceptance criteria\n- [ ] Criterion F\n\n## Steps\n- [ ] Step F\n`,
  );

  // Add completed pass worktree and spawn fail worktree
  f.git('worktree', 'add', '-b', 'feat/wave-pass', join(f.root, '.worktrees/wave-pass'));
  mkdirSync(join(f.root, '.worktrees/wave-pass/docs/plans'), { recursive: true });
  writeFileSync(
    join(f.root, '.worktrees/wave-pass', planPass),
    `---\ntitle: Plan - Feature: Wave Pass\nticket: local://FO:FO-Plan-Wave-Pass\nstatus: in-progress\nbranch: feat/wave-pass\nworktree: wave-pass\n---\n# Wave Pass\n\n## Acceptance criteria\n- [x] Criterion P verified: pass\n\n## Steps\n- [x] Step P\n`,
  );
  execFileSync('git', ['-C', join(f.root, '.worktrees/wave-pass'), 'add', '.'], { stdio: 'ignore' });
  execFileSync('git', ['-C', join(f.root, '.worktrees/wave-pass'), 'commit', '-m', 'complete pass plan'], { stdio: 'ignore' });

  const spawned = f.run('wave', [planFail, '--spawn'], [], { omitPlan: true });
  assert.equal(spawned.status, 0, spawned.stderr);
  const failWt = join(f.root, '.worktrees/wave-fail');
  mkdirSync(join(failWt, '.tmp'), { recursive: true });
  writeFileSync(join(failWt, '.tmp/junk.txt'), 'junk');

  // Check detects hygiene & open plan problems in wave-fail while wave-pass is clean
  const chkFail = f.run('wave', ['--check'], [], { omitPlan: true });
  assert.equal(chkFail.status, 1);
  assert.match(chkFail.stdout, /FO-Plan-Wave-Pass\s+\.worktrees\/wave-pass\s+0\s+clean\s+PASS/);
  assert.match(chkFail.stdout, /FO-Plan-Wave-Fail\s+\.worktrees\/wave-fail\s+2 issue\(s\)\s+1 fail\s+FAIL/);
  assert.match(chkFail.stdout, /\[hygiene\] Disallowed temporary or build artifact: \.tmp\/junk\.txt/);
  assert.match(chkFail.stderr, /wave --check detected failing worktree/);

  // Fix wave-fail and verify --check --test passes across active wave worktrees
  rmSync(join(failWt, '.tmp'), { recursive: true, force: true });
  writeFileSync(
    join(failWt, planFail),
    `---\ntitle: Plan - Feature: Wave Fail\nticket: local://FO:FO-Plan-Wave-Fail\nstatus: in-progress\nbranch: feat/wave-fail\nworktree: wave-fail\n---\n# Wave Fail\n\n## Acceptance criteria\n- [x] Criterion F verified: pass\n\n## Steps\n- [x] Step F\n`,
  );
  execFileSync('git', ['-C', failWt, 'add', '.'], { stdio: 'ignore' });
  execFileSync('git', ['-C', failWt, 'commit', '-m', 'finish fail plan'], { stdio: 'ignore' });

  const chkPass = f.run('wave', ['--check', '--test'], [], { omitPlan: true });
  assert.equal(chkPass.status, 0, chkPass.stderr);
  assert.match(chkPass.stdout, /Wave check passed: 2 worktree\(s\) clean/);

  // Merge only wave-pass into main so only wave-pass is eligible for default wave --prune
  f.git('merge', '--no-ff', 'feat/wave-pass', '-m', 'merge wave pass');
  const dryPrune = f.run('wave', ['--prune', '--dry-run'], [], { omitPlan: true });
  assert.equal(dryPrune.status, 0, dryPrune.stderr);
  assert.match(dryPrune.stdout, /\[dry-run\] 1 worktree\(s\) eligible/);

  const pruned = f.run('wave', ['--prune'], [], { omitPlan: true });
  assert.equal(pruned.status, 0, pruned.stderr);
  assert.match(pruned.stdout, /Prune complete: 1 worktree\(s\) pruned/);
  assert.equal(existsSync(join(f.root, '.worktrees/wave-pass')), false);
  assert.equal(existsSync(failWt), true);

  // Also assert starterConfig alignment in workflow-manifest.json
  const manifest = JSON.parse(readFileSync(join(scripts, 'workflow-manifest.json'), 'utf8'));
  assert.equal(manifest.starterConfig.verify?.test, 'npm test');
  assert.equal(manifest.starterConfig.agentic?.maxRetries, 3);
  assert.deepEqual(manifest.starterConfig.hygiene?.disallowedPatterns, ['.tmp', 'test-results', 'coverage', '.worktrees']);
});

test('fleet/overview active-plan parity, ci-check archive validation/exemption, and hook --fleet with custom hooksPath', (t) => {
  // Part 1 & 3: multi-repo fleet fixture with custom plansDir and core.hooksPath
  const fleetRoot = mkdtempSync(join(tmpdir(), 'ticket-fleet-polish-'));
  t.after(() => rmSync(fleetRoot, { recursive: true, force: true }));

  const initRepo = (name, cfg, setupFn) => {
    const dir = join(fleetRoot, name);
    mkdirSync(join(dir, 'scripts'), { recursive: true });
    copyFileSync(join(scripts, 'ticket.mjs'), join(dir, 'scripts/ticket.mjs'));
    if (existsSync(join(scripts, 'lib'))) {
      cpSync(join(scripts, 'lib'), join(dir, 'scripts/lib'), { recursive: true });
    }
    writeFileSync(
      join(dir, 'scripts/ticket.config.json'),
      JSON.stringify({ ...defaultNotionConfig, tracker: 'local', ...cfg }, null, 2),
    );
    const git = (...args) =>
      execFileSync('git', args, {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
    git('init');
    git('config', 'user.name', 'Test');
    git('config', 'user.email', 'test@example.com');
    git('checkout', '-B', 'main');
    setupFn(dir, git);
    return dir;
  };

  const repoA = initRepo(
    'repo-a',
    { knownRepos: ['repo-a', 'repo-b'] },
    (dir, git) => {
      mkdirSync(join(dir, 'docs/plans'), { recursive: true });
      writeFileSync(
        join(dir, 'docs/plans/FO-Plan-Alpha-Old.plan.md'),
        '---\ntitle: Plan - Feature: Alpha Old\nticket: local://FO:Alpha\nstatus: in-progress\nbranch: feat/other\n---\n# Alpha\n\n## Steps\n- [ ] Pending\n',
      );
      writeFileSync(
        join(dir, 'docs/plans/FO-Plan-Zeta-Match.plan.md'),
        '---\ntitle: Plan - Feature: Zeta Match\nticket: local://FO:Zeta\nstatus: in-progress\nbranch: feat/target-branch\nreviewVerdict: pass\n---\n# Zeta\n\n## Steps\n- [x] Done\n',
      );
      git('add', '.');
      git('commit', '-m', 'init repo-a');
      git('checkout', '-b', 'feat/target-branch');
    },
  );

  const repoB = initRepo(
    'repo-b',
    { plansDir: 'custom/plans' },
    (dir, git) => {
      mkdirSync(join(dir, 'custom/plans'), { recursive: true });
      mkdirSync(join(dir, '.githooks'), { recursive: true });
      writeFileSync(
        join(dir, 'custom/plans/FO-Plan-Custom-Active.plan.md'),
        '---\ntitle: Plan - Feature: Custom Active\nticket: local://FO:Custom\nstatus: in-progress\nbranch: feat/custom-plan\nreviewVerdict: warn\n---\n# Custom\n\n## Steps\n- [ ] Pending\n',
      );
      git('add', '.');
      git('commit', '-m', 'init repo-b');
      git('checkout', '-b', 'feat/custom-plan');
      git('config', 'core.hooksPath', '.githooks');
    },
  );

  const runInRepoA = (...args) =>
    spawnSync(process.execPath, [join(repoA, 'scripts/ticket.mjs'), ...args], {
      cwd: repoA,
      encoding: 'utf8',
    });

  const ov = runInRepoA('overview');
  assert.equal(ov.status, 0, ov.stderr);
  assert.match(ov.stdout, /FO-Plan-Zeta-Match/);
  assert.doesNotMatch(ov.stdout, /FO-Plan-Alpha-Old/);
  assert.match(ov.stdout, /FO-Plan-Custom-Active/);

  const fl = runInRepoA('fleet');
  assert.equal(fl.status, 0, fl.stderr);
  assert.match(fl.stdout, /FO-Plan-Zeta-Match/);
  assert.doesNotMatch(fl.stdout, /FO-Plan-Alpha-Old/);
  assert.match(fl.stdout, /FO-Plan-Custom-Active/);

  const hi = runInRepoA('hook', 'install', '--fleet');
  assert.equal(hi.status, 0, hi.stderr);
  assert.equal(existsSync(join(repoA, '.git/hooks/pre-push')), true);
  assert.equal(existsSync(join(repoB, '.githooks/pre-push')), true);

  const hs = runInRepoA('hook', 'status', '--fleet');
  assert.equal(hs.status, 0, hs.stderr);
  assert.match(hs.stdout, /\[repo-a\] Pre-push hook is installed/);
  assert.match(hs.stdout, /\[repo-b\] Pre-push hook is installed/);

  const dr = runInRepoA('doctor', '--fleet');
  assert.equal(dr.status, 0, dr.stderr);
  const installedCount = (dr.stdout.match(/Pre-push:\s+installed/g) || []).length;
  assert.equal(installedCount, 2, dr.stdout);

  const hu = runInRepoA('hook', 'uninstall', '--fleet');
  assert.equal(hu.status, 0, hu.stderr);
  assert.equal(existsSync(join(repoA, '.git/hooks/pre-push')), false);
  assert.equal(existsSync(join(repoB, '.githooks/pre-push')), false);

  // Part 2: ci-check closed-archive validation and no-plan maxChangedLines exemption
  const ci = fixture(t, '', [], {
    tracker: 'local', invariants: { noSecretsPatterns: ['forbidden-fixture-marker'], excludePaths: ['scripts/ticket.config.json'] },
  });
  ci.git('init');
  ci.git('config', 'user.name', 'Test');
  ci.git('config', 'user.email', 'test@example.com');
  ci.git('checkout', '-B', 'main');
  const filler = Array.from({ length: 24 }, (_, i) => `- [x] Item ${i + 1} verified: ok`).join('\n');
  writeFileSync(join(ci.root, 'README.md'), '# Repo\n');
  writeFileSync(join(ci.root, 'large-baseline.txt'), 'x'.repeat(1024 * 1024 + 1));
  writeFileSync(
    join(ci.root, 'docs/plans/FO-Plan-Old-1.plan.md'),
    `---\ntitle: Plan - Feature: Old 1\nticket: local://FO:Old1\nstatus: done\n---\n# Old 1\n\n## Acceptance criteria\n${filler}\n\n## Steps\n- [x] Done\n`,
  );
  writeFileSync(
    join(ci.root, 'docs/plans/FO-Plan-Old-2.plan.md'),
    `---\ntitle: Plan - Feature: Old 2\nticket: local://FO:Old2\nstatus: done\n---\n# Old 2\n\n## Acceptance criteria\n${filler}\n\n## Steps\n- [x] Done\n`,
  );
  ci.git('add', '.');
  ci.git('commit', '-m', 'base commit');
  const base = ci.git('rev-parse', 'HEAD');

  ci.git('checkout', '-b', 'chore/pure-archive');
  mkdirSync(join(ci.root, 'docs/plans/archive/2026-11'), { recursive: true });
  ci.git('mv', 'docs/plans/FO-Plan-Old-1.plan.md', 'docs/plans/archive/2026-11/FO-Plan-Old-1.plan.md');
  ci.git('mv', 'docs/plans/FO-Plan-Old-2.plan.md', 'docs/plans/archive/2026-11/FO-Plan-Old-2.plan.md');
  ci.git('commit', '-m', 'archive two closed plans');
  const headPure = ci.git('rev-parse', 'HEAD');

  const pureRes = ci.run('ci-check', ['--base', base, '--head', headPure], [], {
    omitPlan: true,
    envOverrides: { NO_PLAN: '0' },
  });
  assert.equal(pureRes.status, 0, pureRes.stderr);
  assert.match(pureRes.stdout, /Closed-plan archive PR/);

  writeFileSync(join(ci.root, 'README.md'), '# Repo\nSmall note.\n');
  ci.git('add', 'README.md');
  ci.git('commit', '-m', 'small readme note with archive');
  const headCombo = ci.git('rev-parse', 'HEAD');

  const comboNoLabel = ci.run('ci-check', ['--base', base, '--head', headCombo], [], {
    omitPlan: true,
    envOverrides: { NO_PLAN: '0' },
  });
  assert.notEqual(comboNoLabel.status, 0);

  const comboWithLabel = ci.run('ci-check', ['--base', base, '--head', headCombo], [], {
    omitPlan: true,
    envOverrides: { NO_PLAN: '1' },
  });
  assert.equal(comboWithLabel.status, 0, comboWithLabel.stderr);

  for (const [start, name, file, label] of [
    [headPure, 'archive', 'docs/plans/archive/2026-11/FO-Plan-Old-1.plan.md', '0'],
    [headCombo, 'trivial', 'README.md', '1'],
  ]) {
    ci.git('switch', '-c', `test/invariants-${name}`, start);
    const path = join(ci.root, file);
    const cleanText = readFileSync(path, 'utf8');
    writeFileSync(path, cleanText + '\nforbidden-fixture-marker\n');
    ci.git('add', file);
    ci.git('commit', '-m', `add ${name} invariant fixture`);
    writeFileSync(path, cleanText);
    const rejected = ci.run('ci-check', ['--base', base, '--head', 'HEAD'], [], {
      omitPlan: true, envOverrides: { NO_PLAN: label },
    });
    assert.match(rejected.stderr, /noSecretsPatterns: potential secret/);
    ci.git('restore', '--', file);
  }

  ci.git('checkout', '-b', 'chore/bad-archive', base);
  mkdirSync(join(ci.root, 'docs/plans/archive/2026-11'), { recursive: true });
  writeFileSync(
    join(ci.root, 'docs/plans/archive/2026-11/FO-Plan-Unclosed.plan.md'),
    '---\ntitle: Plan - Feature: Unclosed\nticket: local://FO:Unclosed\nstatus: draft\n---\n# Unclosed\n\n## Acceptance criteria\n- [ ] Still open\n',
  );
  ci.git('add', '.');
  ci.git('commit', '-m', 'add unclosed archive plan');
  const headBad = ci.git('rev-parse', 'HEAD');

  const badRes = ci.run('ci-check', ['--base', base, '--head', headBad], [], {
    omitPlan: true,
    envOverrides: { NO_PLAN: '1' },
  });
  assert.notEqual(badRes.status, 0);
  assert.match(badRes.stderr, /archived plan is not closed out/);
});

test('Codex model check is due at startup and shares the completion date across worktrees', (t) => {
  const f = fixture(t, '', [], {
    tracker: 'local',
    agentic: { modelProfiles: { codex: {
      models: { planner: 'gpt-6.3-astra', builder: 'gpt-6-luna', fixer: 'gpt-6-luna', reviewer: 'gpt-6.3-astra' },
      reasoning: { planner: 'medium', builder: 'medium', fixer: 'medium', reviewer: 'medium' },
      offload: { privacy: 'local', tasks: ['commit_msg', 'log_trim', 'classify'] },
    } } },
  });
  f.git('init', '-b', 'main');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  const commonDir = f.git('rev-parse', '--path-format=absolute', '--git-common-dir').trim();
  const identity = createHash('sha256').update(commonDir).digest('hex');
  const cachePath = join(tmpdir(), `adw-model-check-${identity}`);
  const worktree = mkdtempSync(join(tmpdir(), 'ticket-model-check-wt-'));
  t.after(() => rmSync(cachePath, { force: true }));
  t.after(() => rmSync(worktree, { recursive: true, force: true }));

  const codex = ['--client', 'codex'];
  for (const command of ['prime', 'resume']) {
    const due = f.run(command, codex);
    assert.equal(due.status, 0, due.stderr);
    assert.match(due.stdout, /Model check due \(last completed: never\)/);
    assert.deepEqual(due.calls, []);
    assert.doesNotMatch(f.run(command).stdout, /Model check due/);
    assert.doesNotMatch(f.run(command, ['--client', 'antigravity']).stdout, /Model check due/);
  }
  assert.equal(existsSync(cachePath), false);

  f.git('worktree', 'add', '--detach', worktree);
  const completed = f.run('model-check', ['--complete'], [], { cwd: worktree, omitPlan: true });
  assert.equal(completed.status, 0, completed.stderr);
  assert.match(completed.stdout, /Recorded completed model check/);
  assert.deepEqual(completed.calls, []);
  assert.doesNotMatch(f.run('prime', codex).stdout, /Model check due/);
  assert.doesNotMatch(f.run('resume', codex, [], { cwd: worktree }).stdout, /Model check due/);
  assert.equal(f.git('status', '--porcelain').trim(), '');

  for (const invalid of ['bad-date', new Date(Date.now() + 60_000).toISOString()]) {
    writeFileSync(cachePath, invalid);
    assert.match(f.run('prime', codex).stdout, /Model check due \(last completed: never\)/);
  }
  const stale = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  writeFileSync(cachePath, stale);
  assert.ok(f.run('resume', codex).stdout.includes(`Model check due (last completed: ${stale})`));

  const repeated = f.run('model-check', ['--complete'], [], { omitPlan: true });
  assert.equal(repeated.status, 0, repeated.stderr);
  assert.match(repeated.stdout, /Recorded completed model check/);
  assert.doesNotMatch(f.run('resume', codex).stdout, /Model check due/);
});

test('takeover summarizes the current worktree, pull requests, plans and blueprints', (t) => {
  const f = fixture(t, '', [], { tracker: 'local' });
  const architecture = join(f.root, 'docs/architecture');
  mkdirSync(architecture, { recursive: true });
  writeFileSync(join(architecture, 'FO-Blueprint-Active.md'), '---\nstatus: active\n---\n# Active\n');
  writeFileSync(join(architecture, 'FO-Blueprint-Done.md'), '---\nstatus: done\n---\n# Done\n');
  writeFileSync(join(architecture, '_BLUEPRINT.template.md'), '# Template\n');
  writeFileSync(f.plan, readFileSync(f.plan, 'utf8')
    .replace('status: draft', 'status: in-progress\nbranch: feat/takeover')
    + '\n## Progress log\n\n<!-- Progress log entries -->\n- Old entry\n- Latest entry\n');
  f.git('init', '-b', 'feat/takeover');
  f.git('add', '.');
  f.git('commit', '-m', 'Initial fixture');
  f.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  f.git('commit', '--allow-empty', '-m', 'Feature commit');
  writeFileSync(join(f.root, 'dirty.txt'), 'uncommitted\n');

  const result = f.run('takeover', [], [], {
    omitPlan: true,
    github: [[{ number: 12, title: 'Update takeover', headRefName: 'feat/takeover' }]],
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.ghCalls, [['pr', 'list', '--state', 'open', '--json', 'number,title,headRefName']]);
  assert.match(result.stdout, /^=== Session Takeover Brief ===/);
  assert.match(result.stdout, /Branch: feat\/takeover/);
  assert.match(result.stdout, /origin\/main: 0 behind, 1 ahead/);
  assert.match(result.stdout, /Worktrees:\r?\n.*\[feat\/takeover\]/);
  assert.match(result.stdout, /Dirty files: 1/);
  assert.match(result.stdout, /#12 Update takeover \(feat\/takeover\)/);
  assert.match(result.stdout, /Active plans:\r?\n  docs\/plans\/FO-Plan-Test.plan.md/);
  assert.match(result.stdout, /Latest progress: - Latest entry/);
  assert.match(result.stdout, /Active blueprints:\r?\n  docs\/architecture\/FO-Blueprint-Active.md/);
  assert.doesNotMatch(result.stdout, /Old entry|FO-Blueprint-Done|_BLUEPRINT/);
  assert.match(result.stdout, /Recommended next: Read docs\/plans\/FO-Plan-Test.plan.md/);

  const unavailable = f.run('takeover', [], [], { omitPlan: true, github: [] });
  assert.equal(unavailable.status, 0, unavailable.stderr);
  assert.match(unavailable.stdout, /unavailable via gh/);
  assert.match(unavailable.stdout, /Recommended next:/);
});

test('H1: dependsOn lint/resolution, ready --claim/--release, blueprint status, wave dependency gating, and map symbol outline', (t) => {
  const f = fixture(t, '', [], {
    tracker: 'local',
    requireReview: false,
  });

  rmSync(join(f.root, 'docs/plans/FO-Plan-Test.plan.md'));
  mkdirSync(join(f.root, 'src'), { recursive: true });
  writeFileSync(
    join(f.root, 'src/service.js'),
    [
      'export class AuthService {',
      '  login() {}',
      '}',
      'export async function verifyToken(token) {',
      '  return Boolean(token);',
      '}',
      'export const DEFAULT_TTL = 3600;',
    ].join('\n') + '\n',
  );

  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');

  // 1. Scaffold blueprint and 2 dependent plans (Plan B depends on Plan A)
  const bpCreate = f.run('blueprint', ['Next Gen Auth'], [], { omitPlan: true });
  assert.equal(bpCreate.status, 0, bpCreate.stderr);
  const bpRel = 'docs/architecture/FO-Blueprint-Next-Gen-Auth.md';

  const newA = f.run(
    'new',
    [
      'Slice A Base',
      '--blueprint',
      bpRel,
      '--priority',
      'high',
      '--summary',
      'Base auth slice.',
      '--criteria',
      'AC1: Base works',
      '--steps',
      'Build base (AC1)',
      '--create',
      '--agent',
      'Gemini',
    ],
    [],
    { omitPlan: true },
  );
  assert.equal(newA.status, 0, newA.stderr);
  const planAFile = readdirSync(join(f.root, 'docs/plans')).find((n) => n.includes('Slice-A-Base'));
  const planARel = `docs/plans/${planAFile}`;

  const newB = f.run(
    'new',
    [
      'Slice B Dependent',
      '--blueprint',
      bpRel,
      '--depends-on',
      planAFile,
      '--summary',
      'Dependent auth slice.',
      '--criteria',
      'AC1: Dependent works',
      '--steps',
      'Build dependent (AC1)',
      '--create',
      '--agent',
      'Gemini',
    ],
    [],
    { omitPlan: true },
  );
  assert.equal(newB.status, 0, newB.stderr);
  const planBFile = readdirSync(join(f.root, 'docs/plans')).find((n) => n.includes('Slice-B-Dependent'));
  const planBRel = `docs/plans/${planBFile}`;

  f.git('add', '.');
  f.git('commit', '-m', 'chore: add blueprint and plans A & B');

  // 2. lint flags missing and circular dependencies
  const planBFull = join(f.root, planBRel);
  const planBOrig = readFileSync(planBFull, 'utf8');
  writeFileSync(
    planBFull,
    planBOrig.replace(`dependsOn: ${planAFile}`, 'dependsOn: FO-Plan-DoesNotExist.plan.md'),
  );
  const lintMissing = f.run('lint', [planBRel], [], { omitPlan: true });
  assert.notEqual(lintMissing.status, 0);
  assert.match(lintMissing.stdout + lintMissing.stderr, /dependsOn references missing plan/);

  // Create circular dependency A <-> B
  const planAFull = join(f.root, planARel);
  const planAOrig = readFileSync(planAFull, 'utf8');
  writeFileSync(planBFull, planBOrig);
  writeFileSync(
    planAFull,
    planAOrig.replace(/\n---\n/, `\ndependsOn: ${planBFile}\n---\n`),
  );
  const lintCycle = f.run('lint', [planARel], [], { omitPlan: true });
  assert.notEqual(lintCycle.status, 0);
  assert.match(lintCycle.stdout + lintCycle.stderr, /circular dependency/i);
  writeFileSync(planAFull, planAOrig);

  // 3. ready queue lists Plan A as ready and Plan B as blocked
  const ready1 = f.run('ready', ['--blueprint', bpRel, '--json'], [], { omitPlan: true });
  assert.equal(ready1.status, 0, ready1.stderr);
  const q1 = JSON.parse(ready1.stdout);
  assert.equal(q1.ready.length, 1);
  assert.equal(q1.ready[0].plan, planARel);
  assert.equal(q1.blocked.length, 1);
  assert.equal(q1.blocked[0].plan, planBRel);

  // 4. ready --claim stamps claimedBy/claimedAt on Plan A; another agent sees it as claimed
  const claimRes = f.run('ready', ['--claim', '--agent', 'Gemini', '--json'], [], { omitPlan: true });
  assert.equal(claimRes.status, 0, claimRes.stderr);
  const claimData = JSON.parse(claimRes.stdout);
  assert.equal(claimData.claimed, planARel);
  assert.equal(claimData.claimedBy, 'Gemini');

  const readyOther = f.run('ready', ['--agent', 'Codex', '--json'], [], { omitPlan: true });
  assert.equal(readyOther.status, 0, readyOther.stderr);
  const qOther = JSON.parse(readyOther.stdout);
  assert.equal(qOther.ready.length, 0);
  assert.equal(qOther.claimed.length, 1);
  assert.equal(qOther.claimed[0].claimedBy, 'Gemini');

  // Release claim on Plan A
  const releaseRes = f.run('ready', ['--release', planARel], [], { omitPlan: true });
  assert.equal(releaseRes.status, 0, releaseRes.stderr);
  assert.doesNotMatch(readFileSync(planAFull, 'utf8'), /^claimedBy:/m);

  // 5. wave --spawn --dry-run skips blocked Plan B and only targets Plan A
  const waveDry = f.run('wave', ['--spawn', '--dry-run'], [], { omitPlan: true });
  assert.equal(waveDry.status, 0, waveDry.stderr);
  assert.match(waveDry.stdout, /Skipping docs\/plans\/FO-Plan-Slice-B-Dependent.*\[blocked by:/);
  assert.match(waveDry.stdout, /\[dry-run\] 1 worktree target\(s\)/);

  // 6. blueprint status reports 0 done, 1 ready, 1 blocked
  const bpStatus1 = f.run('blueprint', ['status', bpRel, '--json'], [], { omitPlan: true });
  assert.equal(bpStatus1.status, 0, bpStatus1.stderr);
  const bps1 = JSON.parse(bpStatus1.stdout);
  assert.equal(bps1.counts.total, 2);
  assert.equal(bps1.counts.ready, 1);
  assert.equal(bps1.counts.blocked, 1);
  assert.equal(bps1.counts.done, 0);

  // Complete Plan A -> Plan B becomes ready!
  assert.equal(
    f.run('tick', [planARel, '1', '--verified', 'unit test'], [], { omitPlan: true }).status,
    0,
  );
  assert.equal(
    f.run('tick', [planARel, '1', '--verified', 'done'], [], { omitPlan: true }).status,
    0,
  );
  assert.equal(f.run('done', [planARel], [], { omitPlan: true }).status, 0);

  const ready2 = f.run('ready', ['--json'], [], { omitPlan: true });
  assert.equal(ready2.status, 0, ready2.stderr);
  const q2 = JSON.parse(ready2.stdout);
  assert.equal(q2.ready.length, 1);
  assert.equal(q2.ready[0].plan, planBRel);
  assert.equal(q2.blocked.length, 0);

  const bpStatus2 = f.run('blueprint', ['status', bpRel], [], { omitPlan: true });
  assert.equal(bpStatus2.status, 0, bpStatus2.stderr);
  assert.match(bpStatus2.stdout, /Slices: 2 total \(done: 1, in-progress: 0, ready: 1, blocked: 0\)/);
  assert.match(bpStatus2.stdout, /\[deps satisfied:/);

  // 7. map extracts symbols from src/service.js and scripts/ticket.mjs
  const mapJson = f.run('map', ['src/service.js', '--json'], [], { omitPlan: true });
  assert.equal(mapJson.status, 0, mapJson.stderr);
  const mapData = JSON.parse(mapJson.stdout);
  assert.equal(mapData.shownFiles, 1);
  assert.equal(mapData.files[0].file, 'src/service.js');
  const symNames = mapData.files[0].symbols.map((s) => s.name);
  assert.ok(symNames.includes('AuthService'));
  assert.ok(symNames.includes('verifyToken'));
  assert.ok(symNames.includes('DEFAULT_TTL'));

  const mapText = f.run('map', ['ticket.mjs', '--max', '1'], [], { omitPlan: true });
  assert.equal(mapText.status, 0, mapText.stderr);
  assert.match(mapText.stdout, /scripts\/ticket\.mjs/);
  assert.match(mapText.stdout, /\[command\] commands\.ready/);
  assert.match(mapText.stdout, /\[command\] commands\.map/);
});

test('listFilesRel traverses directory junctions/symlinks without EISDIR', async (t) => {
  const { listFilesRel } = await import('../lib/invariants-lint.mjs');
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    requireReview: false,
    invariants: {
      mirrorDirs: [['.agents/skills', '.claude/skills']],
    },
  });

  const targetSkill = join(f.root, '.agents/skills/ext-skill');
  mkdirSync(targetSkill, { recursive: true });
  writeFileSync(join(targetSkill, 'SKILL.md'), 'same content\n');
  mkdirSync(join(f.root, '.claude/skills'), { recursive: true });
  symlinkSync(
    targetSkill,
    join(f.root, '.claude/skills/ext-skill'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );

  assert.deepEqual(listFilesRel(join(f.root, '.claude/skills')), ['ext-skill/SKILL.md']);

  const checkRes = f.run('check');
  assert.equal(checkRes.status, 0, checkRes.stderr);
});

test('fleet-snapshot reports aheadBehind, unmergedBranches, untaggedHead, and enforces --strict-wip', async (t) => {
  const { buildFleetSnapshot } = await import('../fleet-snapshot.mjs');
  const root = mkdtempSync(join(tmpdir(), 'adw-snap-10-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const remote = join(root, 'remote.git');
  const repo = join(root, 'repo-a');
  mkdirSync(join(repo, 'docs', 'plans'), { recursive: true });
  execFileSync('git', ['init', '--bare', remote], { stdio: 'ignore' });
  execFileSync('git', ['init', '-b', 'main'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.invalid'], { cwd: repo, stdio: 'ignore' });
  writeFileSync(join(repo, 'README.md'), 'init\n');
  writeFileSync(join(repo, 'docs', 'plans', 'TST-Plan-A.plan.md'), '---\ntitle: Active\nstatus: in-progress\nbranch: main\n---\n- [ ] open\n');
  execFileSync('git', ['add', '.'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['tag', 'v1.0.0'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['remote', 'add', 'origin', remote], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['push', '-u', 'origin', 'main'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['checkout', '-b', 'feat/unmerged'], { cwd: repo, stdio: 'ignore' });
  writeFileSync(join(repo, 'feature.txt'), 'wip\n');
  execFileSync('git', ['add', 'feature.txt'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'feat'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['checkout', 'main'], { cwd: repo, stdio: 'ignore' });
  writeFileSync(join(repo, 'main.txt'), 'ahead\n');
  execFileSync('git', ['add', 'main.txt'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'ahead'], { cwd: repo, stdio: 'ignore' });

  const snap = buildFleetSnapshot({ rootDir: root });
  assert.equal(snap.wipSummary.doingCount, 1);
  assert.equal(snap.wipSummary.unmergedBranchRepos, 1);
  assert.equal(snap.wipSummary.untaggedRepos, 1);
  assert.equal(snap.wipSummary.divergedRepos, 0);
  const r = snap.repos.find((x) => x.repo === 'repo-a');
  assert.deepEqual(r.aheadBehind, { ahead: 1, behind: 0, diverged: false });
  assert.deepEqual(r.unmergedBranches, ['feat/unmerged']);
  assert.equal(r.untaggedHead, true);

  const failRes = spawnSync(process.execPath, [join(scripts, 'fleet-snapshot.mjs'), '--root', root, '--strict-wip', '0'], { encoding: 'utf8' });
  assert.equal(failRes.status, 1);
  assert.match(failRes.stderr, /WIP limit exceeded/);
  const passRes = spawnSync(process.execPath, [join(scripts, 'fleet-snapshot.mjs'), '--root', root, '--strict-wip', '1'], { encoding: 'utf8' });
  assert.equal(passRes.status, 0);
  const badRes = spawnSync(process.execPath, [join(scripts, 'fleet-snapshot.mjs'), '--root', root, '--strict-wip', 'nope'], { encoding: 'utf8' });
  assert.equal(badRes.status, 1);
});
