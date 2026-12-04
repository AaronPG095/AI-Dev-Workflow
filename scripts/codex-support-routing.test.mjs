import test from 'node:test';
import assert from 'node:assert/strict';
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
