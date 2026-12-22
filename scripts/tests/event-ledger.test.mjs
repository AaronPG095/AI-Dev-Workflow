import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendEvent, exportOtelGenAiSpans, readEvents, summarizeCrossSystemEvents } from '../lib/event-ledger.mjs';

test('appendEvent and readEvents persist normalized append-only JSONL events', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adw-ledger-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const ledgerPath = join(dir, '.adw', 'events.jsonl');

  assert.deepEqual(readEvents(ledgerPath), []);
  assert.throws(() => appendEvent(ledgerPath, { source: 'unknown', type: 'step' }), /Invalid event source/);
  assert.throws(() => appendEvent(ledgerPath, { source: 'adw', type: '' }), /event\.type/);

  appendEvent(ledgerPath, { source: 'adw', type: 'step', session_id: 's1', plan_id: 'P1', phase: 'implement' });
  appendEvent(ledgerPath, { source: 'adw', type: 'review-block', session_id: 's1', plan_id: 'P1', phase: 'review', correction: true });
  appendEvent(ledgerPath, { source: 'context-plane', type: 'map', session_id: 's1', plan_id: 'P1', phase: 'implement' });
  appendEvent(ledgerPath, { source: 'context-plane', type: 'refetch', session_id: 's1', plan_id: 'P1', phase: 'implement', refetch: true });
  appendEvent(ledgerPath, { source: 'router', type: 'inference', session_id: 's1', plan_id: 'P1', phase: 'implement', costUsd: 0.01, cacheHit: true });
  appendEvent(ledgerPath, { source: 'router', type: 'inference', session_id: 's2', plan_id: 'P2', phase: 'implement', costUsd: 0.04, cacheHit: false });

  const all = readEvents(ledgerPath);
  assert.equal(all.length, 6);

  const p1 = summarizeCrossSystemEvents(all, { planId: 'P1' });
  assert.equal(p1.totalEvents, 5);
  assert.equal(p1.joinedSessions, 1);
  assert.deepEqual(p1.eventCountsBySource, { adw: 2, 'context-plane': 2, router: 1 });
  assert.equal(p1.totalCostUsd, 0.01);
  assert.equal(p1.cacheHitRate, 1);
  assert.equal(p1.refetchRate, 0.5);
  assert.equal(p1.correctionRate, 0.5);

  const overall = summarizeCrossSystemEvents(all);
  assert.equal(overall.totalEvents, 6);
  assert.equal(overall.joinedSessions, 2);
  assert.equal(overall.totalCostUsd, 0.05);
  assert.equal(overall.cacheHitRate, 0.5);
});

test('readEvents skips malformed JSONL lines and exportOtelGenAiSpans enforces NO_CONTENT default', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adw-ledger-otel-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const ledgerPath = join(dir, 'events.jsonl');

  appendEvent(ledgerPath, {
    source: 'router',
    type: 'inference',
    session_id: 's1',
    plan_id: 'P1',
    phase: 'implement',
    costUsd: 0.02,
    cacheHit: true,
    metadata: {
      provider: 'ollama',
      model: 'gemma4:e2b',
      inputTokens: 120,
      outputTokens: 40,
      cacheReadInputTokens: 60,
      inputMessages: [{ role: 'user', content: 'secret prompt' }],
      outputMessages: [{ role: 'assistant', content: 'secret reply' }],
    },
  });
  appendFileSync(ledgerPath, '{not valid json\n', 'utf8');
  appendEvent(ledgerPath, { source: 'context-plane', type: 'map', session_id: 's1', plan_id: 'P1', phase: 'implement' });

  const events = readEvents(ledgerPath);
  assert.equal(events.length, 2);

  const noContent = exportOtelGenAiSpans(events);
  assert.equal(noContent.length, 2);
  assert.equal(noContent[0].name, 'chat gemma4:e2b');
  assert.equal(noContent[0].attributes['gen_ai.operation.name'], 'chat');
  assert.equal(noContent[0].attributes['gen_ai.usage.input_tokens'], 120);
  assert.equal(noContent[0].attributes['gen_ai.usage.cache_read.input_tokens'], 60);
  assert.equal(noContent[0].attributes['gen_ai.input.messages'], undefined);
  assert.equal(noContent[0].attributes['gen_ai.output.messages'], undefined);
  assert.equal(noContent[1].attributes['gen_ai.operation.name'], 'execute_tool');

  const withContent = exportOtelGenAiSpans(events, { captureContent: 'SPAN_ONLY', planId: 'P1' });
  assert.equal(withContent.length, 2);
  assert.match(withContent[0].attributes['gen_ai.input.messages'], /secret prompt/);
  assert.match(withContent[0].attributes['gen_ai.output.messages'], /secret reply/);
});
