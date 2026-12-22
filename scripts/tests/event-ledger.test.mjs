import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendEvent, readEvents, summarizeCrossSystemEvents } from '../lib/event-ledger.mjs';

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
