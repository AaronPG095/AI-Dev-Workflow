import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DEFAULT_HOTSPOT_FILES,
  detectHotspotConflicts,
  runSemanticIntegrationDryRun,
} from '../lib/wave-queue.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function initRepo(t) {
  const dir = mkdtempSync(join(tmpdir(), 'adw-wave-q-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  git(['init', '-b', 'main'], dir);
  git(['config', 'user.email', 'test@example.com'], dir);
  git(['config', 'user.name', 'Test'], dir);
  writeFileSync(join(dir, 'shared.txt'), 'line1\n', 'utf8');
  git(['add', '.'], dir);
  git(['commit', '-m', 'init'], dir);
  return dir;
}

test('detectHotspotConflicts keeps disjoint plans parallel and serializes hotspot overlaps', () => {
  assert.ok(DEFAULT_HOTSPOT_FILES.includes('docs/ROADMAP.md'));
  const res = detectHotspotConflicts([
    { id: 'P1', files: ['src/a.js', 'docs/ROADMAP.md'] },
    { id: 'P2', files: ['src/b.js'] },
    { id: 'P3', files: ['src/c.js', 'docs/ROADMAP.md'] },
  ]);
  assert.equal(res.conflicts.length, 1);
  assert.equal(res.conflicts[0].hotspot, 'docs/ROADMAP.md');
  assert.deepEqual(res.conflicts[0].plans, ['P1', 'P3']);
  assert.equal(res.waves.length, 2);
  assert.deepEqual(res.waves[0].map((p) => p.id), ['P1', 'P2']);
  assert.deepEqual(res.waves[1].map((p) => p.id), ['P3']);
});

test('runSemanticIntegrationDryRun passes clean merge + verify and always cleans up', (t) => {
  const dir = initRepo(t);
  git(['checkout', '-b', 'feat-a'], dir);
  writeFileSync(join(dir, 'a.txt'), 'alpha\n', 'utf8');
  git(['add', '.'], dir);
  git(['commit', '-m', 'feat-a'], dir);

  git(['checkout', 'main'], dir);
  git(['checkout', '-b', 'feat-b'], dir);
  writeFileSync(join(dir, 'b.txt'), 'beta\n', 'utf8');
  git(['add', '.'], dir);
  git(['commit', '-m', 'feat-b'], dir);
  git(['checkout', 'main'], dir);

  const pass = runSemanticIntegrationDryRun({
    repoRoot: dir,
    baseBranch: 'main',
    branches: ['feat-a', 'feat-b'],
    verifyCmd: 'node -e "const fs=require(\'node:fs\'); if(!fs.existsSync(\'a.txt\')||!fs.existsSync(\'b.txt\')) process.exit(1)"',
  });
  assert.equal(pass.ok, true);
  assert.deepEqual(pass.mergedBranches, ['feat-a', 'feat-b']);
  assert.equal(pass.conflictBranch, null);
  assert.equal(pass.verifyExitCode, 0);
  assert.equal(git(['worktree', 'list', '--porcelain'], dir).split('\n\n').length, 1);

  const failVerify = runSemanticIntegrationDryRun({
    repoRoot: dir,
    baseBranch: 'main',
    branches: ['feat-a', 'feat-b'],
    verifyCmd: 'node -e "console.error(\'semantic boom\'); process.exit(2)"',
  });
  assert.equal(failVerify.ok, false);
  assert.equal(failVerify.verifyExitCode, 2);
  assert.match(failVerify.output, /semantic boom/);
  assert.equal(git(['worktree', 'list', '--porcelain'], dir).split('\n\n').length, 1);
});

test('runSemanticIntegrationDryRun reports merge conflict and cleans up temp branch/worktree', (t) => {
  const dir = initRepo(t);
  git(['checkout', '-b', 'c-a'], dir);
  writeFileSync(join(dir, 'shared.txt'), 'from-a\n', 'utf8');
  git(['add', '.'], dir);
  git(['commit', '-m', 'c-a'], dir);

  git(['checkout', 'main'], dir);
  git(['checkout', '-b', 'c-b'], dir);
  writeFileSync(join(dir, 'shared.txt'), 'from-b\n', 'utf8');
  git(['add', '.'], dir);
  git(['commit', '-m', 'c-b'], dir);
  git(['checkout', 'main'], dir);

  const res = runSemanticIntegrationDryRun({
    repoRoot: dir,
    baseBranch: 'main',
    branches: ['c-a', 'c-b'],
  });
  assert.equal(res.ok, false);
  assert.deepEqual(res.mergedBranches, ['c-a']);
  assert.equal(res.conflictBranch, 'c-b');
  assert.equal(git(['worktree', 'list', '--porcelain'], dir).split('\n\n').length, 1);
  assert.doesNotMatch(git(['branch', '--list'], dir), /adw-integration-dry-run-/);
});
