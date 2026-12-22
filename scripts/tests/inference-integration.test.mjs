import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExecutionContext } from '../lib/execution-context.mjs';
import { buildRouterRequest, attributeInferenceUsage } from '../lib/inference-adapter.mjs';

test('buildRouterRequest attaches executionContext and produces revision-aware cacheKey', () => {
  const ctxA = buildExecutionContext({ sessionId: 's1', planId: 'P1', phase: 'implement', revision: 'aaa1111', privacy: 'local' });
  const ctxB = buildExecutionContext({ sessionId: 's1', planId: 'P1', phase: 'implement', revision: 'bbb2222', privacy: 'local' });
  const ctxCloud = buildExecutionContext({ sessionId: 's1', planId: 'P1', phase: 'implement', revision: 'aaa1111', privacy: 'non_sensitive' });

  const reqA1 = buildRouterRequest({ context: ctxA, task: 'summarize', prompt: 'hello\r\nworld ', localAvailable: true });
  const reqA2 = buildRouterRequest({ context: ctxA, task: 'summarize', prompt: 'hello\nworld', localAvailable: true });
  const reqB = buildRouterRequest({ context: ctxB, task: 'summarize', prompt: 'hello\nworld', localAvailable: true });
  const reqC = buildRouterRequest({ context: ctxCloud, task: 'summarize', prompt: 'hello\nworld', localAvailable: false });

  assert.equal(reqA1.ok, true);
  assert.deepEqual(reqA1.executionContext, ctxA);
  assert.equal(reqA1.cacheKey, reqA2.cacheKey);
  assert.match(reqA1.cacheKey, /^[a-f0-9]{64}$/);
  assert.notEqual(reqA1.cacheKey, reqB.cacheKey);
  assert.notEqual(reqA1.cacheKey, reqC.cacheKey);
});

test('buildRouterRequest rejects invalid context and fails closed when local is unavailable', () => {
  assert.throws(() => buildRouterRequest({ context: {} }), /Invalid adw-context\/v1 context/);
  const localCtx = buildExecutionContext({ sessionId: 's2', phase: 'implement', privacy: 'local' });
  assert.deepEqual(buildRouterRequest({ context: localCtx, task: 'commit_msg', prompt: 'diff' }), {
    ok: false,
    blocked: true,
    reason: 'local-unavailable',
    allowCloudFallback: false,
  });
});

test('buildRouterRequest preserves execution privacy and rejects conflicting routing options', () => {
  const localCtx = buildExecutionContext({ sessionId: 's3', phase: 'implement', privacy: 'local' });
  assert.throws(() => buildRouterRequest({ context: localCtx, task: 'summarize', allowCloudFallback: true, localAvailable: true }), /Local privacy forbids cloud fallback/);
  assert.throws(() => buildRouterRequest({ context: localCtx, task: 'summarize', privacy: 'non_sensitive', localAvailable: true }), /privacy must match/);
  const request = buildRouterRequest({ context: localCtx, task: 'summarize', localAvailable: true });
  assert.equal(request.privacy, 'local');
  assert.equal(request.allowCloudFallback, false);
});

test('attributeInferenceUsage aggregates cost, cache hits, tokens, and local/cloud counts by planId', () => {
  const records = [
    { plan_id: 'P1', cache_hit: true, cost_usd: 0, prompt_tokens: 100, completion_tokens: 20, local: true },
    { planId: 'P1', cacheHit: false, costUsd: 0.015, promptTokens: 200, completionTokens: 50, provider: 'cloud' },
    { executionContext: { plan_id: 'P2' }, cached: false, usage: { cost_usd: 0.05, prompt_tokens: 500, completion_tokens: 100 }, source: 'local' },
  ];

  const p1 = attributeInferenceUsage(records, { planId: 'P1' });
  assert.equal(p1.planId, 'P1');
  assert.equal(p1.totalCalls, 2);
  assert.equal(p1.cacheHits, 1);
  assert.equal(p1.cacheHitRate, 0.5);
  assert.equal(p1.totalCostUsd, 0.015);
  assert.equal(p1.promptTokens, 300);
  assert.equal(p1.completionTokens, 70);
  assert.equal(p1.localCalls, 1);
  assert.equal(p1.cloudCalls, 1);

  const empty = attributeInferenceUsage([], { planId: 'P9' });
  assert.equal(empty.totalCalls, 0);
  assert.equal(empty.cacheHitRate, 0);
  assert.equal(empty.totalCostUsd, 0);
  const localTier = attributeInferenceUsage([{ planId: 'P1', tier: 'ollama' }], { planId: 'P1' });
  assert.equal(localTier.localCalls, 1);
  assert.equal(localTier.cloudCalls, 0);
});
