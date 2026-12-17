import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  EXECUTION_CONTEXT_SCHEMA,
  buildExecutionContext,
  validateExecutionContext,
  assertLocalPrivacy,
  discoverSiblingTools,
} from '../lib/execution-context.mjs';

test('buildExecutionContext and validateExecutionContext handle valid and invalid payloads', () => {
  const ctx = buildExecutionContext({
    planId: 'ADW-Plan-Test-2026-12',
    phase: 'implement',
    revision: 'abc1234',
    privacy: 'local',
    budget: { frontier_tokens: 30000, context_tokens: 12000 },
    sessionId: 'sess-1',
  });
  assert.equal(ctx.schema_version, EXECUTION_CONTEXT_SCHEMA);
  assert.equal(validateExecutionContext(ctx).ok, true);

  const bad = validateExecutionContext({ schema_version: 'wrong', session_id: '', phase: 'nope', privacy: 'public' });
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.length, 4);
});

test('assertLocalPrivacy fails closed when privacy is local and localAvailable is false', () => {
  const localCtx = buildExecutionContext({ privacy: 'local', sessionId: 's1' });
  assert.deepEqual(assertLocalPrivacy(localCtx, { localAvailable: false }), {
    ok: false,
    reason: 'local-unavailable',
    allowCloudFallback: false,
  });
  assert.deepEqual(assertLocalPrivacy(localCtx, { localAvailable: true }), { ok: true });

  const cloudCtx = buildExecutionContext({ privacy: 'non_sensitive', sessionId: 's2' });
  assert.deepEqual(assertLocalPrivacy(cloudCtx, { localAvailable: false }), { ok: true });
});

test('discoverSiblingTools finds Local-LLM-Router-Proxy, Context-Gatekeeper-MCP, and config overrides', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'adw-siblings-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const adwDir = join(root, 'AI-Dev-Workflow');
  const routerDir = join(root, 'Local-LLM-Router-Proxy');
  const cgkDir = join(root, 'Context-Gatekeeper-MCP');
  const customRouterDir = join(root, 'Custom-Router');
  mkdirSync(adwDir);
  mkdirSync(routerDir);
  mkdirSync(cgkDir);
  mkdirSync(customRouterDir);

  const fakeGit = (args, { cwd }) => {
    if (args[0] === 'symbolic-ref') return 'main';
    if (args[0] === 'rev-parse') return cwd.includes('Custom') ? '9999999' : '1234567';
    if (args[0] === 'status') return '';
    return '';
  };

  const found = discoverSiblingTools({ repoRoot: adwDir, gitFn: fakeGit });
  assert.equal(found.length, 3);
  assert.equal(found[1].present, true);
  assert.equal(found[1].dir, routerDir);
  assert.equal(found[2].present, true);
  assert.equal(found[2].dir, cgkDir);

  const overridden = discoverSiblingTools({
    repoRoot: adwDir,
    config: { toolchain: { siblings: { 'local-llm-router': 'Custom-Router' } } },
    gitFn: fakeGit,
  });
  assert.equal(overridden[1].dir, customRouterDir);
  assert.equal(overridden[1].head, '9999999');
});
