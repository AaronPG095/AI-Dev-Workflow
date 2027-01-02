import { findCheckboxes } from '../markdown-plan.mjs';
import {
  syncRoadmapPlan, checkRoadmapPlanSynced, parseActiveMilestonePhases,
} from '../roadmap-sync.mjs';
import {
  selectRoadmapLoopQueue, runRoadmapLoop, runFleetRoadmapLoop, readLoopLedger,
} from '../roadmap-loop.mjs';
import { resolveOffloadTier } from '../offload-router.mjs';
import { verifyRecallEntryJit } from '../stats-lessons.mjs';
import { codexAudit } from './codex-audit.mjs';
import { evaluateSkills, formatEvalReport, runTaskEvals, formatTaskEvalReport } from '../eval-harness.mjs';
import { isPlaceholderReviewerId, findLocalCodexSession, runCodexExecReview } from '../codex-review.mjs';
import { init as initCommand } from './init.mjs';
import { takeover } from './takeover.mjs';
import { stats as statsCommand, printRepoStatsReport, codexSessionStats } from './stats.mjs';
import { release as releaseCommand } from './release.mjs';
import { discoverSiblingTools, discoverToolchainCapabilities } from '../execution-context.mjs';
import { evaluateMatchedPilot } from '../pilot-eval.mjs';
import { renderPilotReportMarkdown, runPairedPilot } from '../pilot-runner.mjs';
import { readEvents } from '../event-ledger.mjs';
import { evaluatePolicyCandidate } from '../adaptive-policy.mjs';
import { readTrajectory, replayTrajectory } from '../trajectory-replay.mjs';
import { buildSarifLog, hygieneToSarifFindings, invariantsToSarifFindings } from '../sarif-report.mjs';


export function createWorkspaceEvalOps(scope, commands = {}) {
  const {
  ctx, isRequireReviewProvenance,
  process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = scope;

  Object.assign(commands, {
  async doctor() {
    if (opts.sarif) {
      const inv = runInvariants(config, repoRoot);
      const sarif = buildSarifLog({
        toolName: 'ADW Doctor',
        toolVersion: config.versioning?.currentVersion || '8.0.0',
        findings: invariantsToSarifFindings(inv),
      });
      console.log(JSON.stringify(sarif, null, 2));
      if (!inv.passed) process.exitCode = 1;
      return;
    }
    const dirs = opts.fleet ? getKnownRepoDirs() : [repoRoot];
    console.log(
      `=== AI-Dev-Workflow Doctor (${dirs.length} repo${dirs.length === 1 ? '' : 's'}) ===${opts.compact ? '' : '\n'}`,
    );
    const compactRows = [];

    for (const dir of dirs) {
      const name = basename(dir);
      const isGit = existsSync(join(dir, '.git'));
      if (!isGit) {
        if (opts.compact) {
          compactRows.push({ repo: name, branch: '-', sync: 'no-git', inv: '-', warn: 'not a git repo' });
        } else {
          console.log(`[${name}] NOT A GIT REPOSITORY\n`);
        }
        continue;
      }

      const cfgPath = join(dir, 'scripts', 'ticket.config.json');
      const hasCfg = existsSync(cfgPath);
      let repoCfg = {};
      if (hasCfg) {
        try {
          repoCfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
        } catch {}
      }

      let branch = '(unknown)';
      try {
        branch = execFileSync(
          'git',
          ['-C', dir, 'rev-parse', '--abbrev-ref', 'HEAD'],
          {
            encoding: 'utf8',
            stdio: ['pipe', 'pipe', 'ignore'],
          },
        ).trim();
      } catch {}

      let statusShort = '';
      try {
        statusShort = execFileSync('git', ['-C', dir, 'status', '--short'], {
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'ignore'],
        }).trim();
      } catch {}
      const dirty = statusShort.split('\n').filter(Boolean).length;

      let wtCount = 1;
      try {
        const wtOut = execFileSync(
          'git',
          ['-C', dir, 'worktree', 'list', '--porcelain'],
          {
            encoding: 'utf8',
            stdio: ['pipe', 'pipe', 'ignore'],
          },
        );
        wtCount = (wtOut.match(/^worktree /gm) || []).length;
      } catch {}

      const hookPath = resolveHookPath(dir);
      const hasHook = existsSync(hookPath);

      const tracker = repoCfg.tracker || 'notion';
      const hasToken = !(
        !process.env.NOTION_TOKEN && !readEnvToken(join(dir, '.env'))
      );

      const isUniversalRepo = repoCfg.mode === 'universal';
      let syncStatus = 0;
      let syncDrift = 'synced to local bundle';
      if (isUniversalRepo) {
        const wfPath = join(dir, '.github', 'workflows', 'plan-check.yml');
        const hasCaller =
          existsSync(wfPath) && /reusable-plan-check\.yml/.test(readFileSync(wfPath, 'utf8'));
        syncStatus = hasCaller ? 0 : 1;
        syncDrift = hasCaller
          ? 'universal (reusable CI caller)'
          : 'missing reusable plan-check.yml caller';
      } else {
        const syncCheck = spawnSync(process.execPath, [
          join(here, 'sync.mjs'), dir, '--check', '--bundle-only',
        ], { cwd: repoRoot, encoding: 'utf8', timeout: 30_000 });
        syncStatus = syncCheck.status;
        syncDrift = syncCheck.status === 0 ? 'synced to local bundle' :
          syncCheck.status === 1 ? 'drift detected' : 'incomplete (run sync --check)';
      }

      const inv = runInvariants(repoCfg, dir);
      const protectedList = repoCfg.protectedBranches || ['main', 'master', 'develop'];
      const dirtyProtected = protectedList.includes(branch) && dirty > 0;
      if (opts.compact) {
        const invShort = inv.total ? (inv.passed ? `${inv.total}/${inv.total}` : 'FAIL') : 'none';
        const warns = [
          dirtyProtected ? `dirty ${branch}(${dirty})` : dirty > 0 ? `dirty(${dirty})` : '',
          !inv.passed ? inv.failures[0] : '',
        ]
          .filter(Boolean)
          .join('; ') || 'ok';
        compactRows.push({
          repo: name,
          branch,
          sync: isUniversalRepo
            ? syncStatus === 0 ? 'universal' : 'DRIFT'
            : syncStatus === 0 ? 'synced' : syncStatus === 1 ? 'DRIFT' : 'ERR',
          inv: invShort,
          warn: warns.slice(0, 48),
        });
        continue;
      }
      console.log(`Repo:      ${name} (${dir})`);
      console.log(
        `Branch:    ${branch} (${dirty === 0 ? 'clean' : `${dirty} uncommitted file(s)`})`,
      );
      if (dirtyProtected) {
        console.log(
          `Warning:   Protected branch "${branch}" has ${dirty} uncommitted file(s)`,
        );
      }
      console.log(`Worktrees: ${wtCount}`);
      console.log(
        `Tracker:   ${tracker}${tracker === 'notion' ? ` (Token: ${hasToken ? 'present' : 'MISSING'})` : ' (offline mode)'}`,
      );
      const prePushTier = resolvePrePushVerifyTier(repoCfg);
      console.log(
        `Pre-push:  ${hasHook ? `installed${prePushTier ? ` (prePushVerify: ${prePushTier})` : ''}` : 'not installed'}`,
      );
      console.log(`Workflow:  ${syncDrift}`);
      console.log(
        `Review:    ${isRequireReview(repoCfg) ? (isAllowSelfReview(repoCfg) ? 'required (self-review override allowed)' : 'required (independent sub-agent / second model; self-review blocked)') : 'DISABLED (requireReview: false)'}`,
      );
      console.log(
        `Invariants:${inv.total ? (inv.passed ? ` ${inv.total}/${inv.total} passed` : ` FAILED (${inv.failures[0]})`) : ' none configured'}`,
      );
      if (repoCfg.versioning?.enabled) {
        const vCfg = repoCfg.versioning;
        const rmPath = join(dir, vCfg.roadmapPath || 'docs/ROADMAP.md');
        const clPath = join(dir, vCfg.changelogPath || 'CHANGELOG.md');
        console.log(
          `Version:   current=${vCfg.currentVersion || 'unset'}, train=${vCfg.activeTrain || 'unset'} (roadmap: ${existsSync(rmPath) ? 'present' : 'missing'}, changelog: ${existsSync(clPath) ? 'present' : 'missing'})`,
        );
      }
      const tiers = getVerifyTiers(repoCfg);
      const tierEntries = Object.entries(tiers);
      if (tierEntries.length > 1) {
        console.log(
          `Verify:    ${tierEntries.map(([t, c]) => `${t}: "${c}"`).join(' | ')}`,
        );
      } else if (tierEntries.length === 1) {
        console.log(`Verify:    ${tierEntries[0][1]}`);
      }
      console.log('---');
    }
    if (opts.compact) {
      printTable(
        [
          { key: 'repo', label: 'Repo' },
          { key: 'branch', label: 'Branch' },
          { key: 'sync', label: 'Sync' },
          { key: 'inv', label: 'Inv' },
          { key: 'warn', label: 'Status' },
        ],
        compactRows,
      );
    }
    if (opts.fleet) {
      const parentDir = dirname(workflowRoot);
      const normKey = (p) => (process.platform === 'win32' ? resolve(p).toLowerCase() : resolve(p));
      const knownKeys = new Set(dirs.map((d) => normKey(d)));
      const unregistered = [];
      if (existsSync(parentDir)) {
        try {
          for (const entry of readdirSync(parentDir, { withFileTypes: true })) {
            if (!entry.isDirectory()) continue;
            const candidate = join(parentDir, entry.name);
            if (knownKeys.has(normKey(candidate))) continue;
            if (!existsSync(join(candidate, '.git'))) continue;
            const hasCfg = existsSync(join(candidate, 'scripts', 'ticket.config.json'));
            let hasDevProcess = false;
            const agentsPath = join(candidate, 'AGENTS.md');
            if (!hasCfg && existsSync(agentsPath)) {
              try {
                hasDevProcess = readFileSync(agentsPath, 'utf8').includes('## Development process');
              } catch {}
            }
            if (hasCfg || hasDevProcess) unregistered.push(entry.name);
          }
        } catch {}
      }
      if (unregistered.length) {
        unregistered.sort((a, b) => a.localeCompare(b));
        console.log(
          `Unregistered ADW repo(s): ${unregistered.join(', ')} (add to scripts/ticket.config.local.json knownRepos)`,
        );
      }
    }
  },

  async verify() {
    let pushSnapshot;
    if (opts.prePush) {
      if (process.env.GIT_SKIP_PREPUSH_VERIFY === '1') {
        console.log('Pre-push verify skipped (GIT_SKIP_PREPUSH_VERIFY=1).');
        return;
      }
      const prePushTier = resolvePrePushVerifyTier(config);
      if (!prePushTier) return;
      opts.tier = opts.tier || prePushTier;
      if (opts.pushedHead) {
        if (!/^(?:[\da-f]{40}|[\da-f]{64})$/i.test(opts.pushedHead))
          fail('pre-push verification requires a single pushed commit. Push different revisions separately.');
        const pushedCommit = git(['rev-parse', '--verify', `${opts.pushedHead}^{commit}`], { allowFail: true });
        const head = git(['rev-parse', 'HEAD']);
        if (!pushedCommit || pushedCommit !== head)
          fail('pre-push verification must run from the commit being pushed. Check it out and retry.');
        const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
        assertPrSnapshot(branch, head, 'pre-push verification');
        pushSnapshot = { branch, head };
      }
    }

    const tiers = getVerifyTiers();
    const tierKeys = Object.keys(tiers);
    if (tierKeys.length === 0) {
      if (opts.prePush) {
        console.log('Pre-push verify skipped: no verification commands configured in ticket.config.json.');
        return;
      }
      fail(
        'no verification commands configured in ticket.config.json (set "verify" or "verifyCommand")',
      );
    }

    if (opts.all) {
      if (!opts.quiet) console.log(`Running all verification tiers: ${tierKeys.join(' -> ')}\n`);
      for (const t of tierKeys) {
        const t0 = Date.now();
        if (opts.quiet) {
          const res = runVerifyCmd(tiers[t], { captureOutput: true, silent: true });
          const elapsed = `${((Date.now() - t0) / 1000).toFixed(1)}s`;
          if (!res.ok) {
            const tail = tailLines(res.output, 20);
            if (tail) console.error(tail);
            fail(`verification tier "${t}" failed (exit ${res.status})`);
          }
          console.log(`✓ Verification (${t}) passed (${elapsed})`);
          continue;
        }
        console.log(`=== Tier: ${t} (${tiers[t]}) ===`);
        try {
          execSync(tiers[t], {
            cwd: repoRoot,
            encoding: 'utf8',
            stdio: 'inherit',
            env: verifyExecEnv(),
          });
          console.log(`✓ Tier "${t}" passed.\n`);
        } catch (err) {
          fail(`verification tier "${t}" failed: ${err.message}`);
        }
      }
      if (pushSnapshot) assertPrSnapshot(pushSnapshot.branch, pushSnapshot.head, 'pre-push verification');
      if (!opts.quiet) console.log('All verification tiers passed.');
      return;
    }

    const requestedTier = opts.tier || 'test';
    const resolved = resolveVerifyCommand(config, requestedTier);
    if (!resolved) {
      fail(
        `unknown verification tier "${requestedTier}". Available tiers: ${tierKeys.join(', ')}`,
      );
    }

    if (opts.quiet) {
      const t0 = Date.now();
      const res = runVerifyCmd(resolved.cmd, { captureOutput: true, silent: true });
      const elapsed = `${((Date.now() - t0) / 1000).toFixed(1)}s`;
      if (!res.ok) {
        const tail = tailLines(res.output, 20);
        if (tail) console.error(tail);
        fail(`verification (${resolved.tier}) failed (exit ${res.status})`);
      }
      if (pushSnapshot) assertPrSnapshot(pushSnapshot.branch, pushSnapshot.head, 'pre-push verification');
      console.log(`✓ Verification (${resolved.tier}) passed (${elapsed})`);
      return;
    }

    console.log(`Running verification (${resolved.tier}): ${resolved.cmd}...`);
    try {
      execSync(resolved.cmd, {
        cwd: repoRoot,
        encoding: 'utf8',
        stdio: 'inherit',
        env: verifyExecEnv(),
      });
      if (pushSnapshot) assertPrSnapshot(pushSnapshot.branch, pushSnapshot.head, 'pre-push verification');
      console.log(`✓ Verification (${resolved.tier}) passed.`);
    } catch (err) {
      fail(`verification (${resolved.tier}) failed: ${err.message}`);
    }
  },

  async hygiene() {
    const res = checkHygiene();
    if (opts.sarif) {
      const sarif = buildSarifLog({
        toolName: 'ADW Hygiene',
        toolVersion: config.versioning?.currentVersion || '8.0.0',
        findings: hygieneToSarifFindings(res),
      });
      console.log(JSON.stringify(sarif, null, 2));
      if (!res.clean) process.exitCode = 1;
      return;
    }
    console.log('=== Working-Tree Hygiene Check ===\n');
    if (res.issues.length > 0) {
      console.log('Issues found:');
      for (const iss of res.issues) {
        console.log(`  ✗ ${iss}`);
      }
    }
    if (res.warnings.length > 0) {
      console.log('Warnings:');
      for (const warn of res.warnings) {
        console.log(`  ⚠ ${warn}`);
      }
    }
    if (res.clean && res.warnings.length === 0) {
      console.log('✓ Working tree hygiene clean.');
    } else if (res.clean) {
      console.log('\n✓ No critical hygiene issues (see warnings above).');
    } else {
      fail('working tree hygiene check failed');
    }
  },
  });
  return commands;
}
