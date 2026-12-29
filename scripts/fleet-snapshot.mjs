#!/usr/bin/env node
/**
 * Zero-token deterministic fleet snapshot gatherer for Portfolio Compass.
 * Zero external npm dependencies; runs on Node.js 22+ across Windows, macOS, and Linux.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_GIT_TIMEOUT_MS = 5000;

function runGit(dir, args, timeout = DEFAULT_GIT_TIMEOUT_MS) {
  try {
    return execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      timeout,
      stdio: ['pipe', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function readJsonSafe(filePath) {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function loadKnownRepos({ workflowRoot, rootDir }) {
  const candidates = [
    join(workflowRoot, 'scripts', 'ticket.config.local.json'),
    join(workflowRoot, 'scripts', 'ticket.config.json'),
    join(rootDir, 'AI-Dev-Workflow', 'scripts', 'ticket.config.local.json'),
    join(rootDir, 'AI-Dev-Workflow', 'scripts', 'ticket.config.json'),
  ];
  for (const cfgPath of candidates) {
    const cfg = readJsonSafe(cfgPath);
    if (Array.isArray(cfg?.knownRepos) && cfg.knownRepos.length > 0) {
      return cfg.knownRepos;
    }
  }
  return [];
}

function resolveActivePlan(dir, branch, repoCfg = {}) {
  const plansDir = join(dir, repoCfg.plansDir || 'docs/plans');
  if (!existsSync(plansDir)) return null;
  try {
    const files = readdirSync(plansDir).filter((f) => f.endsWith('.plan.md') && !f.startsWith('_'));
    const plans = files.map((f) => {
      const raw = readFileSync(join(plansDir, f), 'utf8').replace(/\r\n/g, '\n');
      const match = raw.match(/^---\n([\s\S]*?)\n---/);
      const meta = match
        ? Object.fromEntries(
            match[1]
              .split('\n')
              .filter((l) => l.includes(':'))
              .map((l) => {
                const idx = l.indexOf(':');
                return [l.slice(0, idx).trim(), l.slice(idx + 1).trim()];
              }),
          )
        : {};
      return { file: f, meta, raw };
    });
    let activePlan = plans.find((p) => p.meta.branch === branch);
    if (!activePlan && branch !== 'main' && branch !== 'master') {
      activePlan = plans.find((p) => p.meta.status === 'in-progress');
    }
    return activePlan || null;
  } catch {
    return null;
  }
}

/**
 * Discover fleet repositories under rootDir.
 * @param {{ workflowRoot?: string, rootDir?: string, knownOnly?: boolean }} [opts]
 */
export function discoverFleetRepos({ workflowRoot, rootDir, knownOnly = false } = {}) {
  const wfRoot = resolve(workflowRoot || resolve(dirname(fileURLToPath(import.meta.url)), '..'));
  const baseRoot = resolve(rootDir || dirname(wfRoot));
  const knownNames = loadKnownRepos({ workflowRoot: wfRoot, rootDir: baseRoot });
  const knownSet = new Set(knownNames);
  const byDir = new Map();

  for (const name of knownNames) {
    const dir = join(baseRoot, name);
    if (existsSync(join(dir, '.git'))) {
      byDir.set(resolve(dir), { dir: resolve(dir), inKnownRepos: true });
    }
  }

  if (!knownOnly && existsSync(baseRoot)) {
    for (const entry of readdirSync(baseRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = resolve(join(baseRoot, entry.name));
      if (existsSync(join(dir, '.git')) && !byDir.has(dir)) {
        byDir.set(dir, { dir, inKnownRepos: knownSet.has(entry.name) });
      }
    }
  }

  if (!rootDir && existsSync(join(wfRoot, '.git')) && !byDir.has(wfRoot)) {
    byDir.set(wfRoot, { dir: wfRoot, inKnownRepos: knownSet.has(basename(wfRoot)) });
  }

  return Array.from(byDir.values()).sort((a, b) => basename(a.dir).localeCompare(basename(b.dir)));
}

/**
 * Inspect ADW overview + Git metadata for one repository.
 */
export function inspectRepoSnapshot(dir, { inKnownRepos = false, gitTimeoutMs = DEFAULT_GIT_TIMEOUT_MS } = {}) {
  const name = basename(dir);
  const branch = runGit(dir, ['rev-parse', '--abbrev-ref', 'HEAD'], gitTimeoutMs) || '(unknown)';
  const statusShort = runGit(dir, ['status', '--short'], gitTimeoutMs);
  const dirtyLines = statusShort ? statusShort.split(/\r?\n/).filter(Boolean) : [];
  const clean = dirtyLines.length === 0;

  const repoCfg = readJsonSafe(join(dir, 'scripts', 'ticket.config.json')) || {};
  const activePlan = resolveActivePlan(dir, branch, repoCfg);
  let openItems = 0;
  let state = 'Idle';
  if (activePlan) {
    state = activePlan.meta.status === 'in-progress' ? 'Doing' : activePlan.meta.status || 'Active';
    if (activePlan.meta.version && activePlan.meta.version !== 'none') {
      state += ` (v${String(activePlan.meta.version).replace(/^v/i, '')})`;
    }
    openItems = (activePlan.raw.match(/^- \[ \] /gm) || []).length;
  } else if (repoCfg.versioning?.enabled && repoCfg.versioning?.activeTrain) {
    state = `Idle (v${String(repoCfg.versioning.activeTrain).replace(/^v/i, '')})`;
  }

  const commitCountRaw = runGit(dir, ['rev-list', '--count', 'HEAD'], gitTimeoutMs);
  const commitCount = commitCountRaw && /^\d+$/.test(commitCountRaw) ? Number(commitCountRaw) : 0;
  const lastCommitDate = runGit(dir, ['log', '-1', '--format=%cI'], gitTimeoutMs) || null;
  const lastCommitSubject = runGit(dir, ['log', '-1', '--format=%s'], gitTimeoutMs) || null;
  const latestTag = runGit(dir, ['describe', '--tags', '--abbrev=0'], gitTimeoutMs) || null;
  const aheadBehindRaw = runGit(dir, ['rev-list', '--left-right', '--count', '@{u}...HEAD'], gitTimeoutMs);
  let aheadBehind = null;
  if (aheadBehindRaw) {
    const [behindStr, aheadStr] = aheadBehindRaw.split(/\s+/);
    const behind = Number(behindStr);
    const ahead = Number(aheadStr);
    if (Number.isInteger(behind) && Number.isInteger(ahead)) {
      aheadBehind = { ahead, behind, diverged: ahead > 0 && behind > 0 };
    }
  }
  const unmergedRaw = runGit(dir, ['branch', '--no-merged', 'HEAD', '--format=%(refname:short)'], gitTimeoutMs);
  const unmergedBranches = unmergedRaw
    ? unmergedRaw.split(/\r?\n/).map((b) => b.trim()).filter((b) => b && b !== branch)
    : [];
  const commitsSinceTagRaw = latestTag ? runGit(dir, ['rev-list', '--count', `${latestTag}..HEAD`], gitTimeoutMs) : '';
  const untaggedHead = !latestTag || (commitsSinceTagRaw !== '' && Number(commitsSinceTagRaw) > 0);

  return {
    repo: name,
    path: dir.replace(/\\/g, '/'),
    inKnownRepos,
    branch,
    clean,
    dirtyFileCount: dirtyLines.length,
    activePlan: activePlan ? activePlan.file.replace(/\.plan\.md$/, '') : null,
    openItems,
    state,
    tracker: repoCfg.tracker || null,
    commitCount,
    lastCommitDate,
    lastCommitSubject,
    latestTag,
    aheadBehind,
    unmergedBranches,
    untaggedHead,
  };
}

/**
 * Scan docs/decisions/ADR-*.md for prior Portfolio Compass decision records.
 */
export function collectPortfolioAdrs(repoDirs = []) {
  const adrs = [];
  for (const dir of repoDirs) {
    const decisionsDir = join(dir, 'docs', 'decisions');
    if (!existsSync(decisionsDir)) continue;
    const files = readdirSync(decisionsDir)
      .filter((f) => /^ADR-\d+.*\.md$/i.test(f))
      .sort();
    for (const file of files) {
      const raw = readFileSync(join(decisionsDir, file), 'utf8').replace(/\r\n/g, '\n');
      if (!/portfolio|compass/i.test(file) && !/portfolio\s+compass/i.test(raw)) continue;
      const titleMatch = raw.match(/^#\s+ADR\s+(\d+):\s+(.+)$/m);
      const statusMatch = raw.match(/^-\s+\*\*Status:\*\*\s*(.+)$/m);
      const dateMatch = raw.match(/^-\s+\*\*Date:\*\*\s*(.+)$/m);
      const decisionSection = raw.match(/##\s+Decision\s*\n+([\s\S]*?)(?:\n##\s+Consequences|$)/i)?.[1]?.trim() || '';
      const checkpointsSection = raw.match(/##\s+8–12 Week Review Checkpoints[^\n]*\n+([\s\S]*?)$/i)?.[1]?.trim() || '';
      const summary = [decisionSection, checkpointsSection].filter(Boolean).join(' ').replace(/\n+/g, ' ').slice(0, 2000);
      adrs.push({
        repo: basename(dir),
        file: `docs/decisions/${file}`,
        id: titleMatch ? `ADR-${titleMatch[1]}` : file.replace(/\.md$/, ''),
        title: titleMatch ? titleMatch[2].trim() : file,
        date: dateMatch ? dateMatch[1].trim() : null,
        status: statusMatch ? statusMatch[1].trim() : null,
        summary,
      });
    }
  }
  return adrs;
}

/**
 * Build the complete compact fleet snapshot object.
 */
export function buildFleetSnapshot({ workflowRoot, rootDir, knownOnly = false } = {}) {
  const wfRoot = resolve(workflowRoot || resolve(dirname(fileURLToPath(import.meta.url)), '..'));
  const baseRoot = resolve(rootDir || dirname(wfRoot));
  const discovered = discoverFleetRepos({ workflowRoot: wfRoot, rootDir: baseRoot, knownOnly });
  const repos = discovered.map((entry) => inspectRepoSnapshot(entry.dir, { inKnownRepos: entry.inKnownRepos }));
  const portfolioAdrs = collectPortfolioAdrs(discovered.map((entry) => entry.dir));

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    rootDir: baseRoot.replace(/\\/g, '/'),
    discoveryMode: knownOnly ? 'known-only' : 'known-plus-siblings',
    wipSummary: {
      totalRepos: repos.length,
      knownReposCount: repos.filter((r) => r.inKnownRepos).length,
      doingCount: repos.filter((r) => /^Doing\b/i.test(r.state)).length,
      openPlanRepos: repos.filter((r) => r.openItems > 0).length,
      dirtyRepos: repos.filter((r) => !r.clean).length,
      divergedRepos: repos.filter((r) => r.aheadBehind?.diverged).length,
      unmergedBranchRepos: repos.filter((r) => r.unmergedBranches.length > 0).length,
      untaggedRepos: repos.filter((r) => r.untaggedHead).length,
    },
    repos,
    portfolioAdrs,
  };
}

function parseArgs(argv) {
  const opts = { knownOnly: false, pretty: false, rootDir: undefined, out: undefined, strictWip: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--known-only') opts.knownOnly = true;
    else if (arg === '--pretty') opts.pretty = true;
    else if (arg === '--root' && argv[i + 1]) opts.rootDir = argv[++i];
    else if (arg === '--out' && argv[i + 1]) opts.out = argv[++i];
    else if (arg === '--strict-wip') {
      const raw = argv[++i];
      if (raw === undefined || !/^\d+$/.test(raw)) {
        throw new Error('--strict-wip requires a non-negative integer');
      }
      opts.strictWip = Number(raw);
    }
  }
  return opts;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`fleet-snapshot: ${error.message}\n`);
    process.exit(1);
  }
  const snapshot = buildFleetSnapshot({ rootDir: opts.rootDir, knownOnly: opts.knownOnly });
  const json = opts.pretty ? JSON.stringify(snapshot, null, 2) : JSON.stringify(snapshot);
  if (opts.out) {
    const outPath = resolve(opts.out);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${json}\n`, 'utf8');
  } else {
    process.stdout.write(`${json}\n`);
  }
  if (opts.strictWip !== null && snapshot.wipSummary.doingCount > opts.strictWip) {
    process.stderr.write(`fleet-snapshot: WIP limit exceeded (doingCount=${snapshot.wipSummary.doingCount} > ${opts.strictWip})\n`);
    process.exitCode = 1;
  }
}
