import { findCheckboxes } from '../markdown-plan.mjs';
import {
  buildGateAttestation,
  buildInTotoStatement,
  verifyGateAttestation,
} from '../gate-attestation.mjs';

/**
 * Detect whether changed files affect workflow-manifest.json distributed files
 * and return a post-merge downstream sync reminder.
 */
export function checkDownstreamDrift({ changedFiles = [], manifestFiles = [] } = {}) {
  const norm = (p) => String(p || '').replace(/\\/g, '/');
  const manifestSet = new Set(manifestFiles.map(norm));
  const matchedFiles = changedFiles.map(norm).filter((f) => manifestSet.has(f) || f.endsWith('scripts/workflow-manifest.json'));
  return {
    syncNeeded: matchedFiles.length > 0,
    matchedFiles,
    command: 'node scripts/sync.mjs --remote',
  };
}
import {
  syncRoadmapPlan, checkRoadmapPlanSynced, parseActiveMilestonePhases,
  compactRoadmap, lintRoadmap, promoteCompletedMilestone,
} from '../roadmap-sync.mjs';
import {
  selectRoadmapLoopQueue, runRoadmapLoop, runFleetRoadmapLoop, readLoopLedger,
} from '../roadmap-loop.mjs';
import { resolveOffloadTier } from '../offload-router.mjs';
import { verifyRecallEntryJit } from '../stats-lessons.mjs';
import { codexAudit } from './codex-audit.mjs';
import { evaluateSkills, formatEvalReport } from '../eval-harness.mjs';
import { isPlaceholderReviewerId, findLocalCodexSession, runCodexExecReview, resolveCodexDispatch } from '../codex-review.mjs';
import { init as initCommand } from './init.mjs';
import { takeover } from './takeover.mjs';
import { stats as statsCommand, printRepoStatsReport, codexSessionStats } from './stats.mjs';
import { release as releaseCommand } from './release.mjs';


export function createShipOps(deps, commands = {}) {
  const {
    ctx, isRequireReviewProvenance,
    process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = deps;
  Object.assign(commands, {
  async ship() {
    const plan = onePlan();
    const found = problems(plan);
    if (found.length)
      fail(`${plan.rel} is not closed out:\n- ${found.join('\n- ')}`);
    if (!/^https:\/\//.test(opts.pr || ''))
      fail('ship needs --pr <pull request URL>; open the PR first.');
    await linkPullRequest(plan, opts.pr);
  },

  async pr() {
    const plan = onePlan();
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
    const baseBranch = plannedBaseBranch(plan) || (config.protectedBranches || ['main', 'master', 'develop'])[0];
    const protectedList = config.protectedBranches || ['main', 'master', 'develop'];
    if (!branch || branch === 'HEAD' || protectedList.includes(branch))
      fail(`cannot open PR directly from protected branch "${branch}". Checkout a feature branch first.`);

    const head = git(['rev-parse', 'HEAD']);
    const shouldVerify = opts.verify || opts.test;
    if (!opts.dryRun || shouldVerify) {
      assertPrSnapshot(branch, head);
      if (!git(['--literal-pathspecs', 'ls-files', '--error-unmatch', '--', plan.rel], { allowFail: true }))
        fail('pr needs a plan committed in this repository');
    }
    const found = problems(plan);
    if (found.length) fail(`plan is not closed out:\n- ${found.join('\n- ')}`);

    const tier = shouldVerify && (resolveVerifyCommand(config, 'full') || resolveVerifyCommand(config, 'test'));
    if (shouldVerify && !tier) fail('pr --verify needs a configured full or test verification command');
    const verifySnapshot = (revision) => {
      assertPrSnapshot(branch, revision);
      console.log(`Running verification on ${revision.slice(0, 10)} (${tier.tier}): ${tier.cmd}`);
      try {
        execSync(tier.cmd, {
          cwd: repoRoot,
          stdio: 'inherit',
          env: verifyExecEnv(),
        });
      } catch (error) {
        fail(`verification failed before pushing ${revision.slice(0, 10)}: ${error.message}`);
      }
      assertPrSnapshot(branch, revision);
      return `- \`${tier.cmd}\` passed on commit \`${revision.slice(0, 10)}\`.`;
    };
    const verification = tier ? verifySnapshot(head) : '';

    const title = plan.meta.title || plan.rel;
    const body = pullRequestBody(plan, verification);
    if (opts.dryRun) {
      console.log('--- Dry Run: PR Title ---');
      console.log(title);
      console.log('--- Dry Run: PR Body ---');
      console.log(body);
      return;
    }

    const existing = JSON.parse(prCommand('gh', [
      'pr', 'list', '--state', 'open', '--head', branch,
      '--json', 'url,isCrossRepository,baseRefName',
    ], 'could not look up existing pull request')).filter((pr) => !pr.isCrossRepository);
    if (existing.length > 1)
      fail(`multiple open pull requests use branch "${branch}"; link the intended PR manually`);
    if (existing[0] && existing[0].baseRefName !== baseBranch)
      fail(`the existing pull request targets "${existing[0].baseRefName}", but this plan targets "${baseBranch}"`);

    pushPrCommit(branch, head);
    prCommand('git', ['branch', `--set-upstream-to=origin/${branch}`, branch],
      'could not configure the pushed branch as upstream');

    let prUrl = existing[0]?.url;
    if (prUrl) {
      console.log(`Reusing pull request: ${prUrl}`);
    } else {
      const args = ['pr', 'create', '--title', title, '--body-file', '-', '--head', branch, '--base', baseBranch];
      if (opts.draft) args.push('--draft');
      prUrl = prCommand('gh', args, 'could not create pull request', body);
      console.log(`Pull request created: ${prUrl}`);
    }
    if (!/^https:\/\//.test(prUrl || ''))
      fail('GitHub CLI did not return a pull request URL; retry to look up the existing PR');

    assertPrSnapshot(branch, head);
    const finalHead = (await linkPullRequest(plan, prUrl, { branch, head, baseBranch })) || head;
    if (finalHead !== head) {
      const finalPlan = readPlan(plan.full);
      const finalProblems = problems(finalPlan, { head: finalHead });
      if (finalProblems.length) fail(`linked PR revision is not closed out:\n- ${finalProblems.join('\n- ')}`);
      if (tier) verifySnapshot(finalHead);
      pushPrCommit(branch, finalHead);
    }

    if (opts.auto) {
      prCommand('gh', [
        'pr', 'merge', prUrl, '--auto', '--squash', '--delete-branch',
        '--match-head-commit', finalHead,
      ], 'could not enable auto-merge');
      console.log(`Auto-merge enabled for ${prUrl}.`);
    }
  },

  async done() {
    const plan = onePlan();
    if (!hasTicket(plan.meta.ticket)) fail(`${plan.rel} has no ticket.`);
    if (isLocal) {
      plan.meta.status = 'done';
      plan.meta.completedAt = today();
      writePlan(plan);
    } else {
      const target = opts.pr || plan.meta.pr;
      if (!target) fail('done needs the URL of a merged pull request (--pr <url>)');
      const pr = readPullRequest(target);
      await closeMergedPullPlan(pr, plan, pullRequestFiles(pr));
    }
    autoCaptureBugLesson(plan);
    const rmRel = (config.versioning?.roadmapPath || 'docs/ROADMAP.md').replace(/\\/g, '/');
    const rmFull = join(repoRoot, rmRel);
    if (existsSync(rmFull)) {
      try {
        const compacted = compactRoadmap({
          roadmapPath: rmFull,
          archivePath: join(repoRoot, 'docs', 'archive', 'ROADMAP-ARCHIVE.md'),
          maxLines: 150,
          keepShipped: 2,
          dryRun: false,
        });
        if (compacted?.compacted) {
          console.log(`Roadmap compacted: archived ${compacted.archivedCount} shipped milestone(s)`);
        }
      } catch {
        // Non-fatal: never block merge on roadmap compaction
      }
    }
    const nextRmItem = existsSync(rmFull)
      ? readFileSync(rmFull, 'utf8')
          .split(/\r?\n/)
          .find((l) => /^\s*-\s*\[\s\]\s+/.test(l))
          ?.trim()
      : null;
    const knownCount = Array.isArray(config.knownRepos) ? config.knownRepos.length : 0;
    console.log('\n--- Post-Merge Debrief ---');
    console.log(`Roadmap next: ${nextRmItem || '(none or no docs/ROADMAP.md)'}`);
    if (existsSync(join(repoRoot, 'scripts', 'install-global.mjs'))) {
      console.log('Global check: node scripts/install-global.mjs --check');
    }
    if (knownCount > 0) {
      console.log(`Fleet repos:  ${knownCount} configured (sync: node scripts/sync.mjs --all-known --check)`);
    }
    console.log(`Ticket set to Done: ${plan.meta.ticket}`);
  },

  async merge() {
    const plan = onePlan();

    const modes = [
      opts.squash && '--squash',
      opts.merge && '--merge',
      opts.rebase && '--rebase',
    ].filter(Boolean);
    if (modes.length > 1) fail(`choose at most one merge strategy (${modes.join(', ')})`);
    const strategyFlag = modes[0] || '--squash';

    let prTarget = plan.meta.pr || '';
    if (!prTarget) {
      const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true });
      if (!branch || branch === 'HEAD')
        fail('merge needs a plan with a "pr:" URL or an active feature branch');
      const candidates = JSON.parse(
        prCommand(
          'gh',
          ['pr', 'list', '--state', 'all', '--head', branch, '--json', 'url,state,isCrossRepository'],
          'could not look up pull request',
        ),
      ).filter((p) => !p.isCrossRepository);
      if (candidates.length > 1)
        fail(`multiple pull requests found for ${branch}. Link the intended PR before merging.`);
      if (!candidates[0]?.url)
        fail(`no pull request found for ${plan.rel}; run "node scripts/ticket.mjs pr" first`);
      prTarget = candidates[0].url;
    }

    let pr = readPullRequest(prTarget);
    const prUrl = pr.pull.html_url;
    const mergeArgs = ['pr', 'merge', prUrl, strategyFlag];
    if (!opts.keepBranch) mergeArgs.push('--delete-branch');
    const files = pullRequestFiles(pr);
    const head = pr.pull.head?.sha;
    if (!pr.pull.merged) {
      if (pr.pull.state !== 'open') fail(`pull request ${prUrl} was closed without merging`);
      const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
      const localHead = git(['rev-parse', 'HEAD']);
      assertPrSnapshot(branch, localHead);
      if (localHead !== head || (plan.meta.branch && plan.meta.branch !== pr.pull.head.ref))
        fail('pull request head differs from the locally reviewed commit or plan branch');
      matchingPullPlan(pr, plan, files, head);
      if (!/^[a-f\d]{40}$/i.test(pr.pull.base.sha || ''))
        fail('pull request is missing its protected base commit');
      const base = git(['merge-base', pr.pull.base.sha, head], { allowFail: true });
      if (!base) fail('pull request base is missing locally. Fetch the protected branch and retry.');
      const found = problems(plan, { base, head });
      if (found.length) fail(`${plan.rel} is not closed out:\n- ${found.join('\n- ')}`);
      mergeArgs.push('--match-head-commit', head);
    }

    if (opts.dryRun) {
      console.log(`Dry run: gh ${mergeArgs.join(' ')} (state: ${pr.pull.state})`);
      if (hasTicket(plan.meta.ticket)) {
        console.log(`Dry run: close ticket ${plan.meta.ticket}`);
      }
      if (opts.archive) {
        const month = plan.meta.completedAt?.slice(0, 7) || today().slice(0, 7);
        console.log(
          `Dry run: archive ${plan.rel} -> ${(config.plansDir || 'docs/plans')}/archive/${month}/${basename(plan.full)}`,
        );
      }
      return;
    }

    if (pr.pull.merged) {
      console.log(`Pull request already merged: ${prUrl}`);
    } else {
      prCommand('gh', mergeArgs, 'could not merge pull request');
      pr = readPullRequest(prUrl, pr.repositoryUrl);
      if (!pr.pull.merged) {
        console.log(`GitHub has not merged ${prUrl} yet. Retry merge after it completes to close the ticket.`);
        return;
      }
      if (pr.pull.head?.sha !== head) fail('merged pull request head differs from the reviewed commit');
      console.log(`Merged pull request: ${prUrl}`);
    }

    if (hasTicket(plan.meta.ticket)) {
      await closeMergedPullPlan(pr, plan, files);
      console.log(`Ticket set to Done: ${plan.meta.ticket}`);
    }
    const roadmapTitle = plan.body.match(/^#\s+(.+)\s*$/m)?.[1]?.trim() || basename(plan.rel);
    syncRoadmapPlan(repoRoot, plan.rel, roadmapTitle, 'done', config);
    const promoted = promoteCompletedMilestone(repoRoot, config);
    if (promoted?.promoted) {
      console.log(`Roadmap promoted: ${promoted.shipped} -> Recently Shipped (Active: ${promoted.nextActive})`);
    }
    autoCaptureBugLesson(plan);
    const rmRel = (config.versioning?.roadmapPath || 'docs/ROADMAP.md').replace(/\\/g, '/');
    const rmFull = join(repoRoot, rmRel);
    if (existsSync(rmFull)) {
      try {
        const compacted = compactRoadmap({
          roadmapPath: rmFull,
          archivePath: join(repoRoot, 'docs', 'archive', 'ROADMAP-ARCHIVE.md'),
          maxLines: 150,
          keepShipped: 2,
          dryRun: false,
        });
        if (compacted?.compacted) {
          console.log(`Roadmap compacted: archived ${compacted.archivedCount} shipped milestone(s)`);
        }
      } catch {
        // Non-fatal: never block merge on roadmap compaction
      }
    }
    const nextRmItem = existsSync(rmFull)
      ? readFileSync(rmFull, 'utf8')
          .split(/\r?\n/)
          .find((l) => /^\s*-\s*\[\s\]\s+/.test(l))
          ?.trim()
      : null;
    const knownCount = Array.isArray(config.knownRepos) ? config.knownRepos.length : 0;
    console.log('\n--- Post-Merge Debrief ---');
    console.log(`Roadmap next: ${nextRmItem || '(none or no docs/ROADMAP.md)'}`);
    if (existsSync(join(repoRoot, 'scripts', 'install-global.mjs'))) {
      console.log('Global check: node scripts/install-global.mjs --check');
    }
    if (knownCount > 0) {
      console.log(`Fleet repos:  ${knownCount} configured (sync: node scripts/sync.mjs --all-known --check)`);
    }
    if (opts.archive && existsSync(plan.full)) {
      const month = plan.meta.completedAt?.slice(0, 7) || today().slice(0, 7);
      const archiveDir = join(repoRoot, config.plansDir || 'docs/plans', 'archive', month);
      const destFile = join(archiveDir, basename(plan.full));
      const relDest = relative(repoRoot, destFile).replace(/\\/g, '/');
      mkdirSync(archiveDir, { recursive: true });
      try {
        git(['mv', plan.rel, relDest]);
      } catch {
        renameSync(plan.full, destFile);
      }
      console.log(`Archived: ${plan.rel} -> ${relDest}`);
    }
  },

  async 'ci-check'() {
    if (!opts.base || !opts.head)
      fail('usage: ci-check --base <sha> --head <sha>');
    const range = `${opts.base}...${opts.head}`;
    const diffPaths = (filter) => git([
      'diff', '--name-only', '--no-renames', `--diff-filter=${filter}`, '-z', range,
    ]).split('\0').filter(Boolean);
    const changedPaths = diffPaths('AMT');
    const removedPaths = diffPaths('D');
    const patterns = artifactPatterns();
    const debris = changedPaths.filter((file) => isArtifact(file, patterns));
    if (debris.length) fail(`committed hygiene issues:\n- ${debris.join('\n- ')}`);
    const verifyInvariants = () => {
      const inv = runInvariants(config, repoRoot, opts.head);
      if (!inv.passed) fail(`repository invariants failed:\n- ${inv.failures.join('\n- ')}`);
    };
    const roadmapRel = config.versioning?.roadmapPath || 'docs/ROADMAP.md';
    const roadmapAtHead = git(['show', `${opts.head}:${roadmapRel}`], { allowFail: true });
    const roadmapAtBase = git(['show', `${opts.base}:${roadmapRel}`], { allowFail: true });
    const roadmapPresentAtHead = Boolean(git(['ls-tree', opts.head, roadmapRel], { allowFail: true }));
    const rootRoadmapPresentAtHead = Boolean(git(['ls-tree', opts.head, 'ROADMAP.md'], { allowFail: true }));
    const roadmapPresentAtBase = Boolean(git(['ls-tree', opts.base, roadmapRel], { allowFail: true }));
    if (!opts.noRoadmap && config.roadmap?.enforce !== false && (roadmapPresentAtHead || rootRoadmapPresentAtHead || config.roadmap?.lint === 'strict')) {
      const lint = lintRoadmap({ root: repoRoot, roadmapText: roadmapAtHead, roadmapPath: roadmapRel, rootRoadmapPresent: rootRoadmapPresentAtHead, config });
      for (const warning of lint.warnings) console.warn(`Roadmap warning: ${warning}`);
      if (lint.errors.length) fail(`Roadmap lint failed:\n- ${lint.errors.join('\n- ')}`);
    }
    const isPlanPath = (file) => file.startsWith(`${config.plansDir}/`) &&
        file.endsWith('.plan.md') && !basename(file).startsWith('_') &&
        !file.startsWith(`${config.plansDir}/archive/`);
    const isArchivePath = (file) => file.startsWith(`${config.plansDir}/archive/`) &&
        file.endsWith('.plan.md') && !basename(file).startsWith('_');
    const isClosed = (rawText) => {
      const text = (rawText || '').replace(/\r\n/g, '\n');
      if (/^status:\s*(?:done|shipped)\s*$/im.test(text.split('\n---\n')[0])) return true;
      // Earlier merges sometimes kept in-progress metadata on completed plans.
      const { items } = findCheckboxes(bodyOf(text));
      return items.length > 0 && items.every((item) =>
        item.isChecked || /\sdeferred:\s*\S/i.test(item.text));
    };
    const removedPlans = removedPaths.filter(isPlanPath);
    for (const file of removedPlans) {
      if (!isClosed(git(['show', `${opts.base}:${file}`], { allowFail: true })))
        fail(`active plan removed or renamed: ${file}`);
    }
    const archivedFiles = changedPaths.filter(isArchivePath);
    for (const file of archivedFiles) {
      const archivedText = git(['show', `${opts.head}:${file}`], { allowFail: true });
      if (!archivedText || !isClosed(archivedText)) {
        fail(`archived plan is not closed out: ${file}`);
      }
    }
    const removedPlanSet = new Set(removedPlans);
    const removedBasenames = new Set(removedPlans.map((file) => basename(file)));
    const verifiedArchiveMoves = new Set(
      archivedFiles.filter((file) => removedBasenames.has(basename(file))),
    );
    const movedBasenames = new Set([...verifiedArchiveMoves].map((file) => basename(file)));
    const isArchiveMovePath = (file) =>
      verifiedArchiveMoves.has(file) ||
      (removedPlanSet.has(file) && movedBasenames.has(basename(file)));
    const plans = changedPaths
      .filter(isPlanPath)
      .map((file) => ({
        plan: readPlanText(git(['show', `${opts.head}:${file}`]), file),
        original: originalPlan(file, opts.base, opts.head),
        baseline: git(['show', `${opts.base}:${file}`], { allowFail: true }),
      }))
      .filter(({ baseline }) => !isClosed(baseline));
    if (!plans.length) {
      const isPureArchiveMove =
        verifiedArchiveMoves.size > 0 &&
        changedPaths.every((file) => isArchiveMovePath(file)) &&
        removedPaths.every((file) => isArchiveMovePath(file));
      if (isPureArchiveMove) {
        verifyInvariants();
        return console.log(
          `Closed-plan archive PR (${verifiedArchiveMoves.size} archived plan(s)); no new plan required.`,
        );
      }
      if (process.env.NO_PLAN !== '1')
        fail(
          `no plan with a ticket header changed in this PR. Add one under ${config.plansDir}/ (see AGENTS.md), or add the "no-plan" label for a trivial change.`,
        );
      const { maxChangedLines, noNewFilesUnder } = config.noPlan;
      const changed = git(['diff', '--numstat', '--no-renames', range])
        .split('\n')
        .filter(Boolean)
        .reduce((n, l) => {
          const [a, d, ...rest] = l.split('\t');
          const file = rest.join('\t');
          if (isArchiveMovePath(file)) return n;
          return a === '-' || d === '-' ? Infinity : n + Number(a) + Number(d);
        }, 0);
      const newFiles = git([
        'diff',
        '--name-only',
        '--no-renames',
        '--diff-filter=A',
        range,
        '--',
        ...noNewFilesUnder,
      ])
        .split('\n')
        .filter(Boolean)
        .filter((file) => !verifiedArchiveMoves.has(file));
      const policyChanged = [...changedPaths, ...removedPaths]
        .some((file) => WORKFLOW_FILES.has(file) || file.startsWith('.github/workflows/'));
      if (policyChanged || changed > maxChangedLines || newFiles.length) {
        fail(
          `the no-plan label only covers trivial changes (at most ${maxChangedLines} changed lines, no new files under ${noNewFilesUnder.join(', ')}, and no workflow policy changes). Add a plan instead.`,
        );
      }
      verifyInvariants();
      return console.log(
        `No plan in this PR; allowed by the no-plan label (${changed} changed lines).`,
      );
    }
    const baseline = git(['merge-base', opts.base, opts.head]);
    let failed = false;
    for (const { plan, original } of plans) {
      const f = plan.rel;
      const found = problems(plan, {
        base: baseline,
        head: opts.head,
      });
      const roadmap = checkRoadmapPlanSynced(repoRoot, f, parsePlanTypeFromMeta(plan.meta), {
        noRoadmap: opts.noRoadmap || config.roadmap?.enforce === false,
        roadmapText: roadmapAtHead,
        baseRoadmapText: roadmapAtBase,
        roadmapPresent: roadmapPresentAtHead,
        baseRoadmapPresent: roadmapPresentAtBase,
        rootRoadmapPresent: rootRoadmapPresentAtHead,
        roadmapPath: roadmapRel,
        config,
      });
      if (!roadmap.ok) found.push(roadmap.reason);
      const ticket = plan.meta.ticket || '';
      const validIdentity = isLocal
        ? ticket === `local://${ticketKey(plan)}`
        : isNotionTaskUrl(ticket);
      if (!validIdentity) found.push('ticket does not match the configured tracker and plan identity');
      if (original) {
        for (const item of missingCheckboxes(bodyOf(original), plan.body))
          found.push(`checkbox removed or replaced: ${item.text}`);
      }
      if (found.length) {
        failed = true;
        console.error(`${f}:\n- ${found.join('\n- ')}`);
        continue;
      }
      const deferred = deferredItems(plan.body);
      console.log(
        `${f}: closed out.${deferred.length ? `\n  Deferred:\n  ${deferred.join('\n  ')}` : ''}`,
      );
    }
    if (failed)
      fail(
        'close out the plan(s) above: tick every item or mark it "deferred: <reason>".',
      );
    verifyInvariants();
  },

  async 'ci-done'() {
    if (isLocal) return console.log('Local tracker: plan completion is derived from the protected branch.');
    if (!opts.prNumber) fail('usage: ci-done --pr-number <number>');
    const pr = readPullRequest(opts.prNumber);
    const date = mergedPullDate(pr);
    for (const file of pullRequestFiles(pr).filter(isChangedPlan)) {
      const plan = planFromPullRequest(pr, file, pr.pull.merge_commit_sha);
      if (!pullPlanIsLinked(plan, file, pr) || !hasTicket(plan.meta.ticket)) continue;
      await closeTicket(plan, date);
      console.log(`${file.filename}: ticket is Done.`);
    }
  },

  });
  return commands;
}
