import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const mcpScript = join(repoRoot, 'scripts', 'mcp', 'adw-mcp.mjs');

test('adw-mcp exposes outputSchema, returns structuredContent, and emits progress notifications', async (t) => {
  const fixtureDir = mkdtempSync(join(tmpdir(), 'adw-mcp-fixture-'));
  mkdirSync(join(fixtureDir, 'docs', 'plans'), { recursive: true });
  writeFileSync(join(fixtureDir, 'docs', 'ROADMAP.md'), '# Fixture Roadmap\n\n## Active Milestone\n\n### 9.2.0 — Fixture\n', 'utf8');
  writeFileSync(join(fixtureDir, 'docs', 'plans', 'TST-Plan-Active.plan.md'), '---\ntitle: Active Fixture\nstatus: in-progress\n---\n# Active\n', 'utf8');
  const child = spawn(process.execPath, [mcpScript], { cwd: fixtureDir, stdio: ['pipe', 'pipe', 'pipe'] });
  const closed = new Promise((resolve) => child.once('close', resolve));
  t.after(async () => {
    child.kill();
    await closed;
    rmSync(fixtureDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  let stderr = '';
  let exitError = null;
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
  child.on('exit', (code, signal) => {
    if (code !== 0 && code !== null) {
      exitError = new Error(`adw-mcp exited with code ${code} (${signal}): ${stderr}`);
      for (const w of waiters.splice(0)) w();
    }
  });
  const rl = createInterface({ input: child.stdout });
  const messages = [];
  const waiters = [];
  rl.on('line', (line) => {
    const msg = JSON.parse(line);
    messages.push(msg);
    for (const w of waiters.splice(0)) w();
  });
  const waitForId = async (id) => {
    while (!messages.some((m) => m.id === id)) {
      if (exitError) throw exitError;
      await new Promise((r) => waiters.push(r));
    }
    return messages.find((m) => m.id === id);
  };

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'initialize', params: {} })}\n`);
  const initializeRes = await waitForId(11);
  assert.deepEqual(initializeRes.result.capabilities.prompts, {});

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 12, method: 'prompts/list', params: {} })}\n`);
  const promptsRes = await waitForId(12);
  assert.equal(promptsRes.result.prompts.length, 13);
  assert.ok(promptsRes.result.prompts.every((prompt) => prompt.arguments[0].name === 'arguments'));

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 13, method: 'prompts/get', params: { name: 'adw-help', arguments: { arguments: '--compact' } } })}\n`);
  const promptGetRes = await waitForId(13);
  assert.equal(promptGetRes.result.messages[0].role, 'user');
  assert.equal(promptGetRes.result.messages[0].content.type, 'text');
  assert.match(promptGetRes.result.messages[0].content.text, /# \/adw-help/);
  assert.match(promptGetRes.result.messages[0].content.text, /Arguments: --compact/);

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 14, method: 'prompts/get', params: { name: 'adw-unknown' } })}\n`);
  const unknownPromptRes = await waitForId(14);
  assert.equal(unknownPromptRes.error.code, -32602);

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 15, method: 'resources/read', params: { uri: 'adw://state/roadmap' } })}\n`);
  const roadmapRes = await waitForId(15);
  assert.equal(roadmapRes.result.contents[0].uri, 'adw://state/roadmap');
  assert.match(roadmapRes.result.contents[0].text, /9\.2\.0 — Fixture/);

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 16, method: 'resources/read', params: { uri: 'adw://state/active-plan' } })}\n`);
  const activePlanRes = await waitForId(16);
  assert.equal(activePlanRes.result.contents[0].uri, 'adw://state/active-plan');
  assert.match(activePlanRes.result.contents[0].text, /status: in-progress/);

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })}\n`);
  const listRes = await waitForId(1);
  assert.equal(listRes.result.tools.length, 6);
  for (const tool of listRes.result.tools) {
    assert.ok(tool.outputSchema, `${tool.name} missing outputSchema`);
    assert.equal(tool.outputSchema.type, 'object');
  }

  child.stdin.write(`${JSON.stringify({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: {
      name: 'adw_status',
      arguments: { action: 'eval', cwd: repoRoot, args: ['--tasks', '--json'] },
      _meta: { progressToken: 'tok-81' },
    },
  })}\n`);
  const callRes = await waitForId(2);
  assert.equal(callRes.result.isError, false);
  assert.equal(callRes.result.structuredContent.ok, true);
  assert.equal(callRes.result.structuredContent.exitCode, 0);
  assert.equal(callRes.result.structuredContent.data.passed, 8);

  const progress = messages.filter((m) => m.method === 'notifications/progress' && m.params.progressToken === 'tok-81');
  assert.equal(progress.length, 2);
  assert.ok(progress[0].params.progress < progress[1].params.progress);
});
