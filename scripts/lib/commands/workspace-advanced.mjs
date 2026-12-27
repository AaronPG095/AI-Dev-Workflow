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

export function createWorkspaceAdvancedOps(scope, commands = {}) {
  const {
  ctx, isRequireReviewProvenance,
  process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = scope;

  Object.assign(commands, {
  async blueprint() {
    const rawTopic = opts.files[0] || opts.topic || '';
    const archDir = join(repoRoot, 'docs', 'architecture');
    if (rawTopic.trim().toLowerCase() === 'status') {
      const rawBpArg = (opts.files[1] || opts.blueprint || '').replace(/^["']|["']$/g, '').trim();
      let bpRel = '';
      if (rawBpArg) {
        const bpFull = resolve(repoRoot, rawBpArg);
        bpRel = existsSync(bpFull)
          ? relative(repoRoot, bpFull).replace(/\\/g, '/')
          : rawBpArg.replace(/\\/g, '/');
      } else {
        const archFiles = existsSync(archDir)
          ? readdirSync(archDir)
              .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
              .sort()
          : [];
        if (!archFiles.length) {
          fail('no architecture blueprints found in docs/architecture/');
        }
        bpRel = `docs/architecture/${archFiles[0]}`;
      }

      const catalog = scanPlansIncludingArchive(repoRoot);
      const bpBase = basename(bpRel);
      const childPlans = catalog.filter((p) => {
        const ref = (p.meta.blueprint || '').replace(/\\/g, '/').trim();
        return ref && (ref === bpRel || basename(ref) === bpBase);
      });

      const counts = {
        total: childPlans.length,
        done: 0,
        'in-progress': 0,
        ready: 0,
        blocked: 0,
      };
      let totalBoxes = 0;
      let checkedBoxes = 0;

      const slices = childPlans.map((p) => {
        const { items } = findCheckboxes(p.body);
        const ticked = items.filter((it) => it.isChecked).length;
        totalBoxes += items.length;
        checkedBoxes += ticked;

        const completed = isPlanCompletedOrArchived(p, repoRoot, config);
        const depState = resolveDependencyState(p, catalog, repoRoot);
        const st = (p.meta.status || 'draft').toLowerCase();
        let sliceState = 'ready';
        if (completed) {
          sliceState = 'done';
          counts.done++;
        } else if (!depState.ready) {
          sliceState = 'blocked';
          counts.blocked++;
        } else if (st === 'in-progress') {
          sliceState = 'in-progress';
          counts['in-progress']++;
        } else {
          sliceState = 'ready';
          counts.ready++;
        }

        return {
          plan: p.rel,
          title: p.meta.title || basename(p.rel),
          status: p.meta.status || 'draft',
          sliceState,
          progress: `${ticked}/${items.length}`,
          ticked,
          total: items.length,
          dependsOn: parseDependsOn(p),
          blockedBy: [...depState.missing, ...depState.unclosed],
          claimedBy: p.meta.claimedBy || null,
        };
      });

      const payload = {
        blueprint: bpRel,
        counts,
        checkboxes: { checked: checkedBoxes, total: totalBoxes },
        slices,
      };

      if (opts.json) {
        console.log(JSON.stringify(payload, null, 2));
        return;
      }

      console.log(`=== Blueprint Status: ${bpRel} ===`);
      console.log(
        `Slices: ${counts.total} total (done: ${counts.done}, in-progress: ${counts['in-progress']}, ready: ${counts.ready}, blocked: ${counts.blocked}) | Checkboxes: ${checkedBoxes}/${totalBoxes}`,
      );
      if (!slices.length) {
        console.log('No plans linked to this blueprint yet.');
        return;
      }
      for (const s of slices) {
        const depNote = s.blockedBy.length
          ? ` [blocked by: ${s.blockedBy.join(', ')}]`
          : s.dependsOn.length
            ? ` [deps satisfied: ${s.dependsOn.join(', ')}]`
            : '';
        const claimNote = s.claimedBy ? ` (claimed by ${s.claimedBy})` : '';
        console.log(
          `- [${s.sliceState}] ${s.plan} (${s.progress}) — ${s.title}${depNote}${claimNote}`,
        );
      }
      return;
    }

    if (!rawTopic || rawTopic.trim().toLowerCase() === 'list') {
      const blueprints = architectureBlueprints();
      if (!blueprints.length) {
        console.log(
          'No architecture blueprints found in docs/architecture/. Create one with: node scripts/ticket.mjs blueprint "<Topic>" [--version <ver>]',
        );
        return;
      }
      console.log(`=== Architecture Blueprints (${blueprints.length}) ===`);
      for (const { rel, title, status, version } of blueprints) {
        const verPart = version ? ` | version: ${version}` : '';
        console.log(`- ${rel} | status: ${status}${verPart} | ${title}`);
      }
      return;
    }

    const topic = rawTopic.replace(/^["']|["']$/g, '').trim();
    const kebabTopic = topic
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const filename = `${config.prefix}-Blueprint-${kebabTopic}.md`;
    const relPath = join('docs', 'architecture', filename).replace(/\\/g, '/');
    const fullPath = join(repoRoot, relPath);

    if (existsSync(fullPath) && !opts.force) {
      fail(`blueprint already exists: ${relPath} (pass --force to overwrite)`);
    }

    const version =
      opts.version !== undefined
        ? String(opts.version).replace(/^["']|["']$/g, '').trim()
        : '';
    const plannerModel = resolveRoleModel('planner');
    const date = today();
    const fallback = [
      '---',
      `title: Blueprint: ${topic}`,
      'status: active',
      ...(version ? [`version: ${version}`] : []),
      ...(plannerModel ? [`plannerModel: ${plannerModel}`] : []),
      `created: ${date}`,
      '---',
      `# Architecture Blueprint: ${topic}`,
      '',
      '## Goal & Non-Goals',
      '',
      '<Problem statement, target architecture goals, and explicit non-goals.>',
      '',
      '## Architecture & Boundaries',
      '',
      '<Modules, layers, data flow, and ownership boundaries across components.>',
      '',
      '## Contracts & Invariants',
      '',
      '<Shared interfaces, schemas, invariants, and compatibility guarantees that all child PRs must preserve.>',
      '',
      '## PR Slice Breakdown',
      '',
      '1. <Slice 1 — vertical PR scope, key files, and `new "<Slice>" --blueprint ' + relPath + '`>',
      '2. <Slice 2 — ...>',
      '',
      '## Living Updates & ADRs',
      '',
      '<Links to ADRs (`ticket.mjs adr`), evolved boundaries, and slice completion notes.>',
    ].join('\n');
    const content = renderDocumentTemplate(join(archDir, '_BLUEPRINT.template.md'), {
      topic,
      versionLine: version ? `version: ${version}` : '',
      plannerModelLine: plannerModel ? `plannerModel: ${plannerModel}` : '',
      date,
      path: relPath,
    }, fallback);

    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, `${content}\n`, 'utf8');
    console.log(`Created blueprint: ${relPath}`);
  },

  async adr() {
    const rawTitle = opts.files[0] || opts.title || '';
    if (!rawTitle) {
      fail(
        'usage: node scripts/ticket.mjs adr "<Decision Title>" [--agent <client>]',
      );
    }
    const title = rawTitle.replace(/^["']|["']$/g, '').trim();
    const kebab = title
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase();
    const decisionsDir = join(repoRoot, 'docs', 'decisions');
    mkdirSync(decisionsDir, { recursive: true });

    let nextNum = 1;
    if (existsSync(decisionsDir)) {
      const existing = readdirSync(decisionsDir).filter((f) =>
        f.endsWith('.md'),
      );
      for (const f of existing) {
        const m = f.match(/^ADR-(\d+)/i);
        if (m) {
          const num = parseInt(m[1], 10);
          if (num >= nextNum) nextNum = num + 1;
        }
      }
    }

    const numStr = String(nextNum).padStart(3, '0');
    const filename = `ADR-${numStr}-${kebab}.md`;
    const fullPath = join(decisionsDir, filename);
    const relPath = join('docs', 'decisions', filename).replace(/\\/g, '/');

    const agent = opts.agent || process.env.AI_CLIENT || 'Gemini';
    const date = today();
    const fallback = [
      `# ADR ${numStr}: ${title}`,
      '',
      `- **Status:** Accepted`,
      `- **Date:** ${date}`,
      `- **Author:** ${agent}`,
      `- **Deciders:** Aaron, ${agent}`,
      '',
      '## Context',
      '<What problem, requirement, or architecture choice are we facing?>',
      '',
      '## Decision',
      '<What architecture or technical choice was made, and why?>',
      '',
      '## Consequences',
      '',
      '### Positive',
      '- <What becomes easier, cleaner, or faster?>',
      '',
      '### Negative / Trade-offs',
      '- <What constraints or follow-ups does this introduce?>',
      '',
    ].join('\n');
    const content = renderDocumentTemplate(join(decisionsDir, '_ADR.template.md'), {
      number: numStr,
      title,
      date,
      agent,
    }, fallback.trimEnd());

    writeFileSync(fullPath, `${content}\n`, 'utf8');
    console.log(`Created ADR: ${relPath}`);
  },

  async exec() {
    const cmd = opts.files.join(' ') || opts.cmd || '';
    if (!cmd) {
      fail('usage: node scripts/ticket.mjs exec "<shell-command>"');
    }
    const candidateDirs = getKnownRepoDirs();

    console.log(
      `Running across ${candidateDirs.length} repositories: "${cmd}"\n`,
    );
    const results = [];
    for (const dir of candidateDirs) {
      const name = basename(dir);
      try {
        const out = execSync(cmd, {
          cwd: dir,
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'pipe'],
          timeout: 60000,
        }).trim();
        const firstLine = out.split('\n')[0] || '(empty)';
        results.push({
          repo: name,
          status: 'OK',
          message: firstLine.slice(0, 50),
        });
      } catch (err) {
        const errLine =
          (err.stderr || err.stdout || err.message).trim().split('\n')[0] ||
          'failed';
        results.push({
          repo: name,
          status: 'FAIL',
          message: errLine.slice(0, 50),
        });
      }
    }

    const colWidths = {
      repo: Math.max(4, ...results.map((r) => r.repo.length)),
      status: Math.max(6, ...results.map((r) => r.status.length)),
      message: Math.max(7, ...results.map((r) => r.message.length)),
    };
    const header = [
      'Repo'.padEnd(colWidths.repo),
      'Status'.padEnd(colWidths.status),
      'Output'.padEnd(colWidths.message),
    ].join('  ');
    console.log(header);
    console.log('-'.repeat(header.length));
    for (const r of results) {
      console.log(
        [
          r.repo.padEnd(colWidths.repo),
          r.status.padEnd(colWidths.status),
          r.message.padEnd(colWidths.message),
        ].join('  '),
      );
    }
  },

  async wt() {
    const sub = opts.files[0] || 'list';
    if (sub === 'list') {
      const dirs = opts.fleet ? getKnownRepoDirs() : [repoRoot];
      for (const dir of dirs) {
        const repoName = basename(dir);
        let out = '';
        try {
          out = execFileSync('git', ['-C', dir, 'worktree', 'list'], {
            encoding: 'utf8',
            stdio: ['pipe', 'pipe', 'ignore'],
          }).trim();
        } catch {
          continue;
        }
        if (opts.fleet) console.log(`=== ${repoName} ===`);
        console.log(out || '(no worktrees)');
        if (opts.fleet) console.log('');
      }
      return;
    }

    if (sub === 'new') {
      const entries = registeredWorktrees();
      const planArg = opts.files.slice(1).find((f) => f.endsWith('.plan.md'));
      const plan = planArg ? worktreePlan(resolve(planArg), repoRoot)
        : opts.branch || opts.name ? undefined : resolveActivePlan();
      const branch = opts.branch || (plan && planWorktreeBranch(plan)) ||
        (opts.name ? `feat/${opts.name}` : null);
      if (!branch) fail('usage: node scripts/ticket.mjs wt new [<plan>] [--name <dir>] [--branch <branch>]');
      const worktree = ensurePlanWorktree(entries, branch, plan, { name: opts.name });
      const action = opts.dryRun ? '[dry-run] Worktree target:' :
        worktree.created ? 'Created worktree at' : 'Worktree exists at';
      console.log(`${action} ${worktree.path} (branch: ${branch})`);
      console.log(`To switch: cd "${worktree.path}"`);
      return;
    }

    if (sub === 'prune') {
      const dirs = opts.fleet ? getKnownRepoDirs() : [repoRoot];
      pruneLinkedWorktrees({
        dirs,
        dryRun: Boolean(opts.dryRun),
        filter: ({ main, entry }) =>
          Boolean((opts.all && entry.branch) || worktreeIsMerged(main.path, entry.head)),
      });
      return;
    }

    fail(
      'usage: node scripts/ticket.mjs wt [list|new|prune] [--fleet] [--all]',
    );
  },

  async eval() {
    const args = process.argv.slice(2);
    const readFlagValue = (flag) => {
      const idx = args.indexOf(flag);
      if (idx === -1) return undefined;
      const val = args[idx + 1];
      if (!val || val.startsWith('--')) fail(`eval ${flag} requires a value`);
      return val;
    };
    const readJsonObject = (flag, filePath) => {
      const full = resolve(repoRoot, filePath);
      if (!existsSync(full)) fail(`eval ${flag} file not found: ${filePath}`);
      let parsed;
      try {
        parsed = JSON.parse(readFileSync(full, 'utf8'));
      } catch (err) {
        fail(`eval ${flag} invalid JSON in ${filePath}: ${err.message}`);
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        fail(`eval ${flag} expected a JSON object in ${filePath}`);
      }
      return parsed;
    };
    const skillName = readFlagValue('--skill');
    const pilotPath = readFlagValue('--pilot');
    const reportPath = readFlagValue('--report');
    const policyPath = readFlagValue('--policy');
    const replayPath = readFlagValue('--replay');
    if ([pilotPath, policyPath, replayPath].filter(Boolean).length > 1) {
      fail('eval accepts only one of --pilot, --policy, or --replay');
    }
    if (reportPath && !pilotPath) fail('eval --report requires --pilot');
    const strict = args.includes('--strict');
    const json = args.includes('--json') || opts.json;

    if (replayPath) {
      const full = resolve(repoRoot, replayPath);
      if (!existsSync(full)) fail(`eval --replay file not found: ${replayPath}`);
      const steps = readTrajectory(full);
      const result = replayTrajectory(steps);
      if (json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`Replay Eval: ok=${result.ok} steps=${result.passedSteps}/${result.totalSteps} cost=$${result.totalCostUsd} privacyViolations=${result.privacyViolations}`);
      }
      if (strict && !result.ok) process.exitCode = 1;
      return;
    }

    if (pilotPath) {
      const payload = readJsonObject('--pilot', pilotPath);
      const events = payload.ledgerPath
        ? readEvents(resolve(repoRoot, payload.ledgerPath))
        : (Array.isArray(payload.events) ? payload.events : undefined);
      const result = (events !== undefined || Array.isArray(payload.baselinePlanIds))
        ? runPairedPilot({
            pairs: Array.isArray(payload.pairs) ? payload.pairs : undefined,
            events,
            baselinePlanIds: payload.baselinePlanIds || [],
            integratedPlanIds: payload.integratedPlanIds || [],
            thresholds: payload.thresholds || {},
          })
        : evaluateMatchedPilot(payload.pairs || [], payload.thresholds || {});
      if (reportPath) {
        const outFull = resolve(repoRoot, reportPath);
        mkdirSync(dirname(outFull), { recursive: true });
        writeFileSync(outFull, renderPilotReportMarkdown(result, { title: payload.title, date: payload.date }), 'utf8');
      }
      if (json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`Pilot Eval: decision=${result.decision} pairs=${result.pairCount} costSavings=${result.deltas.costSavingsPct}% latencyDelta=${result.deltas.latencyDeltaPct}% privacyViolations=${result.privacyViolations}${reportPath ? ` report=${reportPath}` : ''}`);
      }
      if (strict && result.decision === 'reject') process.exitCode = 1;
      return;
    }

    if (policyPath) {
      const payload = readJsonObject('--policy', policyPath);
      const result = evaluatePolicyCandidate(payload);
      if (json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`Policy Eval: action=${result.action} rolledBack=${result.rolledBack} reasons=${result.reasons.join(', ')}`);
      }
      if (strict && result.action === 'rollback') process.exitCode = 1;
      return;
    }

    const tasksMode = args.includes('--tasks');
    const lintMode = args.includes('--lint') || !tasksMode;

    const taskReport = tasksMode ? runTaskEvals({ rootDir: repoRoot }) : null;
    const lintReport = lintMode ? evaluateSkills({ rootDir: repoRoot, skillName }) : null;

    if (json) {
      if (taskReport && lintReport) {
        console.log(JSON.stringify({ lint: lintReport, tasks: taskReport }, null, 2));
      } else {
        console.log(JSON.stringify(taskReport || lintReport, null, 2));
      }
    } else {
      if (taskReport) console.log(formatTaskEvalReport(taskReport));
      if (lintReport) console.log(formatEvalReport(lintReport));
    }

    if ((taskReport && taskReport.failed > 0) || (lintReport && (lintReport.failed > 0 || (strict && lintReport.warned > 0)))) {
      process.exitCode = 1;
    }
  },

  async refresh() {
    const pull = process.argv.includes('--pull');
    const json = process.argv.includes('--json') || opts.json;
    const discovered = discoverSiblingTools({ repoRoot, config, gitFn: git });
    const repos = discovered.map((r) => {
      if (!r.present) return r;
      let pulled = false;
      if (pull && !r.dirty) {
        try {
          execFileSync('git', ['pull', '--ff-only'], { cwd: r.dir, encoding: 'utf8', stdio: 'pipe' });
          pulled = true;
        } catch {
          pulled = false;
        }
      }
      return { ...r, ...(pull ? { pulled } : {}) };
    });
    const capabilities = discoverToolchainCapabilities({ repoRoot, config, gitFn: git });
    const payload = {
      repos,
      capabilities,
      reloadBrief: [
        'Re-read AGENTS.md (Development process), active .plan.md, and scripts/ticket.config.json (agentic.modelProfiles.codex).',
        'If local-llm-router or context-plane HEAD changed since session start, restart/reconnect those MCP servers to reload tool schemas.',
      ],
    };
    if (json) {
      console.log(JSON.stringify(payload, null, 2));
      return;
    }
    console.log('=== ADW Chat & Tool Refresh ===');
    for (const r of repos) {
      if (!r.present) console.log(`- ${r.name}: not found at ${r.dir}`);
      else console.log(`- ${r.name}: ${r.branch} @ ${r.head}${r.dirty ? ' (dirty)' : ''}${r.pulled ? ' [pulled]' : ''}`);
    }
    console.log(`Capabilities: contextPlane=${capabilities.contextPlane.available ? 'available' : 'degraded'}, router=${capabilities.router.available ? 'available' : 'degraded'}`);
    console.log('Reload Brief:');
    for (const line of payload.reloadBrief) console.log(`  • ${line}`);
  },

  async recall() {
    const query = (opts.files.join(' ') || opts.query || '').trim();
    if (!query && !opts.lessons) {
      fail('usage: node scripts/ticket.mjs recall "<keyword>" [--lessons] [--fleet]');
    }
    const qLower = query.toLowerCase();
    const queryTerms = qLower ? qLower.split(/\s+/).filter(Boolean) : [];
    const dirs = opts.fleet ? getKnownRepoDirs() : [repoRoot];

    const results = [];
    for (const dir of dirs) {
      const repoName = basename(dir);

      const lessonEntries = loadLessons(dir);
      if (lessonEntries.length) {
        const matchedLessons = [];
        for (const entry of lessonEntries) {
          const lineLower = entry.raw.toLowerCase();
          const lineMatches =
            !queryTerms.length ||
            lineLower.includes(qLower) ||
            queryTerms.every((term) => lineLower.includes(term));
          if (lineMatches) {
            matchedLessons.push({ line: entry.line, text: entry.raw });
          }
        }
        if (matchedLessons.length) {
          results.push({
            repo: repoName,
            type: 'Lesson',
            file: 'docs/lessons.md',
            title: 'Workflow Lessons',
            matches: matchedLessons.slice(0, 12),
            _jitRoot: dir,
          });
        }
      }

      if (opts.lessons) continue;

      const searchDirs = [
        join(dir, 'docs', 'decisions'),
        join(dir, 'docs', 'architecture'),
        join(dir, 'docs', 'dev-workflow'),
        join(dir, 'docs', 'plans'),
        join(dir, 'docs', 'plans', 'archive'),
      ];

      function scanRecursive(d) {
        if (!existsSync(d)) return [];
        let files = [];
        for (const entry of readdirSync(d, { withFileTypes: true })) {
          const full = join(d, entry.name);
          if (entry.isDirectory()) files.push(...scanRecursive(full));
          else if (entry.name.endsWith('.md')) files.push(full);
        }
        return files;
      }

      const files = [...new Set(searchDirs.flatMap(scanRecursive))];
      for (const f of files) {
        try {
          const content = readFileSync(f, 'utf8');
          const contentLower = content.toLowerCase();

          // Match if full phrase is present OR all individual search terms are present
          const matchesAllTerms =
            contentLower.includes(qLower) ||
            (queryTerms.length > 1 &&
              queryTerms.every((term) => contentLower.includes(term)));
          if (!matchesAllTerms) continue;

          const lines = content.split('\n');
          const relPath = relative(dir, f).replace(/\\/g, '/');
          const isAdr = relPath.startsWith('docs/decisions/');
          const isBlueprint = relPath.startsWith('docs/architecture/');
          const isDoc = relPath.startsWith('docs/dev-workflow/');
          const titleLine = lines.find((l) => /^#\s+/.test(l)) || '';
          const title = titleLine.replace(/^#\s+/, '').trim() || basename(f);

          const matches = [];
          for (let i = 0; i < lines.length; i++) {
            const lineLower = lines[i].toLowerCase();
            const lineMatches =
              lineLower.includes(qLower) ||
              queryTerms.some((term) => lineLower.includes(term));
            if (lineMatches) {
              matches.push({ line: i + 1, text: lines[i].trim() });
              if (matches.length >= 4) break;
            }
          }

          results.push({
            repo: repoName,
            type: isAdr ? 'ADR' : isBlueprint ? 'Blueprint' : isDoc ? 'Doc' : 'Plan',
            file: relPath,
            title,
            matches,
            _jitRoot: dir,
          });
        } catch {}
      }
    }

    if (!results.length) {
      return console.log(
        query
          ? `No records found matching "${query}".`
          : 'No workflow lessons found in docs/lessons.md.',
      );
    }

    if (opts.verifyJit) {
      for (const result of results) {
        for (const match of result.matches) {
          match.jit = verifyRecallEntryJit(result._jitRoot, { title: result.title, text: match.text });
        }
        delete result._jitRoot;
      }
    } else {
      for (const result of results) delete result._jitRoot;
    }

    if (opts.json) return console.log(JSON.stringify(results, null, 2));

    console.log(
      `=== Recall${query ? `: "${query}"` : ' (lessons)'} (${results.length} match${results.length === 1 ? '' : 'es'}${opts.fleet ? ' across fleet' : ''}) ===\n`,
    );
    for (const r of results) {
      console.log(
        `[${r.type}] ${opts.fleet ? `${r.repo} / ` : ''}${r.file} — ${r.title}`,
      );
      for (const m of r.matches) {
        const jit = m.jit
          ? ` [${m.jit.status === 'stale' ? `stale: ${m.jit.missingRefs.join(', ')}` : m.jit.status}]`
          : '';
        console.log(`  L${m.line}: ${m.text.slice(0, 100)}${jit}`);
      }
      console.log('');
    }
  },

  async archive() {
    const dirs = opts.fleet ? getKnownRepoDirs() : [repoRoot];
    let count = 0;

    for (const dir of dirs) {
      const repoCfg = dir === repoRoot ? config : readRepoConfig(dir);
      const plansDirRel = repoCfg.plansDir || 'docs/plans';
      const plansDir = join(dir, plansDirRel);
      const plans = opts.files[0]
        ? [readPlan(opts.files[0])]
        : opts.all || opts.merged || opts.fleet
          ? allPlans(dir, plansDirRel)
          : [resolveActivePlan()];

      for (const plan of plans) {
        const status = (plan.meta.status || '').toLowerCase();
        const { items } = findCheckboxes(plan.body);
        const allClosed =
          items.length > 0 &&
          items.every(
            (item) => item.isChecked || /\sdeferred:\s*\S/i.test(item.text),
          );

        if (opts.merged) {
          const isMergedDone =
            status === 'done' ||
            status === 'completed' ||
            localPlanStatusForDir(plan, dir, repoCfg) === 'done' ||
            (status === 'shipped' && allClosed);
          if (!isMergedDone) continue;
        } else {
          const isDone =
            status === 'done' ||
            status === 'completed' ||
            status === 'shipped' ||
            problems(plan, { requireTicket: false, ignoreReview: true, dir })
              .length === 0;
          if (!isDone && !opts.force) {
            console.warn(
              `Skipping ${plan.rel}: plan has open items or is not marked done/shipped (use --force to archive anyway).`,
            );
            continue;
          }
        }

        const month = plan.meta.completedAt?.slice(0, 7) || today().slice(0, 7);
        const archiveDir = join(plansDir, 'archive', month);
        const destFile = join(archiveDir, basename(plan.full));
        const relDest = relative(dir, destFile).replace(/\\/g, '/');
        const prefix = opts.fleet ? `[${basename(dir)}] ` : '';

        if (opts.dryRun) {
          console.log(`[dry-run] Would archive: ${prefix}${plan.rel} -> ${relDest}`);
          count++;
          continue;
        }

        mkdirSync(archiveDir, { recursive: true });
        let moved = false;
        try {
          git(['mv', plan.rel, relDest], { cwd: dir });
          moved = true;
        } catch {
          try {
            renameSync(plan.full, destFile);
            moved = true;
          } catch (e) {
            console.error(`Failed to move ${prefix}${plan.rel}: ${e.message}`);
          }
        }

        if (moved) {
          console.log(`Archived: ${prefix}${plan.rel} -> ${relDest}`);
          count++;
        }
      }
    }
    console.log(`Archived ${count} plan(s).`);
  },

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
