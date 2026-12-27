import { findCheckboxes } from '../markdown-plan.mjs';
import {
  syncRoadmapPlan, checkRoadmapPlanSynced, parseActiveMilestonePhases,
} from '../roadmap-sync.mjs';
import {
  selectRoadmapLoopQueue, runRoadmapLoop, runFleetRoadmapLoop, readLoopLedger,
} from '../roadmap-loop.mjs';
import { resolveOffloadTier } from '../offload-router.mjs';
import { buildExecutionContext, assertLocalPrivacy } from '../execution-context.mjs';
import { buildBoundedContextRequest } from '../context-plane-adapter.mjs';
import { buildRouterRequest } from '../inference-adapter.mjs';
import { verifyRecallEntryJit } from '../stats-lessons.mjs';
import { codexAudit } from './codex-audit.mjs';
import { evaluateSkills, formatEvalReport } from '../eval-harness.mjs';
import { isPlaceholderReviewerId, findLocalCodexSession, runCodexExecReview } from '../codex-review.mjs';
import { init as initCommand } from './init.mjs';
import { takeover } from './takeover.mjs';
import { stats as statsCommand, printRepoStatsReport, codexSessionStats } from './stats.mjs';
import { release as releaseCommand } from './release.mjs';

export function createPlanLifecycleOps(scope, commands = {}) {
  const {
  ctx, isRequireReviewProvenance,
  process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = scope;
  const { roleToPhase, activePlanIdSafe, makeExecutionContext, formatExecutionContextLine } = scope;

  Object.assign(commands, {
  async prime() {
    const plan = onePlan();
    const branch =
      git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true }) ||
      'detached';
    const statusShort = git(['status', '--short'], { allowFail: true }) || '';
    const clean = !statusShort.trim();

    const progressSection = section(plan.body, 'Progress log') || '';
    const { items } = findCheckboxes(plan.body);
    const openCriteria = items.filter(
      (it) =>
        it.openIndex !== null &&
        it.section.toLowerCase() === 'acceptance criteria',
    );
    const openSteps = items.filter(
      (it) => it.openIndex !== null && it.section.toLowerCase() === 'steps',
    );

    const progressLines = progressSection
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('<!--') && !l.endsWith('-->'));
    const lastLog = progressLines.length
      ? progressLines[progressLines.length - 1]
      : '(none)';

    const formatNumberedItem = (it) => `[${it.openIndex}] - [ ] ${it.text}`;

    const openQuestions = countOpenQuestions(plan.body);
    const appetiteLabel = plan.meta.appetite
      ? ` | Appetite: ${plan.meta.appetite.toUpperCase()}`
      : '';
    const versionLabel = plan.meta.version
      ? ` | Version: ${plan.meta.version}${plan.meta.impact ? ` (${plan.meta.impact})` : ''}`
      : '';

    const baselineLine = runBootBaselineCheck();
    const modelCheckLine = codexModelCheckDueHint();
    const lines = [
      `# Session Context: ${plan.meta.title || plan.rel}`,
      `Plan: ${plan.rel} | Status: ${localPlanStatus(plan) || 'unknown'} | Ticket: ${plan.meta.ticket || 'none'}${appetiteLabel}${versionLabel}`,
      `Branch: ${branch} | Tree: ${clean ? 'clean' : 'dirty'} | Open questions: ${openQuestions}${plan.meta.reviewedBy ? ` | Reviewed: ${plan.meta.reviewedBy} (${plan.meta.reviewVerdict})` : ''}`,
      ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
      ...(baselineLine ? [baselineLine] : []),
      ...(() => {
        const tiers = getVerifyTiers();
        const entries = Object.entries(tiers);
        if (entries.length > 1) {
          return [
            `Verify: ${entries.map(([t, c]) => `${t}: \`${c}\``).join(' | ')}`,
          ];
        }
        if (entries.length === 1) {
          return [`Verify: \`${entries[0][1]}\``];
        }
        return [];
      })(),
      ...(() => {
        const modelsLine = formatAgenticModelsSummary();
        return modelsLine ? [`Models: ${modelsLine}`] : [];
      })(),
      ...(modelCheckLine ? [modelCheckLine] : []),
      '',
      `## Open Acceptance Criteria (${openCriteria.length} remaining)`,
      ...(openCriteria.length
        ? openCriteria.slice(0, 5).map(formatNumberedItem)
        : ['- None (all ticked or none defined)']),
      ...(openCriteria.length > 5
        ? [`  ... and ${openCriteria.length - 5} more`]
        : []),
      '',
      `## Next Steps (${openSteps.length} remaining)`,
      ...(openSteps.length
        ? openSteps.slice(0, 5).map(formatNumberedItem)
        : ['- None (all ticked or none defined)']),
      ...(openSteps.length > 5
        ? [`  ... and ${openSteps.length - 5} more`]
        : []),
      '',
      '## Latest Progress',
      lastLog,
      '',
      'Tip: Run `node scripts/ticket.mjs tick <#>` to complete an item.',
    ];
    console.log(lines.join('\n'));
  },

  async tick() {
    const { plan, target } = resolvePlanAndTarget();
    if (!target && !opts.allSteps) {
      fail(
        'usage: node scripts/ticket.mjs tick [<plan>] <index|i1,i2,...|substring|--all-steps> [--verified "<evidence>"]',
      );
    }
    const { lines, items } = findCheckboxes(plan.body);
    const openItems = items.filter((it) => it.openIndex !== null);
    if (!openItems.length) {
      fail(`all checkboxes in ${plan.rel} are already completed or deferred.`);
    }

    const isBatchList = !opts.allSteps && /^\d+(?:,\d+)+$/.test(target.trim());
    if (opts.allSteps || isBatchList) {
      if (opts.red) fail('cannot combine batch tick with --red');
      let targets = [];
      if (opts.allSteps) {
        targets = openItems.filter((it) => it.section.toLowerCase() === 'steps');
        if (!targets.length) {
          fail(`no open items in "## Steps" in ${plan.rel}`);
        }
      } else {
        const indices = [
          ...new Set(
            target
              .trim()
              .split(',')
              .map((n) => parseInt(n, 10)),
          ),
        ];
        for (const idx of indices) {
          const found = openItems.find((it) => it.openIndex === idx);
          if (!found) {
            fail(
              `open item [${idx}] not found in ${plan.rel} (available open items: 1..${openItems.length})`,
            );
          }
          targets.push(found);
        }
      }

      let verifiedText = (opts.verified || opts.v || '').trim();
      const evidenceType = (opts.evidenceType || '').toLowerCase().trim();
      if (evidenceType && !EVIDENCE_TYPES.has(evidenceType)) {
        fail(
          `--evidence-type must be one of: ${[...EVIDENCE_TYPES].join(', ')}`,
        );
      }
      if (opts.verifyCmd) {
        const cmdRes = runVerifyCmd(opts.verifyCmd, { captureOutput: true });
        if (!cmdRes.ok) {
          fail(`verify command failed (exit != 0); batch tick aborted: ${opts.verifyCmd}`);
        }
        const shortSha =
          git(['rev-parse', '--short', 'HEAD'], { allowFail: true }) ||
          'working-tree';
        const note = verifiedText ? ` (${verifiedText})` : '';
        verifiedText = `\`${opts.verifyCmd}\` exit 0 @${shortSha}${note}`;
      }
      const needsEvidence = targets.some(
        (m) =>
          m.section.toLowerCase() === 'acceptance criteria' &&
          !verifiedText &&
          !VERIFIED_RE.test(m.text),
      );
      if (needsEvidence) {
        fail(
          'ticking acceptance criteria requires verified evidence. Pass --verified "<how it was checked and result>" or --verify-cmd "<cmd>".',
        );
      }

      const prefix = opts.verifyCmd
        ? `verified(${evidenceType || 'cmd'})`
        : evidenceType
          ? `verified(${evidenceType})`
          : 'verified';
      for (const m of targets) {
        let updatedText = m.text;
        if (verifiedText) {
          if (VERIFIED_RE.test(updatedText)) {
            updatedText = updatedText.replace(
              /verified(?:\((?:test|cmd|manual|inspect)\))?:.*$/i,
              `${prefix}: ${verifiedText}`,
            );
          } else {
            updatedText = `${updatedText} ${prefix}: ${verifiedText}`;
          }
        }
        lines[m.lineIndex] = `${m.prefix}x${m.delim}${updatedText}`;
      }
      plan.body = lines.join('\n');
      writePlan(plan);
      console.log(
        `Ticked ${targets.length} item(s) in ${plan.rel}: [${targets.map((m) => m.openIndex).join(', ')}]`,
      );
      const afterItems = findCheckboxes(plan.body).items.filter(
        (it) => it.openIndex !== null,
      );
      if (!afterItems.length) {
        console.log('All criteria and steps in the plan are now completed!');
      }
      return;
    }

    let match = null;
    const isNum = /^\d+$/.test(target.trim());
    if (isNum) {
      const idx = parseInt(target.trim(), 10);
      match = openItems.find((it) => it.openIndex === idx);
      if (!match) {
        fail(
          `open item [${idx}] not found in ${plan.rel} (available open items: 1..${openItems.length})`,
        );
      }
    } else {
      const query = target.toLowerCase();
      match = openItems.find((it) => it.text.toLowerCase().includes(query));
      if (!match) {
        const alreadyTicked = items.find(
          (it) => it.isChecked && it.text.toLowerCase().includes(query),
        );
        if (alreadyTicked) {
          return console.log(
            `Item is already ticked in ${plan.rel}:\n  ${lines[alreadyTicked.lineIndex].trim()}`,
          );
        }
        fail(`no open checkbox found matching "${target}" in ${plan.rel}`);
      }
    }

    if (opts.red && opts.verifyCmd) {
      fail('cannot combine --red with --verify-cmd');
    }
    if (opts.red) {
      const cmdRes = runVerifyCmd(opts.red, { captureOutput: true, silent: true });
      if (cmdRes.ok) {
        fail(
          `expected failing reproduction (exit != 0) for --red "${opts.red}", but command exited 0`,
        );
      }
      const shortSha =
        git(['rev-parse', '--short', 'HEAD'], { allowFail: true }) ||
        'working-tree';
      const redTag = `red: \`${opts.red}\` exit ${cmdRes.status || 1} @${shortSha}`;
      const stripped = match.text
        .replace(/\s+red:\s*`[^`]*`\s+exit\s+\d+\s+@\S+/i, '')
        .trim();
      const updatedRedText = `${stripped} ${redTag}`;
      lines[match.lineIndex] = `${match.prefix} ${match.delim}${updatedRedText}`;
      plan.body = lines.join('\n');
      writePlan(plan);
      console.log(
        `Red reproduction recorded on [${match.openIndex}]: - [ ] ${updatedRedText}`,
      );
      return;
    }

    const inCriteria = match.section.toLowerCase() === 'acceptance criteria';
    let verifiedText = (opts.verified || opts.v || '').trim();
    const evidenceType = (opts.evidenceType || '').toLowerCase().trim();
    if (evidenceType && !EVIDENCE_TYPES.has(evidenceType)) {
      fail(
        `--evidence-type must be one of: ${[...EVIDENCE_TYPES].join(', ')}`,
      );
    }
    if (opts.verifyCmd) {
      const cmdRes = runVerifyCmd(opts.verifyCmd, { captureOutput: true });
      if (!cmdRes.ok) {
        fail(
          `verify command failed (exit != 0); checkbox [${match.openIndex}] not ticked: ${opts.verifyCmd}`,
        );
      }
      const shortSha =
        git(['rev-parse', '--short', 'HEAD'], { allowFail: true }) ||
        'working-tree';
      const note = verifiedText ? ` (${verifiedText})` : '';
      verifiedText = `\`${opts.verifyCmd}\` exit 0 @${shortSha}${note}`;
    }
    if (inCriteria && !verifiedText && !VERIFIED_RE.test(match.text)) {
      fail(
        `ticking an acceptance criterion requires verified evidence. Pass --verified "<how it was checked and result>" or --verify-cmd "<cmd>".`,
      );
    }

    let updatedText = match.text;
    if (verifiedText) {
      const prefix = opts.verifyCmd
        ? `verified(${evidenceType || 'cmd'})`
        : evidenceType
          ? `verified(${evidenceType})`
          : 'verified';
      if (VERIFIED_RE.test(updatedText)) {
        updatedText = updatedText.replace(
          /verified(?:\((?:test|cmd|manual|inspect)\))?:.*$/i,
          `${prefix}: ${verifiedText}`,
        );
      } else {
        updatedText = `${updatedText} ${prefix}: ${verifiedText}`;
      }
    }

    lines[match.lineIndex] = `${match.prefix}x${match.delim}${updatedText}`;
    plan.body = lines.join('\n');
    writePlan(plan);

    console.log(`Ticked [${match.openIndex}]: - [x] ${updatedText}`);

    if (
      match.section.toLowerCase() === 'steps' &&
      (opts.commit || config.git?.commitOnStepTick === true) &&
      !opts.noCommit
    ) {
      const statusOut = git(['status', '--porcelain'], { allowFail: true });
      if (statusOut) {
        git(['add', '-u'], { allowFail: true });
        git(['add', plan.rel], { allowFail: true });
        const stepTitle = updatedText.replace(/\s*\(AC[^)]*\)\s*$/i, '').trim().slice(0, 56);
        const msg = `chore(step): ${stepTitle}`;
        const commitOut = git(['commit', '-m', msg], { allowFail: true });
        if (commitOut !== null) {
          console.log(`Committed local slice: ${msg}`);
        }
      }
    }

    const afterItems = findCheckboxes(plan.body).items.filter(
      (it) => it.openIndex !== null,
    );
    if (afterItems.length > 0) {
      const nextStep =
        afterItems.find((it) => it.section.toLowerCase() === 'steps') ||
        afterItems[0];
      console.log(
        `Next open item [${nextStep.openIndex}]: - [ ] ${nextStep.text} (section: ${nextStep.section})`,
      );
    } else {
      console.log('All criteria and steps in the plan are now completed!');
    }
  },

  async defer() {
    const { plan, target } = resolvePlanAndTarget();
    const reason = opts.reason || opts.message || '';
    if (!target || !reason) {
      fail(
        'usage: node scripts/ticket.mjs defer [<plan>] <index|substring> --reason "<why>"',
      );
    }
    const { lines, items } = findCheckboxes(plan.body);
    const openItems = items.filter((it) => it.openIndex !== null);
    if (!openItems.length) {
      fail(`all checkboxes in ${plan.rel} are already completed or deferred.`);
    }

    let match = null;
    const isNum = /^\d+$/.test(target.trim());
    if (isNum) {
      const idx = parseInt(target.trim(), 10);
      match = openItems.find((it) => it.openIndex === idx);
      if (!match) {
        fail(
          `open item [${idx}] not found in ${plan.rel} (available open items: 1..${openItems.length})`,
        );
      }
    } else {
      const query = target.toLowerCase();
      match = openItems.find((it) => it.text.toLowerCase().includes(query));
      if (!match) {
        fail(`no open checkbox found matching "${target}" in ${plan.rel}`);
      }
    }

    const cleanText = match.text.replace(/\s*deferred:.*$/i, '').trim();
    const updatedText = `${cleanText} deferred: ${reason.replace(/\s+/g, ' ').trim()}`;
    lines[match.lineIndex] = `${match.prefix} ${match.delim}${updatedText}`;
    plan.body = lines.join('\n');
    writePlan(plan);

    console.log(`Deferred [${match.openIndex}]: - [ ] ${updatedText}`);
  },
  async create() {
    const plan = onePlan();
    if (hasTicket(plan.meta.ticket))
      fail(`${plan.rel} already has a ticket: ${plan.meta.ticket}`);
    const pre = problems(plan, {
      requireTicket: false,
      ignoreReview: true,
    }).filter((p) => !p.startsWith('open item'));
    if (pre.length) fail(`fix the plan first:\n- ${pre.join('\n- ')}`);
    const lintRes = lintPlan(plan);
    for (const w of lintRes.warnings) console.warn(`lint warning: ${w}`);
    if (!lintRes.ok) fail(`plan lint failed:\n- ${lintRes.errors.join('\n- ')}`);
    const agent = opts.agent || process.env.AI_CLIENT || '';
    if (!config.captureSources.includes(agent))
      fail(`--agent must be one of: ${config.captureSources.join(', ')}`);
    if (opts.status && opts.status !== 'To Do')
      fail(
        'development tickets start To Do; use start after creation to begin work',
      );
    const key = ticketKey(plan);
    if (isLocal) {
      return recordTicket(plan, { url: `local://${key}` }, key, { agent });
    }
    const provenance = `\n\nPlan: ${plan.rel}`;
    const detailsLimit = NOTION_TEXT_LIMIT - 1 - provenance.length;
    if (detailsLimit < 0) fail('plan path is too long for Notion Task provenance');
    const details = [
      section(plan.body, 'Summary'),
      `Acceptance criteria:\n${section(plan.body, 'Acceptance criteria')}`,
    ].join('\n\n');
    const description = details.slice(0, detailsLimit).trimEnd() + provenance;
    const existing = await existingTicket(key);
    if (existing) return recordTicket(plan, existing, key, { recovered: true });
    const parent = {
      type: 'data_source_id',
      data_source_id: config.dataSourceId,
    };
    const properties = {
      Name: { title: text(`${config.prefix} - ${plan.meta.title}`) },
      Status: { status: { name: 'To Do' } },
      'Task Lane': { select: { name: 'Development' } },
      'Dev Ticket Key': { rich_text: text(key) },
      Project: { relation: [{ id: config.projectPageId }] },
      Tag: { select: { name: config.tag } },
      Description: { rich_text: text(description) },
      'Capture Source': { select: { name: agent } },
      'Capture State': { select: { name: 'Pending' } },
    };
    for (const [key, { property, values }] of Object.entries(OPTIONAL)) {
      const v = (plan.meta[key] || '').toLowerCase();
      if (v) properties[property] = { select: { name: values[v] } };
    }
    if (plan.meta.due)
      properties['Due Date'] = { date: { start: plan.meta.due } };
    const targetVersion = (plan.meta.version || '').trim();
    const shouldStampVersion =
      Boolean(targetVersion) &&
      !['none', 'internal'].includes(targetVersion.toLowerCase());
    if (shouldStampVersion) {
      properties['Target Version'] = { rich_text: text(targetVersion) };
    }
    const postTaskPage = async (props) => {
      try {
        return await notion(
          'POST',
          'pages',
          { parent, properties: props },
          { soft: true },
        );
      } catch (e) {
        if (
          props['Target Version'] &&
          e.status === 400 &&
          e.code === 'validation_error' &&
          /Target Version/i.test(e.message)
        ) {
          console.warn(
            `ticket: creating the Task with Target Version failed (${e.message}); retrying without it.`,
          );
          const { 'Target Version': _omit, ...restProps } = props;
          return notion(
            'POST',
            'pages',
            { parent, properties: restProps },
            { soft: Boolean(props['Life Area']) },
          );
        }
        throw e;
      }
    };
    let page;
    if (config.lifeAreaPageId) {
      try {
        page = await postTaskPage({
          ...properties,
          'Life Area': { relation: [{ id: config.lifeAreaPageId }] },
        });
      } catch (e) {
        if (!(
          (e.status === 400 &&
            e.code === 'validation_error' &&
            /Life Area/i.test(e.message)) ||
          (e.status === 404 && e.code === 'object_not_found')
        ))
          throw e;
        console.warn(
          `ticket: creating the Task with Life Area failed (${e.message}); retrying without it. To fix, share the Life Areas database with the Notion connection.`,
        );
      }
    }
    if (!page) page = await postTaskPage(properties);
    recordTicket(plan, page, key, { agent });
  },

  async start() {
    let plan = onePlan();
    if (!hasTicket(plan.meta.ticket)) {
      if (opts.create) {
        await commands.create();
        plan = readPlan(plan.full);
      } else {
        fail(
          `${plan.rel} has no ticket yet; run create first, or pass --create.`,
        );
      }
    }
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
    if (
      [
        ...(config.protectedBranches || ['main', 'master', 'develop']),
        'HEAD',
      ].includes(branch)
    )
      fail(`you are on "${branch}". Create a branch for this plan first.`);
    const openQuestions = countOpenQuestions(plan.body);
    if (openQuestions > 0) {
      const msg = `${plan.rel} has ${openQuestions} unresolved item(s) under "## Open questions". Resolve assumptions before implementing.`;
      if (opts.strict) fail(msg);
      console.warn(`Warning: ${msg}`);
    }
    await startTicket(plan);
    plan.meta.status = 'in-progress';
    plan.meta.branch = branch;
    plan.meta.worktree = basename(git(['rev-parse', '--show-toplevel']));
    if (isLocal && !plan.meta.startedAt) plan.meta.startedAt = today();
    writePlan(plan);
    const roadmapTitle = plan.body.match(/^#\s+(.+)\s*$/m)?.[1]?.trim() || basename(plan.rel);
    syncRoadmapPlan(repoRoot, plan.rel, roadmapTitle, 'in-progress', config);
    const executionContext = makeExecutionContext({ plan, phase: 'implement' });
    if (opts.json) {
      console.log(JSON.stringify({ ticket: plan.meta.ticket, branch, plan: plan.rel, executionContext }, null, 2));
      return;
    }
    console.log(
      `Ticket set to Doing: ${plan.meta.ticket}\nBranch ${branch} recorded in ${plan.rel}\nContext: ${formatExecutionContextLine(executionContext)}`,
    );
  },

  async log() {
    const plan = onePlan();
    if (!opts.message)
      fail(
        'usage: node scripts/ticket.mjs log [<plan>] --agent <client> --message "<done>; next: <step>; open: <questions>"',
      );
    const agent = opts.agent || process.env.AI_CLIENT || 'Unknown';
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    plan.body = appendToSection(
      plan.body,
      'Progress log',
      `- ${stamp} UTC, ${agent}: ${opts.message.replace(/\s+/g, ' ').trim()}`,
    );
    writePlan(plan);
    console.log(`Progress logged in ${plan.rel}`);
  },

  async handoff() {
    const plan = onePlan();
    const agent = opts.agent || process.env.AI_CLIENT || 'Unknown';
    const done = opts.done || opts.message || '';
    const next = opts.next || '';
    const open = opts.open || opts.questions || 'none';

    if (!done && !next) {
      fail(
        'usage: node scripts/ticket.mjs handoff --agent <agent> --done "<completed>" --next "<next step>" [--open "<questions>"]',
      );
    }

    const branch =
      git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true }) ||
      'detached';
    const statusShort = git(['status', '--short'], { allowFail: true }) || '';
    const dirtyCount = statusShort.split('\n').filter(Boolean).length;

    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const logLine = `- ${stamp} UTC, ${agent} (handoff): Done: ${done || 'in-flight'}; Next: ${next || 'continue'}; Open: ${open}; Tree: ${dirtyCount ? `${dirtyCount} dirty file(s)` : 'clean'}`;

    plan.body = appendToSection(plan.body, 'Progress log', logLine);
    writePlan(plan);

    console.log(`\n=== Session Handoff Stamped ===`);
    console.log(`Agent: ${agent} | Branch: ${branch}`);
    console.log(`Done:  ${done || '(in-flight)'}`);
    console.log(`Next:  ${next || '(see plan)'}`);
    console.log(`Open:  ${open}`);
    console.log(
      `Tree:  ${dirtyCount ? `${dirtyCount} uncommitted file(s)` : 'clean'}`,
    );
    console.log(`Logged in: ${plan.rel}\n`);

    if (opts.commit) {
      const statusOut = git(['status', '--porcelain'], { allowFail: true });
      if (statusOut) {
        git(['add', '-u'], { allowFail: true });
        git(['add', plan.rel], { allowFail: true });
        const msg = `chore(handoff): ${(done || 'pause session').slice(0, 54)}`;
        const commitOut = git(['commit', '-m', msg], { allowFail: true });
        if (commitOut !== null) {
          console.log(`Committed local handoff: ${msg}`);
        }
      }
    }
  },

  async resume() {
    const plan = onePlan();
    const branch =
      git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true }) ||
      'detached';
    const statusShort = git(['status', '--short'], { allowFail: true }) || '';
    const clean = !statusShort.trim();

    const progressSection = section(plan.body, 'Progress log') || '';
    const progressLines = progressSection
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('<!--') && !l.endsWith('-->'));
    const lastHandoff =
      progressLines
        .slice()
        .reverse()
        .find((l) => l.includes('(handoff):')) ||
      progressLines[progressLines.length - 1] ||
      '(none)';

    const stepsSection = section(plan.body, 'Steps') || '';
    const openSteps = stepsSection
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('- [ ]'));
    const nextStep = openSteps[0]
      ? openSteps[0].slice(6)
      : '(all steps ticked)';

    const criteriaSection = section(plan.body, 'Acceptance criteria') || '';
    const openCriteria = criteriaSection
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('- [ ]'));

    const baselineLine = runBootBaselineCheck();
    const executionContext = makeExecutionContext({ plan, phase: 'implement' });
    if (opts.json) {
      console.log(JSON.stringify({
        plan: plan.rel,
        branch,
        clean,
        lastHandoff,
        nextAction: nextStep,
        openCriteria: openCriteria.length,
        executionContext,
      }, null, 2));
      return;
    }
    console.log(`\n=== Resuming Session ===`);
    console.log(`Plan:         ${plan.rel} (${localPlanStatus(plan) || 'unknown'})`);
    console.log(`Branch:       ${branch} (${clean ? 'clean' : 'dirty'})`);
    console.log(`Context:      ${formatExecutionContextLine(executionContext)}`);
    if (plan.meta.version) {
      console.log(
        `Version:      ${plan.meta.version}${plan.meta.impact ? ` (${plan.meta.impact})` : ''}`,
      );
    }
    if (baselineLine) {
      console.log(baselineLine);
    }
    if (statusShort) {
      console.log(
        `Dirty files:\n${statusShort
          .split('\n')
          .map((l) => `  ${l}`)
          .join('\n')}`,
      );
    }
    const modelCheckLine = codexModelCheckDueHint();
    if (modelCheckLine) console.log(modelCheckLine);
    console.log(`Last Handoff: ${lastHandoff}`);
    console.log(`Next Action:  ${nextStep}`);
    console.log(`Criteria:     ${openCriteria.length} remaining open`);
    const tiers = getVerifyTiers();
    const tierEntries = Object.entries(tiers);
    if (tierEntries.length > 1) {
      console.log(
        `Verify with:  ${tierEntries.map(([t, c]) => `${t}: "${c}"`).join(' | ')}`,
      );
    } else if (tierEntries.length === 1) {
      console.log(`Verify with:  ${tierEntries[0][1]}`);
    }
    console.log(`========================\n`);
  },
  });
  return commands;
}
