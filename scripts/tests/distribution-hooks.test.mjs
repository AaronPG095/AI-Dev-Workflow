import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { scripts, url, emptyGitRepo, fixture, repository, changedPlan, mergedPull, completionState } from './helpers.mjs';


test('T2.3: hook --agent-hooks lifecycle and adw-hook.mjs pre-tool, post-tool, and stop enforcement', (t) => {
  // Hook invocations stay in fresh processes to verify the CLI boundary and per-process environment behavior.
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\nstatus: draft\n', [], {
    tracker: 'local',
    requireReview: false,
    protectedBranches: ['main'],
    verify: { fast: 'node -e "console.error(\'post fail\'); process.exit(1)"' },
    hooks: {
      postToolVerify: true,
      codexTokenPolicy: { enabled: true, maxOutputTokens: 2000, minEmptyPollMs: 15000 },
    },
  });
  const hookSrc = readFileSync(join(scripts, 'hooks', 'adw-hook.mjs'), 'utf8');
  mkdirSync(join(f.root, 'scripts', 'hooks'), { recursive: true });
  const hookDest = join(f.root, 'scripts', 'hooks', 'adw-hook.mjs');
  writeFileSync(hookDest, hookSrc, 'utf8');

  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  // Preserve pre-existing settings & user hooks when installing --agent-hooks
  mkdirSync(join(f.root, '.claude'), { recursive: true });
  writeFileSync(
    join(f.root, '.claude/settings.json'),
    JSON.stringify({
      theme: 'dark',
      hooks: {
        PreToolUse: [{ matcher: 'Custom', hooks: [{ type: 'command', command: 'echo user-hook' }] }],
      },
    }),
  );

  const installRes = f.run('hook', ['install', '--agent-hooks'], [], { omitPlan: true });
  assert.equal(installRes.status, 0, installRes.stderr);
  const installedSettings = JSON.parse(readFileSync(join(f.root, '.claude/settings.json'), 'utf8'));
  assert.equal(installedSettings.theme, 'dark');
  assert.equal(installedSettings.hooks.PreToolUse.length, 2);
  assert.match(JSON.stringify(installedSettings.hooks.PreToolUse), /adw-hook\.mjs pre-tool --client claude/);
  assert.doesNotMatch(JSON.stringify(installedSettings.hooks.PreToolUse), /--client codex/);
  assert.ok(installedSettings.hooks.PostToolUse.some((e) => JSON.stringify(e).includes('adw-hook.mjs post-tool')));
  assert.ok(installedSettings.hooks.Stop.some((e) => JSON.stringify(e).includes('adw-hook.mjs stop')));

  const statusRes = f.run('hook', ['status', '--agent-hooks'], [], { omitPlan: true });
  assert.equal(statusRes.status, 0, statusRes.stderr);
  assert.match(statusRes.stdout, /installed \(5\/5 events\)/);
  const codexHooks = JSON.parse(readFileSync(join(f.root, '.codex/hooks.json'), 'utf8'));
  assert.ok(codexHooks.hooks.SessionStart.some((e) => JSON.stringify(e).includes('adw-hook.mjs session-start')));
  assert.ok(codexHooks.hooks.UserPromptSubmit.some((e) => JSON.stringify(e).includes('adw-hook.mjs prompt-guard')));
  assert.match(JSON.stringify(codexHooks.hooks.PreToolUse), /adw-hook\.mjs pre-tool --client codex/);
  const globalInstaller = readFileSync(join(scripts, 'install-global.mjs'), 'utf8');
  assert.ok(globalInstaller.includes('${sub} --client codex'));

  const runHook = (mode, stdinObjOrRaw, extraArgs = [], envOverrides = {}) => {
    const input =
      typeof stdinObjOrRaw === 'string'
        ? stdinObjOrRaw
        : JSON.stringify(stdinObjOrRaw);
    return spawnSync(process.execPath, [hookDest, mode, ...extraArgs], {
      cwd: f.root,
      input,
      encoding: 'utf8',
      env: { ...process.env, ADW_CLIENT: 'Test', ...envOverrides },
    });
  };
  const runCodexHook = (mode, payload, extraArgs = [], envOverrides = {}) =>
    runHook(mode, payload, ['--client', 'codex', ...extraArgs], envOverrides);

  // Malformed JSON: fail open by default, block under --strict
  assert.equal(runHook('pre-tool', '{bad json').status, 0);
  assert.equal(runHook('pre-tool', '{bad json', ['--strict']).status, 2);

  // pre-tool: block direct checkbox edit on .plan.md (Claude Edit + Codex apply_patch)
  const blockCheckbox = runHook('pre-tool', {
    tool_name: 'Edit',
    tool_input: {
      file_path: 'docs/plans/FO-Plan-Test.plan.md',
      old_string: '- [ ] First criterion',
      new_string: '- [x] First criterion',
    },
  });
  assert.equal(blockCheckbox.status, 2);
  assert.match(blockCheckbox.stderr, /Direct edits to plan checkboxes/);

  const blockPatchCheckbox = runHook('pre-tool', {
    tool_name: 'apply_patch',
    tool_input: '*** Begin Patch\n*** Update File: docs/plans/FO-Plan-Test.plan.md\n@@\n-- [ ] First criterion\n+- [x] First criterion\n*** End Patch',
  });
  assert.equal(blockPatchCheckbox.status, 2);
  assert.match(blockPatchCheckbox.stderr, /Direct edits to plan checkboxes/);

  // pre-tool: block source file edit on protected branch / without active plan, allow with ADW_NO_PLAN=1
  const blockSrcOnMain = runHook('pre-tool', {
    tool_name: 'Edit',
    tool_input: { file_path: 'src/app.js', old_string: 'a', new_string: 'b' },
  });
  assert.equal(blockSrcOnMain.status, 2);
  assert.match(blockSrcOnMain.stderr, /requires a feature branch and an active `in-progress` plan/);

  const allowNoPlanEnv = spawnSync(process.execPath, [hookDest, 'pre-tool'], {
    cwd: f.root,
    input: JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: 'src/app.js', old_string: 'a', new_string: 'b' } }),
    encoding: 'utf8',
    env: { ...process.env, ADW_NO_PLAN: '1' },
  });
  assert.equal(allowNoPlanEnv.status, 0, allowNoPlanEnv.stderr);

  const allowRoadmapOnMain = runHook('pre-tool', {
    tool_name: 'Edit',
    tool_input: { file_path: 'docs/ROADMAP.md', old_string: 'a', new_string: 'b' },
  });
  assert.equal(allowRoadmapOnMain.status, 0, allowRoadmapOnMain.stderr);

  // open command respects ADW_NO_OPEN=1 and resolves active plan + docs/ROADMAP.md
  writeFileSync(join(f.root, 'docs/ROADMAP.md'), '# Roadmap\n- [ ] Next item\n');
  const openRes = f.run('open', [], [], { omitPlan: true, env: { ADW_NO_OPEN: '1' } });
  assert.equal(openRes.status, 0, openRes.stderr);
  assert.match(openRes.stdout, /docs\/ROADMAP\.md/);

  // session-start and prompt-guard output live branch/plan/response-style reminders
  const ssRes = runHook('session-start', {});
  assert.equal(ssRes.status, 0);
  assert.match(ssRes.stdout, /Active plan: NONE/);
  const codexSession = runCodexHook('session-start', {});
  assert.match(codexSession.stdout, /Context Gatekeeper/);
  assert.match(codexSession.stdout, /yield_time_ms >= 15000/);
  assert.match(codexSession.stdout, /interception is unverified/);
  const claudeSession = runHook('session-start', {}, ['--client', 'claude']);
  assert.doesNotMatch(claudeSession.stdout, /Codex context/);
  const pgRes = runHook('prompt-guard', {});
  assert.equal(pgRes.status, 0);
  assert.match(pgRes.stdout, /grill-me/);

  // pre-tool: allow prose edit in Notes on .plan.md
  const allowProse = runHook('pre-tool', {
    tool_name: 'Edit',
    tool_input: {
      file_path: 'docs/plans/FO-Plan-Test.plan.md',
      old_string: '## Notes',
      new_string: '## Notes\nUpdated prose',
    },
  });
  assert.equal(allowProse.status, 0, allowProse.stderr);

  // pre-tool: block workflow file edit when no in-progress plan exists
  const blockWorkflowNoPlan = runHook('pre-tool', {
    tool_name: 'Edit',
    tool_input: { file_path: 'scripts/ticket.mjs', old_string: 'a', new_string: 'b' },
  });
  assert.equal(blockWorkflowNoPlan.status, 2);
  assert.match(blockWorkflowNoPlan.stderr, /requires an active `in-progress` plan/);

  // pre-tool: block git push (including `git -C <dir> push`) to protected branch main
  const blockPush = runHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git push origin main' },
  });
  assert.equal(blockPush.status, 2);
  assert.match(blockPush.stderr, /protected branch "main"/);

  const blockPushWithC = runHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git -C . push origin main' },
  });
  assert.equal(blockPushWithC.status, 2);
  assert.match(blockPushWithC.stderr, /protected branch "main"/);

  // Codex inspection policy: only canonical Bash payloads are enforced.
  const broadDiff = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff' },
  });
  assert.equal(broadDiff.status, 2);
  assert.match(broadDiff.stderr, /no verifiable output cap/);
  assert.match(broadDiff.stderr, /Context Gatekeeper/);
  const chainedBroadDiff = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'cd . && git diff' },
  });
  assert.equal(chainedBroadDiff.status, 0, chainedBroadDiff.stderr);

  const boundedDiff = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff --stat' },
  });
  assert.equal(boundedDiff.status, 0, boundedDiff.stderr);

  const broadPatchAfterSummary = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff --stat --patch' },
  });
  assert.equal(broadPatchAfterSummary.status, 2);

  const gitExeDiff = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: '& git.exe diff' },
  });
  assert.equal(gitExeDiff.status, 2);

  const outputFileDiff = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff --output=change.patch' },
  });
  assert.equal(outputFileDiff.status, 0, outputFileDiff.stderr);

  const mixedCommand = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'echo keep; git diff' },
  });
  assert.equal(mixedCommand.status, 0, mixedCommand.stderr);

  const backgroundCommand = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff & touch marker' },
  });
  assert.equal(backgroundCommand.status, 0, backgroundCommand.stderr);

  const substitutedCommand = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff "$(touch marker)"' },
  });
  assert.equal(substitutedCommand.status, 0, substitutedCommand.stderr);

  const quotedPowerShellRead = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'Get-Content "src/app file.ts"' },
  });
  assert.equal(quotedPowerShellRead.status, 2);

  const literalPathPowerShellRead = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'Get-Content -LiteralPath "src/app file.ts"' },
  });
  assert.equal(literalPathPowerShellRead.status, 2);

  const lineBoundedRead = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'Get-Content -TotalCount 20 "src/app file.ts"' },
  });
  assert.equal(lineBoundedRead.status, 0, lineBoundedRead.stderr);

  const claudeBroadDiff = runHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff' },
  }, ['--client', 'claude']);
  assert.equal(claudeBroadDiff.status, 0, claudeBroadDiff.stderr);

  const legacyUnmarkedBash = runHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff' },
  }, [], { CODEX_THREAD_ID: '' });
  assert.equal(legacyUnmarkedBash.status, 0, legacyUnmarkedBash.stderr);

  const planGatePrecedesRedirect = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: {
      command: 'git diff',
      file_path: 'scripts/ticket.mjs',
      old_string: 'a',
      new_string: 'b',
    },
  });
  assert.equal(planGatePrecedesRedirect.status, 2);
  assert.match(planGatePrecedesRedirect.stderr, /Editing workflow file/);

  const policyPath = join(f.root, 'scripts', 'ticket.config.json');
  const policyConfig = JSON.parse(readFileSync(policyPath, 'utf8'));
  policyConfig.hooks.codexTokenPolicy.maxOutputTokens = 2400;
  writeFileSync(policyPath, JSON.stringify(policyConfig, null, 2));
  const configuredGuidance = runCodexHook('session-start', {});
  assert.match(configuredGuidance.stdout, /max_output_tokens <= 2400/);
  policyConfig.hooks.codexTokenPolicy.maxOutputTokens = 2000;
  writeFileSync(policyPath, JSON.stringify(policyConfig, null, 2));

  policyConfig.hooks.codexTokenPolicy.enabled = false;
  writeFileSync(policyPath, JSON.stringify(policyConfig, null, 2));
  const disabledPolicy = runCodexHook('pre-tool', {
    tool_name: 'Bash',
    tool_input: { command: 'git diff' },
  });
  assert.equal(disabledPolicy.status, 0, disabledPolicy.stderr);
  policyConfig.hooks.codexTokenPolicy.enabled = true;
  writeFileSync(policyPath, JSON.stringify(policyConfig, null, 2));

  // post-tool: reports verify failure output boundedly
  const postRes = runHook('post-tool', {
    tool_name: 'Edit',
    tool_input: { file_path: 'src/app.js' },
  });
  assert.equal(postRes.status, 0);
  assert.match(postRes.stderr, /post-tool verify failed/);

  // Switch to feature branch with active in-progress plan and open item, then test stop hook
  f.git('checkout', '-b', 'feat/hook-test');
  writeFileSync(
    f.plan,
    readFileSync(f.plan, 'utf8')
      .replace('status: draft', 'status: in-progress')
      .replace('- [x] Implement', '- [ ] Implement'),
  );
  // pre-tool: allow source file edit on feature branch with active in-progress plan
  const allowSrcWithPlan = runHook('pre-tool', {
    tool_name: 'Edit',
    tool_input: { file_path: 'src/app.js', old_string: 'a', new_string: 'b' },
  });
  assert.equal(allowSrcWithPlan.status, 0, allowSrcWithPlan.stderr);
  writeFileSync(join(f.root, 'dirty.txt'), 'unlogged change\n');

  const stopBlocked = runHook('stop', {}, [], { ADW_CLIENT: '', CODEX_THREAD_ID: 'test-thread' });
  assert.equal(stopBlocked.status, 2);
  assert.match(stopBlocked.stderr, /handoff/);

  // Record handoff -> stop allows clean pause (exit 0)
  const handoffRes = f.run('handoff', ['--agent', 'Gemini', '--done', 'WIP', '--next', 'Finish']);
  assert.equal(handoffRes.status, 0, handoffRes.stderr);
  const stopAllowed = runHook('stop', {});
  assert.equal(stopAllowed.status, 0, stopAllowed.stderr);

  const events = readFileSync(join(f.root, '.git', 'adw-telemetry.jsonl'), 'utf8')
    .trim().split('\n').map(JSON.parse);
  assert.equal(events.filter((event) => event.mode === 'stop').length, 1);
  const stopEvent = events.at(-1);
  assert.deepEqual(Object.keys(stopEvent), ['ts', 'mode', 'client', 'branch', 'reason']);
  assert.ok(Number.isFinite(Date.parse(stopEvent.ts)));
  assert.equal(stopEvent.client, 'Codex');
  assert.equal(stopEvent.branch, 'feat/hook-test');
  assert.match(stopEvent.reason, /handoff/);
  const preToolEvents = events.slice(0, -1);
  assert.ok(preToolEvents.every((event) => event.mode === 'pre-tool' && event.client === 'Test'));
  assert.equal(preToolEvents.filter((event) => event.reason === 'malformed JSON stdin').length, 1);
  const stats = f.run('stats', ['--compact'], [], { omitPlan: true });
  assert.equal(stats.status, 0, stats.stderr);
  assert.match(stats.stdout, new RegExp(`Hook blocks by client: Codex=1, Test=${preToolEvents.length}`));

  // tick --commit commits on Step tick
  const stepCommitRes = f.run('tick', ['--commit', 'Implement']);
  assert.equal(stepCommitRes.status, 0, stepCommitRes.stderr);
  assert.match(stepCommitRes.stdout, /Committed local slice: chore\(step\):/);

  // Uninstall removes only ADW entries and preserves user hook
  const uninstallRes = f.run('hook', ['uninstall', '--agent-hooks'], [], { omitPlan: true });
  assert.equal(uninstallRes.status, 0, uninstallRes.stderr);
  const afterUninstall = JSON.parse(readFileSync(join(f.root, '.claude/settings.json'), 'utf8'));
  assert.equal(afterUninstall.theme, 'dark');
  assert.equal(afterUninstall.hooks.PreToolUse.length, 1);
  assert.equal(afterUninstall.hooks.PreToolUse[0].matcher, 'Custom');
  assert.equal(afterUninstall.hooks.PostToolUse, undefined);
});

test('T3.5: verify --pre-push, prePushVerify hook/doctor, merge local Notion closeout, and sync ci.ticketDoneWorkflow', async (t) => {
  // These subprocesses exercise distinct verification, git-hook, merge, and sync entry points.
  // 1. verify --pre-push and hook install / doctor surfacing
  const f = fixture(t, '', [], {
    verify: {
      test: 'node -e "console.log(\'prepush-test-ok\')"',
      full: 'node -e "console.log(\'prepush-full-ok\')"',
    },
  });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  // prePushVerify omitted -> --pre-push exits 0 without running verify command
  const skipOff = f.run('verify', ['--pre-push'], [], { omitPlan: true });
  assert.equal(skipOff.status, 0, skipOff.stderr);
  assert.doesNotMatch(skipOff.stdout, /prepush-test-ok/);

  // Enable prePushVerify: true
  const cfgPath = join(f.root, 'scripts/ticket.config.json');
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  cfg.prePushVerify = true;
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

  const runOn = f.run('verify', ['--pre-push'], [], {
    omitPlan: true,
    envOverrides: {
      GIT_DIR: join(f.root, '.bogus-git-dir'),
      GIT_WORK_TREE: join(f.root, '.bogus-wt'),
    },
  });
  assert.equal(runOn.status, 0, runOn.stderr);
  assert.match(runOn.stdout, /prepush-test-ok/);

  // verify strips GIT_DIR/GIT_WORK_TREE from child test commands (prevents linked-worktree hook hijacking)
  cfg.verify.full = 'node -e "const cp=require(\'child_process\'); if(process.env.GIT_DIR||process.env.GIT_WORK_TREE) process.exit(2); cp.execFileSync(\'git\',[\'rev-parse\',\'--is-inside-work-tree\'],{stdio:\'inherit\'}); console.log(\'git-env-clean\')"';
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
  const cleanGitEnv = f.run('verify', ['--pre-push', '--tier', 'full'], [], {
    omitPlan: true,
    envOverrides: {
      GIT_DIR: join(f.root, '.bogus-git-dir'),
      GIT_WORK_TREE: join(f.root, '.bogus-wt'),
    },
  });
  assert.equal(cleanGitEnv.status, 0, cleanGitEnv.stderr);
  assert.match(cleanGitEnv.stdout, /git-env-clean/);

  // GIT_SKIP_PREPUSH_VERIFY=1 skips execution
  const skipEnv = f.run('verify', ['--pre-push'], [], {
    omitPlan: true,
    envOverrides: { GIT_SKIP_PREPUSH_VERIFY: '1' },
  });
  assert.equal(skipEnv.status, 0, skipEnv.stderr);
  assert.match(skipEnv.stdout, /Pre-push verify skipped/);

  // hook install forwards the pushed SHA and doctor prints prePushVerify
  const hookRes = f.run('hook', ['install'], [], { omitPlan: true });
  assert.equal(hookRes.status, 0, hookRes.stderr);
  const hookScript = readFileSync(join(f.root, '.git/hooks/pre-push'), 'utf8');
  assert.match(hookScript, /verify --pre-push --pushed-head "\$pushed_head"/);
  const dr = f.run('doctor', [], [], { omitPlan: true });
  assert.equal(dr.status, 0, dr.stderr);
  assert.match(dr.stdout, /Pre-push:\s+installed \(prePushVerify: test\)/);

  const older = f.git('rev-parse', 'HEAD');
  f.git('add', 'scripts/ticket.config.json');
  f.git('commit', '--no-verify', '-m', 'enable pre-push verification');
  const head = f.git('rev-parse', 'HEAD');
  const invokeVerify = (sha) => f.run('verify', ['--pre-push', '--pushed-head', sha], [], { omitPlan: true });
  const exact = invokeVerify(head);
  assert.equal(exact.status, 0, exact.stderr);
  assert.match(exact.stdout, /prepush-test-ok/);
  assert.match(invokeVerify(older).stderr, /must run from the commit being pushed/);
  assert.match(invokeVerify('multiple').stderr, /requires a single pushed commit/);
  const dirtyFile = join(f.root, 'untracked.txt');
  writeFileSync(dirtyFile, 'dirty');
  const unclean = invokeVerify(head);
  assert.match(unclean.stderr, /pre-push verification requires a clean committed snapshot/);
  assert.doesNotMatch(unclean.stdout, /prepush-test-ok/);
  rmSync(dirtyFile);

  const pushRemote = mkdtempSync(join(tmpdir(), 'adw-prepush-remote-'));
  t.after(() => rmSync(pushRemote, { recursive: true, force: true }));
  f.git('init', '--bare', pushRemote);
  f.git('remote', 'add', 'fixture', pushRemote);
  f.git('push', 'fixture', `${head}:refs/heads/verified-fixture`);
  assert.throws(() => f.git('push', 'fixture', `${older}:refs/heads/stale-fixture`),
    (error) => error.stderr.includes('commit being pushed'));
  assert.throws(() => f.git('push', 'fixture',
    `${head}:refs/heads/current-fixture`, `${older}:refs/heads/stale-fixture`),
  (error) => error.stderr.includes('Push different revisions separately'));
  f.git('push', 'fixture', ':refs/heads/verified-fixture');

  // 2. merge command merges open PR via gh and closes Notion ticket locally
  const prUrl = 'https://github.com/example/repo/pull/99';
  const taskId = '11111111111141118111111111111111';

  const fMerge = fixture(
    t,
    [
      'status: shipped',
      `ticket: https://www.notion.so/${taskId}`,
      'agent: Gemini',
      'reviewedBy: Gemini',
      'reviewVerdict: pass',
      'reviewSession: subagent-8888',
      `pr: ${prUrl}`,
    ].join('\n') + '\n',
    [],
    { requireReview: true },
  );
  fMerge.git('init', '-b', 'main');
  writeFileSync(join(fMerge.root, '.git/info/exclude'), '\ngh-requests.jsonl\nrequests.jsonl\n', { flag: 'a' });
  fMerge.git('config', 'user.name', 'Test');
  fMerge.git('config', 'user.email', 'test@example.invalid');
  fMerge.git('add', '.');
  fMerge.git('commit', '-m', 'init');
  const base = fMerge.git('rev-parse', 'HEAD');
  fMerge.git('switch', '-c', 'feature');
  const planBody = readFileSync(fMerge.plan, 'utf8')
    .replace('- [ ] AC1\n', '- [x] AC1 verified: ok\n')
    .replace('- [ ] Step\n', '- [x] Step\n');
  writeFileSync(fMerge.plan, planBody);
  const revMergeRes = fMerge.run('review', [
    '--agent', 'Gemini',
    '--reviewer-id', 'subagent-8888',
    '--verdict', 'pass',
    '--summary', 'ok',
  ]);
  assert.equal(revMergeRes.status, 0, revMergeRes.stderr);
  fMerge.git('add', '.');
  fMerge.git('commit', '-m', 'reviewed');
  const reviewedHead = fMerge.git('rev-parse', 'HEAD');
  const prFiles = [[{ ...changedPlan, status: 'modified' }]];
  const merged = mergedPull(99, reviewedHead, {
    head: { sha: reviewedHead, ref: 'feature' },
    base: { ref: 'main', repo: { full_name: 'example/repo' }, sha: base },
  });
  const open = { ...merged, merged: false, state: 'open' };

  const queued = fMerge.run('merge', [], [], {
    github: [repository, open, prFiles, '', open],
  });
  assert.equal(queued.status, 0, queued.stderr);
  assert.match(queued.stdout, /has not merged .* yet/);
  assert.equal(queued.calls.length, 0);

  const stale = fMerge.run('merge', [], [], {
    github: [repository, { ...open, head: { sha: base, ref: 'feature' } }, prFiles],
  });
  assert.match(stale.stderr, /head differs from the locally reviewed commit/);
  assert.equal(stale.calls.length, 0);

  const unrelated = fMerge.run('merge', [], [], {
    github: [repository, open, [[{ filename: 'README.md', status: 'modified' }]]],
  });
  assert.match(unrelated.stderr, /pull request does not change this plan/);
  assert.equal(unrelated.calls.length, 0);

  const mergeRes = fMerge.run(
    'merge',
    ['--squash'],
    [
      completionState('Doing', null, taskId),
      { body: { id: taskId } },
    ],
    {
      omitPlan: true,
      github: [repository, open, prFiles, '', merged],
    },
  );
  assert.equal(mergeRes.status, 0, mergeRes.stderr);
  assert.match(mergeRes.stdout, /Merged pull request:/);
  assert.match(mergeRes.stdout, /Ticket set to Done:/);
  assert.deepEqual(mergeRes.ghCalls.find((args) => args[1] === 'merge'),
    ['pr', 'merge', prUrl, '--squash', '--delete-branch', '--match-head-commit', reviewedHead]);
  const donePatch = mergeRes.calls.find(
    (r) => r.method === 'PATCH' && r.url.includes(taskId) && r.body?.properties?.Status?.status?.name === 'Done',
  );
  assert.ok(donePatch, 'Expected Notion Status=Done patch during merge');

  // 3. sync.mjs supports ci.ticketDoneWorkflow: false
  const target = mkdtempSync(join(tmpdir(), 'adw-sync-nodone-'));
  t.after(() => rmSync(target, { recursive: true, force: true }));
  const runSync = (args = []) =>
    spawnSync(process.execPath, [join(scripts, 'sync.mjs'), target, ...args], {
      encoding: 'utf8',
    });
  assert.equal(runSync(['--init-prefix', 'OPT']).status, 0);
  const targetDonePath = join(target, '.github/workflows/ticket-done.yml');
  const hadPullRequest = /pull_request(?:_target)?:/.test(readFileSync(targetDonePath, 'utf8'));
  const targetCfgPath = join(target, 'scripts/ticket.config.json');
  const targetCfg = JSON.parse(readFileSync(targetCfgPath, 'utf8'));
  targetCfg.ci = { ticketDoneWorkflow: false };
  writeFileSync(targetCfgPath, JSON.stringify(targetCfg, null, 2));

  if (hadPullRequest) {
    const driftCheck = runSync(['--check']);
    assert.equal(driftCheck.status, 1, driftCheck.stderr);
    assert.match(driftCheck.stdout, /\[DRIFT\].*ticket-done\.yml/);

    const updatedSync = runSync();
    assert.equal(updatedSync.status, 0, updatedSync.stderr);
    assert.match(updatedSync.stdout, /\[UPDATED\].*ticket-done\.yml/);
  } else {
    assert.equal(runSync().status, 0);
  }
  const doneWorkflow = readFileSync(targetDonePath, 'utf8');
  assert.match(doneWorkflow, /workflow_dispatch:/);
  assert.match(doneWorkflow, /inputs:\s+pr:\s+description: Number of the merged pull request/);
  assert.match(doneWorkflow, /github.event_name == 'workflow_dispatch'/);
  assert.match(doneWorkflow, /ci-done --pr-number/);
  assert.doesNotMatch(doneWorkflow, /pull_request(?:_target)?:/);
  assert.equal(runSync(['--check']).status, 0);
  const selfDoctorBundleCheck = spawnSync(
    process.execPath,
    [join(target, 'scripts/sync.mjs'), target, '--check', '--bundle-only'],
    { encoding: 'utf8' },
  );
  assert.equal(selfDoctorBundleCheck.status, 0, selfDoctorBundleCheck.stderr);
});
