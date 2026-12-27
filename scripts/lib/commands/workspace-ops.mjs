import { createWorkspaceAdvancedOps } from './workspace-advanced.mjs';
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

export function createWorkspaceOps(deps, commands = {}) {
  const {
    ctx, isRequireReviewProvenance,
    process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = deps;
  Object.assign(commands, {
  async 'codex-audit'() { return codexAudit(ctx); },
  async overview() {
    const candidateDirs = getKnownRepoDirs();

    const rows = [];
    for (const dir of candidateDirs) {
      const name = basename(dir);
      const isGit = existsSync(join(dir, '.git'));
      if (!isGit) continue;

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
      const clean = !statusShort;

      const repoCfg = readRepoConfig(dir);
      const activePlan = resolveRepoActivePlan(dir, branch, repoCfg);
      let openBoxes = '-';
      let state = 'Idle';

      if (activePlan) {
        state =
          activePlan.meta.status === 'in-progress'
            ? 'Doing'
            : activePlan.meta.status || 'Active';
        if (activePlan.meta.version && activePlan.meta.version !== 'none') {
          state += ` (v${activePlan.meta.version.replace(/^v/i, '')})`;
        }
        const openCriteria = (activePlan.raw.match(/^- \[ \] /gm) || []).length;
        openBoxes = String(openCriteria);
      } else if (repoCfg.versioning?.enabled && repoCfg.versioning?.activeTrain) {
        state = `Idle (v${String(repoCfg.versioning.activeTrain).replace(/^v/i, '')})`;
      }

      rows.push({
        repo: name,
        branch: branch + (clean ? '' : '*'),
        plan: activePlan
          ? activePlan.file.replace(/\.plan\.md$/, '')
          : '(none)',
        open: openBoxes,
        state,
      });
    }

    const colWidths = {
      repo: Math.max(4, ...rows.map((r) => r.repo.length)),
      branch: Math.max(6, ...rows.map((r) => r.branch.length)),
      plan: Math.max(4, ...rows.map((r) => r.plan.length)),
      open: Math.max(4, ...rows.map((r) => r.open.length)),
      state: Math.max(5, ...rows.map((r) => r.state.length)),
    };

    const header = [
      'Repo'.padEnd(colWidths.repo),
      'Branch'.padEnd(colWidths.branch),
      'Plan'.padEnd(colWidths.plan),
      'Open'.padStart(colWidths.open),
      'State'.padEnd(colWidths.state),
    ].join('  ');
    const divider = '-'.repeat(header.length);

    console.log(header);
    console.log(divider);
    for (const r of rows) {
      console.log(
        [
          r.repo.padEnd(colWidths.repo),
          r.branch.padEnd(colWidths.branch),
          r.plan.padEnd(colWidths.plan),
          r.open.padStart(colWidths.open),
          r.state.padEnd(colWidths.state),
        ].join('  '),
      );
    }
  },

  async hook() {
    const action = opts.files[0] || 'status';
    if (!['install', 'uninstall', 'status'].includes(action)) {
      fail('usage: node scripts/ticket.mjs hook [install|uninstall|status] [--agent-hooks] [--fleet] [--preserve-existing]');
    }
    const dirs = opts.fleet ? getKnownRepoDirs() : [repoRoot];

    const isAdwHookEntry = (entry) => {
      if (!entry || typeof entry !== 'object') return false;
      if (typeof entry.command === 'string' && entry.command.includes('adw-hook.mjs')) {
        return true;
      }
      if (Array.isArray(entry.hooks)) {
        return entry.hooks.some(
          (h) => typeof h?.command === 'string' && h.command.includes('adw-hook.mjs'),
        );
      }
      return false;
    };

    const manageAgentHooks = (dir, label) => {
      const spec = [
        { event: 'SessionStart', matcher: 'startup|resume', sub: 'session-start' },
        { event: 'UserPromptSubmit', matcher: '', sub: 'prompt-guard' },
        { event: 'PreToolUse', matcher: '*', sub: 'pre-tool' },
        { event: 'PostToolUse', matcher: 'Edit|Write|MultiEdit|apply_patch', sub: 'post-tool' },
        { event: 'Stop', matcher: '*', sub: 'stop' },
      ];
      const targets = [
        { settingsPath: join(dir, '.claude', 'settings.json'), client: 'claude' },
        { settingsPath: join(dir, '.codex', 'hooks.json'), client: 'codex' },
      ];

      for (const { settingsPath, client } of targets) {
        let settings = {};
        if (existsSync(settingsPath)) {
          try {
            settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
          } catch (err) {
            fail(`${label}invalid JSON in ${settingsPath}: ${err.message}`);
          }
        }
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
          settings = {};
        }
        const existingHooks =
          settings.hooks && typeof settings.hooks === 'object' && !Array.isArray(settings.hooks)
            ? { ...settings.hooks }
            : {};

        if (action === 'install') {
          for (const { event, matcher, sub } of spec) {
            const prevList = Array.isArray(existingHooks[event])
              ? existingHooks[event].filter((e) => !isAdwHookEntry(e))
              : [];
            const entry = {
              hooks: [
                {
                  type: 'command',
                  command: `node scripts/hooks/adw-hook.mjs ${sub} --client ${client}`,
                },
              ],
            };
            if (matcher) entry.matcher = matcher;
            prevList.push(entry);
            existingHooks[event] = prevList;
          }
          settings.hooks = existingHooks;
          mkdirSync(dirname(settingsPath), { recursive: true });
          writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
          console.log(`${label}Agent runtime hooks installed: ${settingsPath}`);
        } else if (action === 'uninstall') {
          for (const { event } of spec) {
            if (!Array.isArray(existingHooks[event])) continue;
            const remaining = existingHooks[event].filter((e) => !isAdwHookEntry(e));
            if (remaining.length) existingHooks[event] = remaining;
            else delete existingHooks[event];
          }
          if (Object.keys(existingHooks).length) {
            settings.hooks = existingHooks;
          } else {
            delete settings.hooks;
          }
          if (existsSync(settingsPath)) {
            writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
            console.log(`${label}Agent runtime hooks removed from ${settingsPath}`);
          } else {
            console.log(`${label}Agent runtime hooks not present: ${settingsPath}`);
          }
        } else {
          const wired = spec.filter(
            ({ event }) =>
              Array.isArray(existingHooks[event]) &&
              existingHooks[event].some((e) => isAdwHookEntry(e)),
          );
          console.log(
            wired.length === spec.length
              ? `${label}Agent runtime hooks installed (${wired.length}/${spec.length} events) in ${settingsPath}`
              : `${label}Agent runtime hooks NOT fully installed (${wired.length}/${spec.length} events) in ${settingsPath}. Run 'node scripts/ticket.mjs hook install --agent-hooks'.`,
          );
        }
      }
    };

    const applyHook = (dir) => {
      if (opts.fleet && !existsSync(join(dir, '.git'))) return;
      const hookPath = resolveHookPath(dir);
      const label = opts.fleet ? `[${basename(dir)}] ` : '';

      if (opts.agentHooks) {
        manageAgentHooks(dir, label);
        return;
      }

      const preCommitPath = resolveHookPath(dir, 'pre-commit');
      if (action === 'install') {
        const hooksDir = dirname(hookPath);
        if (opts.preserveExisting) {
          let existingParent = hooksDir;
          while (!existsSync(existingParent) && dirname(existingParent) !== existingParent) {
            existingParent = dirname(existingParent);
          }
          const realHooksDir = resolve(realpathSync(existingParent), relative(existingParent, hooksDir));
          const commonDir = realpathSync(resolve(dir, git(['rev-parse', '--git-common-dir'], { cwd: dir })));
          if (!containsPath(realpathSync(dir), realHooksDir) && !containsPath(commonDir, realHooksDir)) {
            console.log(`${label}Shared Git hooks path left in place: ${hooksDir}`);
            return;
          }
        }
        mkdirSync(hooksDir, { recursive: true });
        const install = (name, path, content) => {
          if (opts.preserveExisting && lstatSync(path, { throwIfNoEntry: false })) {
            console.log(`${label}${name} hook kept: ${path}`);
            return;
          }
          writeFileSync(path, `${content}\n`, { mode: 0o755, flag: opts.preserveExisting ? 'wx' : 'w' });
          console.log(`${label}${name} hook installed: ${path}`);
        };
        const preCommitScript = [
          '#!/bin/sh',
          '# AI-Dev-Workflow pre-commit hook: blocks commits on protected branches and non-trivial commits without an active plan',
          '',
          'if [ "$ADW_NO_PLAN" = "1" ] || [ "$GIT_ALLOW_PROTECTED_COMMIT" = "1" ]; then',
          '  exit 0',
          'fi',
          '',
          'node -e "',
          "const fs = require('fs');",
          "const path = require('path');",
          "const { execFileSync } = require('child_process');",
          "const git = (a) => execFileSync('git', a, { encoding: 'utf8' }).trim();",
          "let cfg = {}; try { cfg = JSON.parse(fs.readFileSync('scripts/ticket.config.json', 'utf8')); } catch {}",
          "const pb = Array.isArray(cfg.protectedBranches) && cfg.protectedBranches.length ? cfg.protectedBranches : ['main', 'master', 'develop'];",
          "let cur; try { cur = git(['symbolic-ref', '--quiet', '--short', 'HEAD']); } catch { cur = 'HEAD'; }",
          "if (pb.includes(cur)) { console.error('BLOCKED: Direct commit to protected branch [' + cur + '] is disallowed by AI-Dev-Workflow. Create a feature branch or set GIT_ALLOW_PROTECTED_COMMIT=1.'); process.exit(1); }",
          "const staged = git(['diff', '--cached', '--name-status']).split(/\\r?\\n/).filter(Boolean).map(l => { const [st, ...rest] = l.split(/\\t/); return { st, file: rest.pop() || '' }; });",
          "if (!staged.length) process.exit(0);",
          "const isPlanOnly = staged.every(s => /^(docs\\/plans|docs\\/architecture|docs\\/decisions)\\/|^docs\\/(_ROADMAP\\.template|ROADMAP)\\.md$/.test(s.file));",
          "if (isPlanOnly) process.exit(0);",
          "const maxLines = cfg.noPlan?.maxChangedLines ?? 40;",
          "const noNewUnder = Array.isArray(cfg.noPlan?.noNewFilesUnder) && cfg.noPlan.noNewFilesUnder.length ? cfg.noPlan.noNewFilesUnder : ['src'];",
          "let lines = 0; for (const row of git(['diff', '--cached', '--numstat']).split(/\\r?\\n/).filter(Boolean)) { const [a, d] = row.split(/\\t/); lines += (parseInt(a, 10) || 0) + (parseInt(d, 10) || 0); }",
          "const hasNewSrc = staged.some(s => s.st.startsWith('A') && noNewUnder.some(dir => s.file.startsWith(dir.replace(/\\/+$/, '') + '/')));",
          "if (lines <= maxLines && !hasNewSrc) process.exit(0);",
          "const plansDir = cfg.plansDir || 'docs/plans';",
          "let hasActive = false;",
          "if (fs.existsSync(plansDir)) {",
          "  for (const name of fs.readdirSync(plansDir)) {",
          "    if (!name.endsWith('.plan.md') || name.startsWith('_')) continue;",
          "    const body = fs.readFileSync(path.join(plansDir, name), 'utf8');",
          "    if (!/^status:\\s*in-progress\\s*$/im.test(body)) continue;",
          "    const bm = body.match(/^branch:\\s*(.+)\\s*$/im);",
          "    if (!bm || bm[1].trim() === cur) { hasActive = true; break; }",
          "  }",
          "}",
          "if (!hasActive) { console.error('BLOCKED: Non-trivial commit requires an active in-progress plan on [' + cur + ']. Run adw new -> create -> start, or set ADW_NO_PLAN=1 for trivial no-plan edits.'); process.exit(1); }",
          '"',
          'rc=$?',
          'if [ $rc -ne 0 ]; then exit $rc; fi',
          'exit 0',
        ].join('\n');
        install('Pre-commit', preCommitPath, preCommitScript);
      const script = [
        '#!/bin/sh',
        '# AI-Dev-Workflow pre-push hook: guardrails against direct push to protected branches',
        '# and warns if the active plan check fails.',
        '',
        'remote="$1"',
        'url="$2"',
        '',
        'protected_branches="main master develop"',
        'if [ -f "scripts/ticket.config.json" ]; then',
        "  custom=$(node -e \"try{console.log((JSON.parse(require('fs').readFileSync('scripts/ticket.config.json','utf8')).protectedBranches||[]).join(' '))}catch(e){}\" 2>/dev/null)",
        '  if [ -n "$custom" ]; then',
        '    protected_branches="$custom"',
        '  fi',
        'fi',
        '',
        'pushed_head=',
        'while read -r local_ref local_oid remote_ref remote_oid; do',
        '  case "$local_oid" in',
        '    *[!0]*)',
        '      if [ -z "$pushed_head" ]; then pushed_head="$local_oid";',
        '      elif [ "$pushed_head" != "$local_oid" ]; then pushed_head=multiple; fi',
        '      ;;',
        '  esac',
        '  branch=$(echo "$remote_ref" | sed \'s@^refs/heads/@@\')',
        '  for pb in $protected_branches; do',
        '    if [ "$branch" = "$pb" ]; then',
        '      if [ "$GIT_ALLOW_PROTECTED_PUSH" != "1" ]; then',
        '        echo "================================================================================"',
        '        echo "BLOCKED: Direct push to protected branch \'$branch\' is disallowed by AI-Dev-Workflow."',
        '        echo "Please push to a feature branch (e.g. gemini/<topic>) and open a Pull Request."',
        '        echo "(Emergency bypass: GIT_ALLOW_PROTECTED_PUSH=1 git push)"',
        '        echo "================================================================================"',
        '        exit 1',
        '      fi',
        '    fi',
        '  done',
        'done',
        '',
        ...(config.mode === 'universal'
          ? [
              'if command -v adw >/dev/null 2>&1; then',
              '  adw check >/dev/null 2>&1',
              '  if [ $? -ne 0 ]; then',
              '    echo "Note: Active plan check did not pass yet. CI will enforce plan completion on PR."',
              '  fi',
              '  if [ -n "$pushed_head" ]; then',
              '    adw verify --pre-push --pushed-head "$pushed_head"',
              '    rc=$?',
              '    if [ $rc -ne 0 ]; then',
              '      exit $rc',
              '    fi',
              '  fi',
              'fi',
            ]
          : [
              'if [ -f "scripts/ticket.mjs" ]; then',
              '  node scripts/ticket.mjs check >/dev/null 2>&1',
              '  if [ $? -ne 0 ]; then',
              '    echo "Note: Active plan check did not pass yet. CI will enforce plan completion on PR."',
              '  fi',
              '  if [ -n "$pushed_head" ]; then',
              '    node scripts/ticket.mjs verify --pre-push --pushed-head "$pushed_head"',
              '    rc=$?',
              '    if [ $rc -ne 0 ]; then',
              '      exit $rc',
              '    fi',
              '  fi',
              'fi',
            ]),
        '',
        'exit 0',
      ].join('\n');
        install('Pre-push', hookPath, script);
      } else if (action === 'uninstall') {
        if (existsSync(preCommitPath)) {
          unlinkSync(preCommitPath);
          console.log(`${label}Pre-commit hook removed: ${preCommitPath}`);
        } else {
          console.log(`${label}Pre-commit hook not present: ${preCommitPath}`);
        }
        if (existsSync(hookPath)) {
          unlinkSync(hookPath);
          console.log(`${label}Pre-push hook removed: ${hookPath}`);
        } else {
          console.log(`${label}Pre-push hook not present: ${hookPath}`);
        }
      } else if (action === 'status') {
        console.log(
          existsSync(preCommitPath)
            ? `${label}Pre-commit hook is installed at ${preCommitPath}`
            : `${label}Pre-commit hook is NOT installed. Run 'node scripts/ticket.mjs hook install' to install.`,
        );
        console.log(
          existsSync(hookPath)
            ? `${label}Pre-push hook is installed at ${hookPath}`
            : `${label}Pre-push hook is NOT installed. Run 'node scripts/ticket.mjs hook install' to install.`,
        );
      }
    };
    for (const dir of dirs) applyHook(dir);
  },

  async switch() {
    const entries = registeredWorktrees();
    const [main] = entries;
    const rawArg = opts.files[0] || opts.branch || opts.plan || '';
    const catalog = worktreeCatalog(entries);
    const explicit = rawArg.endsWith('.plan.md');
    const full = explicit ? resolve(rawArg) : null;
    const owner = explicit && entries.find((entry) => containsPath(join(entry.path, config.plansDir), full));
    if (explicit && !owner) fail(`plan is outside the registered checkouts: ${full}`);
    const targetPlan = explicit
      ? worktreePlan(full, owner.path)
      : rawArg
        ? catalog.find(({ plan }) => planWorktreeBranch(plan) === rawArg ||
          basename(plan.rel, '.plan.md').toLowerCase().includes(rawArg.toLowerCase()))?.plan
        : resolveActivePlan();
    const branch = targetPlan ? planWorktreeBranch(targetPlan) : rawArg;
    if (['main', 'master'].includes(rawArg) || !branch || ['main', 'master'].includes(branch)) {
      if (opts.path) return console.log(main.path);
      if (comparablePath(process.cwd()) === comparablePath(main.path))
        return console.log(`Already on main repository checkout: ${main.path}`);
      console.log(`Main repository checkout: ${main.path}`);
      return console.log(`Run: cd "${main.path}"`);
    }

    const worktree = ensurePlanWorktree(entries, branch, targetPlan, { noCreate: opts.noCreate });
    if (opts.path) return console.log(worktree.path);
    const action = opts.dryRun ? '[dry-run] Worktree target:' :
      worktree.created ? 'Created worktree at:' : 'Worktree exists at:';
    console.log(`${action} ${worktree.path} (branch: ${branch})`);
    console.log(`Run: cd "${worktree.path}"`);
  },

  async split() {
    const planArg = opts.files.find((f) => f.endsWith('.plan.md')) || opts.plan;
    let plan = null;
    try {
      plan = planArg ? readPlan(planArg) : resolveActivePlan();
    } catch {
      fail(
        'usage: node scripts/ticket.mjs split [<plan>] --after <#|query> [--title "<Part 2 Title>"]',
      );
    }

    const after = opts.after || opts.at;
    if (!after) {
      fail(
        'split requires --after <#|query> specifying the last item of Part 1. Example: node scripts/ticket.mjs split --after 3',
      );
    }

    const { lines, items } = findCheckboxes(plan.body);
    const criteriaItems = items.filter(
      (it) => it.section.toLowerCase() === 'acceptance criteria',
    );
    const stepItems = items.filter(
      (it) => it.section.toLowerCase() === 'steps',
    );

    let splitCriteriaIndex = -1;
    let splitStepIndex = -1;

    const isNum = /^\d+$/.test(String(after).trim());
    if (isNum) {
      const idx = parseInt(String(after).trim(), 10);
      if (idx >= 1 && idx <= criteriaItems.length) {
        splitCriteriaIndex = idx - 1;
        splitStepIndex = Math.min(idx - 1, stepItems.length - 1);
      } else {
        const match = items.find((it) => it.openIndex === idx);
        if (match) {
          if (match.section.toLowerCase() === 'acceptance criteria') {
            splitCriteriaIndex = criteriaItems.indexOf(match);
            splitStepIndex = Math.floor(stepItems.length / 2);
          } else {
            splitStepIndex = stepItems.indexOf(match);
            splitCriteriaIndex = Math.floor(criteriaItems.length / 2);
          }
        } else {
          splitCriteriaIndex = Math.min(idx - 1, criteriaItems.length - 1);
          splitStepIndex = Math.floor(stepItems.length / 2);
        }
      }
    } else {
      const query = String(after).toLowerCase();
      const match = items.find((it) => it.text.toLowerCase().includes(query));
      if (!match) {
        fail(`split target "${after}" not found in ${plan.rel}`);
      }
      if (match.section.toLowerCase() === 'acceptance criteria') {
        splitCriteriaIndex = criteriaItems.indexOf(match);
        splitStepIndex = Math.floor(stepItems.length / 2);
      } else {
        splitStepIndex = stepItems.indexOf(match);
        splitCriteriaIndex = Math.floor(criteriaItems.length / 2);
      }
    }

    if (splitCriteriaIndex < 0 && criteriaItems.length > 1) {
      splitCriteriaIndex = Math.floor(criteriaItems.length / 2) - 1;
    }
    if (splitStepIndex < 0 && stepItems.length > 1) {
      splitStepIndex = Math.floor(stepItems.length / 2) - 1;
    }

    const part1Criteria = criteriaItems.slice(0, splitCriteriaIndex + 1);
    const part2Criteria = criteriaItems.slice(splitCriteriaIndex + 1);
    const part1Steps = stepItems.slice(0, splitStepIndex + 1);
    const part2Steps = stepItems.slice(splitStepIndex + 1);

    if (part2Criteria.length === 0 && part2Steps.length === 0) {
      fail(
        'cannot split plan: no items remain for Part 2 after the split point.',
      );
    }

    const baseName = basename(plan.rel, '.plan.md');
    const month = today().slice(0, 7);
    let part2File = '';
    if (/-Part-\d+/.test(baseName)) {
      part2File =
        baseName.replace(
          /-Part-(\d+)/,
          (_, n) => `-Part-${parseInt(n, 10) + 1}`,
        ) + '.plan.md';
    } else if (new RegExp(`-${month}$`).test(baseName)) {
      part2File = baseName.replace(
        new RegExp(`-${month}$`),
        `-Part-2-${month}.plan.md`,
      );
    } else {
      part2File = `${baseName}-Part-2.plan.md`;
    }
    const part2Rel = join(config.plansDir, part2File).replace(/\\/g, '/');
    const part2Full = join(repoRoot, part2Rel);

    if (existsSync(part2Full)) {
      fail(`target Part 2 plan already exists: ${part2Rel}`);
    }

    const part1Title = plan.meta.title || baseName;
    let part2Title = opts.title || '';
    if (!part2Title) {
      if (/\(Part \d+\)/.test(part1Title)) {
        part2Title = part1Title.replace(
          /\(Part (\d+)\)/,
          (_, n) => `(Part ${parseInt(n, 10) + 1})`,
        );
      } else {
        part2Title = `${part1Title} (Part 2)`;
      }
    }

    if (!/\(Part \d+\)/.test(plan.meta.title)) {
      plan.meta.title = `${plan.meta.title} (Part 1)`;
    }

    const movedSet = new Set([
      ...part2Criteria.map((it) => it.lineIndex),
      ...part2Steps.map((it) => it.lineIndex),
    ]);

    for (const lineIdx of movedSet) {
      const it = items.find((item) => item.lineIndex === lineIdx);
      if (it && !it.isDeferred) {
        lines[lineIdx] =
          `${it.prefix} ${it.delim}${it.text} deferred: moved to Part 2 (${part2Rel})`;
      }
    }

    plan.body = lines.join('\n');
    plan.body = appendToSection(
      plan.body,
      'Notes',
      `Split into Part 2: [Part 2](${part2Rel})`,
    );
    writePlan(plan);

    const part2CriteriaText = part2Criteria.length
      ? part2Criteria
          .map((it) => `- [ ] ${it.text.replace(/\s*deferred:.*$/i, '')}`)
          .join('\n')
      : '- [ ] <Checkable outcome>';

    const part2StepsText = part2Steps.length
      ? part2Steps
          .map((it) => `- [ ] ${it.text.replace(/\s*deferred:.*$/i, '')}`)
          .join('\n')
      : '- [ ] <Step>';

    const part2Summary = `Part 2 continuation of ${plan.rel}.\nCovers subsequent milestones and remaining acceptance criteria.`;

    const part2Content = [
      '---',
      `title: ${part2Title}`,
      'ticket:',
      'status: draft',
      `priority: ${plan.meta.priority || 'medium'}`,
      `state: ${plan.meta.state || 'flow'}`,
      `due: ${plan.meta.due || ''}`,
      `appetite: ${plan.meta.appetite || ''}`,
      `version: ${plan.meta.version || ''}`,
      `impact: ${plan.meta.impact || ''}`,
      '---',
      `# ${part2Title.replace(/^[^:]+:\s*/, '')}`,
      '',
      '## Summary',
      '',
      part2Summary,
      '',
      '## Acceptance criteria',
      '',
      part2CriteriaText,
      '',
      '## Steps',
      '',
      part2StepsText,
      '',
      '## Risks',
      '',
      'Inherited risks from Part 1; consult parent plan for architectural context.',
      '',
      '## Out of scope',
      '',
      `Scope completed in Part 1 (${plan.rel}).`,
      '',
      '## Notes',
      '',
      `Part 1 plan: [Part 1](${plan.rel})`,
      '',
      '## Progress log',
      '',
      '<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->',
      '',
    ].join('\n');

    writeFileSync(part2Full, part2Content);

    console.log(`Plan split successfully.`);
    console.log(
      `Part 1: ${plan.rel} (${part1Criteria.length} criteria, ${part1Steps.length} steps remaining; ${movedSet.size} deferred to Part 2)`,
    );
    console.log(
      `Part 2: ${part2Rel} (${part2Criteria.length} criteria, ${part2Steps.length} steps)`,
    );
    console.log(
      `To ticket Part 2: node scripts/ticket.mjs create ${part2Rel} --agent <client>`,
    );
  },

  });
  createWorkspaceAdvancedOps(deps, commands);
  return commands;
}
