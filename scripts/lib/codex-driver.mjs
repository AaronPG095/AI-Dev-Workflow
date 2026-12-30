export const MAX_RECEIPT_BYTES = 2048;

export function buildCodexExecArgs({
  repoRoot,
  mode = 'read-only',
  model,
  reasoning,
  outputFile,
  outputSchemaFile,
} = {}) {
  if (!['read-only', 'workspace-write'].includes(mode)) {
    throw new TypeError(`Invalid Codex sandbox mode: ${mode}`);
  }

  if (reasoning !== undefined && reasoning !== '' && (typeof reasoning !== 'string' || !/^[A-Za-z0-9_-]+$/.test(reasoning))) {
    throw new TypeError(`Invalid Codex reasoning effort: ${reasoning}`);
  }
  return [
    'exec',
    '-s', mode,
    ...(repoRoot ? ['-C', repoRoot] : []),
    ...(model ? ['-m', model] : []),
    ...(reasoning ? ['-c', `model_reasoning_effort="${reasoning}"`] : []),
    ...(outputSchemaFile ? ['--output-schema', outputSchemaFile] : []),
    ...(outputFile ? ['-o', outputFile] : []),
    '-',
  ];
}

function byteLength(value) {
  return Buffer.byteLength(value, 'utf8');
}

function compactJson(value) {
  return JSON.stringify(value);
}

export function formatDriverReceipt(payload) {
  const receipt = { ...payload };
  let json = compactJson(receipt);
  if (byteLength(json) <= MAX_RECEIPT_BYTES) return json;

  const originalWarnings = Array.isArray(receipt.warnings) ? [...receipt.warnings] : [];
  const originalFinding = typeof receipt.finding === 'string' ? receipt.finding : undefined;
  const marker = '...(truncated)';

  // Keep the longest warning prefix that fits, using a binary search to bound work.
  if (originalWarnings.length) {
    let low = 0;
    let high = originalWarnings.length;
    let best = -1;
    while (low <= high) {
      const count = Math.floor((low + high) / 2);
      receipt.warnings = [...originalWarnings.slice(0, count), marker];
      const candidate = compactJson(receipt);
      if (byteLength(candidate) <= MAX_RECEIPT_BYTES) {
        best = count;
        low = count + 1;
      } else {
        high = count - 1;
      }
    }
    receipt.warnings = best >= 0 ? [...originalWarnings.slice(0, best), marker] : [marker];
    json = compactJson(receipt);
    if (byteLength(json) <= MAX_RECEIPT_BYTES) return json;
  }

  if (originalFinding !== undefined) {
    const characters = [...originalFinding];
    const fitFinding = () => {
      let low = 0;
      let high = characters.length;
      let best = null;
      while (low <= high) {
        const count = Math.floor((low + high) / 2);
        const candidateFinding = `${characters.slice(0, count).join('')}${marker}`;
        receipt.finding = candidateFinding;
        const candidate = compactJson(receipt);
        if (byteLength(candidate) <= MAX_RECEIPT_BYTES) {
          best = candidate;
          low = count + 1;
        } else {
          high = count - 1;
        }
      }
      return best;
    };

    json = fitFinding();
    if (json !== null) return json;
    if (receipt.warnings) {
      receipt.warnings = [];
      json = fitFinding();
      if (json !== null) return json;
    }
  }

  // Remaining oversized receipts can only be caused by fields outside the bounded detail fields.
  // Keep the useful scalar identity/status fields and guarantee a parseable, bounded receipt.
  const minimal = {};
  for (const key of ['status', 'stage', 'reason', 'pr', 'ci', 'options', 'repairCycles']) {
    if (receipt[key] !== undefined) minimal[key] = receipt[key];
  }
  minimal.truncated = true;
  json = compactJson(minimal);
  if (byteLength(json) <= MAX_RECEIPT_BYTES) return json;
  return '{"status":"needs_decision","truncated":true}';
}

function receipt(fields) {
  return formatDriverReceipt(fields);
}

export async function runSinglePlanDriver({
  root,
  plan,
  builder = 'gpt-6-luna',
  reviewer = 'gpt-6.3-astra',
  runBuild,
  runTests,
  runReview,
  runFix,
  runPr,
  watchCi,
  runMerge,
  maxRepairs = 2,
  allowMerge = false,
  acceptWarn = false,
} = {}) {
  if (!Number.isSafeInteger(maxRepairs) || maxRepairs < 0 || maxRepairs > 2) {
    throw new RangeError('maxRepairs must be an integer between 0 and 2');
  }

  const buildRes = await runBuild({ root, plan, builder });
  const builderSessionIds = new Set();
  if (typeof buildRes?.sessionId === 'string' && buildRes.sessionId.trim()) {
    builderSessionIds.add(buildRes.sessionId.trim());
  }

  let repairCycles = 0;
  let headSha;
  for (let cycle = 0; cycle <= maxRepairs; cycle += 1) {
    const tests = await runTests({ root, plan });
    if (tests?.ok !== true) {
      if (repairCycles < maxRepairs && runFix) {
        repairCycles += 1;
        const fixRes = await runFix({ root, plan, stage: 'tests', detail: tests?.summary });
        if (typeof fixRes?.sessionId === 'string' && fixRes.sessionId.trim()) builderSessionIds.add(fixRes.sessionId.trim());
        continue;
      }
      return receipt({
        status: 'needs_decision', stage: 'tests', summary: tests?.summary,
        passed: tests?.passed, failed: tests?.failed, repairCycles,
      });
    }

    const review = await runReview({ root, plan, reviewer });
    const sessionId = typeof review?.sessionId === 'string' ? review.sessionId.trim() : '';
    if (!sessionId || builderSessionIds.has(sessionId) || !['pass', 'warn', 'block'].includes(review.verdict)) {
      return receipt({ status: 'needs_decision', stage: 'review', reason: 'invalid_review_output', repairCycles });
    }
    headSha = typeof review.headSha === 'string' ? review.headSha.trim() : '';

    if (review.verdict === 'block') {
      if (repairCycles < maxRepairs && runFix) {
        repairCycles += 1;
        const fixRes = await runFix({ root, plan, stage: 'review', detail: review.summary });
        if (typeof fixRes?.sessionId === 'string' && fixRes.sessionId.trim()) builderSessionIds.add(fixRes.sessionId.trim());
        continue;
      }
      return receipt({ status: 'needs_decision', stage: 'review', reason: 'review_blocked', summary: review.summary, repairCycles });
    }
    if (review.verdict === 'warn' && acceptWarn !== true) {
      return receipt({
        status: 'needs_decision', stage: 'review', reason: 'review_warn', summary: review.summary,
        options: ['Repair and re-review', 'Acknowledge and ship'], repairCycles,
      });
    }
    break;
  }

  if (!runPr) return receipt({ status: 'verified', headSha, repairCycles });

  const pr = await runPr({ root, plan, headSha });
  if (!watchCi) return receipt({ status: 'pr_open', pr: pr.url, repairCycles });

  const prSha = typeof pr?.headSha === 'string' ? pr.headSha.trim() : '';
  const ci = await watchCi({ root, plan, pr: pr.url, headSha: prSha || headSha });
  const ciStatusInvalidType = ci?.status !== undefined && typeof ci.status !== 'string';
  const ciStatus = typeof ci?.status === 'string' ? ci.status.trim().toLowerCase() : '';
  const ciStatusBad = ciStatusInvalidType || (ciStatus && !['pass', 'passed', 'success'].includes(ciStatus));
  if (ci?.ok !== true || ciStatusBad) {
    return receipt({ status: 'needs_decision', stage: 'ci', reason: 'ci_failed', pr: pr.url, ci: ci?.status || 'fail', repairCycles });
  }
  const ciSha = typeof ci.headSha === 'string' ? ci.headSha.trim() : '';
  if (!headSha || !prSha || !ciSha || prSha !== headSha || ciSha !== headSha) {
    return receipt({ status: 'needs_decision', stage: 'merge', reason: 'stale_head', pr: pr.url, repairCycles });
  }
  if (allowMerge !== true || !runMerge) return receipt({ status: 'ready_to_merge', pr: pr.url, ci: 'pass', repairCycles });

  const merge = await runMerge({ root, plan, pr: pr.url, headSha });
  const mergeCommit = typeof merge?.mergeCommit === 'string' ? merge.mergeCommit.trim() : '';
  if (!merge || (merge.ok !== undefined && merge.ok !== true) || (merge.ok !== true && !mergeCommit)) {
    return receipt({ status: 'needs_decision', stage: 'merge', reason: 'merge_failed', pr: pr.url, repairCycles });
  }
  return receipt({
    status: 'merged', pr: pr.url, ci: 'pass', mergeCommit: mergeCommit || null,
    ticket: merge.ticketDone === true ? 'done' : 'unknown', repairCycles,
  });
}
