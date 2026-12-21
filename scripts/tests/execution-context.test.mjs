import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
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

test('start, resume, and route emit validated adw-context/v1 executionContext', (t) => {
  const scriptsDir = dirname(dirname(fileURLToPath(import.meta.url)));
  const ticketMjs = join(scriptsDir, 'ticket.mjs');
  const root = mkdtempSync(join(tmpdir(), 'adw-ctx-cli-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  mkdirSync(join(root, 'docs/plans'), { recursive: true });
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'scripts/ticket.config.json'), JSON.stringify({
    prefix: 'TST',
    tracker: 'local',
    protectedBranches: ['main'],
    roadmap: { enforce: false },
  }), 'utf8');
  const planRel = 'docs/plans/TST-Plan-Ctx-2026-12.plan.md';
  writeFileSync(join(root, planRel), [
    '---',
    'title: Plan - Feature: Context Emit',
    'ticket: local://TST:Ctx',
    'status: planned',
    '---',
    '# Context Emit',
    '## Acceptance criteria',
    '- [ ] AC1: Emits context',
    '## Steps',
    '- [ ] Emit (AC1)',
  ].join('\n'), 'utf8');

  const env = { ...process.env, ADW_REPO_ROOT: root, ADW_GLOBAL: '1' };
  const gitOpts = { cwd: root, stdio: 'pipe' };
  execFileSync('git', ['init', '-b', 'main'], gitOpts);
  execFileSync('git', ['config', 'user.email', 'test@example.com'], gitOpts);
  execFileSync('git', ['config', 'user.name', 'Test'], gitOpts);
  execFileSync('git', ['add', '.'], gitOpts);
  execFileSync('git', ['commit', '-m', 'init'], gitOpts);
  execFileSync('git', ['checkout', '-b', 'feat/ctx'], gitOpts);

  const runCli = (args) => spawnSync(process.execPath, [ticketMjs, ...args], { cwd: root, encoding: 'utf8', env });

  const startRes = runCli(['start', planRel, '--json']);
  assert.equal(startRes.status, 0, startRes.stderr || startRes.stdout);
  const startJson = JSON.parse(startRes.stdout);
  assert.equal(validateExecutionContext(startJson.executionContext).ok, true);
  assert.equal(startJson.executionContext.phase, 'implement');

  const resumeRes = runCli(['resume', planRel, '--json']);
  assert.equal(resumeRes.status, 0, resumeRes.stderr || resumeRes.stdout);
  const resumeJson = JSON.parse(resumeRes.stdout);
  assert.equal(validateExecutionContext(resumeJson.executionContext).ok, true);
  assert.equal(resumeJson.executionContext.phase, 'implement');

  const routeTaskRes = runCli(['route', '--task', 'commit_msg', '--privacy', 'local', '--json']);
  assert.equal(routeTaskRes.status, 0, routeTaskRes.stderr || routeTaskRes.stdout);
  const routeTaskJson = JSON.parse(routeTaskRes.stdout);
  assert.equal(validateExecutionContext(routeTaskJson.executionContext).ok, true);
  assert.equal(routeTaskJson.executionContext.privacy, 'local');

  const routeRoleRes = runCli(['route', '--client', 'codex', '--role', 'reviewer', '--json']);
  assert.equal(routeRoleRes.status, 0, routeRoleRes.stderr || routeRoleRes.stdout);
  const routeRoleJson = JSON.parse(routeRoleRes.stdout);
  assert.equal(validateExecutionContext(routeRoleJson.executionContext).ok, true);
  assert.equal(routeRoleJson.executionContext.phase, 'review');

  const routeTextRes = runCli(['route', '--client', 'codex', '--role', 'reviewer', '--text']);
  assert.equal(routeTextRes.status, 0, routeTextRes.stderr || routeTextRes.stdout);
  assert.match(routeTextRes.stdout.trim(), /^-m \S+$/);
});
