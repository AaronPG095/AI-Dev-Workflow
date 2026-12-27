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

export function createReviewShip(deps, commands = {}) {
  const {
    ctx, isRequireReviewProvenance,
    process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = deps;
  Object.assign(commands, {
  async pack() {
    const plan = onePlan();
    const base = resolveDiffBase(repoRoot, plan);
    const maxFileLines = Number(
      opts['max-file-lines'] || (opts.compact ? 40 : config.packMaxFileLines || 120),
    );
    const maxLines = Number(
      opts['max-lines'] || (opts.compact ? 150 : config.packMaxLines || 400),
    );
    const ignorePatterns = [
      ...DEFAULT_PACK_IGNORE,
      ...(config.packIgnore || []),
    ];
    const checkIssues = problems(plan, {
      requireTicket: false,
      ignoreReview: true,
    });
    const deferred = deferredItems(plan.body);
    const statusShort = git(['status', '--short'], { allowFail: true });
    const untracked = git(['ls-files', '--others', '--exclude-standard'], {
      allowFail: true,
    });
    const diffStat = base
      ? git(['diff', '--stat', base], { allowFail: true })
      : '';
    const rawDiff = base
      ? git(
          [
            'diff',
            '--unified=3',
            base,
            '--',
            '.',
            `:(exclude)${config.plansDir}`,
          ],
          { allowFail: true },
        )
      : '';
    const filteredDiff = formatFilteredDiff(rawDiff, {
      maxFileLines,
      maxLines,
      ignorePatterns,
    });

    let testOutput = '';
    let testPassed = true;
    const requestedTier = opts.tier || 'test';
    const resolvedTest = resolveVerifyCommand(config, requestedTier);
    if (opts.test && resolvedTest) {
      try {
        const out = execSync(resolvedTest.cmd, {
          cwd: repoRoot,
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'pipe'],
          env: verifyExecEnv(),
        });
        const outLines = out.trim().split('\n').filter(Boolean);
        testOutput = outLines.slice(-5).join('\n');
      } catch (err) {
        testPassed = false;
        const out = (err.stdout || '') + (err.stderr || '');
        const outLines = out.trim().split('\n').filter(Boolean);
        testOutput = outLines.slice(-8).join('\n') || err.message;
      }
    }

    const hygieneRes = checkHygiene();
    const appetiteRes = checkAppetite(plan, base);
    const testIntegrity = analyzeTestIntegrity(base);
    const lintRes = lintPlan(plan);

    const lines = [
      `# Review Packet: ${plan.meta.title || plan.rel}`,
      `Plan: ${plan.rel} | Status: ${localPlanStatus(plan) || 'unknown'} | Branch: ${plan.meta.branch || git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true })}`,
      `Ticket: ${plan.meta.ticket || 'none'} | Reviewed: ${plan.meta.reviewedBy ? `${plan.meta.reviewedBy} (${plan.meta.reviewVerdict || 'unknown'})` : 'not yet'}${appetiteRes ? ` | Appetite: ${appetiteRes.appetite} (${appetiteRes.lines}/${appetiteRes.maxLines} lines, ${appetiteRes.files}/${appetiteRes.maxFiles} files${appetiteRes.exceeded ? ' — EXCEEDED' : ''})` : ''}${plan.meta.version ? ` | Version: ${plan.meta.version}${plan.meta.impact ? ` (${plan.meta.impact})` : ''}` : ''}`,
      ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
      ...(resolvedTest
        ? [
            `Verify command: \`${resolvedTest.cmd}\`${resolvedTest.tier !== 'test' ? ` (${resolvedTest.tier})` : ''}`,
          ]
        : []),
      '',
      ...(opts.test && resolvedTest
        ? [
            '## Test Verification',
            `Command: \`${resolvedTest.cmd}\`${resolvedTest.tier !== 'test' ? ` (${resolvedTest.tier})` : ''}`,
            `Result: ${testPassed ? 'PASS (exit code 0)' : 'FAIL'}`,
            '```',
            testOutput || '(no output)',
            '```',
            '',
          ]
        : []),
      '## Plan Summary',
      section(plan.body, 'Summary') || '(none)',
      '',
      '## Acceptance Criteria',
      section(plan.body, 'Acceptance criteria') || '(none)',
      ...(deferred.length ? ['', '## Deferred Items', ...deferred] : []),
      '',
      '## Hygiene & Plan Gate',
      checkIssues.length
        ? `Plan issues:\n- ${checkIssues.join('\n- ')}`
        : 'Plan checkboxes & evidence: OK',
      ...(lintRes.uncoveredAc.length
        ? [`Uncovered AC IDs: ${lintRes.uncoveredAc.join(', ')}`]
        : []),
      ...(hygieneRes.clean
        ? ['Hygiene check: clean']
        : ['Hygiene issues:', ...hygieneRes.issues.map((i) => `- ✗ ${i}`)]),
      ...(hygieneRes.warnings.length
        ? ['Hygiene warnings:', ...hygieneRes.warnings.map((w) => `- ⚠ ${w}`)]
        : []),
      statusShort
        ? `Working tree status:\n${statusShort}`
        : 'Working tree: clean',
      '',
      '## Test Integrity',
      ...(!testIntegrity.available
        ? ['(no baseline available)']
        : testIntegrity.warnings.length
          ? testIntegrity.warnings.map((w) => `- ⚠ ${w}`)
          : [
              `OK (+${testIntegrity.addedTestCases}/-${testIntegrity.removedTestCases} test cases, +${testIntegrity.addedAssertions}/-${testIntegrity.removedAssertions} assertions)`,
            ]),
      '',
      `## Diff Stat (base: ${base ? base.slice(0, 10) : 'none'})`,
      diffStat || '(no changes)',
      '',
      '## Code Diff (filtered)',
      ...(untracked ? ['Untracked files omitted from the diff:', untracked, ''] : []),
      filteredDiff,
    ];
    console.log(lines.join('\n'));
  },

  async review() {
    const plan = onePlan();

    if (opts.prompt) {
      const branch =
        plan.meta.branch ||
        git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true }) ||
        'main';
      const resolvedVerify =
        resolveVerifyCommand(config, 'full') ||
        resolveVerifyCommand(config, 'test');
      const verifyCmd = resolvedVerify
        ? resolvedVerify.cmd
        : config.verifyCommand || 'npm test';
      const criteria = section(plan.body, 'Acceptance criteria') || '(none)';
      const lessons = selectRelevantLessons(plan, { limit: 5 });
      const reviewerModel = resolveRoleModel('reviewer');

      const promptLines = [
        `# Single-Pass Review Request: ${plan.meta.title || plan.rel}`,
        `Plan: ${plan.rel} | Branch: ${branch}`,
        ...(reviewerModel ? [`Model: ${reviewerModel}`] : []),
        `Verify Command: \`${verifyCmd}\``,
        '',
        '## Review Protocol',
        `1. Start with the review packet and embedded test verification: \`node scripts/ticket.mjs pack "${plan.rel}" --test${resolvedVerify?.tier && resolvedVerify.tier !== 'test' ? ` --tier ${resolvedVerify.tier}` : ''}\`.`,
        '2. If the packet leaves a specific correctness concern unresolved, inspect only the relevant caller, test, symbol, or diff hunk read-only. Name the concern and cite the evidence.',
        '',
        '## Acceptance Criteria to Verify',
        criteria,
      ];
      if (lessons.length) {
        promptLines.push(
          '',
          '## Recent & Relevant Lessons',
          ...lessons.map((l) => l.raw),
        );
      }
      promptLines.push(
        '',
        '## Review Rubric',
        '1. Spec Fidelity: Does the implementation satisfy every acceptance criterion above?',
        '2. Test & Regressions: Does the verify command pass without test failures or regressions?',
        '3. Verification Honesty: Is every ticked criterion backed by genuine evidence?',
        '4. Code Quality & Standards: Does the change conform to repository standards with clean hygiene?',
        '',
        '## Verdict Stamp Instructions',
        'For pass or warn, a reviewer using the same client identity as the implementer must record an independent session or sub-agent with `--reviewer-id`. Reviewers using a different client identity omit it.',
        `Run: node scripts/ticket.mjs review "${plan.rel}" --agent <you> --reviewer-id <independent-session-id> [--model <model-id>] --verdict <pass|warn|block> --summary "<concise findings>"`,
        'Or dual-pass: --standards <pass|warn|block> --spec <pass|warn|block>',
      );

      console.log(promptLines.join('\n'));
      return;
    }

    let agent = opts.codex ? 'Codex' : (opts.agent || process.env.AI_CLIENT || '');
    if (!config.captureSources.includes(agent))
      fail(`--agent must be one of: ${config.captureSources.join(', ')}`);

    let verdict = (opts.verdict || '').toLowerCase();
    let dualPassMeta = '';

    if (opts.standards || opts.spec) {
      const standards = (opts.standards || 'pass').toLowerCase();
      const spec = (opts.spec || 'pass').toLowerCase();
      if (!VERDICTS.includes(standards))
        fail(`--standards must be one of: ${VERDICTS.join(', ')}`);
      if (!VERDICTS.includes(spec))
        fail(`--spec must be one of: ${VERDICTS.join(', ')}`);

      dualPassMeta = ` [standards: ${standards}, spec: ${spec}]`;
      if (standards === 'block' || spec === 'block') {
        verdict = 'block';
      } else if (standards === 'warn' || spec === 'warn') {
        verdict = 'warn';
      } else {
        verdict = 'pass';
      }
    }

    let summary = (
      opts.summary ||
      opts.message ||
      (dualPassMeta ? `Dual-pass review${dualPassMeta}` : '')
    )
      .replace(/\s+/g, ' ')
      .trim();
    const selfReviewReason = (opts.selfReview || '').replace(/\s+/g, ' ').trim();
    let reviewerId = (opts.reviewerId || opts.subagent || '').replace(/\s+/g, ' ').trim();
    let reviewModel = (opts.model || '').replace(/\s+/g, ' ').trim();
    const allowTestDropReason = (opts.allowTestDrop || '').replace(/\s+/g, ' ').trim();

    let preFp = null;
    if (opts.codex && !opts.prompt) {
      if (!opts.skipPrecheck) {
        const packRun = spawnSync(
          process.execPath,
          [join(workflowRoot, 'scripts', 'ticket.mjs'), 'pack', plan.rel, '--test'],
          { cwd: repoRoot, encoding: 'utf8' },
        );
        if (packRun.status !== 0) {
          fail(
            `pre-review gate failed (pack --test):\n${packRun.stderr || packRun.stdout || 'unknown error'}`,
          );
        }
        const syncScript = join(repoRoot, 'scripts', 'sync.mjs');
        if (existsSync(syncScript)) {
          const syncRun = spawnSync(
            process.execPath,
            [syncScript, '--check', '--bundle-only'],
            { cwd: repoRoot, encoding: 'utf8' },
          );
          if (syncRun.status !== 0) {
            fail(
              `pre-review gate failed (sync --check --bundle-only):\n${syncRun.stderr || syncRun.stdout || 'unknown error'}`,
            );
          }
        }
      }
      preFp = reviewFingerprint(plan);
      const prePlanText = readFileSync(plan.full, 'utf8');
      const base = resolveDiffBase(repoRoot, plan);
      const rawDiff = git(['diff', '--no-ext-diff', '--no-textconv', '--binary', base]);
      const diffText = rawDiff.trim() || '(no diff)';
      const criteria = section(plan.body, 'Acceptance criteria');
      const codexPrompt = [
        `Review plan ${plan.rel} against git diff ${base} (working tree).`,
        criteria ? `Acceptance criteria:\n${criteria}` : '',
        diffText ? `Diff (truncated to 24k chars):\n${diffText}` : 'No diff.',
        'Evaluate the diff and acceptance criteria statically (do not run tests that create temp files in the read-only sandbox; the caller runs the full test suite outside the sandbox). Reply concisely ending with:\nVERDICT: pass|warn|block\nSUMMARY: <1-2 sentences>',
      ].filter(Boolean).join('\n\n');
      let approval;
      if (opts.codexApproval) {
        try { approval = JSON.parse(opts.codexApproval); }
        catch { fail('--codex-approval must be a JSON approval record'); }
      }
      const dispatch = resolveCodexDispatch({
        role: 'reviewer', task: plan.rel, targetConfig: config, approval,
        requested: reviewModel ? { model: reviewModel, reasoning: approval?.reasoning } : undefined,
        adapter: 'codex-exec', revision: git(['rev-parse', 'HEAD'], { allowFail: true }),
      });
      if (reviewModel && reviewModel !== dispatch.model && !dispatch.exception) {
        fail('--model cannot override the canonical Codex reviewer model; provide a valid --codex-approval scoped to this task, role, model, and effort');
      }
      const modelToUse = dispatch.model;
      const reasoningToUse = dispatch.reasoning;
      const res = runCodexExecReview({
        repoRoot,
        prompt: codexPrompt,
        model: modelToUse,
        reasoning: reasoningToUse,
      });
      if (res.error || res.status !== 0) {
        fail(`codex exec review failed: ${res.error ? res.error.message : res.stderr || `exit ${res.status}`}`);
      }
      if (!res.sessionId || !res.verdict) {
        fail('codex exec review did not return a session id and VERDICT: pass|warn|block');
      }
      if (process.env.CODEX_THREAD_ID && res.sessionId.toLowerCase() === process.env.CODEX_THREAD_ID.toLowerCase()) {
        fail('self-review blocked: codex exec returned the current CODEX_THREAD_ID');
      }
      if (reviewFingerprint(plan) !== preFp || readFileSync(plan.full, 'utf8') !== prePlanText) {
        fail('working tree or plan changed during codex review; re-run review');
      }
      agent = 'Codex';
      verdict = res.verdict;
      summary = (res.summary || `Codex exec review (${verdict})`).replace(/\s+/g, ' ').trim();
      reviewerId = res.sessionId;
      reviewModel = modelToUse || '';
      plan.meta.reviewRole = dispatch.role;
      plan.meta.reviewAdapter = dispatch.adapter;
      plan.meta.reviewRevision = dispatch.revision;
      plan.meta.reviewRequestedModel = dispatch.requested.model;
      plan.meta.reviewRequestedReasoning = dispatch.requested.reasoning;
      plan.meta.reviewObservedModel = res.observed.model;
      plan.meta.reviewObservedReasoning = res.observed.reasoning;
      plan.meta.reviewObservedStatus = res.observed.status;
      plan.meta.reviewObservedSource = res.observed.source;
      if (dispatch.exception) plan.meta.reviewDispatchException = dispatch.exception;
      if (verdict !== 'pass' && res.stdout) {
        console.error(res.stdout.trim());
      }
    } else {
      if (!verdict) verdict = 'pass';
      if (!VERDICTS.includes(verdict))
        fail(`--verdict must be one of: ${VERDICTS.join(', ')}`);
      if (!summary)
        fail(
          'usage: node scripts/ticket.mjs review [<plan>] --agent <client> --verdict <pass|warn|block> --summary "<findings>"',
        );
      if ((opts.reviewerId !== undefined || opts.subagent !== undefined) && reviewerId.length < 4) {
        fail(
          '--reviewer-id must be at least 4 characters identifying the independent sub-agent or fresh session',
        );
      }
      if (reviewerId && isPlaceholderReviewerId(reviewerId) && !opts.force) {
        fail(
          `placeholder --reviewer-id "${reviewerId}" rejected; use a real session/subagent ID or run \`node scripts/ticket.mjs review ${plan.rel} --codex\``,
        );
      }
      if (
        reviewerId &&
        !opts.force &&
        ((process.env.CODEX_THREAD_ID && reviewerId.toLowerCase() === process.env.CODEX_THREAD_ID.toLowerCase()) ||
          (process.env.ADW_SESSION_ID && reviewerId.toLowerCase() === process.env.ADW_SESSION_ID.toLowerCase()))
      ) {
        fail('self-review blocked: --reviewer-id matches current session ID');
      }
      if (isRequireReviewProvenance(config) && verdict !== 'block' && !opts.force) {
        if (!reviewerId) {
          fail(
            `review provenance required: pass --reviewer-id <independent-session-id> or run \`node scripts/ticket.mjs review ${plan.rel} --codex\``,
          );
        }
        if (String(agent || '').toLowerCase() === 'codex') {
          const codexHome = process.env.CODEX_HOME || join(ctx.homedir(), '.codex');
          const found = findLocalCodexSession(reviewerId, codexHome, { planRel: plan.rel, verdict });
          if (!found.found) {
            fail(
              `no local Codex session found for --reviewer-id "${reviewerId}" under ${codexHome}/sessions; run \`node scripts/ticket.mjs review ${plan.rel} --codex\``,
            );
          }
        }
      }
    }
    if (selfReviewReason && !isAllowSelfReview(config) && !opts.force) {
      fail(
        `cannot stamp review verdict "${verdict}": --self-review is disabled unless allowSelfReview: true is configured. Spawn an independent reviewer sub-agent (--reviewer-id <id>) or use a second model.`,
      );
    }
    if (
      isRequireReview(config) &&
      verdict !== 'block' &&
      !opts.force &&
      plan.meta.agent &&
      plan.meta.agent.toLowerCase() === agent.toLowerCase() &&
      !reviewerId &&
      !(isAllowSelfReview(config) && selfReviewReason)
    ) {
      fail(
        isAllowSelfReview(config)
          ? `cannot stamp review verdict "${verdict}": self-review blocked (reviewedBy "${agent}" matches plan agent "${plan.meta.agent}"). Use an independent reviewer (--reviewer-id <id> or second model) or pass --self-review "<reason>".`
          : `cannot stamp review verdict "${verdict}": self-review blocked (reviewedBy "${agent}" matches plan agent "${plan.meta.agent}"). Independent sub-agent (--reviewer-id <id>) or second-model review is required.`,
      );
    }
    if (isRequireReview(config) && verdict !== 'block' && !isReviewAgent(plan.meta.agent))
      fail('required review needs a configured implementing agent in the plan');

    // Guardrail: if stamping "pass", verify criteria, test integrity & hygiene
    if (verdict === 'pass' && !opts.force) {
      const openCriteria = section(plan.body, 'Acceptance criteria')
        .split('\n')
        .filter((l) => /^\s*- \[ \]/.test(l) && !/\sdeferred:\s*\S/i.test(l));
      if (openCriteria.length > 0) {
        fail(
          `cannot stamp review verdict "pass": ${openCriteria.length} acceptance criteria remain unticked. Complete criteria first or pass --force.`,
        );
      }
      const unverified = section(plan.body, 'Acceptance criteria')
        .split('\n')
        .filter((l) => /^\s*- \[[xX]\]/.test(l) && !VERIFIED_RE.test(l));
      if (unverified.length > 0) {
        fail(
          `cannot stamp review verdict "pass": ${unverified.length} criterion ticked without verified evidence. Pass --force to override.`,
        );
      }
      const integrity = analyzeTestIntegrity(resolveDiffBase(repoRoot, plan));
      if (integrity.available && integrity.suspiciousDrop && !allowTestDropReason) {
        fail(
          `cannot stamp review verdict "pass": test integrity check flagged potential test weakening:\n- ${integrity.warnings.join('\n- ')}\nPass --allow-test-drop "<reason>" (or --force) to override.`,
        );
      }
      const hyg = checkHygiene();
      if (!hyg.clean) {
        fail(
          `cannot stamp review verdict "pass": working tree has hygiene issues:\n- ${hyg.issues.join('\n- ')}\nPass --force to override.`,
        );
      }
    }

    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    plan.meta.reviewedBy = agent;
    plan.meta.reviewVerdict = verdict;
    if (reviewerId && verdict !== 'block') {
      plan.meta.reviewSession = reviewerId;
      plan.meta.reviewProvenance = opts.codex ? 'codex-exec' : 'session-id';
    } else {
      delete plan.meta.reviewSession;
      delete plan.meta.reviewProvenance;
    }
    if (reviewModel) {
      plan.meta.reviewModel = reviewModel;
    } else {
      delete plan.meta.reviewModel;
    }
    if (selfReviewReason && verdict !== 'block' && !reviewerId) {
      plan.meta.reviewSelfReason = selfReviewReason;
    } else {
      delete plan.meta.reviewSelfReason;
    }
    if (allowTestDropReason && verdict === 'pass') {
      plan.meta.reviewTestDropReason = allowTestDropReason;
    } else {
      delete plan.meta.reviewTestDropReason;
    }
    if (verdict === 'block') {
      delete plan.meta.reviewFingerprint;
    } else {
      if (git(['ls-files', '--others', '--exclude-standard', '--', '.', `:(exclude,literal)${plan.rel}`, ':(exclude,literal)docs/lessons.md', ':(exclude,glob).adw/**']))
        fail('review omits untracked files; stage the reviewed files before stamping a verdict');
      if (!opts.base || configuredPrBase(opts.base)) {
        const baseBranch = plannedBaseBranch(plan);
        if (baseBranch) plan.meta.baseBranch = baseBranch;
      }
      plan.meta.reviewFingerprint = preFp || reviewFingerprint(plan);
    }
    if (verdict === 'pass') {
      autoCaptureBlockerResolutionLesson(plan, summary);
    }
    const extraTags = [
      reviewerId && verdict !== 'block' ? ` [reviewer: ${reviewerId}]` : '',
      reviewModel ? ` (model: ${reviewModel})` : '',
      selfReviewReason && verdict !== 'block' && !reviewerId ? ` [self-review: ${selfReviewReason}]` : '',
      allowTestDropReason && verdict === 'pass' ? ` [test-drop: ${allowTestDropReason}]` : '',
    ].join('');
    plan.body = appendToSection(
      plan.body,
      'Progress log',
      `- ${stamp} UTC, ${agent} (review: ${verdict}${dualPassMeta}): ${summary}${extraTags}`,
    );
    writePlan(plan);
    console.log(
      `Review (${verdict}${dualPassMeta}) recorded in ${plan.rel} by ${agent}`,
    );
  },

  async check() {
    const plan = onePlan();
    if (opts.verifyAttestation) {
      const file = opts.verifyAttestation;
      let attestation;
      try {
        if (!existsSync(file)) throw new Error('file does not exist');
        attestation = JSON.parse(readFileSync(file, 'utf8'));
      } catch (error) {
        const result = { ok: false, file, plan: plan.rel, errors: [`unable to read attestation JSON: ${error.message}`] };
        console.log(JSON.stringify(result, null, 2));
        fail(`attestation verification failed:\n- ${result.errors.join('\n- ')}`);
      }
      const headSha = git(['rev-parse', 'HEAD'], { allowFail: true });
      if (!headSha || !String(headSha).trim()) {
        const result = { ok: false, file, plan: plan.rel, errors: ['unable to resolve HEAD commit for attestation verification'] };
        console.log(JSON.stringify(result, null, 2));
        fail(`attestation verification failed:\n- ${result.errors.join('\n- ')}`);
      }
      const result = verifyGateAttestation(attestation, {
        planContent: readFileSync(plan.full, 'utf8'),
        commitSha: String(headSha).trim(),
      });
      const report = { ...result, file, plan: plan.rel };
      console.log(JSON.stringify(report, null, 2));
      if (!result.ok) fail(`attestation verification failed:\n- ${result.errors.join('\n- ')}`);
      return;
    }
    if (opts.attest && !['adw', 'in-toto'].includes(opts.format || 'adw')) {
      fail(`unsupported attestation format "${opts.format}" (expected adw or in-toto)`);
    }
    if (!opts.noRoadmap && config.roadmap?.enforce !== false) {
      const lint = lintRoadmap({ root: repoRoot, config });
      for (const warning of lint.warnings) console.warn(`Roadmap warning: ${warning}`);
      if (lint.errors.length) fail(`Roadmap lint failed:\n- ${lint.errors.join('\n- ')}`);
    }
    const roadmap = checkRoadmapPlanSynced(repoRoot, plan.rel, parsePlanTypeFromMeta(plan.meta), {
      noRoadmap: opts.noRoadmap || config.roadmap?.enforce === false,
      roadmapPath: config.versioning?.roadmapPath,
      config,
    });
    if (!roadmap.ok) fail(roadmap.reason);
    const found = problems(plan);
    if (found.length)
      fail(`${plan.rel} is not closed out:\n- ${found.join('\n- ')}`);
    const appetiteRes = checkAppetite(plan, resolveDiffBase(repoRoot, plan));
    if (appetiteRes && appetiteRes.exceeded) {
      const msg = `Appetite ${appetiteRes.appetite} exceeded (${appetiteRes.lines}/${appetiteRes.maxLines} lines, ${appetiteRes.files}/${appetiteRes.maxFiles} files). Consider running \`node scripts/ticket.mjs split ${plan.rel} --after <#>\`.`;
      if (opts.strict) fail(msg);
      console.warn(`Warning: ${msg}`);
    }
    if (opts.strict && resolveVerifyCommand(config)) {
      const checkedCriteria = findCheckboxes(plan.body).items.filter(
        (it) => it.isChecked && it.section.toLowerCase() === 'acceptance criteria',
      );
      if (
        checkedCriteria.length > 0 &&
        checkedCriteria.every((it) => /\sverified\(manual\):/i.test(it.text))
      ) {
        fail(
          `${plan.rel}: --strict requires at least one automated verification proof (verified(test): or verified(cmd):) when a verify command is configured.`,
        );
      }
    }
    const hyg = checkHygiene();
    if (!hyg.clean) {
      if (opts.strict || config.hygiene?.strict) {
        fail(`working tree hygiene failed:\n- ${hyg.issues.join('\n- ')}`);
      } else {
        console.warn(`Hygiene issues detected:\n- ${hyg.issues.join('\n- ')}`);
      }
    }
    const inv = runInvariants(config, repoRoot);
    if (!inv.passed) {
      fail(`repository invariants failed:\n- ${inv.failures.join('\n- ')}`);
    }
    if (opts.attest) {
      const att = buildGateAttestation({
        planPath: plan.rel,
        planContent: readFileSync(plan.full, 'utf8'),
        commitSha: git(['rev-parse', 'HEAD'], { allowFail: true }) || '',
        reviewerId: plan.meta.reviewSession || plan.meta.reviewedBy || null,
        verdict: plan.meta.reviewVerdict || null,
        testSummary: { invariantsTotal: inv.total, invariantsPassed: inv.passed },
        sarifStatus: inv.passed && hyg.clean ? 'pass' : 'fail',
      });
      console.log(JSON.stringify((opts.format || 'adw') === 'in-toto' ? buildInTotoStatement(att) : att, null, 2));
      return;
    }
    console.log(`${plan.rel}: closed out.`);
  },

  async lint() {
    const plan = onePlan();
    const res = lintPlan(plan);
    if (opts.json) {
      console.log(JSON.stringify({ plan: plan.rel, ...res }, null, 2));
    } else {
      console.log(`=== Plan Lint: ${plan.rel} ===`);
      if (res.errors.length) {
        console.log('Errors:');
        for (const e of res.errors) console.log(`  ✗ ${e}`);
      }
      if (res.warnings.length) {
        console.log('Warnings:');
        for (const w of res.warnings) console.log(`  ⚠ ${w}`);
      }
      if (res.ok && res.warnings.length === 0) {
        console.log('✓ Plan lint clean (0 errors, 0 warnings).');
      }
    }
    if (!res.ok || (opts.strict && res.warnings.length > 0)) {
      fail(`plan lint failed (${res.errors.length} error(s), ${res.warnings.length} warning(s))`);
    }
  },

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
