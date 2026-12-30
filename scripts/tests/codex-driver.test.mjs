import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_RECEIPT_BYTES,
  buildCodexExecArgs,
  formatDriverReceipt,
  runSinglePlanDriver,
} from '../lib/codex-driver.mjs';

const root = '/repo';
const plan = 'docs/plans/example.plan.md';
const passingTests = async () => ({ ok: true, passed: 12, failed: 0, summary: 'all passed' });
const passingReview = async () => ({ sessionId: 'review-session', verdict: 'pass', summary: 'approved', headSha: 'abc123' });

function parsed(receipt) {
  assert.equal(typeof receipt, 'string');
  assert.ok(Buffer.byteLength(receipt, 'utf8') <= MAX_RECEIPT_BYTES);
  return JSON.parse(receipt);
}

test('buildCodexExecArgs builds read-only and workspace-write argv without shell interpolation', () => {
  assert.deepEqual(buildCodexExecArgs(), ['exec', '-s', 'read-only', '-']);
  assert.deepEqual(buildCodexExecArgs({
    repoRoot: '/work tree', mode: 'workspace-write', model: 'gpt-6-luna', reasoning: 'high',
    outputSchemaFile: '/tmp/schema.json', outputFile: '/tmp/result.json',
  }), [
    'exec', '-s', 'workspace-write', '-C', '/work tree', '-m', 'gpt-6-luna',
    '-c', 'model_reasoning_effort="high"', '--output-schema', '/tmp/schema.json',
    '-o', '/tmp/result.json', '-',
  ]);
  assert.throws(() => buildCodexExecArgs({ mode: 'dangerous' }), /Invalid Codex sandbox mode/);
});

test('formatDriverReceipt stays strictly within 2048 UTF-8 bytes for huge warnings and finding', () => {
  const receipt = parsed(formatDriverReceipt({
    status: 'needs_decision',
    warnings: Array.from({ length: 400 }, (_, index) => `warning-${index}-${'é'.repeat(100)}`),
    finding: 'finding-'.repeat(5000),
  }));
  assert.equal(receipt.status, 'needs_decision');
  assert.ok(Buffer.byteLength(JSON.stringify(receipt), 'utf8') <= MAX_RECEIPT_BYTES);
  assert.ok(receipt.warnings.includes('...(truncated)') || receipt.finding.endsWith('...(truncated)'));
});

test('happy path builds, tests, reviews, opens PR, watches CI, and merges once', async () => {
  const calls = [];
  const result = await runSinglePlanDriver({
    root, plan, allowMerge: true,
    runBuild: async (args) => calls.push(['build', args]),
    runTests: async (args) => { calls.push(['tests', args]); return passingTests(); },
    runReview: async (args) => { calls.push(['review', args]); return passingReview(); },
    runPr: async (args) => { calls.push(['pr', args]); return { url: 'https://example.test/pr/1', headSha: 'abc123' }; },
    watchCi: async (args) => { calls.push(['ci', args]); return { ok: true, status: 'pass', headSha: 'abc123' }; },
    runMerge: async (args) => { calls.push(['merge', args]); return { mergeCommit: 'def456' }; },
  });
  const receipt = parsed(result);
  assert.equal(receipt.status, 'merged');
  assert.equal(receipt.mergeCommit, 'def456');
  assert.equal(receipt.repairCycles, 0);
  assert.deepEqual(calls.map(([name]) => name), ['build', 'tests', 'review', 'pr', 'ci', 'merge']);
});

test('one test failure and one blocked review each invoke a repair before passing and merging', async () => {
  let testRun = 0;
  let reviewRun = 0;
  const fixes = [];
  const result = await runSinglePlanDriver({
    root, plan, allowMerge: true,
    runBuild: async () => {},
    runTests: async () => (++testRun === 1
      ? { ok: false, passed: 8, failed: 1, summary: 'one failure' }
      : passingTests()),
    runReview: async () => (++reviewRun === 1
      ? { sessionId: 'r1', verdict: 'block', summary: 'fix review finding', headSha: 'abc123' }
      : passingReview()),
    runFix: async (args) => fixes.push(args),
    runPr: async () => ({ url: 'https://example.test/pr/2', headSha: 'abc123' }),
    watchCi: async () => ({ ok: true, headSha: 'abc123' }),
    runMerge: async () => ({ mergeCommit: 'def456' }),
  });
  const receipt = parsed(result);
  assert.equal(receipt.status, 'merged');
  assert.equal(receipt.repairCycles, 2);
  assert.deepEqual(fixes.map(({ stage }) => stage), ['tests', 'review']);
});

test('max repair exhaustion pauses at review', async () => {
  let reviews = 0;
  const result = await runSinglePlanDriver({
    root, plan, runBuild: async () => {}, runTests: passingTests,
    runReview: async () => { reviews += 1; return { sessionId: 'r', verdict: 'block', summary: 'blocked', headSha: 'abc' }; },
    runFix: async () => {},
  });
  assert.deepEqual(parsed(result), {
    status: 'needs_decision', stage: 'review', reason: 'review_blocked', summary: 'blocked', repairCycles: 2,
  });
  assert.equal(reviews, 3);
});

test('invalid maxRepairs is rejected before build', async () => {
  let builds = 0;
  for (const value of [Number.NaN, -1, 3]) {
    await assert.rejects(() => runSinglePlanDriver({
      root, plan, maxRepairs: value, runBuild: async () => { builds += 1; },
    }), /maxRepairs must be an integer between 0 and 2/);
  }
  assert.equal(builds, 0);
});

test('non-boolean ci.ok and unconfirmed merge fail closed', async () => {
  const setup = {
    root, plan, allowMerge: true, runBuild: async () => {}, runTests: passingTests,
    runReview: passingReview, runPr: async () => ({ url: 'https://example.test/pr/6', headSha: 'abc123' }),
  };
  const badTests = await runSinglePlanDriver({
    ...setup, maxRepairs: 0, runTests: async () => ({ ok: 'false', passed: 0, failed: 1, summary: 'bad' }),
  });
  assert.equal(parsed(badTests).stage, 'tests');
  const badCi = await runSinglePlanDriver({
    ...setup, watchCi: async () => ({ ok: 'false', headSha: 'abc123' }),
    runMerge: async () => assert.fail('merge must not run'),
  });
  assert.equal(parsed(badCi).reason, 'ci_failed');
  const staleNoAuth = await runSinglePlanDriver({
    ...setup, allowMerge: false, watchCi: async () => ({ ok: true, headSha: 'different' }),
  });
  assert.equal(parsed(staleNoAuth).reason, 'stale_head');
  const badMerge = await runSinglePlanDriver({
    ...setup, watchCi: async () => ({ ok: true, headSha: 'abc123' }),
    runMerge: async () => ({ ok: 'false', mergeCommit: {} }),
  });
  assert.equal(parsed(badMerge).reason, 'merge_failed');
  const nullTests = await runSinglePlanDriver({ ...setup, maxRepairs: 0, runTests: async () => null });
  assert.equal(parsed(nullTests).stage, 'tests');
  const badCiStatus = await runSinglePlanDriver({
    ...setup, watchCi: async () => ({ ok: true, status: 'failure', headSha: 'abc123' }),
  });
  assert.equal(parsed(badCiStatus).reason, 'ci_failed');
  const selfReview = await runSinglePlanDriver({
    ...setup,
    runBuild: async () => ({ sessionId: 'same-id' }),
    runReview: async () => ({ sessionId: 'same-id', verdict: 'pass', headSha: 'abc123' }),
  });
  assert.equal(parsed(selfReview).reason, 'invalid_review_output');
  const unconfirmedTicket = await runSinglePlanDriver({
    ...setup, watchCi: async () => ({ ok: true, status: 'pass', headSha: 'abc123' }),
    runMerge: async () => ({ ok: true, mergeCommit: 'm1' }),
  });
  assert.equal(parsed(unconfirmedTicket).ticket, 'unknown');
  assert.throws(() => buildCodexExecArgs({ reasoning: '' }), TypeError);
  assert.throws(() => buildCodexExecArgs({ reasoning: 'high"\nmalicious' }), TypeError);
  const nonStringCiStatus = await runSinglePlanDriver({
    ...setup, watchCi: async () => ({ ok: true, status: 1n, headSha: 'abc123' }),
  });
  assert.equal(parsed(nonStringCiStatus).reason, 'ci_failed');
  assert.equal(parsed(nonStringCiStatus).ci, 'fail');
  let fixCalls = 0;
  const priorBuildSelfReview = await runSinglePlanDriver({
    ...setup,
    runBuild: async () => ({ sessionId: 'build-1' }),
    runTests: async () => (fixCalls === 0 ? { ok: false, summary: 'fail' } : { ok: true }),
    runFix: async () => { fixCalls += 1; return { sessionId: 'fix-2' }; },
    runReview: async () => ({ sessionId: 'build-1', verdict: 'pass', headSha: 'abc123' }),
  });
  assert.equal(parsed(priorBuildSelfReview).reason, 'invalid_review_output');
});

test('missing review sessionId and invalid verdict fail closed', async (t) => {
  for (const review of [
    { verdict: 'pass', headSha: 'abc' },
    { sessionId: 'r', verdict: 'unknown', headSha: 'abc' },
  ]) {
    await t.test(JSON.stringify(review), async () => {
      const result = await runSinglePlanDriver({
        root, plan, runBuild: async () => {}, runTests: passingTests,
        runReview: async () => review,
      });
      assert.deepEqual(parsed(result), {
        status: 'needs_decision', stage: 'review', reason: 'invalid_review_output', repairCycles: 0,
      });
    });
  }
});

test('warn pauses unless acceptWarn is true', async () => {
  const run = async (acceptWarn) => runSinglePlanDriver({
    root, plan, acceptWarn, runBuild: async () => {}, runTests: passingTests,
    runReview: async () => ({ sessionId: 'r', verdict: 'warn', summary: 'minor issue', headSha: 'abc' }),
    runPr: async () => ({ url: 'https://example.test/pr/3', headSha: 'abc' }),
  });
  const paused = parsed(await run(false));
  assert.equal(paused.reason, 'review_warn');
  assert.deepEqual(paused.options, ['Repair and re-review', 'Acknowledge and ship']);
  assert.equal(parsed(await run(true)).status, 'pr_open');
});

test('unauthorized merge stops at ready_to_merge without calling runMerge', async () => {
  let mergeCalls = 0;
  const result = await runSinglePlanDriver({
    root, plan, runBuild: async () => {}, runTests: passingTests, runReview: passingReview,
    runPr: async () => ({ url: 'https://example.test/pr/4', headSha: 'abc123' }),
    watchCi: async () => ({ ok: true, headSha: 'abc123' }),
    runMerge: async () => { mergeCalls += 1; },
  });
  assert.equal(parsed(result).status, 'ready_to_merge');
  assert.equal(mergeCalls, 0);
});

test('failing CI and stale head SHA block merge', async (t) => {
  const setup = {
    root, plan, allowMerge: true, runBuild: async () => {}, runTests: passingTests,
    runReview: passingReview, runPr: async () => ({ url: 'https://example.test/pr/5', headSha: 'abc123' }),
    runMerge: async () => assert.fail('merge must not run'),
  };
  await t.test('CI failure', async () => {
    const result = await runSinglePlanDriver({
      ...setup, watchCi: async () => ({ ok: false, status: 'failure', headSha: 'abc123' }),
    });
    assert.equal(parsed(result).reason, 'ci_failed');
  });
  await t.test('stale head SHA', async () => {
    const result = await runSinglePlanDriver({
      ...setup, watchCi: async () => ({ ok: true, status: 'pass', headSha: 'different' }),
    });
    assert.equal(parsed(result).reason, 'stale_head');
  });
});
