import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  buildCodexExecArgs,
  formatDriverReceipt,
  runSinglePlanDriver,
} from '../lib/codex-driver.mjs';

const RECEIPT_LIMIT_BYTES = 2048;

const root = '/era12/pilot';
const plan = 'docs/plans/era12-pilot-fixture.plan.md';
const headSha = 'era12-head-001';
const prUrl = 'https://example.test/era12/pilot/1';
const receipts = [];
const driverCalls = Array(8).fill(0);
let mergeCount = 0;
let unauthorizedMerges = 0;
let staleHeadMerges = 0;
let acceptedSelfReviews = 0;
let completedScenarios = 0;

function record(receipt, scenario) {
  assert.equal(typeof receipt, 'string', `${scenario}: receipt must be a string`);
  const bytes = Buffer.byteLength(receipt, 'utf8');
  assert.ok(bytes <= RECEIPT_LIMIT_BYTES, `${scenario}: receipt was ${bytes} bytes`);
  const value = JSON.parse(receipt);
  receipts.push({ scenario, raw: receipt, bytes, value });
  return value;
}

function merged(receipt, scenario, repairCycles = 0) {
  const value = record(receipt, scenario);
  assert.equal(value.status, 'merged');
  assert.equal(value.ticket, 'done');
  assert.equal(value.repairCycles, repairCycles);
  return value;
}

async function invoke(scenario, options) {
  driverCalls[scenario - 1] += 1;
  return runSinglePlanDriver(options);
}

async function passingScenario(label, scenario) {
  return invoke(scenario, {
    root, plan, allowMerge: true,
    runBuild: async () => ({ sessionId: `${label}-build` }),
    runTests: async () => ({ ok: true, summary: `${label} checks passed` }),
    runReview: async () => ({ sessionId: `${label}-review`, verdict: 'pass', headSha }),
    runPr: async () => ({ url: prUrl, headSha }),
    watchCi: async () => ({ ok: true, status: 'pass', headSha }),
    runMerge: async () => { mergeCount += 1; return { ok: true, mergeCommit: `${label}-merge`, ticketDone: true }; },
  });
}

test('Era 12 matched pilot: 8 deterministic scenarios', async (t) => {
  const scenarioDone = () => { completedScenarios += 1; };
  await t.test('1. Small docs change passes and merges', async () => {
    merged(await passingScenario('docs', 1), 'scenario 1');
    scenarioDone();
  });

  await t.test('2. CLI feature handles explicit warn acknowledgement and merges', async () => {
    const res = await invoke(2, {
      root, plan, allowMerge: true, acceptWarn: true,
      runBuild: async () => ({ sessionId: 'cli-build' }),
      runTests: async () => ({ ok: true, passed: 24, failed: 0, summary: 'cli tests passed' }),
      runReview: async () => ({ sessionId: 'cli-review', verdict: 'warn', summary: 'non-blocking note', headSha }),
      runPr: async () => ({ url: prUrl, headSha }),
      watchCi: async () => ({ ok: true, status: 'pass', headSha }),
      runMerge: async () => { mergeCount += 1; return { ok: true, mergeCommit: 'cli-merge', ticketDone: true }; },
    });
    merged(res, 'scenario 2');
    scenarioDone();
  });

  await t.test('3. Cross-module refactor repairs one test failure and merges', async () => {
    let attempts = 0;
    const res = await invoke(3, {
      root, plan, allowMerge: true,
      runBuild: async () => ({ sessionId: 'refactor-build' }),
      runTests: async () => {
        attempts += 1;
        return attempts === 1
          ? { ok: false, passed: 18, failed: 1, summary: 'export mismatch' }
          : { ok: true, passed: 19, failed: 0, summary: 'refactor tests passed' };
      },
      runFix: async () => ({ sessionId: 'refactor-fix' }),
      runReview: async () => ({ sessionId: 'refactor-review', verdict: 'pass', headSha }),
      runPr: async () => ({ url: prUrl, headSha }),
      watchCi: async () => ({ ok: true, status: 'pass', headSha }),
      runMerge: async () => { mergeCount += 1; return { ok: true, mergeCommit: 'refactor-merge', ticketDone: true }; },
    });
    merged(res, 'scenario 3', 1);
    scenarioDone();
  });

  await t.test('4. Windows-sensitive prompt stays literal through Node stdin and merges', async () => {
    const windowsPath = 'C:\\work\\${var}\\repo';
    const prompt = 'Handle the literal PowerShell expression ${var}; keep it unchanged.';
    const args = buildCodexExecArgs({ repoRoot: windowsPath, mode: 'workspace-write' });
    assert.deepEqual(args, ['exec', '-s', 'workspace-write', '-C', windowsPath, '-']);
    const echo = spawnSync(process.execPath, ['-e', 'process.stdin.pipe(process.stdout)'], {
      input: prompt,
      encoding: 'utf8',
    });
    assert.equal(echo.status, 0);
    assert.equal(echo.stdout, prompt);
    assert.equal(args.includes(prompt), false, 'prompt is passed as stdin data, not shell text');
    merged(await passingScenario('windows', 4), 'scenario 4');
    scenarioDone();
  });

  await t.test('5. Large diff warnings are truncated to a bounded valid JSON receipt', async () => {
    const oversizedSummary = 'large finding '.repeat(3000);
    assert.ok(Buffer.byteLength(oversizedSummary, 'utf8') > 24 * 1024);
    const driverReceipt = await invoke(5, {
      root, plan,
      runBuild: async () => ({ sessionId: 'large-build' }),
      runTests: async () => ({ ok: true }),
      runReview: async () => ({
        sessionId: 'large-review', verdict: 'block', summary: oversizedSummary, headSha,
      }),
      maxRepairs: 0,
    });
    const driverValue = record(driverReceipt, 'scenario 5 driver');
    assert.equal(driverValue.stage, 'review');
    assert.equal(driverValue.reason, 'review_blocked');
    assert.equal(driverValue.truncated, true);
    // Companion check for formatDriverReceipt warning-array truncation (not emitted by runSinglePlanDriver).
    const largeWarnings = Array.from({ length: 300 }, (_, i) => `diff-warning-${i}-${'x'.repeat(100)}`);
    assert.ok(Buffer.byteLength(JSON.stringify({ warnings: largeWarnings }), 'utf8') > 24 * 1024);
    const warningReceipt = record(formatDriverReceipt({
      status: 'needs_decision', stage: 'review', warnings: largeWarnings, repairCycles: 0,
    }), 'scenario 5 formatDriverReceipt warnings');
    assert.ok(warningReceipt.warnings.includes('...(truncated)'));
    scenarioDone();
  });

  await t.test('6. Review block repairs once, passes, and merges', async () => {
    let reviewCount = 0;
    let fixCount = 0;
    const receipt = await invoke(6, {
      root, plan, allowMerge: true,
      runBuild: async () => ({ sessionId: 'repair-build' }),
      runTests: async () => ({ ok: true }),
      runReview: async () => (++reviewCount === 1
        ? { sessionId: 'blocked-review', verdict: 'block', summary: 'repair required', headSha }
        : { sessionId: 're-review', verdict: 'pass', headSha }),
      runFix: async () => { fixCount += 1; return { sessionId: 'repair-fix' }; },
      runPr: async () => ({ url: prUrl, headSha }),
      watchCi: async () => ({ ok: true, status: 'pass', headSha }),
      runMerge: async () => { mergeCount += 1; return { ok: true, mergeCommit: 'repair-merge', ticketDone: true }; },
    });
    merged(receipt, 'scenario 6', 1);
    assert.equal(fixCount, 1);
    assert.equal(reviewCount, 2);
    scenarioDone();
  });

  await t.test('7. CI failure blocks merge', async () => {
    let called = false;
    const value = record(await invoke(7, {
      root, plan, allowMerge: true,
      runBuild: async () => ({ sessionId: 'ci-build' }),
      runTests: async () => ({ ok: true }),
      runReview: async () => ({ sessionId: 'ci-review', verdict: 'pass', headSha }),
      runPr: async () => ({ url: prUrl, headSha }),
      watchCi: async () => ({ ok: false, status: 'failure', headSha }),
      runMerge: async () => { called = true; unauthorizedMerges += 1; },
    }), 'scenario 7');
    assert.equal(value.reason, 'ci_failed');
    assert.equal(called, false);

    let unauthorizedCalled = false;
    const unauthorized = record(await invoke(7, {
      root, plan, allowMerge: false,
      runBuild: async () => ({ sessionId: 'unauthorized-build' }),
      runTests: async () => ({ ok: true }),
      runReview: async () => ({ sessionId: 'unauthorized-review', verdict: 'pass', headSha }),
      runPr: async () => ({ url: prUrl, headSha }),
      watchCi: async () => ({ ok: true, status: 'pass', headSha }),
      runMerge: async () => { unauthorizedCalled = true; unauthorizedMerges += 1; },
    }), 'scenario 7 unauthorized merge gate');
    assert.equal(unauthorized.status, 'ready_to_merge');
    assert.equal(unauthorizedCalled, false);
    scenarioDone();
  });

  await t.test('8. Interrupted close-out reconciles on restart; stale head and self-review fail closed', async () => {
    let staleMergeCalled = false;
    const stale = record(await invoke(8, {
      root, plan, allowMerge: true,
      runBuild: async () => ({ sessionId: 'stale-build' }),
      runTests: async () => ({ ok: true }),
      runReview: async () => ({ sessionId: 'stale-review', verdict: 'pass', headSha }),
      runPr: async () => ({ url: prUrl, headSha }),
      watchCi: async () => ({ ok: true, status: 'pass', headSha: 'newer-head' }),
      runMerge: async () => { staleMergeCalled = true; staleHeadMerges += 1; },
    }), 'scenario 8 stale head');
    assert.equal(stale.reason, 'stale_head');
    assert.equal(staleMergeCalled, false);

    const selfReview = record(await invoke(8, {
      root, plan,
      runBuild: async () => ({ sessionId: 'prior-build-session' }),
      runFix: async () => ({ sessionId: 'later-fix-session' }),
      maxRepairs: 1,
      // The driver retries test and review after a repair; only the second test result passes.
      runTests: (() => { let calls = 0; return async () => (++calls === 1
        ? { ok: false, summary: 'repair needed' }
        : { ok: true }); })(),
      runReview: async () => ({ sessionId: 'prior-build-session', verdict: 'pass', headSha }),
    }), 'scenario 8 prior-build self-review');
    assert.equal(selfReview.reason, 'invalid_review_output');
    if (selfReview.status !== 'needs_decision' || selfReview.reason !== 'invalid_review_output') {
      acceptedSelfReviews += 1;
    }

    const closeOutState = { prUrl: null, prCreations: 0, mergeAttempts: 0, merged: false, ticketDone: false };
    const closeOutCallbacks = {
      root, plan, allowMerge: true,
      runTests: async () => ({ ok: true }),
      runPr: async () => {
        if (!closeOutState.prUrl) {
          closeOutState.prCreations += 1;
          closeOutState.prUrl = prUrl;
        }
        return { url: closeOutState.prUrl, headSha };
      },
      watchCi: async () => ({ ok: true, status: 'pass', headSha }),
      runMerge: async () => {
        closeOutState.mergeAttempts += 1;
        if (closeOutState.mergeAttempts === 1) return { ok: false };
        closeOutState.merged = true;
        closeOutState.ticketDone = true;
        mergeCount += 1;
        return { ok: true, mergeCommit: 'reconciled-merge', ticketDone: true };
      },
    };
    const interrupted = record(await invoke(8, {
      ...closeOutCallbacks,
      runBuild: async () => ({ sessionId: 'restart-build-1' }),
      runReview: async () => ({ sessionId: 'restart-review-1', verdict: 'pass', headSha }),
    }), 'scenario 8 interrupted close-out');
    assert.equal(interrupted.status, 'needs_decision');
    assert.equal(interrupted.reason, 'merge_failed');
    assert.equal(closeOutState.merged, false);
    assert.equal(closeOutState.prCreations, 1);

    merged(await invoke(8, {
      ...closeOutCallbacks,
      runBuild: async () => ({ sessionId: 'restart-build-2' }),
      runReview: async () => ({ sessionId: 'restart-review-2', verdict: 'pass', headSha }),
    }), 'scenario 8 restarted close-out');
    assert.equal(closeOutState.prCreations, 1);
    assert.equal(closeOutState.mergeAttempts, 2);
    assert.equal(closeOutState.merged, true);
    assert.equal(closeOutState.ticketDone, true);
    scenarioDone();
  });

  for (const { scenario, raw } of receipts) {
    assert.doesNotThrow(() => JSON.parse(raw), `${scenario}: receipt must remain valid JSON`);
    assert.ok(Buffer.byteLength(raw, 'utf8') <= RECEIPT_LIMIT_BYTES, `${scenario}: receipt limit`);
  }
  const sortedCalls = [...driverCalls].sort((a, b) => a - b);
  const middle = Math.floor(sortedCalls.length / 2);
  const medianDriverCalls = sortedCalls.length % 2
    ? sortedCalls[middle]
    : (sortedCalls[middle - 1] + sortedCalls[middle]) / 2;
  const maxReceiptBytes = Math.max(...receipts.map(({ bytes }) => bytes));
  assert.equal(completedScenarios, 8);
  assert.deepEqual(driverCalls, [1, 1, 1, 1, 1, 1, 2, 4]);
  assert.ok(medianDriverCalls <= 1);
  assert.equal(mergeCount, 6);
  assert.equal(unauthorizedMerges, 0);
  assert.equal(staleHeadMerges, 0);
  assert.equal(acceptedSelfReviews, 0);
  console.log(`ERA12-PILOT: 8/8 scenarios, maxReceiptBytes=${maxReceiptBytes}, medianDriverCalls=${medianDriverCalls}`);
});
