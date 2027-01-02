#!/usr/bin/env node
// Installs or checks the `adw` and `adw-mcp` binaries and global skill links for
// Antigravity (~/.gemini/config/skills), Claude (~/.claude/skills), and Codex (~/.agents/skills).

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { SLASH_COMMANDS } from './lib/command-registry.mjs';

const workflowRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const checkOnly = args.has('--check');
const uninstall = args.has('--uninstall');
const dryRun = args.has('--dry-run');
const skipNpm = args.has('--skip-npm') || process.env.ADW_SKIP_NPM === '1';

const WORKFLOW_SKILLS = [
  'dev-workflow',
  'quick-review',
  'agentic-workflow',
  'response-style',
  'takeover',
  'fleet-rollout',
  'milestone-planner',
  'recursive-improve',
  'era-architect',
  'portfolio-compass',
  'repo-health',
  'system-radar',
];
const GLOBAL_SKILLS = [...new Set([...WORKFLOW_SKILLS, ...SLASH_COMMANDS.map((s) => s.name)])];
const home = homedir();
const SKILL_ROOTS = [
  join(home, '.gemini', 'config', 'skills'),
  join(home, '.claude', 'skills'),
  join(home, '.agents', 'skills'),
];

function normPath(p) {
  const r = resolve(p).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? r.toLowerCase() : r;
}

function runNpm(npmArgs) {
  return spawnSync('npm', npmArgs, {
    cwd: workflowRoot,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
}

let issues = 0;

// 1. Global binaries
if (skipNpm) {
  // Skipped in isolated test environments (--skip-npm / ADW_SKIP_NPM=1)
} else if (checkOnly) {
  for (const bin of ['adw', 'adw-mcp']) {
    const candidates = process.platform === 'win32' ? [bin, `${bin}.cmd`] : [bin];
    let foundPath = '';
    for (const candidate of candidates) {
      const probe = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', [candidate], {
        encoding: 'utf8',
      });
      if (probe.status === 0 && probe.stdout.trim()) {
        foundPath = probe.stdout.trim().split(/\r?\n/)[0];
        break;
      }
    }
    if (foundPath) {
      console.log(`[OK] ${bin} on PATH: ${foundPath}`);
    } else {
      console.log(`[MISSING] ${bin} not found on PATH`);
      issues++;
    }
  }
} else if (uninstall) {
  if (!dryRun) {
    const res = runNpm(['unlink', '-g', 'ai-dev-workflow']);
    if (res.status !== 0) console.warn(`npm unlink warning: ${res.stderr || res.stdout}`);
    else console.log('[REMOVED] global adw and adw-mcp links');
  } else {
    console.log('[dry-run] npm unlink -g ai-dev-workflow');
  }
} else {
  if (!dryRun) {
    const res = runNpm(['link']);
    if (res.status !== 0) {
      console.error(`npm link failed:\n${res.stderr || res.stdout}`);
      process.exit(1);
    }
    console.log(`[LINKED] adw -> ${join(workflowRoot, 'scripts', 'adw.mjs')}`);
    console.log(`[LINKED] adw-mcp -> ${join(workflowRoot, 'scripts', 'mcp', 'adw-mcp.mjs')}`);
  } else {
    console.log(`[dry-run] npm link in ${workflowRoot}`);
  }
}

// 2. Global skill junctions / symlinks (copies for Antigravity on Windows to avoid nested junction skips)
const linkType = process.platform === 'win32' ? 'junction' : 'dir';
const geminiSkillsRoot = join(home, '.gemini', 'config', 'skills');

function resolveRoot(root) {
  try {
    return realpathSync(root);
  } catch {
    return resolve(root);
  }
}

function dirsMatch(srcDir, dstDir) {
  const srcEntries = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  const dstEntries = readdirSync(dstDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  if (srcEntries.length !== dstEntries.length) return false;
  for (let i = 0; i < srcEntries.length; i++) {
    const s = srcEntries[i];
    const d = dstEntries[i];
    if (s.name !== d.name || s.isDirectory() !== d.isDirectory() || s.isFile() !== d.isFile()) return false;
    const sp = join(srcDir, s.name);
    const dp = join(dstDir, d.name);
    if (s.isDirectory()) {
      if (!dirsMatch(sp, dp)) return false;
    } else if (s.isFile()) {
      if (!readFileSync(sp).equals(readFileSync(dp))) return false;
    }
  }
  return true;
}

const resolvedRoots = new Map();
for (const root of SKILL_ROOTS) {
  const key = normPath(resolveRoot(root));
  const needsCopy = process.platform === 'win32' && normPath(root) === normPath(geminiSkillsRoot);
  const existing = resolvedRoots.get(key);
  if (existing) {
    if (needsCopy) existing.mode = 'copy';
  } else {
    resolvedRoots.set(key, { root, mode: needsCopy ? 'copy' : 'link' });
  }
}

for (const { root, mode } of resolvedRoots.values()) {
  for (const skill of GLOBAL_SKILLS) {
    const target = join(workflowRoot, '.agents', 'skills', skill);
    const dest = join(root, skill);
    if (!existsSync(target)) {
      console.error(`Missing source skill: ${target}`);
      issues++;
      continue;
    }

    const stat = lstatSync(dest, { throwIfNoEntry: false });
    const isManagedLink = Boolean(stat && stat.isSymbolicLink() && normPath(readlinkSync(dest)) === normPath(target));
    const isManagedCopy = Boolean(stat && !stat.isSymbolicLink() && stat.isDirectory() && dirsMatch(target, dest));

    if (checkOnly) {
      if (!stat) {
        console.log(`[MISSING] ${dest}`);
        issues++;
      } else if (mode === 'copy' ? isManagedCopy : isManagedLink) {
        console.log(`[OK] ${dest}${mode === 'copy' ? ' (copy)' : ` -> ${target}`}`);
      } else {
        console.log(`[DRIFT] ${dest} ${mode === 'copy' ? 'is not an up-to-date copy of' : 'does not point to'} ${target}`);
        issues++;
      }
      continue;
    }

    if (uninstall) {
      if (stat) {
        if (mode === 'copy' ? isManagedCopy : isManagedLink) {
          if (!dryRun) rmSync(dest, { recursive: true, force: true });
          console.log(`${dryRun ? '[dry-run] ' : '[REMOVED] '}${dest}`);
        } else {
          console.warn(`[SKIP] ${dest} is not a managed ${mode} of ${target}`);
        }
      }
      continue;
    }

    if (mode === 'copy') {
      if (isManagedCopy) {
        console.log(`[OK] ${dest}`);
        continue;
      }
      if (stat && !isManagedLink) {
        console.warn(`[SKIP] ${dest} exists and is not a managed copy of ${target}; remove it manually to replace.`);
        issues++;
        continue;
      }
      if (!dryRun) {
        if (isManagedLink) rmSync(dest, { recursive: true, force: true });
        mkdirSync(root, { recursive: true });
        cpSync(target, dest, { recursive: true });
      }
      console.log(`${dryRun ? '[dry-run] ' : '[COPIED] '}${dest} <- ${target}`);
      continue;
    }

    if (isManagedLink) {
      console.log(`[OK] ${dest}`);
      continue;
    }

    if (stat) {
      console.warn(`[SKIP] ${dest} exists and is not a managed link to ${target}; remove it manually to replace.`);
      issues++;
      continue;
    }

    if (!dryRun) {
      mkdirSync(root, { recursive: true });
      symlinkSync(target, dest, linkType);
    }
    console.log(`${dryRun ? '[dry-run] ' : '[LINKED] '}${dest} -> ${target}`);
  }
}

// 3. Global Codex hooks (~/.codex/hooks.json)
const codexHooksPath = join(home, '.codex', 'hooks.json');
const hookScript = join(workflowRoot, 'scripts', 'hooks', 'adw-hook.mjs').replace(/\\/g, '/');
const HOOK_SPEC = [
  { event: 'SessionStart', matcher: 'startup|resume', sub: 'session-start' },
  { event: 'UserPromptSubmit', matcher: '', sub: 'prompt-guard' },
  { event: 'PreToolUse', matcher: '*', sub: 'pre-tool' },
  { event: 'PostToolUse', matcher: 'Edit|Write|MultiEdit|apply_patch', sub: 'post-tool' },
  { event: 'Stop', matcher: '*', sub: 'stop' },
];
const isAdwEntry = (e) =>
  e &&
  typeof e === 'object' &&
  ((typeof e.command === 'string' && e.command.includes('adw-hook.mjs')) ||
    (Array.isArray(e.hooks) && e.hooks.some((h) => typeof h?.command === 'string' && h.command.includes('adw-hook.mjs'))));

let codexCfg = {};
if (existsSync(codexHooksPath)) {
  try {
    codexCfg = JSON.parse(readFileSync(codexHooksPath, 'utf8'));
  } catch {
    codexCfg = {};
  }
}
if (!codexCfg || typeof codexCfg !== 'object' || Array.isArray(codexCfg)) codexCfg = {};
const existingCodexHooks =
  codexCfg.hooks && typeof codexCfg.hooks === 'object' && !Array.isArray(codexCfg.hooks)
    ? { ...codexCfg.hooks }
    : {};

if (checkOnly) {
  const wired = HOOK_SPEC.filter(
    ({ event }) => Array.isArray(existingCodexHooks[event]) && existingCodexHooks[event].some(isAdwEntry),
  );
  if (wired.length === HOOK_SPEC.length) {
    console.log(`[OK] ${codexHooksPath} (${wired.length}/${HOOK_SPEC.length} events)`);
  } else {
    console.log(`[MISSING] ${codexHooksPath} (${wired.length}/${HOOK_SPEC.length} events)`);
    issues++;
  }
} else if (uninstall) {
  for (const { event } of HOOK_SPEC) {
    if (!Array.isArray(existingCodexHooks[event])) continue;
    const rem = existingCodexHooks[event].filter((e) => !isAdwEntry(e));
    if (rem.length) existingCodexHooks[event] = rem;
    else delete existingCodexHooks[event];
  }
  if (Object.keys(existingCodexHooks).length) codexCfg.hooks = existingCodexHooks;
  else delete codexCfg.hooks;
  if (existsSync(codexHooksPath)) {
    if (!dryRun) writeFileSync(codexHooksPath, `${JSON.stringify(codexCfg, null, 2)}\n`, 'utf8');
    console.log(`${dryRun ? '[dry-run] ' : '[REMOVED] '}${codexHooksPath}`);
  }
} else {
  for (const { event, matcher, sub } of HOOK_SPEC) {
    const prev = Array.isArray(existingCodexHooks[event]) ? existingCodexHooks[event].filter((e) => !isAdwEntry(e)) : [];
    const entry = { hooks: [{ type: 'command', command: `node "${hookScript}" ${sub} --client codex` }] };
    if (matcher) entry.matcher = matcher;
    prev.push(entry);
    existingCodexHooks[event] = prev;
  }
  codexCfg.hooks = existingCodexHooks;
  if (!dryRun) {
    mkdirSync(dirname(codexHooksPath), { recursive: true });
    writeFileSync(codexHooksPath, `${JSON.stringify(codexCfg, null, 2)}\n`, 'utf8');
  }
  console.log(`${dryRun ? '[dry-run] ' : '[LINKED] '}${codexHooksPath} (${HOOK_SPEC.length}/${HOOK_SPEC.length} events)`);
}

if (issues > 0 && !uninstall) {
  console.error(`Detected ${issues} global install issue(s).${checkOnly ? ' Run: node scripts/install-global.mjs' : ''}`);
  process.exit(1);
}
