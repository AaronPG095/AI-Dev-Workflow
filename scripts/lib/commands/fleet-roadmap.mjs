import { findCheckboxes } from '../markdown-plan.mjs';
import {
  syncRoadmapPlan, checkRoadmapPlanSynced, parseActiveMilestonePhases, compactRoadmap, lintRoadmap,
} from '../roadmap-sync.mjs';
import {
  selectRoadmapLoopQueue, runRoadmapLoop, runFleetRoadmapLoop, readLoopLedger,
} from '../roadmap-loop.mjs';
import { resolveOffloadTier } from '../offload-router.mjs';
import { verifyRecallEntryJit } from '../stats-lessons.mjs';
import { codexAudit } from './codex-audit.mjs';
import { evaluateSkills, formatEvalReport } from '../eval-harness.mjs';
import { COMMAND_GROUPS, SLASH_COMMANDS } from '../command-registry.mjs';
import { isPlaceholderReviewerId, findLocalCodexSession, runCodexExecReview } from '../codex-review.mjs';
import { init as initCommand } from './init.mjs';
import { takeover } from './takeover.mjs';
import { stats as statsCommand, printRepoStatsReport, codexSessionStats } from './stats.mjs';
import { release as releaseCommand } from './release.mjs';
import { detectHotspotConflicts, runSemanticIntegrationDryRun } from '../wave-queue.mjs';

export function createFleetRoadmap(deps, commands = {}) {
  const {
    ctx, isRequireReviewProvenance,
    process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = deps;
  Object.assign(commands, {
  async help() {
    const slashLines = SLASH_COMMANDS.map((s) => `/${s.name} — ${s.summary}`);
    if (opts.json) {
      console.log(JSON.stringify({ groups: COMMAND_GROUPS, slashCommands: slashLines }, null, 2));
      return;
    }
    console.log('ADW CLI Commands:');
    for (const [group, cmds] of Object.entries(COMMAND_GROUPS)) {
      console.log(`  ${group}: ${cmds.join(', ')}`);
    }
    console.log('\nADW Slash Commands:');
    for (const s of slashLines) {
      console.log(`  ${s}`);
    }
  },

  async fleet() {
    const sub = (opts.files[0] || '').toLowerCase();

    // 1. Fleet Verification Matrix Runner
    if (sub === 'verify' || opts.verify) {
      const dirs = getKnownRepoDirs();
      const requestedTier = opts.tier || 'test';
      console.log(
        `=== Fleet Verification (${opts.all ? 'all tiers' : `tier: ${requestedTier}`}) ===\n`,
      );

      const results = [];
      const startTime = Date.now();

      for (const dir of dirs) {
        const repoName = basename(dir);
        let repoCfg = {};
        const cfgPath = join(dir, 'scripts/ticket.config.json');
        if (existsSync(cfgPath)) {
          try {
            repoCfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
          } catch {}
        }

        const tiers = getVerifyTiers(repoCfg);
        const tierKeys = Object.keys(tiers);

        if (!tierKeys.length) {
          console.log(`- ${repoName}: SKIPPED (no verification configured)`);
          results.push({
            repo: repoName,
            status: 'skipped',
            reason: 'no verify command',
          });
          continue;
        }

        const runTiers = opts.all ? tierKeys : [requestedTier];
        for (const t of runTiers) {
          const resolved = resolveVerifyCommand(repoCfg, t);
          if (!resolved) {
            console.log(`- ${repoName} (${t}): SKIPPED (tier not defined)`);
            results.push({
              repo: repoName,
              tier: t,
              status: 'skipped',
              reason: 'tier not defined',
            });
            continue;
          }

          process.stdout.write(`• ${repoName} (${resolved.tier}): running... `);
          const t0 = Date.now();
          try {
            execSync(resolved.cmd, {
              cwd: dir,
              encoding: 'utf8',
              stdio: ['pipe', 'pipe', 'pipe'],
              env: verifyExecEnv(),
            });
            const dur = ((Date.now() - t0) / 1000).toFixed(1);
            process.stdout.write(
              `\r✓ ${repoName} (${resolved.tier}): PASS (${dur}s)\n`,
            );
            results.push({
              repo: repoName,
              tier: resolved.tier,
              status: 'pass',
              duration: dur,
            });
          } catch (err) {
            const dur = ((Date.now() - t0) / 1000).toFixed(1);
            process.stdout.write(
              `\r✗ ${repoName} (${resolved.tier}): FAIL (${dur}s)\n`,
            );
            results.push({
              repo: repoName,
              tier: resolved.tier,
              status: 'fail',
              duration: dur,
              error: err.message,
            });
          }
        }
      }

      const totalDur = ((Date.now() - startTime) / 1000).toFixed(1);
      const passed = results.filter((r) => r.status === 'pass').length;
      const failed = results.filter((r) => r.status === 'fail').length;
      const skipped = results.filter((r) => r.status === 'skipped').length;

      console.log(
        `\nFleet Verification: ${passed} passed, ${failed} failed, ${skipped} skipped (${totalDur}s total).`,
      );

      if (failed > 0) {
        fail(`${failed} repository verification(s) failed across the fleet.`);
      }
      return;
    }

    // 2. Fleet PRs
    if (sub === 'pr' || opts.pr) {
      const dirs = getKnownRepoDirs();
      console.log('=== Fleet Open Pull Requests ===\n');
      const prs = [];

      for (const dir of dirs) {
        const repoName = basename(dir);
        let out = '';
        try {
          out = execFileSync(
            'gh',
            [
              'pr',
              'list',
              '--state',
              'open',
              '--json',
              'number,title,author,headRefName,url',
            ],
            { cwd: dir, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] },
          );
        } catch {
          continue;
        }

        if (out) {
          try {
            const list = JSON.parse(out);
            for (const item of list) {
              prs.push({
                repo: repoName,
                number: `#${item.number}`,
                title: item.title,
                branch: item.headRefName || '',
                author: item.author?.login || 'unknown',
                url: item.url,
              });
            }
          } catch {}
        }
      }

      if (!prs.length) {
        console.log('No open pull requests found across the fleet.');
        return;
      }

      const colWidths = {
        repo: Math.max(4, ...prs.map((p) => p.repo.length)),
        number: Math.max(4, ...prs.map((p) => p.number.length)),
        branch: Math.max(6, ...prs.map((p) => p.branch.length)),
        author: Math.max(6, ...prs.map((p) => p.author.length)),
        title: Math.max(5, ...prs.map((p) => p.title.slice(0, 40).length)),
      };

      const header = [
        'Repo'.padEnd(colWidths.repo),
        'PR'.padEnd(colWidths.number),
        'Branch'.padEnd(colWidths.branch),
        'Author'.padEnd(colWidths.author),
        'Title'.padEnd(colWidths.title),
      ].join('  ');
      console.log(header);
      console.log('-'.repeat(header.length));
      for (const p of prs) {
        console.log(
          [
            p.repo.padEnd(colWidths.repo),
            p.number.padEnd(colWidths.number),
            p.branch.padEnd(colWidths.branch),
            p.author.padEnd(colWidths.author),
            p.title.slice(0, 40).padEnd(colWidths.title),
          ].join('  '),
        );
      }
      return;
    }

    // 3. Fleet Worktrees
    if (sub === 'worktrees' || sub === 'wt' || opts.worktrees) {
      opts.fleet = true;
      opts.files = ['list'];
      return commands.wt();
    }

    // 4. Default Fleet Dashboard Table
    const dirs = getKnownRepoDirs();
    const rows = [];

    for (const dir of dirs) {
      const repoName = basename(dir);
      const isGit = existsSync(join(dir, '.git'));
      if (!isGit) continue;

      let branch = '(unknown)';
      try {
        branch = execFileSync(
          'git',
          ['-C', dir, 'rev-parse', '--abbrev-ref', 'HEAD'],
          { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] },
        ).trim();
      } catch {}

      let statusShort = '';
      try {
        statusShort = execFileSync('git', ['-C', dir, 'status', '--short'], {
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'ignore'],
        }).trim();
      } catch {}

      const dirtyCount = statusShort
        ? statusShort.split('\n').filter(Boolean).length
        : 0;
      const treeDisplay = dirtyCount === 0 ? 'clean' : `${dirtyCount} dirty`;

      let wtCount = 1;
      try {
        const wtOut = execFileSync(
          'git',
          ['-C', dir, 'worktree', 'list', '--porcelain'],
          { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] },
        );
        wtCount = (wtOut.match(/^worktree /gm) || []).length || 1;
      } catch {}

      const repoCfg = readRepoConfig(dir);
      const activePlan = resolveRepoActivePlan(dir, branch, repoCfg);
      let activePlanName = '-';
      let reviewStatus = '-';

      if (activePlan) {
        activePlanName = activePlan.file.replace(/\.plan\.md$/, '').slice(0, 32);
        reviewStatus =
          activePlan.meta.reviewVerdict ||
          (activePlan.meta.reviewedBy ? 'reviewed' : 'unreviewed');
      }

      rows.push({
        repo: repoName,
        branch: branch.slice(0, 28),
        tree: treeDisplay,
        worktrees: String(wtCount),
        plan: activePlanName,
        review: reviewStatus,
      });
    }

    const colWidths = {
      repo: Math.max(4, ...rows.map((r) => r.repo.length)),
      branch: Math.max(6, ...rows.map((r) => r.branch.length)),
      tree: Math.max(4, ...rows.map((r) => r.tree.length)),
      worktrees: Math.max(2, ...rows.map((r) => r.worktrees.length)),
      plan: Math.max(4, ...rows.map((r) => r.plan.length)),
      review: Math.max(6, ...rows.map((r) => r.review.length)),
    };

    console.log(
      `=== Fleet Status Dashboard (${rows.length} repositories) ===\n`,
    );
    const header = [
      'Repo'.padEnd(colWidths.repo),
      'Branch'.padEnd(colWidths.branch),
      'Tree'.padEnd(colWidths.tree),
      'WT'.padStart(colWidths.worktrees),
      'Active Plan'.padEnd(colWidths.plan),
      'Review'.padEnd(colWidths.review),
    ].join('  ');

    console.log(header);
    console.log('-'.repeat(header.length));
    for (const r of rows) {
      console.log(
        [
          r.repo.padEnd(colWidths.repo),
          r.branch.padEnd(colWidths.branch),
          r.tree.padEnd(colWidths.tree),
          r.worktrees.padStart(colWidths.worktrees),
          r.plan.padEnd(colWidths.plan),
          r.review.padEnd(colWidths.review),
        ].join('  '),
      );
    }
    console.log('\nTips:');
    console.log('  node scripts/ticket.mjs fleet verify [--tier <name>|--all]');
    console.log('  node scripts/ticket.mjs fleet --pr');
    console.log('  node scripts/ticket.mjs fleet --worktrees');
  },

  async wave() {
    const entries = registeredWorktrees();
    const [main] = entries;
    const catalog = worktreeCatalog(entries);
    const specifiedPlans = opts.files.filter((f) => f.endsWith('.plan.md'));
    const active = ({ plan }) => ['in-progress', 'planned'].includes(plan.meta.status)
      && !worktreePlanClosed(plan);
    const dashboardActive = (item) =>
      active(item) || (item.entry !== main && item.plan.meta.status === 'in-progress');

    if (opts.spawn || opts.files[0] === 'spawn') {
      const targetPlans = specifiedPlans.length
        ? specifiedPlans.map((path) => {
          const full = resolve(path);
          const owner = entries.find((entry) => containsPath(join(entry.path, config.plansDir), full));
          if (!owner) fail(`plan is outside the registered checkouts: ${full}`);
          const requested = worktreePlan(full, owner.path);
          return catalog.find(({ plan }) => plan.rel === requested.rel)?.plan || requested;
        })
        : catalog.filter(active).map(({ plan }) => plan);
      if (!targetPlans.length) fail('no active or planned plans found to spawn in wave.');
      const allKnown = scanPlansIncludingArchive(main.path);
      const spawnablePlans = [];
      for (const plan of targetPlans) {
        if (!opts.force && parseDependsOn(plan).length > 0) {
          const depState = resolveDependencyState(plan, allKnown, main.path);
          if (!depState.ready) {
            const blockers = [...depState.missing, ...depState.unclosed];
            console.log(
              `Skipping ${plan.rel}: [blocked by: ${blockers.join(', ') || 'circular dependency'}]`,
            );
            continue;
          }
        }
        spawnablePlans.push(plan);
      }
      if (!spawnablePlans.length) {
        console.log('No unblocked plans ready to spawn in wave.');
        return;
      }
      console.log(`=== Wave Orchestration: Spawning ${spawnablePlans.length} Worktree(s) ===\n`);
      const claimed = new Set();
      for (const plan of spawnablePlans) {
        if (worktreePlanClosed(plan)) fail(`cannot spawn a closed plan: ${plan.rel}`);
        const branch = planWorktreeBranch(plan);
        if (claimed.has(branch)) fail(`multiple plans claim worktree branch: ${branch}`);
        claimed.add(branch);
      }
      const allocations = [...entries];
      for (const plan of spawnablePlans) {
        const branch = planWorktreeBranch(plan);
        const worktree = ensurePlanWorktree(allocations, branch, plan);
        if (!allocations.some((entry) => entry.branch === branch))
          allocations.push({ branch, path: worktree.path });
        const path = relative(main.path, worktree.path).replace(/\\/g, '/');
        console.log(`• Plan: ${plan.rel}`);
        console.log(`  Branch: ${branch} | Worktree: ${path || '(main)'}`);
        if (!opts.dryRun)
          console.log(`  Builder brief: cd "${worktree.path}" && node scripts/ticket.mjs step --role builder\n`);
      }
      if (opts.dryRun) return console.log(`[dry-run] ${spawnablePlans.length} worktree target(s).`);
      return console.log(`Wave spawn complete: ${spawnablePlans.length} worktree(s) active.`);
    }

    if (opts.prune || opts.files[0] === 'prune') {
      console.log('=== Wave Lifecycle: Pruning Closed Wave Worktrees ===\n');
      pruneLinkedWorktrees({
        dirs: [main.path],
        dryRun: Boolean(opts.dryRun),
        filter: ({ main: mainEntry, entry }) => {
          if (!entry.branch) return false;
          const matching = allPlans(entry.path).filter(
            (p) => planWorktreeBranch(p) === entry.branch,
          );
          if (!matching.length || !matching.every((p) => worktreePlanClosed(p))) {
            return false;
          }
          return Boolean(opts.all || worktreeIsMerged(mainEntry.path, entry.head));
        },
      });
      return;
    }

    if (opts.check || opts.files[0] === 'check') {
      console.log('=== Wave Lifecycle Check ===\n');
      const targetItems = specifiedPlans.length
        ? specifiedPlans.map((path) => {
            const full = resolve(path);
            const owner = entries.find((entry) =>
              containsPath(join(entry.path, config.plansDir), full),
            );
            if (!owner) fail(`plan is outside the registered checkouts: ${full}`);
            const requested = worktreePlan(full, owner.path);
            return (
              catalog.find(({ plan }) => plan.rel === requested.rel) || {
                plan: requested,
                entry: owner,
              }
            );
          })
        : catalog.filter((item) => opts.all || dashboardActive(item));
      if (!targetItems.length) {
        return console.log('No active plans or wave worktrees found.');
      }

      const verifyTier = opts.tier || config.agentic?.verifyTier || 'test';
      const resolvedVerify = opts.test
        ? resolveVerifyCommand(config, verifyTier) || resolveVerifyCommand(config, 'test')
        : null;
      if (opts.test && !resolvedVerify) {
        fail(`wave --check --test requires a configured verification command for tier "${verifyTier}"`);
      }

      const details = [];
      let anyFailed = false;
      const rows = targetItems.map(({ plan, entry }) => {
        const workerPath = relative(main.path, entry.path).replace(/\\/g, '/');
        const planIssues = problems(plan, { dir: entry.path });
        const hyg = checkHygiene(config, entry.path);
        const hygieneProblems = [
          ...hyg.issues,
          ...((opts.strict || config.hygiene?.strict) ? hyg.warnings : []),
        ];
        let testStatus = 'skipped';
        let testFailed = false;
        if (opts.test && resolvedVerify) {
          const vRes = runVerifyCmd(resolvedVerify.cmd, {
            cwd: entry.path,
            captureOutput: true,
          });
          testFailed = !vRes.ok;
          testStatus = vRes.ok ? 'PASS' : 'FAIL';
        }
        const ok = !planIssues.length && !hygieneProblems.length && !testFailed;
        if (!ok) {
          anyFailed = true;
          details.push({
            plan: plan.rel,
            worktree: workerPath || '(main)',
            planIssues,
            hygieneProblems,
            testFailed,
          });
        }
        return {
          plan: plan.rel.replace(/^docs\/plans\/|\.plan\.md$/g, '').slice(0, 36),
          worktree: (workerPath || '(main)').slice(0, 30),
          problems: planIssues.length ? `${planIssues.length} issue(s)` : '0',
          hygiene: hygieneProblems.length ? `${hygieneProblems.length} fail` : 'clean',
          ...(opts.test ? { test: testStatus } : {}),
          status: ok ? 'PASS' : 'FAIL',
        };
      });

      const columns = [
        { key: 'plan', label: 'Plan' },
        { key: 'worktree', label: 'Worktree' },
        { key: 'problems', label: 'Problems' },
        { key: 'hygiene', label: 'Hygiene' },
        ...(opts.test ? [{ key: 'test', label: 'Test' }] : []),
        { key: 'status', label: 'Status' },
      ];
      printTable(columns, rows);

      if (anyFailed) {
        console.log('\nFailures:');
        for (const d of details) {
          console.log(`• ${d.plan} (${d.worktree}):`);
          for (const iss of d.planIssues) console.log(`  - [plan] ${iss}`);
          for (const h of d.hygieneProblems) console.log(`  - [hygiene] ${h}`);
          if (d.testFailed) console.log(`  - [test] ${resolvedVerify.cmd} failed`);
        }
        fail('wave --check detected failing worktree(s).');
      }
      return console.log(`\nWave check passed: ${rows.length} worktree(s) clean.`);
    }

    if (opts.verifyIntegration) {
      const targetItems = catalog.filter((item) => opts.all || dashboardActive(item));
      const branches = [...new Set(
        targetItems
          .map(({ plan, entry }) => entry.branch || planWorktreeBranch(plan))
          .filter((b) => b && b !== main.branch),
      )];
      const baseBranch = main.branch || (config.protectedBranches || ['main'])[0] || 'main';
      const verifyTier = opts.tier || config.agentic?.verifyTier || 'test';
      const resolvedVerify = resolveVerifyCommand(config, verifyTier) || resolveVerifyCommand(config, 'test');
      const result = runSemanticIntegrationDryRun({
        repoRoot: main.path,
        baseBranch,
        branches,
        verifyCmd: resolvedVerify?.cmd,
      });
      if (opts.json) {
        console.log(JSON.stringify({ baseBranch, branches, ...result }, null, 2));
      } else {
        console.log(`Wave integration dry-run: ok=${result.ok} merged=${result.mergedBranches.length}/${branches.length}${result.conflictBranch ? ` conflict=${result.conflictBranch}` : ''} verifyExit=${result.verifyExitCode}`);
      }
      if (!result.ok) process.exitCode = 1;
      return;
    }

    console.log('=== Wave Orchestration Dashboard ===\n');
    const activePlans = catalog.filter((item) => opts.all || dashboardActive(item));
    if (!activePlans.length) return console.log('No active plans or wave worktrees found.');

    const rows = activePlans.map(({ plan, entry }) => {
      const { items } = findCheckboxes(plan.body);
      const closed = items.filter((item) => item.openIndex === null).length;
      const workerPath = relative(main.path, entry.path).replace(/\\/g, '/');
      const review = plan.meta.reviewVerdict || (plan.meta.reviewedBy ? 'reviewed' : 'unreviewed');
      const ownCheckout = comparablePath(entry.path) === comparablePath(repoRoot);
      const issues = problems(plan, { ignoreReview: !ownCheckout, dir: entry.path });
      const ready = issues.length || review === 'block' ? 'no' : ownCheckout ? 'YES' : 'check there';
      return {
        plan: plan.rel.replace(/^docs\/plans\/|\.plan\.md$/g, '').slice(0, 36),
        branch: (plan.meta.branch || entry.branch || '-').slice(0, 24),
        worktree: (workerPath || '(main)').slice(0, 30),
        progress: `${closed}/${items.length}`,
        review,
        ready,
      };
    });

    printTable(
      [
        { key: 'plan', label: 'Plan' },
        { key: 'branch', label: 'Branch' },
        { key: 'worktree', label: 'Worktree' },
        { key: 'progress', label: 'Progress', align: 'right' },
        { key: 'review', label: 'Review' },
        { key: 'ready', label: 'Ready' },
      ],
      rows,
    );
    const hotspotInput = activePlans.map(({ plan, entry }) => {
      let files = [];
      try {
        const diff = git(['diff', '--name-only', `${main.branch || 'main'}...HEAD`], { allowFail: true, cwd: entry.path });
        files = diff ? diff.split(/\r?\n/).filter(Boolean) : [];
      } catch {
        files = [];
      }
      return { id: plan.rel, files };
    });
    const hotspotResult = detectHotspotConflicts(hotspotInput);
    if (hotspotResult.conflicts.length > 0) {
      console.log(`\nHotspot conflicts (${hotspotResult.waves.length} sequential wave(s) recommended):`);
      for (const c of hotspotResult.conflicts) {
        console.log(`  - ${c.hotspot}: ${c.plans.join(', ')}`);
      }
    }

    console.log('\nCommands:');
    console.log('  node scripts/ticket.mjs wave --spawn');
    console.log('  node scripts/ticket.mjs wave --status');
    console.log('  node scripts/ticket.mjs wave --check [--test]');
    console.log('  node scripts/ticket.mjs wave --prune [--dry-run]');
    console.log('  node scripts/ticket.mjs step --role builder');
  },

  async lesson() {
    const textVal = (opts.files.join(' ') || opts.text || '').trim();
    if (!textVal) {
      fail('usage: node scripts/ticket.mjs lesson "<takeaway>" [--tags <a,b>] [--plan <path>]');
    }
    const tags = (opts.tags || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const planRel = opts.plan ? relative(repoRoot, resolve(repoRoot, opts.plan)).replace(/\\/g, '/') : '';
    const res = appendLesson({ text: textVal, tags, planRel });
    console.log(`Lesson recorded in docs/lessons.md: ${res.line}`);
  },

  async stats() { return statsCommand(ctx); },
  async release() { return releaseCommand(ctx); },
  async roadmap() {
    const subcommand = opts.files[0] || 'status';
    const roadmapPath = join(repoRoot, 'docs/ROADMAP.md');
    if (subcommand === 'compact') {
      const archivePath = join(repoRoot, 'docs/archive/ROADMAP-ARCHIVE.md');
      const res = compactRoadmap({ roadmapPath, archivePath, dryRun: Boolean(opts.dryRun) });
      if (opts.json) console.log(JSON.stringify(res, null, 2));
      else console.log(`Roadmap compact: compacted=${res.compacted}, archived=${res.archivedCount || 0} (${res.reason || 'ok'})`);
      return;
    }
    if (subcommand === 'lint') {
      const lintOne = (dir, cfg) => lintRoadmap({
        root: dir, config: cfg,
        strict: Boolean(opts.strict),
        roadmapPath: cfg.versioning?.roadmapPath,
      });
      const results = opts.fleet
        ? getKnownRepoDirs().map((dir) => ({ repo: basename(dir), ...lintOne(dir, readRepoConfig(dir)) }))
        : [lintOne(repoRoot, config)];
      const ok = results.every((result) => result.ok);
      if (opts.json) console.log(JSON.stringify(opts.fleet ? { ok, results } : results[0], null, 2));
      else for (const result of results) {
        const label = result.repo ? `${result.repo}: ` : '';
        console.log(`${label}${result.ok ? 'Roadmap lint passed' : 'Roadmap lint failed'} (${result.lineCount} lines, ${result.warnings.length} warning(s))`);
        for (const item of result.errors) console.error(`  ERROR: ${item}`);
        for (const item of result.warnings) console.warn(`  WARN: ${item}`);
      }
      if (!ok) process.exitCode = 1;
      return;
    }
    if (subcommand === 'status') {
      if (!existsSync(roadmapPath)) return console.log('Roadmap: docs/ROADMAP.md not found.');
      const roadmapText = readFileSync(roadmapPath, 'utf8');
      const lint = lintRoadmap({ root: repoRoot, roadmapText, config });
      if (lint.warnings.length) console.log(`Roadmap lint: ${lint.warnings.length} warning(s)`);
      const { milestone, phases } = parseActiveMilestonePhases(roadmapText);
      if (!milestone) {
        if (!/^##\s+Active Milestone\s*$/m.test(roadmapText)) return console.log('Roadmap: no ## Active Milestone section.');
        return console.log('Roadmap: no active milestone.');
      }
      console.log(`Active Milestone: ${milestone}`);
      for (const phase of phases) {
        const done = phase.items.filter((item) => item.checked && !item.inProgress).length;
        console.log(`#### Phase: ${phase.name} [${done}/${phase.items.length}]`);
        for (const item of phase.items) {
          const inProgress = item.inProgress ? ' *(in progress)*' : '';
          console.log(`- [${item.checked ? 'x' : ' '}] ${item.text}${inProgress}`);
        }
      }
      return;
    }
    if (subcommand === 'loop') {
      if (!existsSync(roadmapPath)) fail('roadmap loop requires docs/ROADMAP.md');
      const hasUntil = Object.hasOwn(opts, 'until');
      const until = hasUntil ? opts.until : 'phase-done';
      const allowedUntil = ['phase-done', 'milestone-done', 'quota', 'codex-quota'];
      if (!allowedUntil.includes(until)) fail(`unknown --until value: ${until} (expected ${allowedUntil.join('|')})`);
      const hasMax = Object.hasOwn(opts, 'max');
      const max = hasMax ? Number(opts.max) : null;
      if (max !== null && (!Number.isInteger(max) || max < 1)) fail('--max must be a positive integer');

      if (opts.fleet) {
        const fleetRes = await runFleetRoadmapLoop({
          repoDirs: getKnownRepoDirs(),
          maxPerRepo: max || 2,
          run: Boolean(opts.run),
          loopFn: async ({ repoRoot: dir, max: repoMax, run: doRun }) => {
            const dirRoadmap = join(dir, 'docs/ROADMAP.md');
            if (!existsSync(dirRoadmap)) {
              return { status: 'no-roadmap', repoRoot: dir };
            }
            const dirCfg = readRepoConfig(dir);
            try {
              return await runRoadmapLoop(dir, {
                run: doRun,
                dryRun: Boolean(opts.dryRun),
                max: repoMax,
                selectQueue: () => selectRoadmapLoopQueue(dir, {
                  roadmapText: readFileSync(dirRoadmap, 'utf8'),
                  catalog: scanPlansIncludingArchive(dir),
                  config: dirCfg,
                  isPlanCompletedOrArchived,
                  resolveDependencyState,
                  max: doRun && !opts.dryRun ? null : repoMax,
                  until,
                }),
              });
            } catch (err) {
              return { status: 'skipped', reason: err.message, repoRoot: dir };
            }
          },
        });
        if (opts.json) {
          console.log(JSON.stringify(fleetRes, null, 2));
        } else {
          console.log(`Fleet loop (${fleetRes.totalRepos} repos, max ${fleetRes.maxPerRepo}/repo):`);
          for (const item of fleetRes.results) {
            console.log(`  ${item.repoRoot}: ${item.result.status || 'ok'}`);
          }
        }
        return;
      }
      const selectQueue = () => selectRoadmapLoopQueue(repoRoot, {
          roadmapText: readFileSync(roadmapPath, 'utf8'),
          catalog: scanPlansIncludingArchive(repoRoot),
          config,
          isPlanCompletedOrArchived,
          resolveDependencyState,
          max: opts.run && !opts.dryRun ? null : max,
          until,
        });
      let queue;
      try {
        queue = selectQueue();
      } catch (err) {
        fail(err.message);
      }
        const resolveProductionGuardrails = async (context) => {
          const planPath = join(context.worktree, context.plan);
          const planText = existsSync(planPath) ? readFileSync(planPath, 'utf8') : '';
          const fm = planText.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
          const hasReviewer = /^reviewedBy:[ \t]*\S+/m.test(fm);
          const hasValidVerdict = /^reviewVerdict:[ \t]*(pass|warn)[ \t]*$/im.test(fm);
          const hasIndependentReview = hasReviewer && hasValidVerdict;
          let hasGreenCi = false;
          const prMatch = fm.match(/^pr:[ \t]*(https?:\/\/\S+)/m);
          if (prMatch) {
            const ciRun = spawnSync('gh', ['pr', 'checks', prMatch[1]], { cwd: context.worktree, encoding: 'utf8' });
            hasGreenCi = ciRun.status === 0 && !/\b(fail|failing|pending|cancelled)\b/i.test(ciRun.stdout || '');
          }
          const checkRun = spawnSync(process.execPath, [join(context.worktree, 'scripts/ticket.mjs'), 'check', context.plan], { cwd: context.worktree, encoding: 'utf8' });
          return {
            mergeArgs: [],
            hasIndependentReview,
            hasGreenCi,
            stopHookPassed: checkRun.status === 0,
          };
        };
      const loopResult = await runRoadmapLoop(repoRoot, {
        run: Boolean(opts.run),
        dryRun: Boolean(opts.dryRun),
        selectQueue,
        max,
        executeOptions: {
          resolveGuardrails: resolveProductionGuardrails,
          runAdw: async (stage, context) => {
            const args = [join(context.worktree, 'scripts/ticket.mjs'), stage, context.plan];
            if (stage === 'run') args.push('--no-review');
            if (stage === 'review') args[1] = 'run';
            try {
              const output = execFileSync(process.execPath, args, { cwd: context.worktree, encoding: 'utf8' });
              process.stdout.write(output);
              return output;
            } catch (error) {
              if (error.stdout) process.stdout.write(error.stdout);
              if (error.stderr) process.stderr.write(error.stderr);
              throw error;
            }
          },
        },
      });
      queue = loopResult.queue;
      const { milestone, phase, blocked } = queue;
      const limitedReady = queue.ready;
      const payload = {
        activeMilestone: milestone,
        activePhase: { name: phase.name, index: phase.index },
        stop: queue.stopCondition,
        ready: limitedReady,
        blocked,
        ...(opts.run ? {
          loopProgress: {
            attempted: loopResult.executions.length,
            merged: loopResult.executions.filter((execution) => execution?.ok && execution.merged !== false).length,
            failed: loopResult.executions.filter((execution) => !execution?.ok || execution.merged === false).length,
            stoppedReason: loopResult.stoppedReason,
          },
          executions: loopResult.executions,
        } : {}),
      };
      const failedExecution = loopResult.executions.find((execution) => !execution?.ok || execution.merged === false);
      if (failedExecution) {
        if (opts.json) console.log(JSON.stringify(payload, null, 2));
        else console.error(`Roadmap Loop failed at ${failedExecution.stage}: ${failedExecution.error?.message || failedExecution.error}`);
        process.exitCode = 1;
        return;
      }
      if (opts.run && !opts.json) {
        console.log(`Roadmap Loop progress: ${loopResult.executions.length} plan(s), ${payload.loopProgress.merged} merged, stopped: ${loopResult.stoppedReason || 'ready'}`);
        return;
      }
      if (opts.json) return console.log(JSON.stringify(payload, null, 2));
      console.log(`Roadmap Loop Preview — ${milestone} / Phase ${phase.index}: ${phase.name}`);
      console.log(`Stop condition: ${max === null ? 'no --max' : `max ${max}`} | until ${until}`);
      console.log(`Ready (${limitedReady.length}${queue.readyCount > limitedReady.length ? ` of ${queue.readyCount}` : ''}):`);
      for (const item of payload.ready) console.log(`  ${item.plan} — ${item.title}`);
      if (blocked.length) {
        console.log('Blocked:');
        for (const item of blocked) console.log(`  ${item.plan || item.title} — ${item.reason.join(', ')}`);
      }
      if (!payload.ready.length && !blocked.length) console.log('No unchecked plans in the active phase.');
      return;
    }
    if (subcommand !== 'sync') fail('usage: adw roadmap [status|lint [--strict] [--fleet] [--json]|sync [<plan>] [--in-progress|--done]]');
    if (opts.inProgress === opts.done) fail('roadmap sync requires exactly one of --in-progress or --done');
    const planArg = opts.files[1];
    const plan = planArg ? readPlan(planArg) : resolveActivePlan();
    const state = opts.done ? 'done' : 'in-progress';
    const title = plan.body.match(/^#\s+(.+)\s*$/m)?.[1]?.trim() || basename(plan.rel);
    const result = syncRoadmapPlan(repoRoot, plan.rel, title, state, config);
    console.log(result.changed
      ? `Roadmap synced (${state}): ${plan.rel}`
      : `Roadmap already synced (${state}): ${plan.rel}`);
  },
  async ready() {
    if (opts.release) {
      const plan = opts.files[0] ? readPlan(opts.files[0]) : resolveActivePlan();
      delete plan.meta.claimedBy;
      delete plan.meta.claimedAt;
      writePlan(plan);
      if (opts.json) {
        console.log(JSON.stringify({ released: plan.rel }, null, 2));
      } else {
        console.log(`Released claim on ${plan.rel}`);
      }
      return;
    }

    const catalog = scanPlansIncludingArchive(repoRoot);
    const activePlans = allPlans(repoRoot).filter(
      (p) => !isPlanCompletedOrArchived(p, repoRoot, config),
    );
    const bpFilter = (opts.blueprint || '').replace(/\\/g, '/').trim();
    const filtered = bpFilter
      ? activePlans.filter((p) => {
          const ref = (p.meta.blueprint || '').replace(/\\/g, '/').trim();
          return ref && (ref === bpFilter || basename(ref) === basename(bpFilter));
        })
      : activePlans;

    const prioRank = {
      emergency: 5,
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    };
    filtered.sort((a, b) => {
      const pa = prioRank[(a.meta.priority || '').toLowerCase()] || 0;
      const pb = prioRank[(b.meta.priority || '').toLowerCase()] || 0;
      if (pb !== pa) return pb - pa;
      return a.rel.localeCompare(b.rel);
    });

    const reqAgent = (opts.agent || process.env.AI_CLIENT || '').trim();
    const readyList = [];
    const blockedList = [];
    const claimedList = [];

    for (const p of filtered) {
      const depState = resolveDependencyState(p, catalog, repoRoot);
      const claimedBy = (p.meta.claimedBy || '').trim();
      const item = {
        plan: p.rel,
        title: p.meta.title || basename(p.rel),
        status: p.meta.status || 'draft',
        priority: p.meta.priority || null,
        blueprint: p.meta.blueprint || null,
        dependsOn: parseDependsOn(p),
        blockedBy: [...depState.missing, ...depState.unclosed],
        cycle: depState.cycle,
        claimedBy: claimedBy || null,
        claimedAt: p.meta.claimedAt || null,
      };
      if (!depState.ready) {
        blockedList.push(item);
      } else if (
        claimedBy &&
        (!reqAgent || claimedBy.toLowerCase() !== reqAgent.toLowerCase())
      ) {
        claimedList.push(item);
      } else {
        readyList.push({ item, planObj: p });
      }
    }

    if (opts.claim) {
      if (!readyList.length) {
        fail('no unblocked, unclaimed plans ready to claim');
      }
      const agent = reqAgent || 'Other';
      const target = readyList[0].planObj;
      const nowIso = new Date().toISOString();
      target.meta.claimedBy = agent;
      target.meta.claimedAt = nowIso;
      writePlan(target);
      if (opts.json) {
        console.log(
          JSON.stringify(
            {
              claimed: target.rel,
              claimedBy: agent,
              claimedAt: nowIso,
            },
            null,
            2,
          ),
        );
      } else {
        console.log(`Claimed ${target.rel} for ${agent} (${nowIso})`);
      }
      return;
    }

    const payload = {
      ready: readyList.map((r) => r.item),
      blocked: blockedList,
      claimed: claimedList,
    };

    if (opts.json) {
      console.log(JSON.stringify(payload, null, 2));
      return;
    }

    console.log(
      `=== Ready Plan Queue (${payload.ready.length} ready, ${payload.blocked.length} blocked, ${payload.claimed.length} claimed) ===`,
    );
    if (payload.ready.length) {
      console.log('\nReady:');
      for (const r of payload.ready) {
        const deps = r.dependsOn.length ? ` [deps: ${r.dependsOn.join(', ')}]` : '';
        console.log(`  • ${r.plan} (${r.status}) — ${r.title}${deps}`);
      }
    }
    if (payload.claimed.length) {
      console.log('\nClaimed:');
      for (const c of payload.claimed) {
        console.log(`  • ${c.plan} [claimed by ${c.claimedBy}] — ${c.title}`);
      }
    }
    if (payload.blocked.length) {
      console.log('\nBlocked:');
      for (const b of payload.blocked) {
        const reason = b.cycle
          ? 'circular dependency'
          : b.blockedBy.join(', ');
        console.log(`  • ${b.plan} [blocked by: ${reason}] — ${b.title}`);
      }
    }
    if (!payload.ready.length && !payload.claimed.length && !payload.blocked.length) {
      console.log('No open plans in queue.');
    }
  },

  async map() {
    const filter = (opts.files[0] || opts.filter || '').trim();
    const maxFiles =
      opts.max !== undefined ? Math.max(1, parseInt(opts.max, 10) || 40) : 40;
    const mapData = collectRepoSymbolMap(repoRoot, { filter, maxFiles });

    if (opts.json) {
      console.log(JSON.stringify(mapData, null, 2));
      return;
    }

    console.log(
      `=== Repository Symbol Map: ${mapData.repo} (${mapData.shownFiles}/${mapData.totalMatchedFiles} files${filter ? `, filter: "${filter}"` : ''}) ===`,
    );
    if (!mapData.files.length) {
      console.log('No matching source files found.');
      return;
    }
    for (const f of mapData.files) {
      console.log(`\n${f.file} (${f.lines} lines):`);
      if (!f.symbols.length) {
        console.log('  (no top-level symbols extracted)');
        continue;
      }
      for (const sym of f.symbols) {
        console.log(`  L${sym.line}: [${sym.kind}] ${sym.name}`);
      }
    }
  },
  });
  return commands;
}
