import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExecutionContext } from '../lib/execution-context.mjs';
import { buildBoundedContextRequest, summarizeContextPack } from '../lib/context-plane-adapter.mjs';

const context = buildExecutionContext({
  sessionId: 'context-test',
  planId: 'ADW-Plan-Context-Test',
  phase: 'implement',
  privacy: 'local',
  budget: { context_tokens: 4 },
});

test('buildBoundedContextRequest applies the context budget and records deterministic truncation', () => {
  const first = buildBoundedContextRequest({ context, query: 'abcdefghijklmnopqrst', maxTokens: 10, path: 'scripts' });
  const second = buildBoundedContextRequest({ context, query: 'abcdefghijklmnopqrst', maxTokens: 10, path: 'scripts' });

  assert.deepEqual(first, second);
  assert.equal(first.request.maxTokens, 4);
  assert.equal(first.request.query, 'abcdefghijklmnop');
  assert.equal(first.usage.truncated, true);
  assert.equal(first.ledger[0].type, 'request');
  assert.equal(first.gaps[0].reason, 'request-exceeded-token-budget');
});

test('summarizeContextPack budgets repo maps and impact entries and records usage and gaps', () => {
  const summaryContext = buildExecutionContext({ sessionId: 'context-summary', phase: 'implement', budget: { context_tokens: 50 } });
  const result = summarizeContextPack({
    context: summaryContext,
    maxTokens: 50,
    pack: {
      repo_map: [{ path: 'scripts/lib/context-plane-adapter.mjs', content: 'abcdefgh' }],
      impact: [{ repo: 'AI-Dev-Workflow', content: 'efghijklmnop' }],
    },
  });

  assert.equal(result.degraded, false);
  assert.equal(result.entries.length, 2);
  assert.equal(result.entries[0].type, 'repo_map');
  assert.equal(result.entries[1].type, 'impact');
  assert.ok(result.usage.usedTokens <= result.usage.maxTokens);
  assert.ok(result.ledger.some((entry) => entry.type === 'usage'));
  assert.ok(result.ledger.some((entry) => entry.type === 'gap'));
  assert.equal(result.usage.truncated, true);
});

test('summarizeContextPack degrades without throwing when ContextPlane is unavailable', () => {
  const result = summarizeContextPack({ context, available: false });

  assert.deepEqual(result, {
    degraded: true,
    reason: 'context-plane-unavailable',
    entries: [],
    gaps: [{ type: 'availability', reason: 'context-plane-unavailable' }],
    ledger: [{ type: 'gap', session_id: 'context-test', plan_id: 'ADW-Plan-Context-Test', reason: 'context-plane-unavailable' }],
    usage: { maxTokens: 4, usedTokens: 0, truncated: false },
  });
});

test('adapter enforces zero budgets and never splits a surrogate pair', () => {
  const empty = buildBoundedContextRequest({ context, query: 'anything', maxTokens: 0 });
  assert.equal(empty.request.query, '');
  assert.equal(empty.usage.maxTokens, 0);
  assert.equal(empty.usage.usedTokens, 0);

  const unicode = buildBoundedContextRequest({ context, query: 'a😀', maxTokens: 1 });
  assert.equal(unicode.request.query, 'a');
  assert.equal(unicode.request.query.includes('\uD83D'), false);
});

test('summaries omit oversized source fields and preserve provider gap reasons', () => {
  const summaryContext = buildExecutionContext({ sessionId: 'context-provider-gap', phase: 'implement', budget: { context_tokens: 20 } });
  const result = summarizeContextPack({
    context: summaryContext,
    maxTokens: 20,
    pack: {
      entries: [{ type: 'impact', text: 'abcd', edges: Array.from({ length: 100 }, (_, index) => ({ index, detail: 'unbounded' })) }],
      gaps: [{ reason: 'partial-coverage', internal: 'extra payload' }],
    },
  });

  assert.equal(Object.hasOwn(result.entries[0], 'edges'), false);
  assert.ok(Buffer.byteLength(JSON.stringify(result.entries[0]), 'utf8') <= result.usage.maxTokens * 4);
  assert.ok(result.gaps.some((gap) => gap.reason === 'partial-coverage'));
  assert.ok(result.ledger.some((entry) => entry.type === 'gap' && entry.reason === 'partial-coverage'));
  assert.equal(result.usage.truncated, true);
});

test('provider gaps do not count as token truncation when all entries fit', () => {
  const result = summarizeContextPack({
    context: buildExecutionContext({ sessionId: 'context-provider-only', phase: 'implement', budget: { context_tokens: 100 } }),
    maxTokens: 100,
    pack: { entries: [{ type: 'map', text: 'short' }], gaps: [{ reason: 'partial-coverage' }] },
  });

  assert.equal(result.usage.truncated, false);
  assert.equal(result.gaps[0].type, 'provider');
});

test('upstream truncation gap types remain visible in the ledger', () => {
  const result = summarizeContextPack({
    context: buildExecutionContext({ sessionId: 'context-upstream-gap', phase: 'implement', budget: { context_tokens: 100 } }),
    maxTokens: 100,
    pack: { entries: [{ type: 'map', text: 'short' }], gaps: [{ type: 'truncation', reason: 'provider-budget' }] },
  });

  assert.equal(result.gaps[0].type, 'truncation');
  assert.equal(result.gaps[0].source, 'provider');
  assert.equal(result.usage.truncated, true);
  assert.ok(result.ledger.some((entry) => entry.type === 'gap' && entry.gap_type === 'truncation'));
});

test('adapter rejects malformed execution contexts', () => {
  assert.throws(() => buildBoundedContextRequest({ context: {} }), /Invalid adw-context\/v1 context/);
});
