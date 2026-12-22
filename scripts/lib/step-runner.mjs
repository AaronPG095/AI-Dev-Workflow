import { execFileSync, execSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findCheckboxes, section } from './markdown-plan.mjs';

/**
 * Create step brief, verification, checkpoint, and external runner helpers
 * extracted from `scripts/ticket.mjs`.
 */
export function createStepRunner({
  repoRoot,
  config,
  opts,
  verifiedRe,
  git,
  fail,
  writePlan,
  checkHygiene,
  resolveRoleModel,
  resolveVerifyCommand,
  verifyExecEnv,
  selectRelevantLessons,
}) {
  function buildStepBrief(
    plan,
    ctx,
    { role = '', failureContext = '' } = {},
  ) {
    const normalizedRole = role.trim().toLowerCase();
    const activeRole = normalizedRole || 'builder';
    const targetModel = resolveRoleModel(activeRole);
    const {
      branch,
      items,
      openCriteria,
      openSteps,
      nextItem,
      maxRetries,
      currentRetries,
      verifyCmd,
      verifyTier,
    } = ctx;

    if (normalizedRole === 'planner') {
      const summary = section(plan.body, 'Summary') || '(none)';
      const context = section(plan.body, 'Context') || '(none)';
      const openQuestions = section(plan.body, 'Open questions') || 'None';
      const criteria = section(plan.body, 'Acceptance criteria') || '(none)';
      const steps = section(plan.body, 'Steps') || '(none)';
      return [
        `# Planner Brief: ${plan.meta.title || plan.rel}`,
        `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
        ...(targetModel ? [`Model: ${targetModel}`] : []),
        ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
        '',
        '## Summary',
        summary,
        '',
        '## Context',
        context,
        '',
        '## Open Questions',
        openQuestions,
        '',
        '## Acceptance Criteria',
        criteria,
        '',
        '## Steps',
        steps,
        '',
        '## Planning Protocol',
        '1. Resolve any open questions and keep scope bounded to one PR.',
        '2. Ensure observable AC# criteria and mapped (AC#) steps.',
        `3. Lint before ticketing: \`node scripts/ticket.mjs lint ${plan.rel}\``,
      ].join('\n');
    }

    if (normalizedRole === 'builder') {
      const criteriaList = openCriteria.length
        ? openCriteria.map((c) => `- [${c.openIndex}] ${c.text}`).join('\n')
        : '(all criteria ticked or none defined)';
      const summary = section(plan.body, 'Summary') || '(none)';

      const completedSteps = items.filter(
        (it) => it.isChecked && it.section.toLowerCase() === 'steps',
      );
      const progressSection = section(plan.body, 'Progress log') || '';
      const progressLines = progressSection
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('<!--') && !l.endsWith('-->'));
      const lastLog = progressLines.length
        ? progressLines[progressLines.length - 1]
        : '(none)';

      const brief = [
        `# Autonomous Builder Brief: ${plan.meta.title || plan.rel}`,
        `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
        ...(targetModel ? [`Model: ${targetModel}`] : []),
        ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
        `Target: ${nextItem ? `[${nextItem.openIndex}] ${nextItem.text} (section: ${nextItem.section})` : 'All items completed!'}`,
        '',
        '## Objective & Scope',
        summary,
        '',
        '## Completed Steps & Latest Progress',
        completedSteps.length
          ? completedSteps.map((s) => `- [x] ${s.text}`).join('\n')
          : '- (no steps completed yet)',
        `Latest log: ${lastLog}`,
        '',
        '## Active Criteria to Keep Green',
        criteriaList,
        '',
        '## Execution Protocol',
        '1. Implement the target step cleanly in the codebase.',
        `2. Run verification: \`${verifyCmd}\` (tier: ${verifyTier}).`,
        `3. Retry budget: up to ${maxRetries} self-healing attempts (currently ${currentRetries}/${maxRetries} used). If still failing after ${maxRetries} tries, STOP, log handoff, and escalate.`,
        `4. Checkpoint & tick: node scripts/ticket.mjs checkpoint ${nextItem ? nextItem.openIndex : ''} --commit`,
        ...(plan.meta.blueprint
          ? [`5. Preserve the contracts and invariants defined in \`${plan.meta.blueprint}\`.`]
          : []),
      ];
      if (failureContext && failureContext.trim()) {
        brief.push('', '## Last Verification Failure', failureContext.trim());
      }
      return brief.join('\n');
    }

    if (normalizedRole === 'reviewer') {
      const criteriaList =
        section(plan.body, 'Acceptance criteria') || '(none)';
      const lessons = selectRelevantLessons(plan, { limit: 5 });
      const lines = [
        `# Adversarial Review Brief: ${plan.meta.title || plan.rel}`,
        `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
        ...(targetModel ? [`Model: ${targetModel}`] : []),
        ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
        '',
        '## Review Protocol (Fresh Context Window)',
        '1. Start with the review packet and embedded test verification:',
        `   node scripts/ticket.mjs pack "${plan.rel}" --test${verifyTier !== 'test' ? ` --tier ${verifyTier}` : ''}`,
        '2. If the packet leaves a specific correctness concern unresolved, inspect only the relevant caller, test, symbol, or diff hunk read-only. Name the concern and cite the evidence.',
        '',
        '## Acceptance Criteria to Verify',
        criteriaList,
      ];
      if (lessons.length) {
        lines.push(
          '',
          '## Recent & Relevant Lessons',
          ...lessons.map((l) => l.raw),
        );
      }
      lines.push(
        '',
        '## Evaluation Rubric',
        '- Spec Fidelity: Does the code fulfill every criterion accurately?',
        '- Verification Honesty: Does every ticked criterion cite verified evidence without fake claims?',
        '- Test Regressions: Did all tests pass cleanly?',
        '- Code Hygiene: No temporary files, conflict markers, or debris.',
        ...(plan.meta.blueprint
          ? [`- Blueprint Alignment: Does the implementation preserve the contracts and invariants in \`${plan.meta.blueprint}\`?`]
          : []),
        '',
        '## Verdict Command',
        'For pass or warn, a reviewer using the same client identity as the implementer must record an independent session or sub-agent with `--reviewer-id`. Reviewers using a different client identity omit it.',
        `node scripts/ticket.mjs review "${plan.rel}" --agent <you> --reviewer-id <independent-session-id> --verdict <pass|warn|block> --summary "<concise findings>"`,
      );
      return lines.join('\n');
    }

    if (normalizedRole === 'fixer') {
      const progressSection = section(plan.body, 'Progress log') || '';
      const progressLines = progressSection
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('<!--') && !l.endsWith('-->'));
      const blockLogs = progressLines.filter((l) => /review:\s*block/i.test(l));
      const latestBlock = blockLogs.length
        ? blockLogs[blockLogs.length - 1]
        : '(no block review verdict found)';

      const criteriaList = openCriteria.length
        ? openCriteria.map((c) => `- [${c.openIndex}] ${c.text}`).join('\n')
        : section(plan.body, 'Acceptance criteria') || '(none)';

      return [
        `# Block-Fixer Brief: ${plan.meta.title || plan.rel}`,
        `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
        ...(targetModel ? [`Model: ${targetModel}`] : []),
        ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
        '',
        '## Blocker Findings to Resolve',
        latestBlock,
        '',
        '## Open Acceptance Criteria',
        criteriaList,
        '',
        '## Fix & Re-Verify Protocol',
        '1. Fix the root cause identified in the blocker findings.',
        `2. Verify: \`${verifyCmd}\` (tier: ${verifyTier}).`,
        '3. Hand the finding addressed, the change made, and verification result and evidence to an independent reviewer for a fresh verdict. Do not stamp the review verdict yourself.',
        ...(plan.meta.blueprint
          ? [`4. Preserve the contracts and invariants defined in \`${plan.meta.blueprint}\`.`]
          : []),
      ].join('\n');
    }

    if (normalizedRole) {
      fail(`unknown --role "${role}". Allowed roles: planner, builder, reviewer, fixer`);
    }

    const linesOut = [
      `# Next Step Brief: ${plan.meta.title || plan.rel}`,
      `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
      ...(targetModel ? [`Model: ${targetModel}`] : []),
      ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
      `Target [${nextItem.openIndex}]: ${nextItem.text}`,
      `Section: ${nextItem.section}`,
      `Remaining: ${openSteps.length} step(s), ${openCriteria.length} criterion/criteria`,
      `Verify: \`${verifyCmd}\` (${verifyTier})`,
      `Retry Budget: ${maxRetries} attempt(s) before circuit breaker (retries used: ${currentRetries}/${maxRetries})`,
      `Checkpoint: node scripts/ticket.mjs checkpoint ${nextItem.openIndex} --commit`,
    ];
    if (failureContext && failureContext.trim()) {
      linesOut.push('', '## Last Verification Failure', failureContext.trim());
    }
    return linesOut.join('\n');
  }

  function runVerifyCmd(cmd, { cwd = repoRoot, captureOutput = false, silent = false } = {}) {
    if (!captureOutput) {
      try {
        execSync(cmd, {
          cwd,
          encoding: 'utf8',
          stdio: silent ? 'ignore' : 'inherit',
          env: verifyExecEnv(),
        });
        return { ok: true, status: 0, output: '' };
      } catch (err) {
        return { ok: false, status: err.status ?? 1, output: '' };
      }
    }
    const res = spawnSync(cmd, {
      cwd,
      shell: true,
      encoding: 'utf8',
      env: verifyExecEnv(),
    });
    if (!silent) {
      if (res.stdout) process.stdout.write(res.stdout);
      if (res.stderr) process.stderr.write(res.stderr);
    }
    const combined = ((res.stdout || '') + (res.stderr || '')).trim();
    const output = combined || (res.error ? res.error.message : '');
    const status = res.status ?? 1;
    return { ok: status === 0 && !res.error, status, output };
  }

  function runBootBaselineCheck() {
    if (!opts.verify) return null;
    const resolved =
      resolveVerifyCommand(config, config.bootVerifyTier || 'fast') ||
      resolveVerifyCommand(config, 'test') ||
      resolveVerifyCommand(config, 'full');
    if (!resolved) {
      return 'Baseline: SKIPPED (no verify command configured)';
    }
    const res = runVerifyCmd(resolved.cmd, { captureOutput: true, silent: true });
    if (res.ok) {
      return `Baseline: PASS (\`${resolved.cmd}\`, tier: ${resolved.tier})`;
    }
    const tail = (res.output || '')
      .trim()
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(-5)
      .join(' | ');
    return `Baseline: FAIL (\`${resolved.cmd}\`, tier: ${resolved.tier})${tail ? ` [${tail}]` : ''} — fix baseline before starting next step`;
  }

  function executeCheckpoint(
    plan,
    match,
    {
      resolvedVerify,
      requestedTier = 'test',
      maxRetries = 3,
      commit = false,
      message = '',
      force = false,
      dryRun = false,
      verified = '',
      noVerify = false,
      captureOutput = false,
      exitOnFail = true,
    } = {},
  ) {
    const abort = (msg, extra = {}) => {
      if (exitOnFail) fail(msg);
      return {
        passed: false,
        circuitBreaker: false,
        retryable: false,
        retries: parseInt(plan.meta.retryCount || '0', 10) || 0,
        maxRetries,
        errorMessage: msg,
        verifyOutput: '',
        nextItem: null,
        ...extra,
      };
    };

    if (!resolvedVerify || noVerify)
      return abort(`checkpoint requires verification for tier "${requestedTier}"`);
    if (!Number.isSafeInteger(maxRetries) || maxRetries < 1)
      return abort('checkpoint retry limit must be a positive integer');
    if (dryRun && commit)
      return abort('checkpoint --commit cannot be used with --dry-run');

    const previousRetries = parseInt(plan.meta.retryCount || '0', 10) || 0;
    const breakerText = (attempts) =>
      `CIRCUIT BREAKER TRIPPED (${attempts}/${maxRetries} failed verification attempts on \`${resolvedVerify.cmd}\`). Record a handoff before continuing.`;
    if (previousRetries >= maxRetries) {
      return abort(breakerText(previousRetries), {
        circuitBreaker: true,
        retries: previousRetries,
      });
    }

    const { lines } = findCheckboxes(plan.body);
    const originalPlanContents = readFileSync(plan.full);
    const stagedChanges = () => git(['diff', '--cached', '--binary', '--no-ext-diff']);
    const stagedPaths = () =>
      git(['diff', '--cached', '--name-only', '--no-renames', '-z'])
        .split('\0')
        .filter(Boolean);
    const originalIndexDiff = commit ? stagedChanges() : '';
    const checkpointPaths = commit ? [...new Set([...stagedPaths(), plan.rel])] : [];

    if (commit) {
      const unstagedPaths = git(['diff', '--name-only', '--no-renames', '-z'])
        .split('\0')
        .filter(Boolean);
      if (unstagedPaths.some((p) => p !== plan.rel && checkpointPaths.includes(p))) {
        return abort(
          'checkpoint has files with both staged and unstaged edits; stage the intended version first',
        );
      }
    }

    console.log(`• Running checkpoint verification (\`${resolvedVerify.cmd}\`)...`);
    const verifyRes = runVerifyCmd(resolvedVerify.cmd, {
      cwd: repoRoot,
      captureOutput,
    });
    if (!verifyRes.ok) {
      const currentRetries = previousRetries + 1;
      if (!readFileSync(plan.full).equals(originalPlanContents)) {
        return abort(
          'checkpoint verification changed the plan; inspect the change before retrying',
        );
      }
      plan.meta.retryCount = String(currentRetries);
      writePlan(plan);
      if (currentRetries >= maxRetries) {
        return abort(breakerText(currentRetries), {
          circuitBreaker: true,
          retryable: true,
          retries: currentRetries,
          verifyOutput: verifyRes.output,
        });
      }
      return abort(
        `checkpoint verification failed (attempt ${currentRetries}/${maxRetries}: \`${resolvedVerify.cmd}\`).`,
        {
          circuitBreaker: false,
          retryable: true,
          retries: currentRetries,
          verifyOutput: verifyRes.output,
        },
      );
    }

    if (!readFileSync(plan.full).equals(originalPlanContents)) {
      return abort(
        'checkpoint verification changed the plan; inspect the change before retrying',
      );
    }
    delete plan.meta.retryCount;

    if (commit) {
      const unstagedPaths = git(['diff', '--name-only', '--no-renames', '-z'])
        .split('\0')
        .filter(Boolean);
      if (
        stagedChanges() !== originalIndexDiff ||
        unstagedPaths.some((p) => p !== plan.rel && checkpointPaths.includes(p))
      ) {
        return abort(
          'checkpoint changes moved during verification; inspect the index before retrying',
        );
      }
      const hyg = checkHygiene();
      if (!hyg.clean && !force) {
        return abort(
          `checkpoint commit blocked by hygiene issues:\n- ${hyg.issues.join('\n- ')}`,
        );
      }
    }

    const inCriteria = match.section.toLowerCase() === 'acceptance criteria';
    const shortSha = git(['rev-parse', '--short', 'HEAD'], { allowFail: true }) || 'working-tree';
    let verifiedText = verified || '';
    if (inCriteria && !verifiedText && !verifiedRe.test(match.text)) {
      verifiedText = `verify ${resolvedVerify.tier} passed (exit code 0) @${shortSha}`;
    }

    let updatedText = match.text;
    if (verifiedText) {
      if (verifiedRe.test(updatedText)) {
        updatedText = updatedText.replace(
          /verified(?:\((?:test|cmd|manual|inspect)\))?:.*$/i,
          `verified(test): ${verifiedText}`,
        );
      } else {
        updatedText = `${updatedText} verified(test): ${verifiedText}`;
      }
    }

    lines[match.lineIndex] = `${match.prefix}x${match.delim}${updatedText}`;
    plan.body = lines.join('\n');
    writePlan(plan);

    if (commit) {
      const commitMsg =
        message ||
        `feat(checkpoint): complete [${match.openIndex}] - ${match.text.replace(/[:"']/g, '').slice(0, 50)}`;
      try {
        execFileSync(
          'git',
          [
            '--literal-pathspecs',
            'commit',
            '--only',
            '-m',
            commitMsg,
            '--',
            ...checkpointPaths,
          ],
          { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
        );
      } catch (error) {
        writeFileSync(plan.full, originalPlanContents);
        return abort(
          `checkpoint commit rejected; plan restored: ${error.stderr?.trim() || error.message}`,
        );
      }
      const commitHash = git(['rev-parse', '--short', 'HEAD']);
      console.log(`✓ Git checkpoint committed: ${commitHash} "${commitMsg}"`);
    }
    console.log(`✓ Ticked [${match.openIndex}]: - [x] ${updatedText}`);

    const afterItems = findCheckboxes(plan.body).items.filter(
      (it) => it.openIndex !== null,
    );
    const nextStep =
      afterItems.find((it) => it.section.toLowerCase() === 'steps') ||
      afterItems[0] ||
      null;
    if (nextStep) {
      console.log(
        `Next open item [${nextStep.openIndex}]: - [ ] ${nextStep.text} (section: ${nextStep.section})`,
      );
    } else {
      console.log(
        `All criteria and steps in ${plan.rel} are now completed! Ready for review.`,
      );
    }

    return {
      passed: true,
      circuitBreaker: false,
      retryable: false,
      retries: 0,
      maxRetries,
      errorMessage: '',
      verifyOutput: verifyRes.output,
      updatedText,
      nextItem: nextStep,
    };
  }

  function runExternalPrompt(cmd, brief, { planRel, stepId, role, model, cwd = repoRoot } = {}) {
    const promptDir = mkdtempSync(join(tmpdir(), 'adw-run-'));
    const promptFile = join(promptDir, 'prompt.md');
    const activeRole = String(role || 'builder').trim().toLowerCase() || 'builder';
    const resolvedModel = model !== undefined ? model : resolveRoleModel(activeRole);
    writeFileSync(promptFile, brief, 'utf8');
    try {
      const res = spawnSync(cmd, {
        cwd,
        shell: true,
        input: brief,
        encoding: 'utf8',
        stdio: ['pipe', 'inherit', 'inherit'],
        env: {
          ...process.env,
          ADW_PLAN: planRel || '',
          ADW_STEP: String(stepId || ''),
          ADW_ROLE: activeRole,
          ADW_MODEL: resolvedModel || '',
          ADW_PROMPT_FILE: promptFile,
        },
      });
      return {
        status: res.status ?? 1,
        error: res.error || null,
      };
    } finally {
      rmSync(promptDir, { recursive: true, force: true });
    }
  }

  return {
    buildStepBrief,
    runVerifyCmd,
    runBootBaselineCheck,
    executeCheckpoint,
    runExternalPrompt,
  };
}
