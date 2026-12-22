import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTrajectory, recordTrajectoryStep, replayTrajectory } from '../lib/trajectory-replay.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const ticketCli = join(repoRoot, 'scripts', 'ticket.mjs');

test('recordTrajectoryStep strips raw prompts/messages and readTrajectory skips malformed lines', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adw-traj-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const filePath = join(dir, 'trajectory.jsonl');

  recordTrajectoryStep(filePath, {
    phase: 'implement',
    action: 'route',
    plan_id: 'P1',
    privacy: 'local',
    tier: 'ollama',
    costUsd: 0.01,
    prompt: 'SECRET PROMPT',
    messages: [{ role: 'user', content: 'SECRET' }],
  });
  appendFileSync(filePath, '{bad json\n', 'utf8');
  recordTrajectoryStep(filePath, { phase: 'review', action: 'review', plan_id: 'P1', verdict: 'block', ok: true });
  recordTrajectoryStep(filePath, { phase: 'review', action: 'review', plan_id: 'P1', verdict: 'pass', ok: true });

  const steps = readTrajectory(filePath);
  assert.equal(steps.length, 3);
  assert.equal(steps[0].prompt, undefined);
  assert.equal(steps[0].messages, undefined);
  const score = replayTrajectory(steps, { maxCostUsd: 0.05 });
  assert.equal(score.ok, true);
  assert.equal(score.totalCostUsd, 0.01);
  assert.equal(score.privacyViolations, 0);
});

test('replayTrajectory flags privacy violation, unresolved block, and budget overrun', () => {
  const bad = replayTrajectory([
    { phase: 'implement', action: 'call', privacy: 'local', usedCloud: true, costUsd: 0.2, ok: true },
    { phase: 'review', action: 'review', verdict: 'block', ok: false },
  ], { maxCostUsd: 0.1 });
  assert.equal(bad.ok, false);
  assert.equal(bad.privacyViolations, 1);
  assert.ok(bad.findings.includes('unresolved-review-block'));
  assert.ok(bad.findings.includes('terminal-step-failed'));
  assert.ok(bad.findings.some((f) => f.startsWith('cost-above-budget:')));
});

test('eval --replay CLI scores trajectory JSONL offline and rejects conflicting flags', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adw-traj-cli-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const filePath = join(dir, 'run.jsonl');
  recordTrajectoryStep(filePath, { phase: 'plan', action: 'start', plan_id: 'P2', ok: true });
  recordTrajectoryStep(filePath, { phase: 'review', action: 'review', plan_id: 'P2', verdict: 'pass', ok: true });

  const out = JSON.parse(execFileSync(
    process.execPath,
    [ticketCli, 'eval', '--replay', filePath, '--json'],
    { cwd: repoRoot, encoding: 'utf8' },
  ));
  assert.equal(out.ok, true);
  assert.equal(out.totalSteps, 2);

  const conflict = spawnSync(
    process.execPath,
    [ticketCli, 'eval', '--replay', filePath, '--pilot', filePath],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  assert.notEqual(conflict.status, 0);
  assert.match(conflict.stderr + conflict.stdout, /one of --pilot, --policy, or --replay/);
});
