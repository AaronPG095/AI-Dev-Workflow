import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const DEFAULT_HOTSPOT_FILES = [
  'docs/ROADMAP.md',
  'scripts/workflow-manifest.json',
  'package.json',
];

function normPath(value) {
  return String(value || '').replace(/\\/g, '/').replace(/^\.\//, '');
}

/**
 * Partition candidate plans into sequential waves so no two plans in the same
 * wave touch the same hotspot file.
 */
export function detectHotspotConflicts(plans = [], { hotspots = DEFAULT_HOTSPOT_FILES } = {}) {
  if (!Array.isArray(plans)) {
    throw new TypeError('plans must be an array');
  }
  const hotspotSet = new Set(hotspots.map(normPath));
  const ownersByHotspot = new Map();
  const planHotspots = plans.map((plan) => {
    const id = plan?.id ?? plan?.rel ?? 'unknown';
    const touched = [...new Set((plan?.files || []).map(normPath).filter((f) => hotspotSet.has(f)))];
    for (const file of touched) {
      if (!ownersByHotspot.has(file)) ownersByHotspot.set(file, []);
      ownersByHotspot.get(file).push(id);
    }
    return { plan, touched };
  });

  const conflicts = [];
  for (const [hotspot, ids] of ownersByHotspot.entries()) {
    if (ids.length > 1) conflicts.push({ hotspot, plans: ids });
  }

  const waves = [];
  const waveHotspots = [];
  for (const entry of planHotspots) {
    let placed = false;
    for (let i = 0; i < waves.length; i++) {
      if (entry.touched.every((file) => !waveHotspots[i].has(file))) {
        waves[i].push(entry.plan);
        for (const file of entry.touched) waveHotspots[i].add(file);
        placed = true;
        break;
      }
    }
    if (!placed) {
      waves.push([entry.plan]);
      waveHotspots.push(new Set(entry.touched));
    }
  }

  return { waves, conflicts };
}

function defaultGit(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function defaultExec(cmd, cwd) {
  const res = spawnSync(cmd, {
    cwd,
    shell: true,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return {
    status: res.status ?? 1,
    output: `${res.stdout || ''}${res.stderr || ''}`.trim(),
  };
}

/**
 * Merge candidate branches into a disposable integration branch inside a
 * temporary worktree, run `verifyCmd`, and always remove the temporary
 * worktree and branch in `finally`.
 */
export function runSemanticIntegrationDryRun({
  repoRoot,
  baseBranch = 'main',
  branches = [],
  verifyCmd,
  gitFn = defaultGit,
  execFn = defaultExec,
} = {}) {
  if (!repoRoot) throw new TypeError('repoRoot is required');
  if (!Array.isArray(branches)) throw new TypeError('branches must be an array');

  const integrationBranch = `adw-integration-dry-run-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const tmpDir = mkdtempSync(join(tmpdir(), 'adw-int-dry-run-'));
  const worktreeDir = join(tmpDir, 'wt');
  const mergedBranches = [];
  let conflictBranch = null;
  let verifyExitCode = 0;
  let output = '';
  let worktreeAdded = false;
  let branchCreated = false;

  try {
    gitFn(['worktree', 'add', '-b', integrationBranch, worktreeDir, baseBranch], repoRoot);
    worktreeAdded = true;
    branchCreated = true;

    for (const branch of branches) {
      try {
        gitFn(['merge', '--no-ff', '--no-edit', branch], worktreeDir);
        mergedBranches.push(branch);
      } catch (err) {
        conflictBranch = branch;
        output = `${err?.stdout || ''}${err?.stderr || err?.message || ''}`.trim();
        try { gitFn(['merge', '--abort'], worktreeDir); } catch { /* ignore */ }
        return {
          ok: false,
          mergedBranches,
          conflictBranch,
          verifyExitCode: 1,
          output,
        };
      }
    }

    if (verifyCmd) {
      const res = execFn(verifyCmd, worktreeDir);
      verifyExitCode = Number.isInteger(res?.status) ? res.status : 1;
      output = String(res?.output || '').trim();
    }

    return {
      ok: verifyExitCode === 0,
      mergedBranches,
      conflictBranch: null,
      verifyExitCode,
      output,
    };
  } finally {
    if (worktreeAdded) {
      try { gitFn(['worktree', 'remove', '--force', worktreeDir], repoRoot); } catch { /* ignore */ }
    }
    if (branchCreated) {
      try { gitFn(['branch', '-D', integrationBranch], repoRoot); } catch { /* ignore */ }
    }
    try { rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}
