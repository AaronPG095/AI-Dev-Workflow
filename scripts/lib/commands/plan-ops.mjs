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

export function createPlanOps(deps, commands = {}) {
  const {
    ctx, isRequireReviewProvenance,
    process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = deps;
  const roleToPhase = (role) => ({ planner: 'plan', builder: 'implement', fixer: 'implement', reviewer: 'review' }[role] || 'idle');
  const activePlanIdSafe = () => {
    try {
      const active = allPlans(repoRoot).filter((p) => p.meta.status === 'in-progress');
      return active.length === 1 ? basename(active[0].rel, '.plan.md') : null;
    } catch {
      return null;
    }
  };
  const makeExecutionContext = ({ plan = null, phase = 'idle', privacy } = {}) => buildExecutionContext({
    repoRoot,
    planId: plan?.rel ? basename(plan.rel, '.plan.md') : activePlanIdSafe(),
    phase,
    privacy: privacy || opts.privacy || 'local',
    sessionId: process.env.ADW_SESSION_ID || process.env.CODEX_THREAD_ID,
  });
  const formatExecutionContextLine = (ec) =>
    `${ec.schema_version} (plan=${ec.plan_id || 'none'}, phase=${ec.phase}, rev=${ec.revision}, privacy=${ec.privacy})`;
  Object.assign(commands, {
  async init() { return initCommand(ctx); },
  async 'model-check'() {
    if (!opts.complete) fail('usage: node scripts/ticket.mjs model-check --complete');
    const target = modelCheckStatePath();
    const staged = `${target}.${randomUUID()}.tmp`;
    try {
      writeFileSync(staged, `${new Date().toISOString()}\n`, { flag: 'wx' });
      renameSync(staged, target);
      console.log('Recorded completed model check.');
    } catch (error) {
      console.warn(`Could not save the model check date (${error.code || 'unknown error'}).`);
    } finally {
      try { rmSync(staged, { force: true }); } catch {}
    }
  },

  async improve() {
    console.log('Recursive Improve orientation:');
    await takeover(ctx);
    const roadmapPath = join(repoRoot, 'docs/ROADMAP.md');
    const statusCommand = existsSync(roadmapPath) ? commands.roadmap : commands.ready;
    if (statusCommand === commands.roadmap) {
      opts.files = ['status'];
      await statusCommand();
    } else {
      await statusCommand();
    }
    console.log('Run the recursive-improve skill at slice, phase, milestone, or initiative scope.');
  },
  async route() {
    if (opts.task) {
      const privacy = opts.privacy || 'non_sensitive';
      const executionContext = makeExecutionContext({ phase: 'idle', privacy });
      const localAvailable = !(opts.localUnavailable || process.env.ADW_LOCAL_UNAVAILABLE === '1');
      const privacyCheck = assertLocalPrivacy(executionContext, { localAvailable });
      if (!privacyCheck.ok) {
        const blocked = {
          tier: 'blocked',
          reason: privacyCheck.reason,
          allowCloudFallback: false,
          executionContext,
        };
        if (opts.json) {
          console.log(JSON.stringify(blocked, null, 2));
        } else {
          console.log('Offload tier: blocked (local-unavailable; cloud fallback forbidden)');
        }
        process.exitCode = 1;
        return;
      }
      const decision = resolveOffloadTier({
        task: opts.task,
        privacy,
        complexity: opts.complexity || 'low',
      });
      const payload = { ...decision, executionContext };
      if (opts.contextQuery !== undefined) {
        let maxTokens;
        if (opts.maxTokens !== undefined) {
          if (!/^\d+$/.test(String(opts.maxTokens).trim())) {
            fail('route --max-tokens must be a non-negative integer');
          }
          maxTokens = Number(opts.maxTokens);
        }
        payload.contextRequest = buildBoundedContextRequest({
          context: executionContext,
          query: opts.contextQuery,
          ...(maxTokens !== undefined ? { maxTokens } : {}),
        });
      }
      if (opts.routerPrompt !== undefined) {
        payload.routerRequest = buildRouterRequest({
          context: executionContext,
          task: opts.task,
          prompt: opts.routerPrompt,
          localAvailable,
        });
      }
      if (opts.json) {
        console.log(JSON.stringify(payload, null, 2));
      } else {
        console.log(`Offload tier: ${decision.tier} (${decision.reason})`);
      }
      return;
    }
    const routeValueFlags = ['--client', '--role', '--file', '--task-name', '--reason'];
    for (const flag of routeValueFlags) {
      const positions = rest.flatMap((arg, index) => arg === flag ? [index] : []);
      if (positions.length > 1) fail(`route accepts ${flag} only once`);
      if (positions.length) {
        const value = rest[positions[0] + 1];
        if (value === undefined || value.startsWith('--')) {
          fail(`route ${flag} requires a value`);
        }
      }
    }
    const routeBooleanFlags = ['--escalate'];
    for (const flag of routeBooleanFlags) {
      if (rest.filter((arg) => arg === flag).length > 1) {
        fail(`route accepts ${flag} only once`);
      }
    }
    const codexDispatch = rest.includes('--file');
    if (!codexDispatch && opts.taskName !== undefined) {
      fail('route --task-name requires --file');
    }
    const role = (opts.role || '').trim().toLowerCase();
    if (!AGENTIC_ROLES.includes(role)) {
      fail(`route requires --role [${AGENTIC_ROLES.join('|')}]`);
    }
    const profile = resolveModelProfile();
    if (codexDispatch && (opts.client || '').trim().toLowerCase() !== 'codex') {
      fail('route --file is only supported with --client codex');
    }
    if (codexDispatch && (opts.files.length || !opts.file?.trim())) {
      fail('route --file requires one file path and no positional arguments');
    }
    if (codexDispatch && !/^[a-z0-9_]+$/.test(opts.taskName || '')) {
      fail('route --file requires --task-name using only lowercase letters, digits, and underscores');
    }
    if (!codexDispatch && (opts.reason !== undefined || opts.escalate)) {
      fail('route --reason and --escalate require --file');
    }
    const reason = typeof opts.reason === 'string' ? opts.reason.trim() : '';
    if (opts.escalate && !reason) fail('route --escalate requires --reason');
    const executionRole = role === 'builder' || role === 'fixer';
    const escalated = Boolean(opts.escalate);
    if (escalated && !profile?.escalation?.model) {
      fail(`route has no escalation model configured for role "${role}"`);
    }
    const model = escalated
      ? profile?.escalation?.model
      : resolveRoleModel(role);
    const reasoning = escalated
      ? profile?.escalation?.reasoning
      : profile?.reasoning?.[role];
    if (!model) fail(`no model configured for role "${role}"`);
    const result = {
      client: (opts.client || 'default').trim().toLowerCase(),
      role,
      model,
      ...(reasoning ? { reasoning } : {}),
      ...(executionRole && profile?.complexExecution ? { complexExecution: profile.complexExecution } : {}),
      ...(profile?.escalation ? { escalation: profile.escalation } : {}),
      ...(profile?.optIn ? { optIn: profile.optIn } : {}),
      ...(profile?.offload ? { offload: profile.offload } : {}),
      executionContext: makeExecutionContext({ phase: roleToPhase(role), privacy: opts.privacy || 'local' }),
    };
    if (result.client === 'codex') result.cliModelFlag = '-m ' + model;
    if (opts.text) {
      if (result.client !== 'codex' || codexDispatch || opts.json) {
        fail('route --text requires --client codex without --file or --json');
      }
      console.log(result.cliModelFlag);
      return;
    }
    if (codexDispatch) {
      let handoff;
      try {
        const filePath = resolve(repoRoot, opts.file);
        const fileStat = statSync(filePath);
        if (!fileStat.isFile()) fail('route --file must refer to a regular file');
        if (fileStat.size > 65_536) {
          fail('route --file exceeds the 65536-byte hard read limit');
        }
        handoff = readFileSync(filePath);
      } catch (error) {
        if (error?.code === 'ERR_SCRIPT_FAILURE') throw error;
        fail(`route could not read --file (${error.code || 'read error'})`);
      }
      if (!isUtf8(handoff)) fail('route --file must contain valid UTF-8');
      const message = handoff.toString('utf8');
      const handoffBytes = handoff.byteLength;
      if (handoffBytes > 4000 && !reason) {
        fail(`route handoff is ${handoffBytes} UTF-8 bytes; the default limit is 4000 (supply --reason to record an exception)`);
      }
      result.nativeSpawnArgs = {
        task_name: opts.taskName,
        message,
        fork_turns: 'none',
        model,
        ...(reasoning ? { reasoning_effort: reasoning } : {}),
      };
      result.receipt = {
        requested: { role, taskName: opts.taskName, model, ...(reasoning ? { reasoning } : {}) },
        escalated,
        exceptionReason: reason || null,
        handoffUtf8Bytes: handoffBytes,
        observed: {
          workerId: 'unverified',
          model: 'unverified',
          reasoning: 'unverified',
          firstInput: { tokens: 'unverified', source: 'unverified' },
        },
      };
    }
    console.log(JSON.stringify(result, null, 2));
  },

  async open() {
    const targets = [];
    const curBranch = git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true }) || '';
    const plan = opts.files.length ? onePlan() : resolveRepoActivePlan(repoRoot, curBranch, config);
    if (plan) targets.push(plan.path || plan.full);
    const rmRel = (config.versioning?.roadmapPath || 'docs/ROADMAP.md').replace(/\\/g, '/');
    const rmFull = join(repoRoot, rmRel);
    if (existsSync(rmFull)) targets.push(rmFull);
    if (!targets.length) {
      console.log('No active plan or docs/ROADMAP.md found to open.');
      return;
    }
    const opened = openInEditor(targets, { force: true });
    console.log(
      opened
        ? `Opened in editor (${opened}): ${targets.map((p) => relative(repoRoot, p).replace(/\\/g, '/')).join(', ')}`
        : `Editor auto-open skipped (CI/ADW_NO_OPEN=1/no editor CLI): ${targets.map((p) => relative(repoRoot, p).replace(/\\/g, '/')).join(', ')}`,
    );
  },

  async new() {
    const rawTopic = opts.files[0] || opts.topic || '';
    if (!rawTopic)
      fail(
        'usage: node scripts/ticket.mjs new "<Topic>" [--type Feature|Bug|Refactor|Spike|Process|Docs] [--priority <p>] [--state <s>] [--due <YYYY-MM-DD>] [--branch]',
      );
    const type = opts.type || 'Feature';
    const isBug = type.toLowerCase() === 'bug';
    const isSpike = type.toLowerCase() === 'spike';
    const isRefactor = type.toLowerCase() === 'refactor';
    const topic = rawTopic.replace(/^["']|["']$/g, '').trim();
    const kebabTopic = topic
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const month = today().slice(0, 7);
    const filename = `${config.prefix}-Plan-${kebabTopic}-${month}.plan.md`;
    const relPath = join(config.plansDir, filename).replace(/\\/g, '/');
    const fullPath = join(repoRoot, relPath);

    if (existsSync(fullPath)) fail(`plan already exists: ${relPath}`);

    const priority = opts.priority || '';
    const state = opts.state || '';
    const due = opts.due || '';
    const appetite = (opts.appetite || (isSpike ? 'S' : '')).trim().toUpperCase();
    if (appetite && !['S', 'M', 'L'].includes(appetite)) {
      fail(`--appetite must be S, M, or L (got "${opts.appetite}")`);
    }
    const timebox = (
      opts.timebox !== undefined ? String(opts.timebox) : isSpike ? '2h' : ''
    )
      .replace(/^["']|["']$/g, '')
      .trim();
    const verCfg = config.versioning || {};
    const version =
      opts.version !== undefined
        ? String(opts.version).replace(/^["']|["']$/g, '').trim()
        : verCfg.enabled && verCfg.activeTrain
          ? String(verCfg.activeTrain).trim()
          : '';
    let impact =
      opts.impact !== undefined
        ? String(opts.impact).replace(/^["']|["']$/g, '').trim().toLowerCase()
        : '';
    if (impact && !IMPACTS.includes(impact)) {
      fail(`--impact must be one of ${IMPACTS.join(', ')} (got "${opts.impact}")`);
    }
    if (!impact && version) {
      if (['none', 'internal'].includes(version.toLowerCase())) {
        impact = 'none';
      } else {
        const tLower = type.toLowerCase();
        if (tLower === 'feature') impact = 'minor';
        else if (tLower === 'bug' || tLower === 'debug') impact = 'patch';
        else impact = 'none';
      }
    }

    const summary = (opts.summary || '').replace(/^["']|["']$/g, '').trim();
    const contextText = (opts.context || '').replace(/^["']|["']$/g, '').trim();
    let blueprintRel = '';
    if (opts.blueprint !== undefined) {
      const rawBp = String(opts.blueprint || '').replace(/^["']|["']$/g, '').trim();
      if (!rawBp) fail('--blueprint requires a file path');
      const bpFull = resolve(repoRoot, rawBp);
      if (!existsSync(bpFull)) fail(`blueprint not found: ${rawBp}`);
      blueprintRel = relative(repoRoot, bpFull).replace(/\\/g, '/');
    }
    const dependsOn = (opts.dependsOn || '').replace(/^["']|["']$/g, '').trim();
    const rawCriteria = (opts.criteria || '')
      .replace(/^["']|["']$/g, '')
      .trim();
    const rawSteps = (opts.steps || '').replace(/^["']|["']$/g, '').trim();

    const criteriaList = rawCriteria
      ? rawCriteria
          .split(/[|\n]/)
          .map((c) => c.trim())
          .filter(Boolean)
          .map((c) => `- [ ] ${c}`)
          .join('\n')
      : isSpike
        ? '- [ ] AC1: Documented answer and go/no-go recommendation recorded in Findings & Recommendation'
        : '- [ ] AC1: <Observable outcome>';

    const stepsList = rawSteps
      ? rawSteps
          .split(/[|\n]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => `- [ ] ${s}`)
          .join('\n')
      : isSpike
        ? [
            `- [ ] Run time-boxed prototype or experiment within ${timebox || '2h'} budget (AC1)`,
            '- [ ] Record findings, trade-offs, and recommendation in "## Findings & Recommendation" (AC1)',
          ].join('\n')
        : isRefactor
          ? '- [ ] Lock existing behaviour with characterization tests before structural changes (AC1)'
          : '- [ ] <Step> (AC1)';

    const templatePath = join(repoRoot, config.plansDir, '_template.plan.md');
    let template = existsSync(templatePath)
      ? readFileSync(templatePath, 'utf8')
      : '';

    let content;
    if (template) {
      content = template
        .replace(/^title:.*$/m, `title: Plan - ${type}: ${topic}`)
        .replace(/^priority:.*$/m, `priority: ${priority}`)
        .replace(/^state:.*$/m, `state: ${state}`)
        .replace(/^due:.*$/m, `due: ${due}`)
        .replace(/^appetite:.*$/m, `appetite: ${appetite}`)
        .replace(/^version:.*$/m, `version: ${version}`)
        .replace(/^impact:.*$/m, `impact: ${impact}`)
        .replace(/^# <Title>.*$/m, `# ${topic}`)
        .replace(/<!--[\s\S]*?-->\n*/m, '');
      if (version && !/^version:/m.test(content)) {
        content = content.replace(/^---\n/, `---\nversion: ${version}\n`);
      }
      if (impact && !/^impact:/m.test(content)) {
        content = content.replace(/^---\n/, `---\nimpact: ${impact}\n`);
      }
      if (blueprintRel) {
        content = content.replace(
          /\n---\n/,
          `\nblueprint: ${blueprintRel}\n---\n`,
        );
      }
      if (/^dependsOn:/m.test(content)) {
        content = content.replace(/^dependsOn:.*$/m, `dependsOn: ${dependsOn}`);
      } else if (dependsOn) {
        content = content.replace(
          /\n---\n/,
          `\ndependsOn: ${dependsOn}\n---\n`,
        );
      }
      if (summary) {
        content = content.replace(
          /<2-3 sentences: what changes and why\.>/,
          summary,
        );
      }
      if (contextText) {
        content = content.replace(
          /<Compacted research:[^>]*>/,
          contextText,
        );
      } else if (blueprintRel) {
        content = content.replace(
          /<Compacted research:[^>]*>/,
          `See architecture blueprint: \`${blueprintRel}\``,
        );
      }
      if (rawCriteria || isSpike) {
        content = content.replace(
          /- \[ \] (?:AC1: )?<[^>]+>/,
          criteriaList,
        );
      }
      if (rawSteps || isRefactor || isSpike) {
        content = content.replace(
          /- \[ \] <Step>(?: \(AC1\))?/,
          stepsList,
        );
      }
      if (timebox) {
        if (/^appetite:/m.test(content)) {
          content = content.replace(
            /^(appetite:.*$)/m,
            `$1\ntimebox: ${timebox}`,
          );
        } else {
          content = content.replace(/\n---\n/, `\ntimebox: ${timebox}\n---\n`);
        }
      }
      if (isSpike) {
        content = content.replace(
          /## Acceptance criteria/,
          '## Hypothesis\n\n<Hypothesis: What question or unknown are we answering, and what would prove or disprove it?>\n\n## Acceptance criteria',
        );
        content = content.replace(
          /## Risks/,
          '## Findings & Recommendation\n\n<Time-boxed findings, decision (go / no-go / ADR), and follow-up links.>\n\n## Risks',
        );
      }
    } else {
      content = [
        '---',
        `title: Plan - ${type}: ${topic}`,
        'ticket:',
        'status: draft',
        `priority: ${priority}`,
        `state: ${state}`,
        `due: ${due}`,
        `appetite: ${appetite}`,
        ...(timebox ? [`timebox: ${timebox}`] : []),
        `version: ${version}`,
        `impact: ${impact}`,
        ...(blueprintRel ? [`blueprint: ${blueprintRel}`] : []),
        ...(dependsOn ? [`dependsOn: ${dependsOn}`] : []),
        '---',
        `# ${topic}`,
        '',
        '## Summary',
        '',
        summary || '<2-3 sentences: what changes and why.>',
        '',
        '## Context',
        '',
        contextText ||
          (blueprintRel
            ? `See architecture blueprint: \`${blueprintRel}\``
            : '<Compacted research: relevant files with path:line, current behaviour, constraints, and alternatives considered & rejected.>'),
        '',
        '## Open questions',
        '',
        '<Unresolved assumptions or `- [ ] Question?` items to resolve before `start`; write `None` when clear.>',
        ...(isSpike
          ? [
              '',
              '## Hypothesis',
              '',
              '<Hypothesis: What question or unknown are we answering, and what would prove or disprove it?>',
            ]
          : []),
        '',
        '## Acceptance criteria',
        '',
        criteriaList,
        '',
        '## Steps',
        '',
        stepsList,
        ...(isSpike
          ? [
              '',
              '## Findings & Recommendation',
              '',
              '<Time-boxed findings, decision (go / no-go / ADR), and follow-up links.>',
            ]
          : []),
        '',
        '## Risks',
        '',
        '<Pre-mortem: Assume this shipped and broke in production a week later — what failed, and what test/guardrail mitigates it?>',
        '',
        '## Out of scope',
        '',
        '<What this plan deliberately does not do.>',
        '',
        '## Notes',
        '',
        '<Discoveries and decisions during implementation.>',
        '',
        '## Progress log',
        '',
        '<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->',
      ].join('\n');
    }

    if (isBug) {
      const bugSections = [
        '## Reproduction (Red Command)',
        '',
        'Record the command and its failing result.',
        '',
        '## Root Cause',
        '',
        'Identify the cause and the conditions that trigger it.',
        '',
        '## Regression Test',
        '',
        'Record the regression test and its passing result after the fix.',
      ].join('\n');
      content = /^## Acceptance criteria\s*$/m.test(content)
        ? content.replace(/^## Acceptance criteria/m, `${bugSections}\n\n## Acceptance criteria`)
        : `${content.trimEnd()}\n\n${bugSections}\n`;
    }

    if (opts.create || opts.start) {
      content = content
        .replace(/<Compacted research:[^>]*>/g, 'None noted.')
        .replace(/<Unresolved assumptions[^>]*>/g, 'None')
        .replace(/<Hypothesis:[^>]*>/g, 'None noted.')
        .replace(/<Time-boxed findings[^>]*>/g, 'None noted.')
        .replace(/<Pre-mortem:[^>]*>/g, 'None noted.')
        .replace(/<What this plan deliberately[^>]*>/g, 'None noted.');
    }

    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, `${content.trimEnd()}\n`, 'utf8');
    console.log(`Created plan: ${relPath}`);

    if (opts.branch || opts.start) {
      const agent = (
        opts.agent ||
        process.env.AI_CLIENT ||
        'feat'
      ).toLowerCase();
      const branchName = `${agent}/${kebabTopic.toLowerCase()}`;
      try {
        git(['checkout', '-b', branchName]);
        console.log(`Checked out branch: ${branchName}`);
      } catch (err) {
        console.warn(`Could not checkout branch ${branchName}: ${err.message}`);
      }
    }

    if (opts.create || opts.start) {
      opts.files = [relPath];
      await commands.create();
    }
    if (opts.start) {
      opts.files = [relPath];
      await commands.start();
    }
  },

  async takeover() { return takeover(ctx); },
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

  async step() {
    const planArg = opts.files.find((f) => f.endsWith('.plan.md'));
    const plan = planArg ? readPlan(planArg) : resolveActivePlan();
    const role = (opts.role || '').trim().toLowerCase();
    if (role && !AGENTIC_ROLES.includes(role)) {
      fail(`unknown --role "${opts.role}". Allowed roles: ${AGENTIC_ROLES.join(', ')}`);
    }
    const activeRole = role || 'builder';
    const targetModel = resolveRoleModel(activeRole);
    const ctx = resolveStepContext(plan);
    const {
      branch,
      openCriteria,
      openSteps,
      nextItem,
      maxRetries,
      currentRetries,
      verifyCmd,
      verifyTier,
    } = ctx;

    if (opts.json) {
      const data = {
        plan: plan.rel,
        title: plan.meta.title || plan.rel,
        branch: plan.meta.branch || branch,
        ticket: plan.meta.ticket || null,
        role: activeRole,
        ...(targetModel ? { model: targetModel } : {}),
        ...(plan.meta.blueprint ? { blueprint: plan.meta.blueprint } : {}),
        nextStep: nextItem
          ? {
              index: nextItem.openIndex,
              text: nextItem.text,
              section: nextItem.section,
            }
          : null,
        remainingSteps: openSteps.length,
        remainingCriteria: openCriteria.length,
        openCriteria: openCriteria.map((c) => ({
          index: c.openIndex,
          text: c.text,
        })),
        verify: {
          tier: verifyTier,
          cmd: verifyCmd,
        },
        retryCount: currentRetries,
        maxRetries,
      };
      console.log(JSON.stringify(data, null, 2));
      return;
    }

    if (!role && !nextItem) {
      console.log(`All criteria and steps in ${plan.rel} are completed!`);
      console.log(
        `Next: run \`node scripts/ticket.mjs pack --test\` or \`node scripts/ticket.mjs step --role reviewer\``,
      );
      return;
    }

    console.log(buildStepBrief(plan, ctx, { role }));
  },

  async checkpoint() {
    const planArg = opts.files.find((f) => f.endsWith('.plan.md'));
    const plan = planArg ? readPlan(planArg) : resolveActivePlan();
    const ctx = resolveStepContext(plan);
    if (!ctx.openItems.length) {
      fail(`all checkboxes in ${plan.rel} are already completed or deferred.`);
    }

    const defaultTargetItem =
      ctx.openSteps[0] || ctx.openCriteria[0] || ctx.openItems[0];
    const rawTarget =
      opts.files.find((f) => !f.endsWith('.plan.md')) ||
      opts.target ||
      (defaultTargetItem ? String(defaultTargetItem.openIndex) : '');

    if (!rawTarget) {
      fail(
        'usage: node scripts/ticket.mjs checkpoint [<plan>] [<index|substring>] [--verified "<evidence>"] [--commit] [--tier <name>]',
      );
    }

    let match = null;
    if (/^\d+$/.test(rawTarget.trim())) {
      const idx = parseInt(rawTarget.trim(), 10);
      match = ctx.openItems.find((it) => it.openIndex === idx);
      if (!match) {
        fail(
          `open item [${idx}] not found in ${plan.rel} (available open items: 1..${ctx.openItems.length})`,
        );
      }
    } else {
      const query = rawTarget.toLowerCase();
      match = ctx.openItems.find((it) => it.text.toLowerCase().includes(query));
      if (!match) {
        fail(`no open checkbox found matching "${rawTarget}" in ${plan.rel}`);
      }
    }

    executeCheckpoint(plan, match, {
      resolvedVerify: ctx.resolvedVerify,
      requestedTier: ctx.requestedTier,
      maxRetries: ctx.maxRetries,
      commit: Boolean(opts.commit),
      message: opts.message || opts.m || '',
      force: Boolean(opts.force),
      dryRun: Boolean(opts.dryRun),
      verified: opts.verified || opts.v || '',
      noVerify: Boolean(opts.noVerify),
      captureOutput: false,
      exitOnFail: true,
    });
  },

  async run() {
    const planArg = opts.files.find((f) => f.endsWith('.plan.md'));
    let plan = planArg ? readPlan(planArg) : resolveActivePlan();
    const runnerCmd = opts.cmd || config.agentic?.runnerCmd || '';
    const reviewCmd = opts.reviewCmd || runnerCmd;
    const maxSteps =
      opts.maxSteps !== undefined ? Number(opts.maxSteps) : 50;
    if (!Number.isSafeInteger(maxSteps) || maxSteps < 1) {
      fail('run --max-steps must be a positive integer');
    }

    const initialCtx = resolveStepContext(plan);
    if (!Number.isSafeInteger(initialCtx.maxRetries) || initialCtx.maxRetries < 1) {
      fail('checkpoint retry limit must be a positive integer');
    }
    if (!initialCtx.resolvedVerify) {
      fail(`run requires verification for tier "${initialCtx.requestedTier}"`);
    }
    if (!runnerCmd && !opts.dryRun) {
      fail(
        'run requires --cmd "<runner>" or agentic.runnerCmd in scripts/ticket.config.json (see .agents/skills/agentic-workflow/references/level-a.md for runner examples, or run interactively with the recursive-improve / dev-workflow loop).',
      );
    }

    if (opts.dryRun) {
      const modelsSummary = formatAgenticModelsSummary();
      console.log(`=== Dry-Run Agentic Supervisor ===`);
      console.log(`Plan:        ${plan.rel}`);
      console.log(`Runner:      ${runnerCmd || '(none — pass --cmd)'}`);
      if (modelsSummary) {
        console.log(`Models:      ${modelsSummary}`);
      }
      console.log(`Verify:      ${initialCtx.verifyCmd} (${initialCtx.verifyTier})`);
      console.log(`Retries:     ${initialCtx.currentRetries}/${initialCtx.maxRetries}`);
      console.log(`Max steps:   ${maxSteps}`);
      console.log(`Review pass: ${opts.noReview ? 'disabled' : (reviewCmd ? 'enabled' : 'skipped (no runner)')}`);
      if (initialCtx.nextItem) {
        console.log(`Next target: [${initialCtx.nextItem.openIndex}] ${initialCtx.nextItem.text}`);
        console.log('\n--- Prompt Preview ---');
        console.log(buildStepBrief(plan, initialCtx, { role: 'builder' }));
      } else {
        console.log('All steps and criteria are already completed.');
      }
      return;
    }

    let failureContext = '';
    let retryTarget;
    let completed = 0;
    for (let iter = 1; iter <= maxSteps; iter++) {
      plan = readPlan(plan.full);
      const ctx = resolveStepContext(plan);
      const target = retryTarget ? findRunnerTarget(ctx.openItems, retryTarget) : ctx.nextItem;
      if (retryTarget && !target) fail(`target step is no longer available to retry: ${retryTarget.text}`);
      if (!ctx.nextItem) break;
      if (ctx.currentRetries >= ctx.maxRetries) {
        fail(
          `CIRCUIT BREAKER TRIPPED (${ctx.currentRetries}/${ctx.maxRetries} failed verification attempts on \`${ctx.resolvedVerify.cmd}\`). Record a handoff before continuing.`,
        );
      }

      console.log(
        `\n=== Supervisor Step ${iter} (target [${target.openIndex}]: ${target.text}) ===`,
      );
      const brief = buildStepBrief(plan, { ...ctx, nextItem: target }, {
        role: 'builder',
        failureContext,
      });
      const execRes = runExternalPrompt(runnerCmd, brief, {
        planRel: plan.rel,
        stepId: target.openIndex,
        role: 'builder',
      });
      if (execRes.error) {
        fail(`runner failed to execute: ${execRes.error.message}`);
      }

      const planAfter = readPlan(plan.full);
      const resolvedItem = findRunnerTarget(findCheckboxes(planAfter.body).items, target);
      if (!resolvedItem) fail(`runner changed, removed, or duplicated the target step: ${target.text}`);
      const restoreTarget = (currentPlan) => {
        const { lines, items } = findCheckboxes(currentPlan.body);
        const item = findRunnerTarget(items, resolvedItem);
        if (!item) fail(`could not reopen the target step after the plan changed: ${target.text}`);
        lines[item.lineIndex] = `${item.prefix} ${item.delim}${target.text}`;
        currentPlan.body = lines.join('\n');
        retryTarget = item;
      };

      if (execRes.status !== 0) {
        const nextRetry = ctx.currentRetries + 1;
        restoreTarget(planAfter);
        planAfter.meta.retryCount = String(nextRetry);
        writePlan(planAfter);
        if (nextRetry >= ctx.maxRetries) {
          fail(
            `CIRCUIT BREAKER TRIPPED (${nextRetry}/${ctx.maxRetries} failed attempts; runner exited ${execRes.status}). Record a handoff before continuing.`,
          );
        }
        failureContext = `Runner command exited with code ${execRes.status}.`;
        continue;
      }

      if (resolvedItem.isChecked) {
        const beforeVerification = readFileSync(plan.full);
        const verifyRes = runVerifyCmd(ctx.resolvedVerify.cmd, {
          cwd: repoRoot,
          captureOutput: true,
        });
        if (!readFileSync(plan.full).equals(beforeVerification)) {
          const changedPlan = readPlan(plan.full);
          restoreTarget(changedPlan);
          writePlan(changedPlan);
          fail('supervisor verification changed the plan; the target was reopened. Inspect the changes before retrying.');
        }
        if (!verifyRes.ok) {
          const nextRetry = ctx.currentRetries + 1;
          restoreTarget(planAfter);
          planAfter.meta.retryCount = String(nextRetry);
          writePlan(planAfter);
          if (nextRetry >= ctx.maxRetries) {
            fail(
              `CIRCUIT BREAKER TRIPPED (${nextRetry}/${ctx.maxRetries} failed verification attempts on \`${ctx.resolvedVerify.cmd}\`). Record a handoff before continuing.`,
            );
          }
          failureContext = tailLines(verifyRes.output, 15) || `Verification exited with status ${verifyRes.status}.`;
          continue;
        }
        let planModified = false;
        if (
          resolvedItem.section.toLowerCase() === 'acceptance criteria' &&
          !VERIFIED_RE.test(resolvedItem.text)
        ) {
          const parsedLines = planAfter.body.split('\n');
          parsedLines[resolvedItem.lineIndex] =
            `${resolvedItem.prefix}x${resolvedItem.delim}${resolvedItem.text} verified: verify ${ctx.resolvedVerify.tier} passed (exit code 0)`;
          planAfter.body = parsedLines.join('\n');
          planModified = true;
        }
        if (planAfter.meta.retryCount) {
          delete planAfter.meta.retryCount;
          planModified = true;
        }
        if (planModified) writePlan(planAfter);
        failureContext = '';
        retryTarget = undefined;
        completed++;
        continue;
      }

      const freshCtx = resolveStepContext(planAfter);
      if (resolvedItem.openIndex === null)
        fail(`runner deferred the target step without verification: ${target.text}`);

      const chk = executeCheckpoint(planAfter, resolvedItem, {
        resolvedVerify: freshCtx.resolvedVerify,
        requestedTier: freshCtx.requestedTier,
        maxRetries: freshCtx.maxRetries,
        commit: Boolean(opts.commit),
        message: opts.message || opts.m || '',
        force: Boolean(opts.force),
        captureOutput: true,
        exitOnFail: false,
      });
      if (!chk.passed) {
        if (!chk.retryable || chk.circuitBreaker) {
          const latest = readPlan(plan.full);
          const currentTarget = findRunnerTarget(findCheckboxes(latest.body).items, resolvedItem);
          if (currentTarget && currentTarget.openIndex === null) {
            restoreTarget(latest);
            writePlan(latest);
          }
          fail(chk.errorMessage);
        }
        retryTarget = resolvedItem;
        failureContext = tailLines(chk.verifyOutput, 15) || chk.errorMessage;
        continue;
      }
      failureContext = '';
      retryTarget = undefined;
      completed++;
    }

    plan = readPlan(plan.full);
    const finalCtx = resolveStepContext(plan);
    if (finalCtx.nextItem) {
      fail(
        `run reached max-steps limit (${maxSteps}) with remaining open items in ${plan.rel}`,
      );
    }

    if (!opts.noReview && reviewCmd) {
      const verdict = (plan.meta.reviewVerdict || '').toLowerCase();
      if (verdict !== 'pass') {
        console.log(`\n=== Supervisor Reviewer Pass (${plan.rel}) ===`);
        const reviewBrief = buildStepBrief(plan, finalCtx, {
          role: 'reviewer',
        });
        const revRes = runExternalPrompt(reviewCmd, reviewBrief, {
          planRel: plan.rel,
          stepId: 'review',
          role: 'reviewer',
        });
        if (revRes.error) {
          fail(`reviewer runner failed to execute: ${revRes.error.message}`);
        }
        if (revRes.status !== 0) {
          fail(`reviewer runner exited with code ${revRes.status}`);
        }
        plan = readPlan(plan.full);
        if ((plan.meta.reviewVerdict || '').toLowerCase() === 'block') {
          fail(
            `review returned verdict "block" on ${plan.rel}. Run 'node scripts/ticket.mjs step --role fixer' to resolve.`,
          );
        }
      }
    }

    console.log(
      `\nRun complete: ${plan.rel} finished (${completed} step attempt(s) succeeded).`,
    );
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
