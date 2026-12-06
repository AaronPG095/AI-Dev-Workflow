import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  extractCodexDiagnosisEvidence,
  normalizeGatekeeperChunk,
  prepareCodexDiagnosisFallback,
  validateCodexDiagnosisFallback,
} from './lib/codex-diagnosis.mjs';
import { callLocalRouter } from './lib/codex-diagnosis-mcp.mjs';
import {
  createCodexSupportReceipt,
  evaluateVerifiedFreeFixture,
  prepareCodexSupportRequest,
  resolveCodexSupportTask,
  validateCodexSupportResult,
} from './lib/codex-support-routing.mjs';

const config = {
  agentic: {
    modelProfiles: {
      codex: { offload: { privacy: 'local', tasks: ['commit_msg', 'log_trim', 'classify'] } },
    },
  },
};

test('resolves only the configured Codex support allowlist with local privacy', () => {
  assert.deepEqual(resolveCodexSupportTask(config, 'classify'), { eligible: true, category: 'classify', privacy: 'local' });
  assert.equal(resolveCodexSupportTask(config, 'planning').eligible, false);
  assert.equal(resolveCodexSupportTask({ ...config, agentic: { modelProfiles: { codex: { offload: { privacy: 'remote', tasks: ['classify'] } } } } }, 'classify').reason, 'privacy_not_local');
});

test('uses deterministic transforms when sufficient', () => {
  const commit = prepareCodexSupportRequest({ config, category: 'commit_msg', input: { type: 'fix', scope: 'router', summary: 'reject invalid labels' } });
  assert.deepEqual(commit.result, { value: 'fix(router): reject invalid labels' });
  assert.equal(commit.mode, 'script');

  const log = prepareCodexSupportRequest({ config, category: 'log_trim', input: { text: 'noise\r\nok\r\nkeep', maxChars: 8 } });
  assert.deepEqual(log.result, { value: 'ok\nkeep', truncated: true });

  const classification = prepareCodexSupportRequest({ config, category: 'classify', input: { value: 'bug', allowedLabels: ['bug', 'feature'], rules: [{ when: 'bug', label: 'bug' }] } });
  assert.deepEqual(classification.result, { value: ['bug'] });
  const invalidLabels = prepareCodexSupportRequest({ config, category: 'classify', input: { value: '', allowedLabels: [''], rules: [{ when: '', label: '' }], prompt: 'classify' } });
  assert.equal(invalidLabels.eligible, false);
});

test('prepares local only MCP requests for eligible tasks without invoking transport', () => {
  for (const category of ['commit_msg', 'log_trim', 'classify']) {
    const request = prepareCodexSupportRequest({ config, category, input: { prompt: 'Summarize this mechanical request', allowedLabels: ['bug', 'feature'] } });
    assert.equal(request.mode, 'mcp_request');
    assert.equal(request.tool, 'offload_llm');
    assert.equal(request.privacy, 'local');
    assert.equal(request.transportInvoked, false);
    assert.equal(request.request.task, category);
    const expected = category === 'classify'
      ? { task: category, prompt: 'Summarize this mechanical request', privacy: 'local', labels: ['bug', 'feature'] }
      : { task: category, prompt: 'Summarize this mechanical request', privacy: 'local' };
    assert.deepEqual(request.request, expected);
    assert.equal('allow_free_cloud' in request.request, false);
    assert.equal('semantic_cache' in request.request, false);
  }
  assert.deepEqual(
    prepareCodexSupportRequest({ config, category: 'planning', input: { prompt: 'plan' } }),
    { eligible: false, reason: 'unsupported_category', fallback: 'continue_in_codex' },
  );
  assert.equal(prepareCodexSupportRequest({ config, category: 'classify', input: { prompt: 'classify' } }).eligible, false);
});

test('validates category contracts and falls back on malformed or out of set output', () => {
  assert.equal(validateCodexSupportResult({ category: 'commit_msg', output: 'fix(router): reject invalid labels' }).accepted, true);
  assert.equal(validateCodexSupportResult({ category: 'commit_msg', output: 'This is not conventional' }).accepted, false);
  assert.equal(validateCodexSupportResult({ category: 'log_trim', output: 'short', sourceText: 'prefix\r\nshort', maxChars: 5 }).accepted, true);
  assert.equal(validateCodexSupportResult({ category: 'log_trim', output: 'short\nshort', sourceText: 'short\r\nshort', maxChars: 11 }).accepted, true);
  assert.equal(validateCodexSupportResult({ category: 'log_trim', output: 'fabricated', sourceText: 'real output', maxChars: 12 }).accepted, false);
  assert.equal(validateCodexSupportResult({ category: 'log_trim', output: '', sourceText: 'some output', maxChars: 12 }).accepted, false);
  assert.equal(validateCodexSupportResult({ category: 'log_trim', output: 'too long', sourceText: 'too long', maxChars: 5 }).accepted, false);
  assert.equal(validateCodexSupportResult({ category: 'classify', output: ['bug'], allowedLabels: ['bug', 'feature'] }).accepted, true);
  const rejected = validateCodexSupportResult({ category: 'classify', output: ['bug', 'secret'], allowedLabels: ['bug', 'feature'] });
  assert.equal(rejected.accepted, false);
  assert.equal(rejected.reason, 'classification_out_of_set_or_malformed');
  assert.equal(rejected.fallback, 'continue_in_codex');
  assert.equal(validateCodexSupportResult({ category: 'classify', output: [''], allowedLabels: [''] }).accepted, false);
  assert.equal(validateCodexSupportResult({ category: 'commit_msg', output: 'fix: summary\u2028second line' }).accepted, false);
  assert.deepEqual(
    validateCodexSupportResult({ category: 'classify', routerAvailable: false }),
    { accepted: false, reason: 'router_unavailable', fallback: 'continue_in_codex' },
  );
});

test('records attempt and acceptance separately with metadata only', () => {
  const attempt = createCodexSupportReceipt({ phase: 'attempt', category: 'classify', provider: 'local-fixture', model: 'fixture-v1', privacy: 'local', status: 'requested', prompt: 'private prompt', timestamp: '2026-12-04T00:00:00.000Z' });
  const acceptance = createCodexSupportReceipt({ phase: 'acceptance', category: 'classify', provider: 'local-fixture', model: 'fixture-v1', status: 'rejected', reason: 'out_of_set', output: ['private'] });
  assert.equal(attempt.phase, 'attempt');
  assert.equal(acceptance.phase, 'acceptance');
  assert.equal('prompt' in attempt, false);
  assert.equal('output' in acceptance, false);
  assert.throws(() => createCodexSupportReceipt({ phase: 'attempt', category: 'classify', reason: 'private prompt text' }), /metadata token/);
  assert.throws(() => createCodexSupportReceipt({ phase: 'attempt', category: 'classify', privacy: 'remote' }), /privacy must be local/);
  assert.throws(() => createCodexSupportReceipt({ phase: 'request', category: 'classify' }), /phase/);
});

test('verified free eligibility stays fixture only and fails closed', () => {
  const now = Date.parse('2026-12-04T00:00:00.000Z');
  const good = {
    approved: true,
    privacy: 'local',
    sensitive: false,
    provider: 'named-provider',
    providerAvailable: true,
    pricing: { verifiedAt: '2026-12-03T23:30:00.000Z', price: 0 },
    cap: { enforced: true, maxCharge: 0, spent: 0, exhausted: false },
  };
  const accepted = evaluateVerifiedFreeFixture(good, { now });
  assert.equal(accepted.fixtureEligible, true);
  assert.equal(accepted.remoteRequestAllowed, false);

  const denied = [
    { ...good, approved: false },
    { ...good, privacy: 'remote' },
    { ...good, sensitive: true },
    { ...good, provider: '' },
    { ...good, providerAvailable: false },
    { ...good, pricing: { price: 0 } },
    { ...good, pricing: { verifiedAt: '2026-12-01T00:00:00.000Z', price: 0 } },
    { ...good, pricing: { ...good.pricing, price: 0.01 } },
    { ...good, cap: { enforced: false, maxCharge: 0, spent: 0 } },
    { ...good, cap: { enforced: true, maxCharge: 0, spent: 0, exhausted: true } },
    { ...good, cap: { enforced: true, maxCharge: 0, exhausted: false } },
  ];
  for (const fixture of denied) {
    const result = evaluateVerifiedFreeFixture(fixture, { now });
    assert.equal(result.fixtureEligible, false);
    assert.equal(result.remoteRequestAllowed, false);
    assert.ok(result.reasons.length > 0);
  }
  for (const options of [
    { now: Number.NaN },
    { now, maxPricingAgeMs: Number.NaN },
    { now, maxPricingAgeMs: -1 },
  ]) {
    const result = evaluateVerifiedFreeFixture(good, options);
    assert.equal(result.fixtureEligible, false);
    assert.equal(result.remoteRequestAllowed, false);
  }
});

test('diagnosis selects mismatch and stack evidence while retaining raw artifact identity and exit status', () => {
  const rawText = normalizeGatekeeperChunk('[art_fixture mode=line_range lines=9/9]\n L1: ok 1 - setup\n L2: not ok 2 - compare values\n L3:   AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n L4:   + actual\n L5:   - expected\n L6:   at TestContext.<anonymous> (test.js:8:3)\n L7:   at run (runner.js:2:1)\n L8: \n L9: noise after failure');
  const result = extractCodexDiagnosisEvidence({ exitCode: 1, rawText, artifactId: 'artifact-42', maxChars: 4000 });
  assert.equal(result.exitCode, 1);
  assert.equal(result.artifactId, 'artifact-42');
  assert.equal(result.rawEvidenceAvailable, true);
  assert.equal(result.selection, 'specific_failure');
  assert.match(result.evidence, /not ok 2 - compare values/);
  assert.match(result.evidence, /Expected values to be strictly equal/);
  assert.match(result.evidence, /at TestContext/);
  assert.match(result.evidence, /test\.js:8:3/);
  assert.doesNotMatch(result.evidence, /noise after failure/);
  assert.doesNotMatch(result.evidence, /L\d+:/);
  assert.equal(extractCodexDiagnosisEvidence({ exitCode: 0, rawText: 'ok', artifactId: 'a' }).status, 'passed');
});

test('diagnosis keeps the complete TAP failure block across blank lines', () => {
  const rawText = normalizeGatekeeperChunk(String.raw`[art_fixture mode=line_range lines=20/20]
 L1: TAP version 13
 L2: # Subtest: normalizes carriage returns in multi-line labels
 L3: not ok 1 - normalizes carriage returns in multi-line labels
 L4:   ---
 L5:   location: 'diagnosis.test.mjs:4:1'
 L6:   error: |-
 L7:     Expected values to be strictly deep-equal:
 L8:     + actual - expected
 L9: ${' '.repeat(4)}
 L10:       [
 L11:     +   'north\r',
 L12:     -   'north',
 L13:         'south'
 L14:       ]
 L15: ${' '.repeat(4)}
 L16:   name: 'AssertionError'
 L17:   stack: |-
 L18:     at TestContext.<anonymous> (diagnosis.test.mjs:6:10)
 L19:   ...
 L20: 1..1`);
  const result = extractCodexDiagnosisEvidence({ exitCode: 1, rawText, artifactId: 'tap-artifact' });

  assert.equal(result.selection, 'tap_failure');
  assert.match(result.evidence, /not ok 1 - normalizes carriage returns in multi-line labels/);
  assert.match(result.evidence, /location: 'diagnosis\.test\.mjs:4:1'/);
  assert.match(result.evidence, /Expected values to be strictly deep-equal/);
  assert.match(result.evidence, /\+\s+'north\\r'/);
  assert.match(result.evidence, /-\s+'north'/);
  assert.match(result.evidence, /diagnosis\.test\.mjs:6:10/);
  assert.match(result.evidence, /error: \|-\n\s+Expected[\s\S]*\n\s*\n\s+\[/);
  assert.doesNotMatch(result.evidence, /1\.\.1/);
});

test('diagnosis marks open or oversized TAP blocks ambiguous and strips FTS match markers', () => {
  const truncated = normalizeGatekeeperChunk(`[art_fixture mode=query matches=3]\n L498: TAP version 13\n*L499: not ok 1 - incomplete assertion\n*L500:   ---`);
  const openResult = extractCodexDiagnosisEvidence({ exitCode: 1, rawText: truncated, artifactId: 'tap-open' });

  assert.equal(openResult.ambiguous, true);
  assert.equal(openResult.reason, 'incomplete_tap_failure');
  assert.equal(openResult.evidence, '');
  assert.match(openResult.sourceText, /not ok 1 - incomplete assertion\n\s+---/);
  assert.doesNotMatch(openResult.sourceText, /\*L\d+:/);

  const oversized = extractCodexDiagnosisEvidence({
    exitCode: 1,
    rawText: 'TAP version 13\nnot ok 1 - full failure\n  ---\n  error: |\n    Expected: a\n    Actual: b\n  ...',
    artifactId: 'tap-large',
    maxChars: 20,
  });
  assert.equal(oversized.ambiguous, true);
  assert.equal(oversized.reason, 'incomplete_tap_failure');
  assert.equal(oversized.evidence, '');
});

test('ambiguous diagnosis prepares only the configured local log_trim fallback and validates it', () => {
  const diagnosis = extractCodexDiagnosisEvidence({ exitCode: 2, rawText: 'worker output with no matching marker text', artifactId: 'artifact-43' });
  const fallback = prepareCodexDiagnosisFallback({ config, diagnosis, maxChars: 60 });
  assert.equal(fallback.mode, 'mcp_request');
  assert.equal(fallback.request.task, 'log_trim');
  assert.equal(fallback.request.privacy, 'local');
  assert.equal(fallback.transportInvoked, false);
  assert.equal(fallback.exitCode, 2);
  assert.equal(fallback.artifactId, 'artifact-43');
  assert.equal('allow_free_cloud' in fallback.request, false);
  assert.equal('semantic_cache' in fallback.request, false);

  const accepted = validateCodexDiagnosisFallback({ output: 'worker output with no matching marker text', sourceText: diagnosis.sourceText, maxChars: 60 });
  assert.equal(accepted.accepted, true);
  assert.equal(validateCodexDiagnosisFallback({ output: 'invented failure', sourceText: diagnosis.sourceText, maxChars: 60 }).accepted, false);
  assert.deepEqual(validateCodexDiagnosisFallback({ routerAvailable: false }), {
    accepted: false, reason: 'router_unavailable', fallback: 'continue_in_codex',
  });
});

test('local MCP stdio output separates the router receipt before validating exact and fabricated lines', async () => {
  const fixtureDir = mkdtempSync(join(tmpdir(), 'codex-diagnosis-mcp-'));
  const fixturePath = join(fixtureDir, 'server.mjs');
  writeFileSync(fixturePath, `
    import { createInterface } from 'node:readline';
    const input = createInterface({ input: process.stdin });
    input.on('line', (line) => {
      const request = JSON.parse(line);
      if (request.method === 'initialize') {
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: { protocolVersion: '2024-11-05', capabilities: {}, serverInfo: { name: 'fixture', version: '1' } } }) + '\\n');
      } else if (request.method === 'tools/call') {
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: { structuredContent: { output: process.env.DIAG_MCP_OUTPUT }, content: [{ type: 'text', text: process.env.DIAG_MCP_OUTPUT }] } }) + '\\n');
      }
    });
  `);
  try {
    for (const [routerText, expected] of [
      ['[provider=ollama, model=gemma4:e2b, cache=miss]\nExpected north\nActual north with carriage return', true],
      ['[provider=ollama, model=gemma4:e2b, cache=miss]\nInvented output', false],
    ]) {
      const routed = await callLocalRouter(fixturePath, { task: 'log_trim', prompt: 'fixture', privacy: 'local' }, {
        env: { ...process.env, DIAG_MCP_OUTPUT: routerText },
        timeoutMs: 2000,
      });
      const validation = validateCodexDiagnosisFallback({
        output: routed.output,
        sourceText: 'Expected north\nActual north with carriage return',
        maxChars: 100,
      });
      assert.equal(validation.accepted, expected);
      assert.equal(routed.routerAvailable, true);
      assert.doesNotMatch(routed.output, /^\[provider=/u);
    }
  } finally {
    rmSync(fixturePath, { force: true });
    rmdirSync(fixtureDir);
  }
});
