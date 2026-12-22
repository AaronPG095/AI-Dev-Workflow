#!/usr/bin/env node
import { createCommands } from './lib/commands/lifecycle.mjs';
import { artifactPatterns as buildArtifactPatterns, isArtifact } from './lib/hygiene.mjs';
// Ticket and review workflow CLI shared by every AI client (Claude, Codex, Gemini/Antigravity, Cursor) and CI.
// The process it enforces is described in AGENTS.md ("Development process").
//
//   node scripts/ticket.mjs create [<plan>] --agent <Claude|Codex|Gemini|Other>   Development Task (To Do, stable key), URL written into the plan
//   node scripts/ticket.mjs start  [<plan>]                                       Task -> Doing, branch + worktree recorded
//   node scripts/ticket.mjs takeover                                             0-token session takeover brief
//   node scripts/ticket.mjs log    [<plan>] --agent <client> --message "<text>"   handoff line in the plan's Progress log
//   node scripts/ticket.mjs pack   [<plan>] [--base <ref>]                        0-token review packet (plan criteria + hygiene + filtered diff)
//   node scripts/ticket.mjs review [<plan>] --agent <client> [--model <id>] --verdict <pass|warn|block> --summary "<text>"
//   node scripts/ticket.mjs check  [<plan>]                                       fails while any checkbox is open, a ticked criterion has no
//                                                                                 "verified:" evidence, or review verdict is "block"
//   node scripts/ticket.mjs ship   [<plan>] --pr <url>                            check, link PR on the Task, add a comment
//   node scripts/ticket.mjs merge  [<plan>] [--squash|--merge|--rebase]            merge PR via gh and close Task locally
//   node scripts/ticket.mjs done   [<plan>]                                       Task -> Done (normally run by CI on merge)
//   node scripts/ticket.mjs verify [--tier fast|test|full] [--all] [--pre-push]    run configured verification command(s)
//   node scripts/ticket.mjs ci-check --base <sha> --head <sha>                    CI: changed plans must pass check and keep every
//                                                                                 checkbox; "no-plan" PRs must stay small
//   node scripts/ticket.mjs roadmap [status|sync [<plan>] [--in-progress|--done]]  inspect or sync docs/ROADMAP.md
//   node scripts/ticket.mjs ci-done  --pr-number <number>                        CI: set merged plans' Tasks to Done
//
// Options: --dry-run prints Notion requests instead of sending them and does not modify the plan.
// Tracker: "notion" (default when dataSourceId is set) or "local" (offline/public markdown-only mode).
// Auth: NOTION_TOKEN from the environment, the repository's .env, or the main git checkout's .env when in a worktree.

import {
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  unlinkSync,
  mkdirSync,
  renameSync,
  lstatSync,
  realpathSync,
  cpSync,
  statSync,
  mkdtempSync,
  rmSync,
  linkSync,
} from 'node:fs';
import { isUtf8 } from 'node:buffer';
import { dirname, join, resolve, relative, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, execSync, spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { tmpdir, homedir } from 'node:os';
import {
  section,
  appendToSection,
  findCheckboxes,
  findRunnerTarget,
  countOpenQuestions,
  missingCheckboxes,
  bodyOf,
} from './lib/markdown-plan.mjs';
import {
  listFilesRel,
  isTestFile as isTestFileBase,
  isIgnoredDiffPath,
  tailLines,
  percentile,
  round1,
} from './lib/invariants-lint.mjs';
import {
  loadLessons as loadLessonsBase,
  verifyRecallEntryJit,
  parsePlanTypeFromMeta,
  parseIsoDayOrMs,
  isNoiseFileForDefects as isNoiseFileForDefectsBase,
  rangesOverlap,
} from './lib/stats-lessons.mjs';
import { codexAudit } from './lib/commands/codex-audit.mjs';
import { init as initCommand } from './lib/commands/init.mjs';
import { takeover } from './lib/commands/takeover.mjs';
import { stats as statsCommand, printRepoStatsReport, codexSessionStats } from './lib/commands/stats.mjs';
import { release as releaseCommand } from './lib/commands/release.mjs';
import { syncRoadmapPlan, checkRoadmapPlanSynced, parseActiveMilestonePhases } from './lib/roadmap-sync.mjs';
import { evaluateSkills, formatEvalReport } from './lib/eval-harness.mjs';
import { isPlaceholderReviewerId } from './lib/codex-review.mjs';
import { resolveCodexProfile } from './lib/codex-routing.mjs';
import { selectRoadmapLoopQueue, runRoadmapLoop } from './lib/roadmap-loop.mjs';
import {
  parseDependsOn,
  collectRepoSymbolMap as collectRepoSymbolMapBase,
} from './lib/symbols-map.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const workflowRoot = resolve(here, '..');
const [requestedCommand, ...rest] = process.argv.slice(2);
const command = ({ audit: 'codex-audit', loop: 'roadmap', improve: 'improve' })[requestedCommand] || requestedCommand;
if (requestedCommand === 'loop') {
  const value = rest[0];
  rest.unshift('loop');
  if (value === 'quota') {
    const provider = rest[2] && !rest[2].startsWith('-') ? rest[2] : '';
    if (!provider) {
      rest.splice(1, 1, '--run', '--until', 'quota');
    } else if (provider === 'codex') {
      rest.splice(1, 2, '--run', '--until', 'codex-quota');
    } else {
      fail(`unknown quota provider "${provider}" (expected codex or omit for client-agnostic quota)`);
    }
  }
  else if (value && /^\d+$/.test(value)) rest.splice(1, 1, '--run', '--max', value);
  else if (!value) rest.push('--dry-run');
}
const usesRepoConfig = !['init', 'codex-audit'].includes(command);
function resolveRepoRoot() {
  if (!usesRepoConfig) return workflowRoot;
  if (process.env.ADW_REPO_ROOT) return resolve(process.env.ADW_REPO_ROOT);
  let cwdTop = '';
  try {
    cwdTop = resolve(execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim());
  } catch {}
  const insideWorkflow = cwdTop === workflowRoot || cwdTop.startsWith(`${workflowRoot}${sep}`);
  if (cwdTop && cwdTop !== workflowRoot && !insideWorkflow && existsSync(join(cwdTop, 'scripts', 'ticket.config.json'))) return cwdTop;
  if (process.env.ADW_GLOBAL === '1') {
    let candidate = process.cwd();
    try {
      const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
        cwd: candidate,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (top) candidate = resolve(top);
    } catch {}
    if (!existsSync(join(candidate, 'scripts', 'ticket.config.json'))) {
      console.error(
        `ticket: missing scripts/ticket.config.json in ${candidate}. Run inside a configured repo or set ADW_REPO_ROOT.`,
      );
      process.exit(1);
    }
    return candidate;
  }
  return workflowRoot;
}
const repoRoot = resolveRepoRoot();
const configPath =
  repoRoot !== workflowRoot
    ? join(repoRoot, 'scripts', 'ticket.config.json')
    : join(here, 'ticket.config.json');
const config = usesRepoConfig ? JSON.parse(readFileSync(configPath, 'utf8')) : {};
const NOTION_VERSION = '2025-09-03';
const NOTION_TEXT_LIMIT = 1990;
if (config.tracker !== undefined && !['local', 'notion'].includes(config.tracker))
  fail('tracker must be "local" or "notion" in scripts/ticket.config.json');
if (config.tracker === 'notion' &&
    (typeof config.dataSourceId !== 'string' || !config.dataSourceId.trim()))
  fail('Notion tracker requires dataSourceId in scripts/ticket.config.json');
const isLocal = config.tracker === 'local' || !config.dataSourceId;

// Title format from .cursor/rules/notion-workspaces.mdc: {PROJECT} - {MODE} - {TYPE}: {Title}. The script adds the project prefix.
const MODES = config.titleModes || ['Plan', 'Debug', 'Ask'];
const TITLE = new RegExp(`^(${MODES.join('|')}) - [^:]+: \\S`);
// Optional plan frontmatter -> Task select properties (option names as they exist in the Tasks database).
const OPTIONAL = {
  priority: {
    property: 'Priority',
    values: {
      emergency: '‼️EMERGENCY‼️',
      critical: '🎯 Critical',
      high: '⭐ High',
      medium: '⚡Medium',
      low: '🚫 Low',
    },
  },
  state: {
    property: 'State',
    values: { quick: '💥Quick', easy: '💚Easy', flow: '🌊Flow' },
  },
};
const VERDICTS = ['pass', 'warn', 'block'];
const IMPACTS = ['none', 'patch', 'minor', 'major'];
const VERIFIED_RE = /\sverified(?:\((?:test|cmd|manual|inspect)\))?:\s*\S/i;
const EVIDENCE_TYPES = new Set(['test', 'cmd', 'manual', 'inspect']);
const DEFAULT_APPETITE = {
  S: { maxLines: 150, maxFiles: 5 },
  M: { maxLines: 450, maxFiles: 12 },
  L: { maxLines: 1000, maxFiles: 25 },
};
const DEFAULT_PACK_IGNORE = [
  'pnpm-lock.yaml',
  'package-lock.json',
  'yarn.lock',
  'bun.lockb',
  'Cargo.lock',
  'packages.lock.json',
  '*.min.js',
  '*.min.css',
  '*.Designer.cs',
];
const WORKFLOW_FILES = new Set([
  'scripts/workflow-manifest.json',
  '.github/workflows/ci.yml',
  'scripts/ticket.mjs',
  'scripts/lib/markdown-plan.mjs',
  'scripts/lib/invariants-lint.mjs',
  'scripts/lib/stats-lessons.mjs',
  'scripts/lib/eval-harness.mjs',
  'scripts/lib/codex-review.mjs',
  'scripts/lib/command-registry.mjs',
  'scripts/lib/symbols-map.mjs',
  'scripts/lib/commands/codex-audit.mjs',
  'scripts/lib/commands/init.mjs',
  'scripts/lib/commands/takeover.mjs',
  'scripts/lib/commands/stats.mjs',
  'scripts/lib/commands/release.mjs',
  'scripts/lib/commands/lifecycle.mjs',
  'scripts/lib/commands/plan-ops.mjs',
  'scripts/lib/commands/review-ship.mjs',
  'scripts/lib/commands/workspace-ops.mjs',
  'scripts/lib/commands/fleet-roadmap.mjs',
  'scripts/ticket.test.mjs',
  'scripts/hooks/adw-hook.mjs',
  'scripts/ticket.config.json',
  'scripts/ticket.config.example.json',
  'scripts/sync.mjs',
  'scripts/sync-repos.ps1',
  'scripts/install.ps1',
  'scripts/install.sh',
  'docs/plans/_template.plan.md',
  'docs/dev-workflow/setup-other-repos.md',
  '.agents/skills/quick-review/SKILL.md',
  '.claude/skills/quick-review/SKILL.md',
  '.agents/skills/dev-workflow/SKILL.md',
  '.claude/skills/dev-workflow/SKILL.md',
  '.agents/skills/agentic-workflow/SKILL.md',
  '.claude/skills/agentic-workflow/SKILL.md',
  '.agents/skills/agentic-workflow/references/level-a.md',
  '.agents/skills/agentic-workflow/references/level-b.md',
  '.agents/skills/agentic-workflow/references/level-c.md',
  '.claude/skills/agentic-workflow/references/level-a.md',
  '.claude/skills/agentic-workflow/references/level-b.md',
  '.claude/skills/agentic-workflow/references/level-c.md',
  '.github/pull_request_template.md',
  '.github/workflows/plan-check.yml',
  '.github/workflows/ticket-done.yml',
  'AGENTS.md',
  'CLAUDE.md',
]);
const today = () =>
  new Date().toLocaleDateString('sv-SE', {
    timeZone: config.timeZone || 'Europe/Berlin',
  });

const opts = { files: [] };
const BOOLEAN_FLAGS = new Set([
  '--dry-run',
  '--run',
  '--test',
  '--branch',
  '--draft',
  '--fleet',
  '--auto',
  '--all',
  '--all-overlaps',
  '--verify',
  '--force',
  '--create',
  '--start',
  '--strict',
  '--path',
  '--prompt',
  '--no-create',
  '--worktrees',
  '--json',
  '--apply',
  '--text',
  '--commit',
  '--status',
  '--spawn',
  '--no-verify',
  '--no-review',
  '--local-unavailable',
  '--check',
  '--prune',
  '--lessons',
  '--agent-hooks',
  '--write',
  '--pre-push',
  '--squash',
  '--merge',
  '--merged',
  '--rebase',
  '--keep-branch',
  '--claim',
  '--release',
  '--escalate',
  '--all-steps',
  '--quiet',
  '--compact',
  '--complete',
  '--archive',
  '--commit',
  '--no-commit',
  '--non-interactive',
  '--preserve-existing',
  '--dedupe-skills',
  '--codex',
  '--in-progress',
  '--done',
  '--no-roadmap',
  '--verify-jit',
  '--no-verify-session',
  '--ui',
  '--ledger',
  '--once',
]);
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  const isFleetPr = command === 'fleet' && a === '--pr';
  if ((BOOLEAN_FLAGS.has(a) && !(a === '--branch' && command === 'wt' && rest[0] === 'new') && !(a === '--done' && command === 'handoff')) || isFleetPr) {
    const rawKey = a.slice(2);
    const camel = rawKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    opts[rawKey] = true;
    opts[camel] = true;
  } else if (a.startsWith('--')) {
    const rawKey = a.slice(2);
    const camel = rawKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const val = rest[++i];
    opts[rawKey] = val;
    opts[camel] = val;
  } else {
    opts.files.push(a);
  }
}

function fail(message) {
  console.error(`ticket: ${message}`);
  process.exit(1);
}

const isRequireReview = (cfg = config) => cfg.requireReview !== false;
const isAllowSelfReview = (cfg = config) => cfg.allowSelfReview === true;
const isRequireReviewProvenance = (cfg = config) => cfg.requireReviewProvenance === true;
const hasIndependentReviewSession = (meta) =>
  Boolean((meta?.reviewSession || '').trim().length >= 4);
const isReviewAgent = (agent) => config.captureSources?.some(
  (source) => source.toLowerCase() === (agent || '').toLowerCase(),
);

function getVerifyTiers(cfg = config) {
  if (
    cfg.verify &&
    typeof cfg.verify === 'object' &&
    !Array.isArray(cfg.verify)
  ) {
    const res = { ...cfg.verify };
    if (!res.test && cfg.verifyCommand) {
      res.test = cfg.verifyCommand;
    }
    return res;
  }
  if (cfg.verifyCommand) {
    return { test: cfg.verifyCommand };
  }
  return {};
}

function resolveVerifyCommand(cfg = config, tier = 'test') {
  const tiers = getVerifyTiers(cfg);
  if (tiers[tier]) return { tier, cmd: tiers[tier] };
  const keys = Object.keys(tiers);
  if (keys.length === 1 && (!tier || tier === 'test')) {
    return { tier: keys[0], cmd: tiers[keys[0]] };
  }
  return null;
}

function resolvePrePushVerifyTier(cfg = config) {
  if (!cfg.prePushVerify) return '';
  if (typeof cfg.prePushVerify === 'string') return cfg.prePushVerify.trim();
  return cfg.prePushVerify === true ? 'test' : '';
}

function verifyExecEnv(baseEnv = process.env) {
  const env = { ...baseEnv, CI: '1' };
  for (const key of [
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_COMMON_DIR',
    'GIT_INDEX_FILE',
    'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES',
    'GIT_QUARANTINE_PATH',
    'GIT_PREFIX',
  ]) {
    delete env[key];
  }
  return env;
}

function artifactPatterns(cfg = config) {
  return buildArtifactPatterns(cfg);
}

function checkHygiene(cfg = config, dir = repoRoot) {
  const issues = [];
  const warnings = [];
  const maxKB = cfg.hygiene?.maxFileSizeKB || 1024;
  const patterns = artifactPatterns(cfg);
  let statusRaw = '';
  try {
    statusRaw = worktreeGit(dir, ['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  } catch {}
  const statusLines = statusRaw.split('\0').filter(Boolean);
  for (let index = 0; index < statusLines.length; index++) {
    const line = statusLines[index];
    const code = line.slice(0, 2);
    const file = line.slice(3);
    if (/[RC]/.test(code)) index++;

    // Check conflict markers
    if (['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU'].includes(code)) {
      issues.push(`Unmerged conflict marker in ${file}`);
    }

    // Check disallowed patterns
    if (isArtifact(file, patterns))
      issues.push(`Disallowed temporary or build artifact: ${file}`);

    // Check oversized files
    const fullPath = join(dir, file);
    try {
      if (existsSync(fullPath)) {
        const stat = statSync(fullPath);
        if (stat.isFile() && stat.size > maxKB * 1024) {
          warnings.push(
            `File exceeds size budget (${Math.round(stat.size / 1024)} KB > ${maxKB} KB): ${file}`,
          );
        }
      }
    } catch {}
  }

  // Check broken or prunable worktrees
  try {
    const wtOut = worktreeGit(dir, ['worktree', 'list', '--porcelain']);
    if (/prunable/i.test(wtOut)) {
      warnings.push(
        'Prunable/broken worktree detected. Run `node scripts/ticket.mjs wt prune`.',
      );
    }
  } catch {}

  return {
    clean: issues.length === 0,
    issues,
    warnings,
  };
}

function hasTicket(value) {
  return isLocal
    ? /^(https|local):\/\//.test(value || '')
    : /^https:\/\//.test(value || '');
}

// ---------- plan files ----------

function readPlan(path) {
  const full = resolve(path);
  if (!existsSync(full)) fail(`plan not found: ${path}`);
  return readPlanText(readFileSync(full, 'utf8'), full);
}

function readPlanText(text, path) {
  const full = resolve(repoRoot, path);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const norm = text.replace(/\r\n/g, '\n');
  const m = norm.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m)
    fail(
      `${path}: no frontmatter. Start from ${config.plansDir}/_template.plan.md.`,
    );
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return {
    meta,
    body: norm.slice(m[0].length),
    eol,
    full,
    rel: relative(repoRoot, full).replace(/\\/g, '/'),
  };
}

function writePlan(plan) {
  if (opts.dryRun) return;
  const head = Object.entries(plan.meta)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
  const out = `---\n${head}\n---\n${plan.body}`;
  writeFileSync(
    plan.full,
    plan.eol === '\r\n' ? out.replace(/\n/g, '\r\n') : out,
  );
}

function problems(plan, { requireTicket = true, ignoreReview = false, base, head, dir = repoRoot } = {}) {
  const found = [];
  if (!plan.meta.title || plan.meta.title.startsWith('<'))
    found.push('frontmatter has no title');
  else if (!TITLE.test(plan.meta.title))
    found.push(
      `title must read "<${MODES.join('|')}> - <Type>: <Title>", e.g. "Plan - Feature: Smart Shortcut Suggestions" (got "${plan.meta.title}")`,
    );
  for (const [key, { values }] of Object.entries(OPTIONAL)) {
    const v = (plan.meta[key] || '').toLowerCase();
    if (v && !Object.hasOwn(values, v))
      found.push(
        `${key} must be one of ${Object.keys(values).join(', ')}, or empty (got "${plan.meta[key]}")`,
      );
  }
  if (
    plan.meta.due &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(plan.meta.due) ||
      !Number.isFinite(Date.parse(plan.meta.due)) ||
      new Date(plan.meta.due).toISOString().slice(0, 10) !== plan.meta.due)
  )
    found.push(`due must be YYYY-MM-DD, or empty (got "${plan.meta.due}")`);
  if (
    plan.meta.appetite &&
    !['S', 'M', 'L'].includes(plan.meta.appetite.trim().toUpperCase())
  )
    found.push(`appetite must be S, M, or L, or empty (got "${plan.meta.appetite}")`);
  if (
    plan.meta.impact &&
    !IMPACTS.includes(plan.meta.impact.trim().toLowerCase())
  )
    found.push(
      `impact must be one of ${IMPACTS.join(', ')}, or empty (got "${plan.meta.impact}")`,
    );
  if (config.versioning?.enabled && config.versioning?.requireVersionOnPlans) {
    if (!plan.meta.version || !plan.meta.version.trim()) {
      found.push(
        'version is required in frontmatter when versioning.requireVersionOnPlans is enabled (e.g. "1.2.0" or "none")',
      );
    }
    if (
      !plan.meta.impact ||
      !IMPACTS.includes(plan.meta.impact.trim().toLowerCase())
    ) {
      found.push(
        `impact is required in frontmatter when versioning.requireVersionOnPlans is enabled (${IMPACTS.join(', ')})`,
      );
    }
  }
  if (requireTicket && !hasTicket(plan.meta.ticket))
    found.push(
      `no ${isLocal ? 'ticket' : 'Notion ticket'} URL (run: node scripts/ticket.mjs create ${plan.rel} --agent <client>)`,
    );
  if (!/^\s*- \[[ xX]\]/m.test(section(plan.body, 'Steps')))
    found.push('Steps section has no checkboxes');
  if (!/^\s*- \[[ xX]\]/m.test(section(plan.body, 'Acceptance criteria')))
    found.push('Acceptance criteria section has no checkboxes');
  for (const item of findCheckboxes(plan.body).items) {
    if (!item.isChecked && !/\sdeferred:\s*\S/i.test(item.text))
      found.push(`open item: ${item.text}`);
    if (item.isChecked && item.section.toLowerCase() === 'acceptance criteria' &&
        !VERIFIED_RE.test(item.text))
      found.push(
        `criterion ticked without evidence (append "verified: <how it was checked>"): ${item.text}`,
      );
  }
  if (!ignoreReview) {
    const reqReview = isRequireReview(config);
    const verdict = (plan.meta.reviewVerdict || '').toLowerCase();
    if (verdict === 'block')
      found.push(
        'review verdict is block (resolve findings and re-run review)',
      );
    else if (reqReview && !['pass', 'warn'].includes(verdict)) {
      found.push(
        `no passing review recorded (run: node scripts/ticket.mjs pack ${plan.rel}, then node scripts/ticket.mjs review ${plan.rel} --agent <client> --reviewer-id <subagent-id> --verdict pass --summary "<findings>")`,
      );
    } else if (
      ['pass', 'warn'].includes(verdict) &&
      (reqReview || plan.meta.reviewFingerprint) &&
      plan.meta.reviewFingerprint !== reviewFingerprint(plan, base, head, dir)
    ) {
      found.push('review does not cover this change; run pack and review again');
    }
    if (reqReview && ['pass', 'warn'].includes(verdict)) {
      if (!isReviewAgent(plan.meta.agent) || !isReviewAgent(plan.meta.reviewedBy)) {
        found.push('required review needs a configured implementing agent and reviewer in the plan');
      } else if (plan.meta.agent.toLowerCase() === plan.meta.reviewedBy.toLowerCase() &&
          !hasIndependentReviewSession(plan.meta)) {
        if (!isAllowSelfReview(config) || !(plan.meta.reviewSelfReason || '').trim()) {
          found.push(
            `self-review blocked (reviewedBy matches agent "${plan.meta.agent}"); an independent sub-agent (--reviewer-id <subagent-id>) or second-model review is required`,
          );
        }
      }
      if (plan.meta.reviewSession && isPlaceholderReviewerId(plan.meta.reviewSession)) {
        found.push(
          `reviewSession "${plan.meta.reviewSession}" is a placeholder; use an independent session/sub-agent ID or run \`adw review --codex\``,
        );
      }
      if (isRequireReviewProvenance(config) && (!hasIndependentReviewSession(plan.meta) || !['codex-exec', 'session-id'].includes(plan.meta.reviewProvenance || ''))) {
        found.push(
          `review provenance required: record an independent --reviewer-id or run \`adw review --codex\``,
        );
      }
    }
  }
  return found;
}

const deferredItems = (body) =>
  body
    .split('\n')
    .filter((l) => /^\s*- \[ \]/.test(l) && /deferred:/i.test(l))
    .map((l) => l.trim());

function git(args, { allowFail = false, trim = true, cwd = repoRoot, maxBuffer } = {}) {
  try {
    const output = execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      maxBuffer,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return trim ? output.trim() : output;
  } catch (e) {
    if (allowFail) return '';
    throw e;
  }
}

// The plan as it was before this branch changed it: at the merge base if it already existed, otherwise its first commit on the branch.
function originalPlan(file, base, head) {
  const mergeBase = git(['merge-base', base, head]);
  try {
    return git(['show', `${mergeBase}:${file}`]);
  } catch {
    /* new on this branch */
  }
  const first = git([
    'log',
    '--diff-filter=A',
    '--format=%H',
    `${mergeBase}..${head}`,
    '--',
    file,
  ])
    .split('\n')
    .filter(Boolean)
    .pop();
  return first ? git(['show', `${first}:${file}`]) : null;
}

function checkAppetite(plan, base, head, dir = repoRoot) {
  const level = (plan.meta.appetite || '').trim().toUpperCase();
  if (!level || !Object.hasOwn(DEFAULT_APPETITE, level)) return null;
  const limits = {
    ...DEFAULT_APPETITE[level],
    ...(config.appetite?.[level] || {}),
  };
  if (!base) {
    return {
      appetite: level,
      files: 0,
      lines: 0,
      maxFiles: limits.maxFiles,
      maxLines: limits.maxLines,
      exceeded: false,
    };
  }
  const numstat = git(
    [
      'diff',
      '--numstat',
      '--no-renames',
      base,
      ...(head ? [head] : []),
      '--',
      '.',
      `:(exclude)${config.plansDir}`,
    ],
    { allowFail: true, cwd: dir },
  );
  let files = 0;
  let lines = 0;
  for (const row of numstat.split('\n').filter(Boolean)) {
    const [added, deleted] = row.split('\t');
    files++;
    if (added !== '-' && deleted !== '-') {
      lines += Number(added) + Number(deleted);
    }
  }
  return {
    appetite: level,
    files,
    lines,
    maxFiles: limits.maxFiles,
    maxLines: limits.maxLines,
    exceeded: files > limits.maxFiles || lines > limits.maxLines,
  };
}

function runInvariants(cfg = config, dir = repoRoot, tree) {
  const inv = cfg.invariants;
  if (!inv || typeof inv !== 'object') {
    return { total: 0, passed: true, failures: [] };
  }
  let total = 0;
  const failures = [];
  const blobs = tree && new Map(git(['ls-tree', '-r', '-l', '-z', tree], {
    cwd: dir, maxBuffer: 64 * 1024 * 1024,
  }).split('\0').flatMap((entry) => {
    const match = entry.match(/^100(?:644|755) blob [\da-f]+\s+(\d+)\t([\s\S]+)$/);
    return match ? [[match[2], Number(match[1])]] : [];
  }));
  const treeFiles = blobs && [...blobs.keys()];
  const hasFile = (path) => blobs ? blobs.has(path) : existsSync(join(dir, path));
  const readText = (path) => tree
    ? git(['show', `${tree}:${path}`], {
      cwd: dir, trim: false, maxBuffer: Math.max(1024 * 1024, blobs.get(path) + 64),
    })
    : readFileSync(join(dir, path), 'utf8');
  const filesUnder = (path) => {
    if (!treeFiles) return listFilesRel(join(dir, path));
    return treeFiles.filter((file) => file.startsWith(path)).map((file) => file.slice(path.length));
  };

  if (Array.isArray(inv.mirrorDirs)) {
    for (const pair of inv.mirrorDirs) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      total++;
      const [dirA, dirB] = pair;
      const [prefixA, prefixB] = pair.map((path) => {
        const relativeDir = relative(dir, join(dir, path)).replace(/\\/g, '/');
        return relativeDir ? `${relativeDir}/` : '';
      });
      const filesA = filesUnder(prefixA);
      const filesB = filesUnder(prefixB);
      const all = new Set([...filesA, ...filesB]);
      for (const rel of all) {
        const pA = prefixA + rel;
        const pB = prefixB + rel;
        if (!hasFile(pA)) {
          failures.push(`mirrorDirs (${dirA} <-> ${dirB}): missing in ${dirA}: ${rel}`);
        } else if (!hasFile(pB)) {
          failures.push(`mirrorDirs (${dirA} <-> ${dirB}): missing in ${dirB}: ${rel}`);
        } else {
          const a = readText(pA).replace(/\r\n/g, '\n');
          const b = readText(pB).replace(/\r\n/g, '\n');
          if (a !== b) {
            failures.push(`mirrorDirs (${dirA} <-> ${dirB}): content differs for ${rel}`);
          }
        }
      }
    }
  }

  if (inv.readmeCliSync) {
    total++;
    if (!hasFile('README.md')) {
      failures.push('readmeCliSync: README.md is missing');
    } else {
      const readme = readText('README.md');
      const excluded = new Set([
        'ci-check',
        'ci-done',
        ...(Array.isArray(inv.readmeCliExclude) ? inv.readmeCliExclude : []),
      ]);
      for (const cmd of Object.keys(commands)) {
        if (excluded.has(cmd)) continue;
        if (!new RegExp(`\\b${cmd}\\b`).test(readme)) {
          failures.push(`readmeCliSync: CLI command "${cmd}" is not documented in README.md`);
        }
      }
    }
  }

  if (inv.zeroDependencies) {
    total++;
    if (hasFile('package.json')) {
      try {
        const pkg = JSON.parse(readText('package.json'));
        const deps = Object.keys(pkg.dependencies || {});
        const devDeps = Object.keys(pkg.devDependencies || {});
        if (deps.length || devDeps.length) {
          failures.push(
            `zeroDependencies: package.json declares dependencies (${[...deps, ...devDeps].join(', ')})`,
          );
        }
      } catch (err) {
        failures.push(`zeroDependencies: invalid package.json (${err.message})`);
      }
    }
  }

  if (Array.isArray(inv.noSecretsPatterns) && inv.noSecretsPatterns.length) {
    total++;
    const exclude = new Set(Array.isArray(inv.excludePaths) ? inv.excludePaths : []);
    const tracked = treeFiles || git(['ls-files', '-z'], { allowFail: true, cwd: dir })
      .split('\0').filter(Boolean);
    const regexes = inv.noSecretsPatterns.map((p) => new RegExp(p));
    for (const file of tracked) {
      if (exclude.has(file.replace(/\\/g, '/')) || !hasFile(file)) continue;
      let textContent = '';
      try {
        textContent = readText(file);
      } catch (error) {
        if (tree) failures.push(`noSecretsPatterns: could not inspect committed file ${file}: ${error.code || 'read failure'}`);
        continue;
      }
      const lines = textContent.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('invariant-ignore')) continue;
        for (const re of regexes) {
          if (re.test(lines[i])) {
            failures.push(`noSecretsPatterns: potential secret in ${file}:${i + 1}`);
            break;
          }
        }
      }
    }
  }

  if (Array.isArray(inv.customChecks)) {
    for (const checkItem of inv.customChecks) {
      if (!checkItem || !checkItem.cmd) continue;
      total++;
      const res = spawnSync(checkItem.cmd, {
        cwd: dir,
        shell: true,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (res.status !== 0) {
        failures.push(
          `customCheck "${checkItem.name || checkItem.cmd}" failed (exit ${res.status ?? 1})`,
        );
      }
    }
  }

  return { total, passed: failures.length === 0, failures };
}

function lintPlan(plan) {
  const errors = [];
  const warnings = [];
  const cleanBody = plan.body.replace(/<!--[\s\S]*?-->/g, '');
  const placeholderRe = /<(?:2-3 sentences:[^>]*|Compacted research:[^>]*|Unresolved assumptions[^>]*|Observable outcome|Checkable outcome|Step|Pre-mortem:[^>]*|What could go wrong[^>]*|What this plan deliberately[^>]*|Hypothesis:[^>]*|Time-boxed findings[^>]*)>/i;
  const hasPlaceholder = (textVal) =>
    placeholderRe.test(
      String(textVal || '').replace(/```[\s\S]*?```|`[^`\n]*`/g, ''),
    );

  for (const heading of ['Summary', 'Acceptance criteria', 'Steps']) {
    const content = section(cleanBody, heading);
    if (!content) {
      errors.push(`Section "## ${heading}" is empty or missing.`);
    } else if (hasPlaceholder(content)) {
      errors.push(`Section "## ${heading}" still contains template placeholder text.`);
    }
  }
  const isSpike = /^Plan\s*-\s*Spike:/i.test(plan.meta.title || '');
  if (isSpike) {
    const hyp = section(cleanBody, 'Hypothesis');
    if (!hyp) {
      errors.push('Section "## Hypothesis" is empty or missing for Spike plan.');
    } else if (hasPlaceholder(hyp)) {
      errors.push('Section "## Hypothesis" still contains template placeholder text.');
    }
    const spikeAppetite = (plan.meta.appetite || '').trim().toUpperCase();
    if (!spikeAppetite || spikeAppetite === 'L') {
      warnings.push('Spike plans should be time-boxed with appetite S or M.');
    }
  }
  for (const heading of ['Risks', 'Out of scope']) {
    const content = section(cleanBody, heading);
    if (!content) {
      warnings.push(`Section "## ${heading}" is empty or missing.`);
    } else if (hasPlaceholder(content)) {
      errors.push(`Section "## ${heading}" still contains template placeholder text.`);
    }
  }
  const ctxContent = section(cleanBody, 'Context');
  if (ctxContent && hasPlaceholder(ctxContent)) {
    errors.push('Section "## Context" still contains template placeholder text.');
  }

  const openQ = countOpenQuestions(plan.body);
  if (openQ > 0) {
    errors.push(`Section "## Open questions" has ${openQ} unresolved item(s).`);
  }
  const blueprintRef = (plan.meta.blueprint || '').trim();
  if (blueprintRef && !existsSync(resolve(repoRoot, blueprintRef))) {
    errors.push(`Frontmatter "blueprint" references missing file: ${blueprintRef}`);
  }
  if (parseDependsOn(plan).length > 0) {
    const depState = resolveDependencyState(plan);
    if (depState.missing.length > 0) {
      errors.push(
        `dependsOn references missing plan(s): ${depState.missing.join(', ')}`,
      );
    }
    if (depState.cycle) {
      errors.push('dependsOn contains a circular dependency.');
    }
  }
  if (
    plan.meta.impact &&
    !IMPACTS.includes(plan.meta.impact.trim().toLowerCase())
  ) {
    errors.push(
      `Frontmatter "impact" must be one of ${IMPACTS.join(', ')} (got "${plan.meta.impact}").`,
    );
  }
  if (config.versioning?.enabled && config.versioning?.requireVersionOnPlans) {
    if (!plan.meta.version || !plan.meta.version.trim()) {
      errors.push(
        'Frontmatter "version" is required when versioning.requireVersionOnPlans is enabled.',
      );
    }
    if (
      !plan.meta.impact ||
      !IMPACTS.includes(plan.meta.impact.trim().toLowerCase())
    ) {
      errors.push(
        `Frontmatter "impact" is required when versioning.requireVersionOnPlans is enabled (${IMPACTS.join(', ')}).`,
      );
    }
  }

  const { items } = findCheckboxes(cleanBody);
  const criteriaItems = items.filter(
    (it) => it.section.toLowerCase() === 'acceptance criteria',
  );
  const stepsText = section(cleanBody, 'Steps');
  const taskVerbRe = /^(?:implement|add|create|update|refactor|write|build|wire|move|delete|remove)\b/i;
  const vagueRe = /\b(?:robust|properly|cleanly|efficiently|seamlessly|all edge cases|appropriately)\b/i;

  const acIds = [];
  for (const item of criteriaItems) {
    const core = item.text
      .replace(/\s+(?:verified(?:\((?:test|cmd|manual|inspect)\))?|deferred):.*$/i, '')
      .trim();
    const idMatch = core.match(/^(AC\d+)\s*:\s*(.*)$/i);
    const id = idMatch ? idMatch[1].toUpperCase() : null;
    if (id) acIds.push(id);
    const bodyText = (idMatch ? idMatch[2] : core).trim();
    if (taskVerbRe.test(bodyText)) {
      warnings.push(
        `Acceptance criterion phrased as task verb instead of observable outcome: "${core.slice(0, 70)}"`,
      );
    }
    if (vagueRe.test(bodyText)) {
      warnings.push(
        `Acceptance criterion uses vague/unbounded wording: "${core.slice(0, 70)}"`,
      );
    }
  }

  const uncoveredAc = acIds.filter(
    (id) => !new RegExp(`\\b${id}\\b`, 'i').test(stepsText),
  );
  for (const id of uncoveredAc) {
    warnings.push(`Acceptance criterion ${id} is not referenced by any step in "## Steps".`);
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    uncoveredAc,
  };
}

function pageId(url) {
  const id = (url || '')
    .split(/[?#]/)[0]
    .replace(/-/g, '')
    .match(/[0-9a-f]{32}(?=[^0-9a-f]*$)/i);
  if (!id) fail(`cannot read a Notion page id from "${url}"`);
  return id[0];
}

// ---------- Notion API ----------

function readEnvToken(envPath) {
  if (!existsSync(envPath)) return '';
  const m = readFileSync(envPath, 'utf8').match(
    /^\s*NOTION_TOKEN\s*=\s*"?([^"\r\n]+)"?/m,
  );
  return m ? m[1].trim() : '';
}

function token() {
  if (process.env.NOTION_TOKEN) return process.env.NOTION_TOKEN.trim();
  const localToken = readEnvToken(join(repoRoot, '.env'));
  if (localToken) return localToken;
  const commonDir = git(['rev-parse', '--git-common-dir'], { allowFail: true });
  if (commonDir) {
    const mainToken = readEnvToken(resolve(repoRoot, commonDir, '..', '.env'));
    if (mainToken) return mainToken;
  }
  return '';
}

async function notion(method, path, body, { soft = false } = {}) {
  if (opts.dryRun) {
    console.log(
      `[dry-run] ${method} https://api.notion.com/v1/${path}\n${JSON.stringify(body, null, 2)}`,
    );
    return {
      url: 'https://www.notion.so/dry-run-00000000000000000000000000000000',
      id: 'dry-run',
      results: [],
      has_more: false,
    };
  }
  const auth = token();
  if (!auth)
    fail(
      'NOTION_TOKEN is not set (environment, .env, or main checkout .env). Stop here and tell the user; do not create the ticket another way.',
    );
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`https://api.notion.com/v1/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${auth}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429 && attempt === 0) {
      const wait = Number(res.headers.get('retry-after') || 2);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = `Notion ${method} ${path} failed (${res.status}): ${json.message || res.statusText}`;
      if (soft)
        throw Object.assign(new Error(message), {
          status: res.status,
          code: json.code,
        });
      fail(message);
    }
    return json;
  }
}

// Status changes through the API don't press the Doing/Done buttons, so the dates those buttons set are written here.
async function startTicket(plan) {
  if (isLocal) return;
  const { path, page } = await readNotionTask(plan);
  const started = page.properties?.['Started At']?.date?.start;
  return notion('PATCH', path, {
    properties: {
      Status: { status: { name: 'Doing' } },
      ...(started ? {} : { 'Started At': { date: { start: today() } } }),
    },
  });
}

// Development tickets explicitly start To Do, independently of the general personal tracker default.
function ticketKey(plan) {
  if (plan.meta.devTicketKey) return plan.meta.devTicketKey;
  if (!plan.rel.startsWith(`${config.plansDir}/`))
    fail('plan must be inside the configured plansDir');
  return `${config.prefix}:${basename(plan.rel, '.plan.md')}`;
}

async function existingTicket(key) {
  const page = await notion(
    'POST',
    `data_sources/${config.dataSourceId}/query`,
    {
      filter: { property: 'Dev Ticket Key', rich_text: { equals: key } },
      page_size: 2,
    },
  );
  if (!Array.isArray(page.results))
    fail(
      'Notion returned no query results; stop rather than risk creating a duplicate',
    );
  if (page.has_more || page.results.length > 1)
    fail(
      `multiple Tasks have Dev Ticket Key "${key}"; resolve the duplicate before continuing`,
    );
  return page.results?.[0];
}

function recordTicket(plan, page, key, { recovered = false, agent } = {}) {
  if (!hasTicket(page.url || ''))
    fail(
      'Notion returned no canonical ticket URL; stop and inspect the Task before retrying',
    );
  plan.meta.ticket = page.url;
  plan.meta.devTicketKey = key;
  if (!recovered) {
    plan.meta.status = 'planned';
    plan.meta.agent = agent;
  }
  writePlan(plan);
  console.log(
    `Ticket ${recovered ? 'recovered' : 'created (To Do)'}: ${page.url}\nPlan updated: ${plan.rel}`,
  );
}

function isNotionTaskUrl(url) {
  return /^https:\/\/(?:(?:www\.)?notion\.so\/|app\.notion\.com\/p\/)[^?#]*[\da-f]{8}(?:-?[\da-f]{4}){3}-?[\da-f]{12}(?:[?#].*)?$/i.test(url || '');
}

const normalizedNotionId = (id) => (id || '').replace(/-/g, '').toLowerCase();
const notionRichText = (property) => property?.rich_text
  ?.map((part) => part.plain_text ?? part.text?.content ?? '').join('') || '';

async function readNotionTask(plan) {
  if (!isNotionTaskUrl(plan.meta.ticket))
    fail(`${plan.rel}: ticket must be a canonical Notion Task URL`);
  const id = pageId(plan.meta.ticket);
  const path = `pages/${id}`;
  const page = await notion('GET', path);
  if (opts.dryRun) return { id, path, page };

  const props = page.properties;
  const key = notionRichText(props?.['Dev Ticket Key']);
  const description = notionRichText(props?.Description);
  const lastLine = description.trimEnd().split(/\r?\n/).at(-1);
  // Older creates sliced at 1990 characters, so a line at that boundary may be incomplete.
  const recordedPlan = description.length !== NOTION_TEXT_LIMIT && lastLine.startsWith('Plan: ')
    ? lastLine.slice('Plan: '.length) : '';
  const project = normalizedNotionId(config.projectPageId);
  const matchesProject = project && props?.Project?.relation?.some(
    (entry) => normalizedNotionId(entry.id) === project,
  );
  if (normalizedNotionId(page.id) !== normalizedNotionId(id) ||
      page.parent?.type !== 'data_source_id' ||
      normalizedNotionId(page.parent.data_source_id) !== normalizedNotionId(config.dataSourceId) ||
      props?.['Task Lane']?.select?.name !== 'Development' ||
      key !== ticketKey(plan) || !matchesProject || recordedPlan !== plan.rel) {
    fail(`${plan.rel}: Notion Task does not match this plan's development key, lane, project, data source or recorded plan path. Reconcile the original Task before retrying.`);
  }
  return { id, path, page };
}

async function closeTicket(plan, date = today()) {
  if (isLocal) return;
  const { path, page } = await readNotionTask(plan);
  const status = page.properties?.Status?.status?.name;
  const completed = page.properties?.['Completed At'];
  if (!opts.dryRun && (!status || !completed || !Object.hasOwn(completed, 'date')))
    fail('Notion Task is missing Status or Completed At; cannot safely close it');
  if (status === 'Done' && completed?.date?.start) return;
  await notion('PATCH', path, {
    properties: {
      Status: { status: { name: 'Done' } },
      ...(completed?.date?.start ? {} : { 'Completed At': { date: { start: date } } }),
    },
  });
}
const text = (content) => [{ text: { content: content.slice(0, NOTION_TEXT_LIMIT) } }];

// ---------- plan resolution & diff helpers ----------

function allPlans(root = repoRoot, plansDirRel = config.plansDir || 'docs/plans') {
  const dir = join(root, plansDirRel);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.plan.md') && !entry.name.startsWith('_'))
    .map((entry) => join(dir, entry.name))
    .filter((full) => readFileSync(full, 'utf8').startsWith('---'))
    .map((full) => worktreePlan(full, root, plansDirRel));
}

function architectureBlueprints() {
  const dir = join(repoRoot, 'docs', 'architecture');
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .sort()
    .map((file) => {
      const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n');
      const frontmatter = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] || '';
      const meta = {};
      for (const line of frontmatter.split('\n')) {
        const idx = line.indexOf(':');
        if (idx > 0) meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
      return {
        rel: `docs/architecture/${file}`,
        title: meta.title || text.match(/^#\s+(.+)$/m)?.[1] || file,
        status: meta.status || 'active',
        version: meta.version,
      };
    });
}

function renderDocumentTemplate(path, values, fallback) {
  if (!existsSync(path)) return fallback;
  return readFileSync(path, 'utf8')
    .replace(/^\{\{(\w+)\}\}(\r?\n)|\{\{(\w+)\}\}/gm, (placeholder, lineKey, eol, inlineKey) => {
      const key = lineKey || inlineKey;
      if (!Object.hasOwn(values, key)) return placeholder;
      return values[key] ? values[key] + (eol || '') : '';
    })
    .trimEnd();
}

function renderRoadmap(template, prefix, versioning = {}) {
  const activeTrain = versioning.activeTrain || '1.1.0';
  const minor = String(activeTrain).match(/^v?(\d+)\.(\d+)/);
  const bumpMinor = (delta) => minor ? `${minor[1]}.${Number(minor[2]) + delta}.0` : `1.${delta}.0`;
  return template
    .replaceAll('<PREFIX>', () => prefix)
    .replaceAll('<CURRENT_VERSION>', () => versioning.currentVersion || '1.0.0')
    .replaceAll('<ACTIVE_TRAIN>', () => activeTrain)
    .replaceAll('<NEXT_MINOR>', bumpMinor(1))
    .replaceAll('<FUTURE_MINOR>', bumpMinor(2));
}

function hookBlocksByClient() {
  const gitDir = git(['rev-parse', '--absolute-git-dir'], { allowFail: true });
  if (!gitDir) return null;
  try {
    const counts = new Map();
    const text = readFileSync(join(gitDir, 'adw-telemetry.jsonl'), 'utf8');
    for (const line of text.split(/\r?\n/).filter(Boolean)) {
      try {
        const client = JSON.parse(line)?.client;
        if (typeof client === 'string') counts.set(client, (counts.get(client) || 0) + 1);
      } catch {
        // A partial or malformed line should not hide the rest of the report.
      }
    }
    return Object.fromEntries([...counts].sort(([a], [b]) => a.localeCompare(b)));
  } catch {
    return null;
  }
}

function worktreeGit(dir, args) {
  return execFileSync('git', ['-C', dir, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function registeredWorktrees(dir = repoRoot) {
  return worktreeGit(dir, ['worktree', 'list', '--porcelain', '-z'])
    .split('\0\0').filter(Boolean).map((record) => {
      const fields = new Map(record.split('\0').map((field) => {
        const space = field.indexOf(' ');
        return space < 0 ? [field, ''] : [field.slice(0, space), field.slice(space + 1)];
      }));
      return {
        path: resolve(fields.get('worktree')),
        head: fields.get('HEAD'),
        branch: fields.get('branch')?.replace(/^refs\/heads\//, ''),
        locked: fields.has('locked'),
        bare: fields.has('bare'),
      };
    });
}

function comparablePath(path) {
  const full = resolve(path).replace(/\\/g, '/');
  return process.platform === 'win32' ? full.toLowerCase() : full;
}

function containsPath(root, path) {
  const parent = comparablePath(root);
  const child = comparablePath(path);
  return child === parent || child.startsWith(`${parent}/`);
}

function assertWorktreePath(root, path) {
  if (!containsPath(root, path)) fail(`path is outside the checkout: ${path}`);
  for (let entry = path; comparablePath(entry) !== comparablePath(root); entry = dirname(entry)) {
    if (lstatSync(entry, { throwIfNoEntry: false })?.isSymbolicLink())
      fail(`worktree path contains a symbolic link: ${entry}`);
  }
}

function worktreeIsMerged(root, head) {
  const branches = config.protectedBranches || ['main', 'master', 'develop'];
  return branches.flatMap((branch) => [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`])
    .some((ref) => {
      try {
        worktreeGit(root, ['merge-base', '--is-ancestor', head, ref]);
        return true;
      } catch {
        return false;
      }
    });
}

function worktreePlan(full, root, plansDirRel = config.plansDir || 'docs/plans') {
  if (!containsPath(join(root, plansDirRel), full))
    fail(`plan is outside ${plansDirRel}: ${full}`);
  assertWorktreePath(root, full);
  const plan = readPlan(full);
  plan.rel = relative(root, full).replace(/\\/g, '/');
  return plan;
}

function planWorktreeBranch(plan) {
  return plan.meta.branch || `feat/${basename(plan.rel, '.plan.md')
    .replace(/^[^/]+-Plan-/, '').toLowerCase()}`;
}

function worktreePlanClosed(plan) {
  if (['done', 'shipped'].includes(plan.meta.status)) return true;
  const { items } = findCheckboxes(plan.body);
  return items.length > 0 && items.every((item) => item.openIndex === null);
}

function worktreeCatalog(entries) {
  const [main, ...linked] = entries;
  const plans = new Map(allPlans(main.path).map((plan) => [plan.rel, { plan, entry: main }]));
  for (const entry of linked) {
    if (!entry.branch || !existsSync(entry.path)) continue;
    for (const plan of allPlans(entry.path)) {
      if (planWorktreeBranch(plan) === entry.branch)
        plans.set(plan.rel, { plan, entry });
    }
  }
  return [...plans.values()];
}

function ensurePlanWorktree(entries, branch, plan, { name, noCreate = false } = {}) {
  const [main] = entries;
  if (main.bare) fail('worktree commands require a non-bare primary checkout');
  if (typeof branch !== 'string' || !branch || branch.startsWith('-'))
    fail('a valid worktree branch is required');
  if (plan && worktreeCatalog(entries).some(({ plan: other }) =>
    other.rel !== plan.rel && !worktreePlanClosed(other) && planWorktreeBranch(other) === branch))
    fail(`multiple active plans claim worktree branch: ${branch}`);
  const existing = entries.find((entry) => entry.branch === branch);
  if (existing) {
    if (!existsSync(existing.path)) fail(`registered worktree is missing: ${existing.path}`);
    if (plan && !existsSync(join(existing.path, plan.rel)))
      fail(`branch ${branch} is already checked out without ${plan.rel}: ${existing.path}`);
    return { path: existing.path, created: false };
  }

  const leaf = name || branch.replace(/^[^/]+\//, '').replace(/[^a-zA-Z0-9_-]+/g, '-');
  if (!/^[a-zA-Z0-9_-]+$/.test(leaf)) fail(`invalid worktree directory name: ${leaf}`);
  const parent = join(main.path, '.worktrees');
  let path = join(parent, leaf);
  if (!name && entries.some((entry) => comparablePath(entry.path) === comparablePath(path))) {
    const suffix = createHash('sha256').update(branch).digest('hex').slice(0, 8);
    path = join(parent, `${leaf}-${suffix}`);
  }
  if (noCreate) fail(`worktree does not exist: ${path}`);
  if (existsSync(path) || entries.some((entry) => comparablePath(entry.path) === comparablePath(path)))
    fail(`worktree path is already occupied: ${path}`);
  assertWorktreePath(main.path, parent);
  if (opts.dryRun) return { path, created: false };
  if (existsSync(parent) && !containsPath(realpathSync(main.path), realpathSync(parent)))
    fail(`worktree directory resolves outside the primary checkout: ${parent}`);
  mkdirSync(parent, { recursive: true });
  const branchExists = Boolean(git(['show-ref', '--verify', `refs/heads/${branch}`], { allowFail: true }));
  try {
    const checkout = branchExists ? branch : worktreeGit(repoRoot, ['rev-parse', 'HEAD']).trim();
    worktreeGit(main.path, ['worktree', 'add', ...(branchExists ? [] : ['-b', branch]), '--', path, checkout]);
  } catch (error) {
    fail(`git worktree add failed: ${error.stderr?.trim() || error.message}`);
  }
  const envPath = join(main.path, '.env');
  const workerEnv = join(path, '.env');
  if (existsSync(envPath) && !lstatSync(workerEnv, { throwIfNoEntry: false }))
    cpSync(envPath, workerEnv, { force: false });
  if (plan) {
    const full = join(path, plan.rel);
    assertWorktreePath(path, full);
    if (existsSync(full) && !containsPath(realpathSync(path), realpathSync(full)))
      fail(`worktree plan resolves outside its checkout: ${full}`);
    const workerPlan = branchExists && existsSync(full)
      ? worktreePlan(full, path)
      : { ...plan, full, meta: { ...plan.meta } };
    workerPlan.meta.worktree = basename(path);
    workerPlan.meta.branch = branch;
    if (['planned', 'draft'].includes(workerPlan.meta.status))
      workerPlan.meta.status = 'in-progress';
    mkdirSync(dirname(full), { recursive: true });
    writePlan(workerPlan);
  }
  return { path, created: true };
}

function localPlanStatusForDir(plan, dir = repoRoot, cfg = config) {
  const status = plan.meta.status;
  const ticket = plan.meta.ticket || '';
  if (!['in-progress', 'shipped'].includes(status)) return status;
  const branches = cfg.protectedBranches || ['main', 'master', 'develop'];
  for (const branch of branches) {
    for (const ref of [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`]) {
      const merged = git(['show', `${ref}:${plan.rel}`], { allowFail: true, cwd: dir });
      if (!merged.startsWith('---\n')) continue;
      const committed = readPlanText(merged, plan.rel);
      if (ticket && committed.meta.ticket !== ticket) continue;
      const { items } = findCheckboxes(committed.body);
      if (items.length && items.every((item) =>
        item.isChecked || /\sdeferred:\s*\S/i.test(item.text))) return 'done';
    }
  }
  return status;
}

function localPlanStatus(plan) {
  const status = plan.meta.status;
  const ticket = plan.meta.ticket || '';
  if (!isLocal || !ticket.startsWith('local://') ||
      !['in-progress', 'shipped'].includes(status)) return status;
  return localPlanStatusForDir(plan, repoRoot, config);
}

function isPlanCompletedOrArchived(plan, dir = repoRoot, cfg = config) {
  if (!plan) return false;
  const rel = (plan.rel || '').replace(/\\/g, '/');
  if (rel.includes('/archive/')) return true;
  const status = (plan.meta?.status || '').toLowerCase();
  if (status === 'done' || status === 'completed') return true;
  if (localPlanStatusForDir(plan, dir, cfg) === 'done') return true;
  if (status === 'shipped') {
    const { items } = findCheckboxes(plan.body || '');
    return (
      items.length > 0 &&
      items.every(
        (item) => item.isChecked || /\sdeferred:\s*\S/i.test(item.text),
      )
    );
  }
  return false;
}

function matchPlanByDependencyToken(token, catalogPlans) {
  const norm = String(token || '').replace(/\\/g, '/').trim();
  if (!norm) return null;
  const normLower = norm.toLowerCase();
  return (
    catalogPlans.find((p) => {
      const rel = (p.rel || '').replace(/\\/g, '/');
      const base = basename(rel);
      const stem = basename(rel, '.plan.md');
      const key = (p.meta?.devTicketKey || '').trim();
      return (
        rel.toLowerCase() === normLower ||
        base.toLowerCase() === normLower ||
        stem.toLowerCase() === normLower ||
        (key && key.toLowerCase() === normLower)
      );
    }) || null
  );
}

function resolveDependencyState(plan, catalogPlans = null, dir = repoRoot) {
  const repoCfg = dir === repoRoot ? config : readRepoConfig(dir);
  const catalog = catalogPlans || scanPlansIncludingArchive(dir);
  const tokens = parseDependsOn(plan);
  if (!tokens.length) {
    return {
      deps: [],
      missing: [],
      unclosed: [],
      cycle: false,
      ready: true,
    };
  }

  const missing = [];
  const unclosed = [];
  const deps = [];

  for (const token of tokens) {
    const target = matchPlanByDependencyToken(token, catalog);
    if (!target) {
      missing.push(token);
      deps.push({ token, found: false, rel: null, done: false });
      continue;
    }
    const done = isPlanCompletedOrArchived(target, dir, repoCfg);
    if (!done) unclosed.push(target.rel);
    deps.push({ token, found: true, rel: target.rel, done });
  }

  let cycle = false;
  const startRel = (plan.rel || '').replace(/\\/g, '/');
  const visited = new Set();
  const stack = [plan];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const tok of parseDependsOn(cur)) {
      const next = matchPlanByDependencyToken(tok, catalog);
      if (!next) continue;
      const nextRel = (next.rel || '').replace(/\\/g, '/');
      if (nextRel === startRel) {
        cycle = true;
        break;
      }
      if (!visited.has(nextRel)) {
        visited.add(nextRel);
        stack.push(next);
      }
    }
    if (cycle) break;
  }

  return {
    deps,
    missing,
    unclosed,
    cycle,
    ready: missing.length === 0 && unclosed.length === 0 && !cycle,
  };
}

const collectRepoSymbolMap = (dir = repoRoot, optsArg) =>
  collectRepoSymbolMapBase(dir, optsArg);

function resolvePlanAndTarget() {
  const planArg = opts.files.find((f) => f.endsWith('.plan.md'));
  const plan = planArg ? readPlan(planArg) : resolveActivePlan();
  const target =
    opts.files.find((f) => !f.endsWith('.plan.md')) || opts.target || '';
  return { plan, target };
}

function resolveActivePlan() {
  const plans = allPlans();
  if (!plans.length)
    fail(
      `usage: node scripts/ticket.mjs ${command} <plan-file> (no plans found in ${config.plansDir})`,
    );
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], {
    allowFail: true,
  });
  const protectedList = [
    ...(config.protectedBranches || ['main', 'master', 'develop']),
    'HEAD',
    '',
  ];
  if (!protectedList.includes(branch)) {
    const byBranch = plans.filter((p) => p.meta.branch === branch);
    if (byBranch.length === 1) return byBranch[0];
    const base = resolveDiffBase();
    if (base) {
      const branchPlans = changedPlans([`${base}..HEAD`]);
      if (branchPlans.length === 1)
        return readPlan(join(repoRoot, branchPlans[0]));
    }
  }
  const inProgress = plans.filter((p) => localPlanStatus(p) === 'in-progress');
  if (inProgress.length === 1) return inProgress[0];
  if (plans.length === 1) return plans[0];
  fail(
    `usage: node scripts/ticket.mjs ${command} <plan-file> (multiple plans present; specify which one)`,
  );
}

function onePlan() {
  if (opts.files.length === 1) return readPlan(opts.files[0]);
  if (opts.files.length === 0) return resolveActivePlan();
  fail(`usage: node scripts/ticket.mjs ${command} <plan-file>`);
}

function changedPlans(args) {
  const out = execFileSync(
    'git',
    ['diff', '--name-only', '--diff-filter=AM', ...args, '--', config.plansDir],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  return out
    .split('\n')
    .map((s) => s.trim())
    .filter((f) => f.endsWith('.plan.md') && !basename(f).startsWith('_'))
    .filter(
      (f) =>
        existsSync(join(repoRoot, f)) &&
        readFileSync(join(repoRoot, f), 'utf8').startsWith('---'),
    );
}

function configuredPrBase(ref) {
  const branch = (ref || '').replace(/^(?:refs\/(?:heads\/|remotes\/origin\/)|origin\/)/, '');
  return (config.protectedBranches || ['main', 'master', 'develop']).includes(branch) ? branch : '';
}

function resolveDiffBase(dir = repoRoot, plan) {
  const selected = configuredPrBase(opts.base || plan?.meta.baseBranch);
  if (opts.base && !selected)
    return (
      git(['merge-base', opts.base, 'HEAD'], { allowFail: true, cwd: dir }) || opts.base
    );
  const branches = selected ? [selected] : config.protectedBranches || ['main', 'master', 'develop'];
  const candidates = branches.flatMap((b) => [`refs/remotes/origin/${b}`, `refs/heads/${b}`]);
  for (const ref of candidates) {
    const mb = git(['merge-base', ref, 'HEAD'], { allowFail: true, cwd: dir });
    if (mb) return mb;
  }
  if (selected) fail(`protected base "${selected}" is missing locally. Fetch it before reviewing or shipping.`);
  return (
    git(['rev-parse', 'HEAD~1'], { allowFail: true, cwd: dir }) ||
    git(['rev-parse', 'HEAD'], { allowFail: true, cwd: dir })
  );
}

function plannedBaseBranch(plan) {
  const requested = opts.base || plan.meta.baseBranch;
  if (requested) {
    const branch = configuredPrBase(requested);
    if (!branch) fail(`PR base "${requested}" must name a configured protected branch`);
    return branch;
  }
  const branches = config.protectedBranches || ['main', 'master', 'develop'];
  return branches.find((branch) => [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`].some(
    (ref) => git(['show-ref', '--verify', ref], { allowFail: true }),
  ));
}

function reviewFingerprint(plan, base, head, dir = repoRoot) {
  base = base ?? resolveDiffBase(dir, plan);
  if (!base) fail('review needs a Git baseline; commit the plan before reviewing');
  const diff = execFileSync('git', [
    'diff', '--binary', '--full-index', '--no-ext-diff', '--no-textconv',
    '--no-color', '--no-renames', base, ...(head ? [head] : []), '--',
    '.', `:(exclude,literal)${plan.rel}`, ':(exclude,literal)docs/lessons.md',
  ], { cwd: dir, maxBuffer: 64 * 1024 * 1024 });
  const scope = ['Summary', 'Acceptance criteria', 'Steps', 'Out of scope']
    .map((heading) => section(plan.body, heading));
  return createHash('sha256').update(JSON.stringify(scope)).update(diff).digest('hex');
}

const isTestFile = (filePath, cfg = config) => isTestFileBase(filePath, cfg);

function analyzeTestIntegrity(base, head, dir = repoRoot) {
  if (!base) {
    return {
      available: false,
      deletedTestFiles: [],
      addedTestCases: 0,
      removedTestCases: 0,
      addedSkips: [],
      addedAssertions: 0,
      removedAssertions: 0,
      warnings: [],
      suspiciousDrop: false,
    };
  }
  const rangeArgs = head ? [base, head] : [base];
  const deletedTestFiles = git(
    ['diff', '--name-only', '--no-renames', '--diff-filter=D', '-z', ...rangeArgs],
    { allowFail: true, cwd: dir },
  )
    .split('\0')
    .filter((f) => f && isTestFile(f));
  const rawDiff = git(
    ['diff', '--unified=0', '--no-renames', ...rangeArgs],
    { allowFail: true, cwd: dir },
  );

  const testDeclRe = /^(?:(?:export\s+)?(?:async\s+)?function\s+test_\w+|(?:it|test|describe)\s*\(|def\s+test_\w+|func\s+Test\w+|\[(?:Fact|Test|Theory)\])/;
  const skipRe = /(?:\b(?:it|test|describe)\.(?:skip|only|todo)\s*\(|@pytest\.mark\.skip|\bt\.Skip\s*\(|\[Skip\b)/;
  const assertRe = /\b(?:assert(?:\.\w+)?\s*\(|expect\s*\(|Assert\.\w+|\.should\.)/;

  let addedTestCases = 0;
  let removedTestCases = 0;
  let addedAssertions = 0;
  let removedAssertions = 0;
  const addedSkips = [];

  for (const chunk of rawDiff.replace(/\r\n/g, '\n').split(/(?=^diff --git )/m)) {
    const headerMatch = chunk.match(/^diff --git a\/(.+?) b\/(.+)$/m);
    if (!headerMatch) continue;
    const filePath = headerMatch[2];
    if (!isTestFile(filePath)) continue;

    for (const line of chunk.split('\n')) {
      if (line.startsWith('+++ ') || line.startsWith('--- ')) continue;
      if (line.startsWith('+')) {
        const body = line.slice(1).trim();
        if (testDeclRe.test(body)) addedTestCases++;
        if (skipRe.test(body)) addedSkips.push(filePath);
        if (assertRe.test(body)) addedAssertions++;
      } else if (line.startsWith('-')) {
        const body = line.slice(1).trim();
        if (testDeclRe.test(body)) removedTestCases++;
        if (assertRe.test(body)) removedAssertions++;
      }
    }
  }

  const warnings = [];
  const netTestDelta = addedTestCases - removedTestCases;
  const netAssertDelta = addedAssertions - removedAssertions;
  if (deletedTestFiles.length > 0) {
    warnings.push(`Deleted test file(s): ${deletedTestFiles.join(', ')}`);
  }
  if (netTestDelta < 0) {
    warnings.push(
      `Net drop in test cases: ${netTestDelta} (+${addedTestCases}/-${removedTestCases})`,
    );
  }
  if (addedSkips.length > 0) {
    warnings.push(
      `Added test skip/only/todo marker(s) in: ${[...new Set(addedSkips)].join(', ')}`,
    );
  }
  if (netAssertDelta < 0 && removedAssertions - addedAssertions >= 2) {
    warnings.push(
      `Net drop in assertions: ${netAssertDelta} (+${addedAssertions}/-${removedAssertions})`,
    );
  }

  return {
    available: true,
    deletedTestFiles,
    addedTestCases,
    removedTestCases,
    addedSkips: [...new Set(addedSkips)],
    addedAssertions,
    removedAssertions,
    warnings,
    suspiciousDrop:
      deletedTestFiles.length > 0 || netTestDelta < 0 || addedSkips.length > 0,
  };
}

function formatFilteredDiff(
  rawDiff,
  { maxFileLines, maxLines, ignorePatterns },
) {
  if (!rawDiff.trim()) return '(no code diff against base)';
  const chunks = rawDiff
    .replace(/\r\n/g, '\n')
    .split(/(?=^diff --git )/m)
    .filter(Boolean);
  const out = [];
  let totalLines = 0;
  let skippedFiles = [];

  for (const chunk of chunks) {
    const headerMatch = chunk.match(/^diff --git a\/(.+?) b\/(.+)$/m);
    const filePath = headerMatch ? headerMatch[2] : 'unknown';
    if (isIgnoredDiffPath(filePath, ignorePatterns)) {
      skippedFiles.push(filePath);
      continue;
    }
    const lines = chunk.trimEnd().split('\n');
    const slice =
      lines.length > maxFileLines
        ? [
            ...lines.slice(0, maxFileLines),
            `... [truncated ${lines.length - maxFileLines} lines in ${filePath}]`,
          ]
        : lines;
    if (totalLines + slice.length > maxLines && out.length > 0) {
      out.push(
        `... [truncated remaining diff after ${totalLines} lines; inspect specific files directly if needed]`,
      );
      break;
    }
    out.push(slice.join('\n'));
    totalLines += slice.length;
  }

  const prefix = skippedFiles.length
    ? `Skipped noisy files: ${skippedFiles.join(', ')}\n\n`
    : '';
  return prefix + (out.join('\n\n') || '(only ignored files changed)');
}

function getKnownRepoDirs() {
  let knownNames = null;
  let parentDir = dirname(repoRoot);
  for (const [dirBase, cfgName] of [
    [join(repoRoot, 'scripts'), 'ticket.config.local.json'],
    [join(repoRoot, 'scripts'), 'ticket.config.json'],
    [here, 'ticket.config.local.json'],
    [here, 'ticket.config.json'],
  ]) {
    try {
      const cfg = JSON.parse(readFileSync(join(dirBase, cfgName), 'utf8'));
      if (Array.isArray(cfg.knownRepos) && cfg.knownRepos.length > 0) {
        knownNames = cfg.knownRepos;
        if (dirBase === here) parentDir = dirname(workflowRoot);
        break;
      }
    } catch {}
  }
  knownNames = knownNames || [];
  const candidateDirs = [];
  for (const name of knownNames) {
    const p = join(parentDir, name);
    if (existsSync(p) && !candidateDirs.includes(p)) candidateDirs.push(p);
  }
  if (!candidateDirs.includes(repoRoot)) candidateDirs.push(repoRoot);
  return candidateDirs;
}

function readRepoConfig(dir) {
  const cfgPath = join(dir, 'scripts', 'ticket.config.json');
  if (!existsSync(cfgPath)) return {};
  try {
    return JSON.parse(readFileSync(cfgPath, 'utf8'));
  } catch {
    return {};
  }
}

function resolveHookPath(dir = repoRoot, hookName = 'pre-push') {
  let gitDir;
  try {
    gitDir = git(['rev-parse', '--git-path', 'hooks'], { cwd: dir });
  } catch {
    gitDir = join(dir, '.git', 'hooks');
  }
  return resolve(dir, gitDir, hookName);
}

function resolveRepoActivePlan(dir, branch, repoCfg = {}) {
  const plansDir = join(dir, repoCfg.plansDir || 'docs/plans');
  if (!existsSync(plansDir)) return null;
  try {
    const files = readdirSync(plansDir).filter(
      (f) => f.endsWith('.plan.md') && !f.startsWith('_'),
    );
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

// ---------- commands ----------

function pullRequestBody(plan, verification) {
  const summary = section(plan.body, 'Summary') || 'See plan.';
  const criteria = section(plan.body, 'Acceptance criteria');
  const deferred = deferredItems(plan.body).join('\n') || 'None.';
  const tests = [verification, criteria].filter(Boolean).join('\n\n');
  const templatePath = join(repoRoot, '.github', 'pull_request_template.md');
  if (!existsSync(templatePath)) {
    return [
      '## Summary', summary, '', '## Acceptance criteria', tests, '',
      '## Deferred', deferred, '', `Ticket: ${plan.meta.ticket}`,
    ].join('\n');
  }
  const template = readFileSync(templatePath, 'utf8').replace(/\r\n/g, '\n');
  return template
    .replace(/^Plan: .*<file>.*$/m, () => `Plan: ${plan.rel}`)
    .replace(/^Ticket: .*<.*>.*$/m, () => `Ticket: ${plan.meta.ticket}`)
    .replace(/^Ticket:\s*\[Notion Task\]\([^)]*\)$/m, () => `Ticket: ${plan.meta.ticket}`)
    .replace(/^Review: .*<.*>.*$/m, () => `Review: ${plan.meta.reviewVerdict || 'n/a'}`)
    .replace(/<!-- 2-3 sentences: what changes and why -->/g, () => summary)
    .replace(/<!-- Paste the acceptance criteria list[\s\S]*?-->/g, () => tests)
    .replace(/<!-- Explicitly note any unticked acceptance criteria[\s\S]*?-->/g, () => deferred)
    .replace(/^(## What changed)\n\n(?=## |$)/m, (_, heading) => `${heading}\n\n${summary}\n\n`)
    .replace(/^(## How it was tested)\n\n(?=## |$)/m, (_, heading) => `${heading}\n\n${tests}\n\n`)
    .replace(/^<Plan items marked "deferred:"[^\n]*>$/m, () => deferred);
}

function assertPrSnapshot(branch, head, operation = 'pr') {
  if (git(['rev-parse', '--abbrev-ref', 'HEAD']) !== branch ||
      git(['rev-parse', 'HEAD']) !== head ||
      git(['status', '--porcelain=v1', '--untracked-files=normal'])) {
    fail(`${operation} requires a clean committed snapshot; commit or stash staged, unstaged, and untracked changes before retrying`);
  }
}

function prCommand(command, args, failure, input) {
  try {
    return execFileSync(command, args, {
      cwd: repoRoot, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    }).trim();
  } catch (error) {
    fail(`${failure}: ${error.stderr?.trim() || error.message}`);
  }
}

function githubRepositoryUrl() {
  if (process.env.GITHUB_ACTIONS === 'true') {
    return `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}`;
  }
  return JSON.parse(prCommand('gh', ['repo', 'view', '--json', 'url'],
    'could not identify the current GitHub repository')).url;
}

function readPullRequest(target, repositoryUrl = githubRepositoryUrl()) {
  const repository = new URL(repositoryUrl);
  const name = repository.pathname.replace(/^\//, '').replace(/\/$/, '');
  if (repository.protocol !== 'https:' || !/^[\w.-]+\/[\w.-]+$/.test(name))
    fail('could not determine a GitHub repository for PR close-out');
  const prefix = `${repository.origin}/${name}/pull/`;
  const number = typeof target === 'string' && target.startsWith(prefix)
    ? target.slice(prefix.length) : target;
  if (!/^[1-9]\d*$/.test(number || ''))
    fail('expected a pull request number or a canonical URL in the current GitHub repository');
  const api = ['api', '--hostname', repository.hostname];
  const endpoint = `repos/${name}/pulls/${number}`;
  const pull = JSON.parse(prCommand('gh', [...api, endpoint], 'could not inspect pull request'));
  const protectedBranches = config.protectedBranches || ['main', 'master', 'develop'];
  if (pull.html_url !== prefix + number ||
      pull.base?.repo?.full_name?.toLowerCase() !== name.toLowerCase() ||
      !protectedBranches.includes(pull.base?.ref))
    fail('pull request does not target a protected branch in the current GitHub repository');
  return { pull, api, endpoint, name, repositoryUrl };
}

const isChangedPlan = (file) =>
  typeof file.filename === 'string' &&
  ['added', 'modified', 'renamed'].includes(file.status) &&
  file.filename.startsWith(`${config.plansDir}/`) &&
  file.filename.endsWith('.plan.md') &&
  !basename(file.filename).startsWith('_') &&
  !file.filename.startsWith(`${config.plansDir}/archive/`);

function pullRequestFiles(pr) {
  const pages = JSON.parse(prCommand('gh', [
    ...pr.api, '--paginate', '--slurp', `${pr.endpoint}/files?per_page=100`,
  ], 'could not read the pull request file list'));
  if (!Array.isArray(pages) || !pages.every(Array.isArray) ||
      pages.flat().length !== pr.pull.changed_files)
    fail('incomplete GitHub pull request file list');
  return pages.flat();
}

function planFromPullRequest(pr, file, sha) {
  if (!/^[a-f\d]{40}$/i.test(sha || '')) fail('pull request has no valid Git commit ID');
  const local = git(['show', `${sha}:${file.filename}`], { allowFail: true });
  const path = file.filename.split('/').map(encodeURIComponent).join('/');
  const raw = local || prCommand('gh', [
    ...pr.api, '-H', 'Accept: application/vnd.github.raw+json',
    `repos/${pr.name}/contents/${path}?ref=${sha}`,
  ], 'could not read the committed pull request plan');
  return readPlanText(raw, file.filename);
}

function pullPlanIsLinked(plan, file, pr) {
  return plan.meta.pr === pr.pull.html_url || (!plan.meta.pr && file.status === 'added');
}

function matchingPullPlan(pr, plan, files, sha) {
  const entry = files.find((file) => file.filename === plan.rel && isChangedPlan(file));
  if (!entry) fail(`${plan.rel}: pull request does not change this plan`);
  const committed = planFromPullRequest(pr, entry, sha);
  if (!pullPlanIsLinked(committed, entry, pr))
    fail(`${committed.rel}: plan is not linked to this pull request`);
  if (plan.meta.ticket !== committed.meta.ticket || ticketKey(plan) !== ticketKey(committed))
    fail(`${plan.rel}: local and committed pull request ticket identities differ`);
  return committed;
}

function mergedPullDate(pr) {
  const mergedAt = new Date(pr.pull.merged_at || '');
  if (pr.pull.merged !== true || !Number.isFinite(mergedAt.valueOf()))
    fail('GitHub has not confirmed this pull request merged');
  return mergedAt.toLocaleDateString('sv-SE', { timeZone: config.timeZone || 'Europe/Berlin' });
}

async function closeMergedPullPlan(pr, plan, files) {
  const date = mergedPullDate(pr);
  const committed = matchingPullPlan(pr, plan, files, pr.pull.merge_commit_sha);
  await closeTicket(committed, date);
}

function pushPrCommit(branch, head) {
  prCommand('git', ['push', 'origin', `${head}:refs/heads/${branch}`], 'could not push PR commit');
  console.log(`Pushed ${head.slice(0, 10)} to origin/${branch}.`);
}

async function linkPullRequest(plan, prUrl, snapshot) {
  const linked = plan.meta.pr === prUrl && plan.meta.status === 'shipped';
  const takeaway = (opts.retro || '').replace(/\s+/g, ' ').trim();
  const tags = (opts.tags || 'retro').replace(/\s+/g, ' ').trim();
  const retro = takeaway ? `- Retrospective (${tags}): ${takeaway}` : '';
  const addRetro = retro && !section(plan.body, 'Progress log').split('\n').includes(retro);
  const recordBase = snapshot?.baseBranch && snapshot.baseBranch !== plan.meta.baseBranch;
  if (linked && !addRetro && !recordBase) {
    if (!opts.dryRun && !opts.retro) autoCaptureBugLesson(plan);
    return snapshot?.head;
  }

  const id = !isLocal && /^https:\/\//.test(plan.meta.ticket || '')
    ? (await readNotionTask(plan)).id
    : null;
  if (id && !linked) {
    await notion('PATCH', `pages/${id}`, { properties: { URL: { url: prUrl } } });
  }
  if (snapshot) assertPrSnapshot(snapshot.branch, snapshot.head);
  const original = readFileSync(plan.full);
  plan.meta.status = 'shipped';
  plan.meta.pr = prUrl;
  if (recordBase) plan.meta.baseBranch = snapshot.baseBranch;
  if (addRetro) {
    plan.body = appendToSection(plan.body, 'Progress log', retro);
  }
  writePlan(plan);
  let bugLessonAdded = false;
  if (!opts.dryRun && !opts.retro) {
    const lessonRes = autoCaptureBugLesson(plan);
    bugLessonAdded = Boolean(lessonRes && !lessonRes.deduplicated);
  }
  let linkedHead;
  if (snapshot) {
    const linkedPlan = readFileSync(plan.full);
    const commitPaths = [
      plan.rel,
      ...(bugLessonAdded && existsSync(join(repoRoot, 'docs/lessons.md'))
        ? ['docs/lessons.md']
        : []),
    ];
    try {
      if (bugLessonAdded && existsSync(join(repoRoot, 'docs/lessons.md'))) {
        git(['--literal-pathspecs', 'add', '--', 'docs/lessons.md']);
      }
      git(['--literal-pathspecs', 'commit', '--only', '-m', `chore: link pr ${prUrl}`, '--', ...commitPaths]);
    } catch (error) {
      if (git(['rev-parse', 'HEAD']) === snapshot.head && readFileSync(plan.full).equals(linkedPlan)) {
        writeFileSync(plan.full, original);
      }
      fail(`could not commit PR link; retry to reuse ${prUrl}: ${error.message}`);
    }
    linkedHead = git(['rev-parse', 'HEAD']);
    const parent = git(['rev-parse', 'HEAD^']);
    const linkedPaths = git([
      'diff-tree', '--no-commit-id', '--name-only', '-r', '-z', linkedHead,
    ]).split('\0').filter(Boolean);
    const allowedPaths = new Set(commitPaths);
    if (parent !== snapshot.head || !linkedPaths.length || !linkedPaths.includes(plan.rel) ||
        linkedPaths.some((p) => !allowedPaths.has(p)))
      fail('the PR link commit contains unexpected changes; inspect the local commit before pushing');
    assertPrSnapshot(snapshot.branch, linkedHead);
  }
  if (addRetro && !opts.dryRun) console.log(`Retrospective recorded in ${plan.rel}`);

  const deferred = deferredItems(plan.body).join('\n') || 'None';
  console.log(`Copy into the PR's "Deferred" section:\n${deferred}`);
  if (id && !linked) {
    try {
      await notion('POST', 'comments', {
        parent: { page_id: id },
        rich_text: text(`Shipped for review: ${prUrl}\nPlan ${plan.rel} is closed out. The Task moves to Done when the PR merges.\nDeferred: ${deferred}`),
      }, { soft: true });
    } catch (error) {
      console.warn(`ticket: could not add a comment (${error.message}).`);
    }
  }
  console.log(`Ticket linked to ${prUrl}`);
  return linkedHead;
}

function resolveStepContext(plan, { tier, maxRetries: maxRetriesOpt } = {}) {
  const branch =
    git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true }) ||
    'detached';
  const parsed = findCheckboxes(plan.body);
  const items = parsed.items;
  const openCriteria = items.filter(
    (it) =>
      it.openIndex !== null &&
      it.section.toLowerCase() === 'acceptance criteria',
  );
  const openSteps = items.filter(
    (it) => it.openIndex !== null && it.section.toLowerCase() === 'steps',
  );
  const openItems = items.filter((it) => it.openIndex !== null);
  const nextItem = openSteps[0] || openCriteria[0] || openItems[0] || null;

  const cfgAgentic = config.agentic || {};
  const rawMax = maxRetriesOpt ?? opts.maxRetries;
  const maxRetries =
    rawMax !== undefined ? Number(rawMax) : (cfgAgentic.maxRetries ?? 3);
  const currentRetries = parseInt(plan.meta.retryCount || '0', 10) || 0;
  const requestedTier = tier || opts.tier || cfgAgentic.verifyTier || 'test';
  const resolvedVerify = resolveVerifyCommand(config, requestedTier);
  const fallbackVerify = resolvedVerify || resolveVerifyCommand(config, 'test');
  const verifyCmd = fallbackVerify
    ? fallbackVerify.cmd
    : config.verifyCommand || 'npm test';
  const verifyTier = fallbackVerify ? fallbackVerify.tier : 'test';

  return {
    branch,
    lines: parsed.lines,
    items,
    openCriteria,
    openSteps,
    openItems,
    nextItem,
    maxRetries,
    currentRetries,
    requestedTier,
    resolvedVerify,
    verifyCmd,
    verifyTier,
  };
}

const AGENTIC_ROLES = ['planner', 'builder', 'reviewer', 'fixer'];
const MODEL_CHECK_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

function modelCheckStatePath() {
  const commonDir = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], { allowFail: true });
  const identity = createHash('sha256').update(commonDir || repoRoot).digest('hex');
  return join(tmpdir(), `adw-model-check-${identity}`);
}

function codexModelCheckDueHint() {
  if (opts.client?.trim().toLowerCase() !== 'codex' || !config.agentic?.modelProfiles?.codex) {
    return '';
  }

  let lastCompleted = 'never';
  try {
    const saved = readFileSync(modelCheckStatePath(), 'utf8').trim();
    const completed = new Date(saved);
    const age = Date.now() - completed.getTime();
    if (saved === completed.toISOString() && age >= 0) {
      if (age < MODEL_CHECK_INTERVAL_MS) return '';
      lastCompleted = saved;
    }
  } catch {
    // An unavailable cache leaves the check due.
  }
  return `Model check due (last completed: ${lastCompleted}).`;
}

function resolveModelProfile(cfg = config) {
  const client = (opts.client || '').trim().toLowerCase();
  if (!client) return null;
  if (client === 'codex') {
    try {
      return resolveCodexProfile({ targetConfig: cfg });
    } catch (error) {
      fail(error.message);
    }
  }
  const profiles = cfg?.agentic?.modelProfiles;
  if (profiles && Object.hasOwn(profiles, client) && profiles[client]?.models) {
    return profiles[client];
  }
  if (client === 'antigravity') return null;
  fail(`no usable agentic.modelProfiles entry for "${client}"`);
}

function resolveRoleModel(role, cfg = config) {
  const normalized = String(role || '').trim().toLowerCase();
  if (!normalized) return '';
  const profile = resolveModelProfile(cfg);
  const models = profile ? profile.models : cfg?.agentic?.models;
  if (!models || typeof models !== 'object' || Array.isArray(models)) return '';
  if (typeof models[normalized] === 'string') return models[normalized].trim();
  for (const [k, v] of Object.entries(models)) {
    if (k.trim().toLowerCase() === normalized && typeof v === 'string') {
      return v.trim();
    }
  }
  return '';
}

function formatAgenticModelsSummary(cfg = config) {
  const profile = resolveModelProfile(cfg);
  const models = profile ? profile.models : cfg?.agentic?.models;
  if (!models || typeof models !== 'object' || Array.isArray(models)) return '';
  const ordered = [];
  const seen = new Set();
  for (const role of AGENTIC_ROLES) {
    const val = resolveRoleModel(role, cfg);
    if (val) {
      ordered.push(`${role}=${val}`);
      seen.add(role);
    }
  }
  for (const [k, v] of Object.entries(models)) {
    const norm = k.trim().toLowerCase();
    if (!seen.has(norm) && typeof v === 'string' && v.trim()) {
      ordered.push(`${norm}=${v.trim()}`);
    }
  }
  return ordered.join(' | ');
}

const loadLessons = (dir = repoRoot) => loadLessonsBase(dir);

function appendLesson({ text, tags = [], planRel = '', dir = repoRoot }) {
  const cleanText = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleanText) fail('lesson text cannot be empty');
  const normPlan = planRel ? planRel.replace(/\\/g, '/') : '';
  const lessonsPath = join(dir, 'docs', 'lessons.md');
  const existingEntries = loadLessons(dir);
  const dup = existingEntries.find(
    (e) =>
      e.text.toLowerCase() === cleanText.toLowerCase() &&
      (!normPlan || e.meta.includes(normPlan)),
  );
  if (dup) {
    return { path: lessonsPath, line: dup.raw, deduplicated: true };
  }

  const tagList = (Array.isArray(tags) ? tags : String(tags || '').split(','))
    .map((t) => t.trim())
    .filter(Boolean);
  const metaParts = [];
  if (tagList.length) metaParts.push(tagList.join(', '));
  if (normPlan) metaParts.push(normPlan);
  const metaCol = metaParts.join(' · ') || 'general';
  const entryLine = `- ${today()} | ${metaCol} | ${cleanText}`;

  mkdirSync(dirname(lessonsPath), { recursive: true });
  if (!existsSync(lessonsPath)) {
    const header = [
      '# Workflow Lessons',
      '',
      '<!-- Captured via `node scripts/ticket.mjs lesson` or `--retro` on `ship`/`pr`. Surfaced by `recall`, `review --prompt`, and `step --role reviewer`. -->',
      '',
    ].join('\n');
    writeFileSync(lessonsPath, `${header}${entryLine}\n`, 'utf8');
  } else {
    const existing = readFileSync(lessonsPath, 'utf8').trimEnd();
    writeFileSync(lessonsPath, `${existing}\n${entryLine}\n`, 'utf8');
  }
  return { path: lessonsPath, line: entryLine, deduplicated: false };
}

function firstSentence(rawText) {
  const cleaned = String(rawText || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const m = cleaned.match(/^(.+?[.!?])(?:\s|$)/);
  return (m ? m[1] : cleaned).slice(0, 220).trim();
}

function autoCaptureBlockerResolutionLesson(plan, summary, dir = repoRoot) {
  if (opts.dryRun || config.lessons?.autoCapture === false) return null;
  const logSection = section(plan.body, 'Progress log') || '';
  if (!/\(review:\s*block\b/i.test(logSection)) return null;
  const blockerLines = logSection
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /\(review:\s*block\b/i.test(l));
  const lastBlocker = blockerLines.at(-1) || '';
  const blockerMatch = lastBlocker.match(/\(review:\s*block[^)]*\):\s*(.+)$/i);
  const blockerSummary = blockerMatch
    ? blockerMatch[1].replace(/\s*\[(?:reviewer|self-review|test-drop):[^\]]*\]/gi, '').trim()
    : '';
  const cleanSummary = String(summary || '').replace(/\s+/g, ' ').trim();
  const lessonText = blockerSummary
    ? `Resolved review blocker (${blockerSummary}): ${cleanSummary}`
    : `Resolved review blocker: ${cleanSummary}`;
  return appendLesson({
    text: lessonText,
    tags: ['review-blocker'],
    planRel: plan.rel,
    dir,
  });
}

function autoCaptureBugLesson(plan, dir = repoRoot) {
  if (opts.dryRun || opts.retro || config.lessons?.autoCapture === false) return null;
  const planType = parsePlanTypeFromMeta(plan.meta);
  const modePrefix = ((plan.meta.title || '').match(/^([^-\s]+)\s*-/) || [])[1] || '';
  if (!/^(?:bug|debug)$/i.test(planType) && !/^debug$/i.test(modePrefix)) return null;
  const summarySentence =
    firstSentence(section(plan.body, 'Summary')) ||
    (plan.meta.title || '').replace(/^(?:Plan|Debug|Ask)\s*-\s*[^:]+:\s*/i, '').trim();
  if (!summarySentence) return null;
  return appendLesson({
    text: summarySentence,
    tags: ['bug-fix'],
    planRel: plan.rel,
    dir,
  });
}

function selectRelevantLessons(plan, { dir = repoRoot, limit = 5 } = {}) {
  const entries = loadLessons(dir);
  if (!entries.length) return [];
  const stopWords = new Set(['with', 'from', 'that', 'this', 'when', 'shall', 'system', 'none', 'plan', 'step']);
  const sourceText = [
    plan?.meta?.title || '',
    section(plan?.body || '', 'Summary'),
    section(plan?.body || '', 'Context'),
    section(plan?.body || '', 'Risks'),
  ]
    .join(' ')
    .toLowerCase();
  const keywords = new Set(
    (sourceText.match(/[a-z0-9_-]{4,}/g) || []).filter((w) => !stopWords.has(w)),
  );

  const scored = entries.map((entry, idx) => {
    const hay = `${entry.meta} ${entry.text}`.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (hay.includes(kw)) score += 1;
    }
    return { entry, score, idx };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.idx - a.idx;
  });

  return scored.slice(0, limit).map((s) => s.entry);
}

function scanPlansIncludingArchive(dir = repoRoot) {
  const plansRoot = join(dir, config.plansDir || 'docs/plans');
  if (!existsSync(plansRoot)) return [];
  const results = [];
  function walk(current) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (
        entry.isFile() &&
        entry.name.endsWith('.plan.md') &&
        !entry.name.startsWith('_')
      ) {
        const raw = readFileSync(full, 'utf8');
        if (!raw.startsWith('---')) continue;
        results.push(worktreePlan(full, dir));
      }
    }
  }
  walk(plansRoot);
  return results;
}

function parseGitCommitLog(dir, days = 90) {
  const args = ['log', '--name-only', '--format=__COMMIT__%H|%cI|%s'];
  if (days > 0) args.push(`--since=${days} days ago`);
  let out = '';
  try {
    out = worktreeGit(dir, args);
  } catch {
    return [];
  }
  const commits = [];
  let cur = null;
  for (const rawLine of out.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith('__COMMIT__')) {
      if (cur) commits.push(cur);
      const rest = line.slice('__COMMIT__'.length);
      const firstSep = rest.indexOf('|');
      const secondSep = rest.indexOf('|', firstSep + 1);
      const hash = firstSep >= 0 ? rest.slice(0, firstSep) : rest;
      const dateStr =
        firstSep >= 0 && secondSep >= 0 ? rest.slice(firstSep + 1, secondSep) : '';
      const subject = secondSep >= 0 ? rest.slice(secondSep + 1) : '';
      cur = {
        hash,
        dateMs: parseIsoDayOrMs(dateStr) || 0,
        subject,
        files: [],
      };
    } else if (line && cur) {
      cur.files.push(line.replace(/\\/g, '/'));
    }
  }
  if (cur) commits.push(cur);
  return commits;
}

const isNoiseFileForDefects = (filePath, cfg = config) =>
  isNoiseFileForDefectsBase(filePath, cfg);

function extractCommitFileLineRanges(dir, commitHash, filePath) {
  let diff = '';
  try {
    diff = worktreeGit(dir, [
      'show',
      '--unified=0',
      '--format=',
      commitHash,
      '--',
      filePath,
    ]);
  } catch {
    return [];
  }
  const ranges = [];
  for (const m of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const oldStart = parseInt(m[1], 10);
    const oldCount = m[2] !== undefined ? parseInt(m[2], 10) : 1;
    const newStart = parseInt(m[3], 10);
    const newCount = m[4] !== undefined ? parseInt(m[4], 10) : 1;
    if (oldCount > 0) ranges.push([oldStart, oldStart + oldCount - 1]);
    else if (oldStart > 0) ranges.push([oldStart, oldStart]);
    if (newCount > 0) ranges.push([newStart, newStart + newCount - 1]);
    else if (newStart > 0) ranges.push([newStart, newStart]);
  }
  return ranges;
}

function collectRepoStats(
  dir = repoRoot,
  { days = 90, filterDays = false, allOverlaps = false } = {},
) {
  const repoCfg = dir === repoRoot ? config : readRepoConfig(dir);
  const allFoundPlans = scanPlansIncludingArchive(dir);
  const commits = parseGitCommitLog(dir, days);
  const nowMs = Date.now();
  const cutoffMs = days > 0 ? nowMs - days * 86400000 : 0;

  const commitDateByFile = new Map();
  for (const c of commits) {
    for (const f of c.files) {
      const prev = commitDateByFile.get(f);
      if (!prev || c.dateMs > prev) commitDateByFile.set(f, c.dateMs);
    }
  }

  const plans = filterDays && days > 0
    ? allFoundPlans.filter((p) => {
        const d =
          parseIsoDayOrMs(p.meta.completedAt) ||
          parseIsoDayOrMs(p.meta.startedAt) ||
          commitDateByFile.get(p.rel);
        return !d || d >= cutoffMs;
      })
    : allFoundPlans;

  const byStatus = {};
  const byType = {};
  const byVersion = {};
  const cycleTimes = [];
  let reviewsTotal = 0;
  let reviewsPass = 0;
  let reviewsWarn = 0;
  let reviewsBlock = 0;
  let selfReviews = 0;
  let totalItems = 0;
  let checkedItems = 0;
  let deferredItems = 0;
  let totalRetries = 0;
  let circuitBreakers = 0;

  const enrichedPlans = [];

  for (const p of plans) {
    const st = (p.meta.status || 'draft').toLowerCase();
    byStatus[st] = (byStatus[st] || 0) + 1;

    const pType = parsePlanTypeFromMeta(p.meta);
    byType[pType] = (byType[pType] || 0) + 1;

    const pVersion = (p.meta.version || '').trim();
    if (pVersion) {
      byVersion[pVersion] = (byVersion[pVersion] || 0) + 1;
    }

    const startMs = parseIsoDayOrMs(p.meta.startedAt);
    const endMs =
      parseIsoDayOrMs(p.meta.completedAt) ||
      (st === 'done' || st === 'shipped' || st === 'merged'
        ? commitDateByFile.get(p.rel) || null
        : null);
    if (startMs && endMs && endMs >= startMs) {
      cycleTimes.push(Number(((endMs - startMs) / 86400000).toFixed(2)));
    }

    const logText = section(p.body, 'Progress log') || '';
    const reviewMatches = [
      ...logText.matchAll(/\(review:\s*(pass|warn|block)[^)]*\)/gi),
    ];
    if (reviewMatches.length) {
      for (const m of reviewMatches) {
        reviewsTotal += 1;
        const v = m[1].toLowerCase();
        if (v === 'pass') reviewsPass += 1;
        else if (v === 'warn') reviewsWarn += 1;
        else if (v === 'block') reviewsBlock += 1;
      }
    } else if (p.meta.reviewVerdict) {
      reviewsTotal += 1;
      const v = p.meta.reviewVerdict.toLowerCase();
      if (v === 'pass') reviewsPass += 1;
      else if (v === 'warn') reviewsWarn += 1;
      else if (v === 'block') reviewsBlock += 1;
    }

    const selfMatches = logText.match(/\[self-review:/gi) || [];
    if (selfMatches.length) {
      selfReviews += selfMatches.length;
    } else if (p.meta.reviewSelfReason) {
      selfReviews += 1;
    }

    const { items } = findCheckboxes(p.body);
    totalItems += items.length;
    for (const it of items) {
      if (it.isChecked) checkedItems += 1;
      else if (/\sdeferred:\s*\S/i.test(it.text)) deferredItems += 1;
    }

    const metaRetries = parseInt(p.meta.retryCount || '0', 10) || 0;
    totalRetries += metaRetries;
    if (st === 'blocked' || /circuit[- ]breaker/i.test(logText)) {
      circuitBreakers += 1;
    }

    // Collect commits and code files associated with this plan for escaped-defect correlation
    const matchingCommitIdxs = [];
    for (let i = 0; i < commits.length; i++) {
      const c = commits[i];
      if (
        c.files.includes(p.rel) ||
        (p.meta.branch && c.subject.includes(p.meta.branch))
      ) {
        matchingCommitIdxs.push(i);
      }
    }
    const touchedCodeFiles = new Set();
    const commitHashes = [];
    const plansPrefix = `${(repoCfg.plansDir || 'docs/plans').replace(/\\/g, '/')}/`;
    if (matchingCommitIdxs.length) {
      const minIdx = Math.min(...matchingCommitIdxs);
      const maxIdx = Math.max(...matchingCommitIdxs);
      // Include direct commits touching the plan and sequential commits between first & last plan commit
      const spanTouchesOtherPlans = commits
        .slice(minIdx, maxIdx + 1)
        .some((c) => c.files.some((f) => f.endsWith('.plan.md') && f !== p.rel));
      const slice = spanTouchesOtherPlans
        ? matchingCommitIdxs.map((idx) => commits[idx])
        : commits.slice(minIdx, maxIdx + 1);
      for (const c of slice) {
        commitHashes.push(c.hash);
        for (const f of c.files) {
          if (
            !f.startsWith(plansPrefix) &&
            !f.endsWith('.plan.md') &&
            !isNoiseFileForDefects(f, repoCfg)
          ) {
            touchedCodeFiles.add(f);
          }
        }
      }
    }

    enrichedPlans.push({
      plan: p,
      type: pType,
      status: st,
      startMs,
      endMs: endMs || commitDateByFile.get(p.rel) || null,
      touchedCodeFiles,
      commitHashes,
    });
  }

  // AC1: Escaped defect detection (14-day window after Feature/Refactor completion with hunk-range & most-recent-owner attribution)
  const escapedDefects = [];
  const windowMs = 14 * 86400000;
  const featurePlans = enrichedPlans
    .filter(
      (ep) =>
        /^(?:feature|refactor)$/i.test(ep.type) &&
        ep.endMs &&
        ep.touchedCodeFiles.size > 0,
    )
    .sort((a, b) => b.endMs - a.endMs);
  const bugPlans = enrichedPlans.filter((ep) =>
    /^(?:bug|debug)$/i.test(ep.type),
  );
  const revertCommits = commits.filter((c) => /^Revert\b/i.test(c.subject));

  const filePlanCount = new Map();
  for (const fp of featurePlans) {
    for (const f of fp.touchedCodeFiles) {
      filePlanCount.set(f, (filePlanCount.get(f) || 0) + 1);
    }
  }

  const lineRangeCache = new Map();
  const getCommitRanges = (commitHash, file) => {
    const key = `${commitHash}:${file}`;
    if (!lineRangeCache.has(key)) {
      lineRangeCache.set(key, extractCommitFileLineRanges(dir, commitHash, file));
    }
    return lineRangeCache.get(key);
  };
  const getPlanRanges = (ep, file) => {
    const out = [];
    for (const h of ep.commitHashes) {
      out.push(...getCommitRanges(h, file));
    }
    return out;
  };
  const fileOverlapsHunks = (file, fp, targetRangesFn) => {
    if ((filePlanCount.get(file) || 0) <= 2) return true;
    const fpRanges = getPlanRanges(fp, file);
    const targetRanges = targetRangesFn();
    return rangesOverlap(fpRanges, targetRanges);
  };

  for (const bp of bugPlans) {
    const bpDate = bp.startMs || bp.endMs;
    if (!bpDate) continue;
    for (const fp of featurePlans) {
      if (bp.plan.rel === fp.plan.rel) continue;
      if (bpDate < fp.endMs || bpDate - fp.endMs > windowMs) continue;
      const overlap = [...bp.touchedCodeFiles].filter(
        (f) =>
          fp.touchedCodeFiles.has(f) &&
          fileOverlapsHunks(f, fp, () => getPlanRanges(bp, f)),
      );
      if (overlap.length) {
        escapedDefects.push({
          kind: 'bug-plan',
          sourcePlan: fp.plan.rel,
          defectRef: bp.plan.rel,
          subject: bp.plan.meta.title || bp.plan.rel,
          daysAfter: round1((bpDate - fp.endMs) / 86400000),
          overlappingFiles: overlap,
        });
        if (!allOverlaps) break;
      }
    }
  }

  for (const rc of revertCommits) {
    if (!rc.dateMs) continue;
    for (const fp of featurePlans) {
      if (rc.dateMs < fp.endMs || rc.dateMs - fp.endMs > windowMs) continue;
      const overlap = rc.files.filter(
        (f) =>
          !isNoiseFileForDefects(f, repoCfg) &&
          fp.touchedCodeFiles.has(f) &&
          fileOverlapsHunks(f, fp, () => getCommitRanges(rc.hash, f)),
      );
      if (overlap.length) {
        escapedDefects.push({
          kind: 'revert',
          sourcePlan: fp.plan.rel,
          defectRef: rc.hash.slice(0, 7),
          subject: rc.subject,
          daysAfter: round1((rc.dateMs - fp.endMs) / 86400000),
          overlappingFiles: overlap,
        });
        if (!allOverlaps) break;
      }
    }
  }

  cycleTimes.sort((a, b) => a - b);
  return {
    repo: basename(dir),
    dir,
    days,
    totalPlans: plans.length,
    byStatus,
    byType,
    byVersion,
    cycleTimeDays: {
      sampleSize: cycleTimes.length,
      median: percentile(cycleTimes, 0.5),
      p90: percentile(cycleTimes, 0.9),
      samples: cycleTimes,
    },
    reviews: {
      total: reviewsTotal,
      pass: reviewsPass,
      warn: reviewsWarn,
      block: reviewsBlock,
      selfReviews,
      passRate: reviewsTotal ? round1((reviewsPass / reviewsTotal) * 100) : 0,
      warnRate: reviewsTotal ? round1((reviewsWarn / reviewsTotal) * 100) : 0,
      blockRate: reviewsTotal ? round1((reviewsBlock / reviewsTotal) * 100) : 0,
      selfReviewRate: reviewsTotal ? round1((selfReviews / reviewsTotal) * 100) : 0,
    },
    checkboxes: {
      total: totalItems,
      checked: checkedItems,
      deferred: deferredItems,
      deferralRate: totalItems ? round1((deferredItems / totalItems) * 100) : 0,
    },
    retries: {
      totalRetries,
      circuitBreakers,
    },
    lessonsCount: loadLessons(dir).length,
    escapedDefects,
  };
}

function buildStepBrief(
  plan,
  ctx,
  { role = '', failureContext = '' } = {},
) {
  const normalizedRole = role.trim().toLowerCase();
  const activeRole = normalizedRole || 'builder';
  const targetModel = resolveRoleModel(activeRole);
  const {
    branch,
    items,
    openCriteria,
    openSteps,
    nextItem,
    maxRetries,
    currentRetries,
    verifyCmd,
    verifyTier,
  } = ctx;

  if (normalizedRole === 'planner') {
    const summary = section(plan.body, 'Summary') || '(none)';
    const context = section(plan.body, 'Context') || '(none)';
    const openQuestions = section(plan.body, 'Open questions') || 'None';
    const criteria = section(plan.body, 'Acceptance criteria') || '(none)';
    const steps = section(plan.body, 'Steps') || '(none)';
    return [
      `# Planner Brief: ${plan.meta.title || plan.rel}`,
      `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
      ...(targetModel ? [`Model: ${targetModel}`] : []),
      ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
      '',
      '## Summary',
      summary,
      '',
      '## Context',
      context,
      '',
      '## Open Questions',
      openQuestions,
      '',
      '## Acceptance Criteria',
      criteria,
      '',
      '## Steps',
      steps,
      '',
      '## Planning Protocol',
      '1. Resolve any open questions and keep scope bounded to one PR.',
      '2. Ensure observable AC# criteria and mapped (AC#) steps.',
      `3. Lint before ticketing: \`node scripts/ticket.mjs lint ${plan.rel}\``,
    ].join('\n');
  }

  if (normalizedRole === 'builder') {
    const criteriaList = openCriteria.length
      ? openCriteria.map((c) => `- [${c.openIndex}] ${c.text}`).join('\n')
      : '(all criteria ticked or none defined)';
    const summary = section(plan.body, 'Summary') || '(none)';

    const completedSteps = items.filter(
      (it) => it.isChecked && it.section.toLowerCase() === 'steps',
    );
    const progressSection = section(plan.body, 'Progress log') || '';
    const progressLines = progressSection
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('<!--') && !l.endsWith('-->'));
    const lastLog = progressLines.length
      ? progressLines[progressLines.length - 1]
      : '(none)';

    const brief = [
      `# Autonomous Builder Brief: ${plan.meta.title || plan.rel}`,
      `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
      ...(targetModel ? [`Model: ${targetModel}`] : []),
      ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
      `Target: ${nextItem ? `[${nextItem.openIndex}] ${nextItem.text} (section: ${nextItem.section})` : 'All items completed!'}`,
      '',
      '## Objective & Scope',
      summary,
      '',
      '## Completed Steps & Latest Progress',
      completedSteps.length
        ? completedSteps.map((s) => `- [x] ${s.text}`).join('\n')
        : '- (no steps completed yet)',
      `Latest log: ${lastLog}`,
      '',
      '## Active Criteria to Keep Green',
      criteriaList,
      '',
      '## Execution Protocol',
      '1. Implement the target step cleanly in the codebase.',
      `2. Run verification: \`${verifyCmd}\` (tier: ${verifyTier}).`,
      `3. Retry budget: up to ${maxRetries} self-healing attempts (currently ${currentRetries}/${maxRetries} used). If still failing after ${maxRetries} tries, STOP, log handoff, and escalate.`,
      `4. Checkpoint & tick: node scripts/ticket.mjs checkpoint ${nextItem ? nextItem.openIndex : ''} --commit`,
      ...(plan.meta.blueprint
        ? [`5. Preserve the contracts and invariants defined in \`${plan.meta.blueprint}\`.`]
        : []),
    ];
    if (failureContext && failureContext.trim()) {
      brief.push('', '## Last Verification Failure', failureContext.trim());
    }
    return brief.join('\n');
  }

  if (normalizedRole === 'reviewer') {
    const criteriaList =
      section(plan.body, 'Acceptance criteria') || '(none)';
    const lessons = selectRelevantLessons(plan, { limit: 5 });
    const lines = [
      `# Adversarial Review Brief: ${plan.meta.title || plan.rel}`,
      `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
      ...(targetModel ? [`Model: ${targetModel}`] : []),
      ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
      '',
      '## Review Protocol (Fresh Context Window)',
      '1. Start with the review packet and embedded test verification:',
      `   node scripts/ticket.mjs pack "${plan.rel}" --test${verifyTier !== 'test' ? ` --tier ${verifyTier}` : ''}`,
      '2. If the packet leaves a specific correctness concern unresolved, inspect only the relevant caller, test, symbol, or diff hunk read-only. Name the concern and cite the evidence.',
      '',
      '## Acceptance Criteria to Verify',
      criteriaList,
    ];
    if (lessons.length) {
      lines.push(
        '',
        '## Recent & Relevant Lessons',
        ...lessons.map((l) => l.raw),
      );
    }
    lines.push(
      '',
      '## Evaluation Rubric',
      '- Spec Fidelity: Does the code fulfill every criterion accurately?',
      '- Verification Honesty: Does every ticked criterion cite verified evidence without fake claims?',
      '- Test Regressions: Did all tests pass cleanly?',
      '- Code Hygiene: No temporary files, conflict markers, or debris.',
      ...(plan.meta.blueprint
        ? [`- Blueprint Alignment: Does the implementation preserve the contracts and invariants in \`${plan.meta.blueprint}\`?`]
        : []),
      '',
      '## Verdict Command',
      'For pass or warn, a reviewer using the same client identity as the implementer must record an independent session or sub-agent with `--reviewer-id`. Reviewers using a different client identity omit it.',
      `node scripts/ticket.mjs review "${plan.rel}" --agent <you> --reviewer-id <independent-session-id> --verdict <pass|warn|block> --summary "<concise findings>"`,
    );
    return lines.join('\n');
  }

  if (normalizedRole === 'fixer') {
    const progressSection = section(plan.body, 'Progress log') || '';
    const progressLines = progressSection
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('<!--') && !l.endsWith('-->'));
    const blockLogs = progressLines.filter((l) => /review:\s*block/i.test(l));
    const latestBlock = blockLogs.length
      ? blockLogs[blockLogs.length - 1]
      : '(no block review verdict found)';

    const criteriaList = openCriteria.length
      ? openCriteria.map((c) => `- [${c.openIndex}] ${c.text}`).join('\n')
      : section(plan.body, 'Acceptance criteria') || '(none)';

    return [
      `# Block-Fixer Brief: ${plan.meta.title || plan.rel}`,
      `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
      ...(targetModel ? [`Model: ${targetModel}`] : []),
      ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
      '',
      '## Blocker Findings to Resolve',
      latestBlock,
      '',
      '## Open Acceptance Criteria',
      criteriaList,
      '',
      '## Fix & Re-Verify Protocol',
      '1. Fix the root cause identified in the blocker findings.',
      `2. Verify: \`${verifyCmd}\` (tier: ${verifyTier}).`,
      '3. Hand the finding addressed, the change made, and verification result and evidence to an independent reviewer for a fresh verdict. Do not stamp the review verdict yourself.',
      ...(plan.meta.blueprint
        ? [`4. Preserve the contracts and invariants defined in \`${plan.meta.blueprint}\`.`]
        : []),
    ].join('\n');
  }

  if (normalizedRole) {
    fail(`unknown --role "${role}". Allowed roles: planner, builder, reviewer, fixer`);
  }

  const linesOut = [
    `# Next Step Brief: ${plan.meta.title || plan.rel}`,
    `Plan: ${plan.rel} | Branch: ${plan.meta.branch || branch}`,
    ...(targetModel ? [`Model: ${targetModel}`] : []),
    ...(plan.meta.blueprint ? [`Blueprint: ${plan.meta.blueprint}`] : []),
    `Target [${nextItem.openIndex}]: ${nextItem.text}`,
    `Section: ${nextItem.section}`,
    `Remaining: ${openSteps.length} step(s), ${openCriteria.length} criterion/criteria`,
    `Verify: \`${verifyCmd}\` (${verifyTier})`,
    `Retry Budget: ${maxRetries} attempt(s) before circuit breaker (retries used: ${currentRetries}/${maxRetries})`,
    `Checkpoint: node scripts/ticket.mjs checkpoint ${nextItem.openIndex} --commit`,
  ];
  if (failureContext && failureContext.trim()) {
    linesOut.push('', '## Last Verification Failure', failureContext.trim());
  }
  return linesOut.join('\n');
}

function runVerifyCmd(cmd, { cwd = repoRoot, captureOutput = false, silent = false } = {}) {
  if (!captureOutput) {
    try {
      execSync(cmd, {
        cwd,
        encoding: 'utf8',
        stdio: silent ? 'ignore' : 'inherit',
        env: verifyExecEnv(),
      });
      return { ok: true, status: 0, output: '' };
    } catch (err) {
      return { ok: false, status: err.status ?? 1, output: '' };
    }
  }
  const res = spawnSync(cmd, {
    cwd,
    shell: true,
    encoding: 'utf8',
    env: verifyExecEnv(),
  });
  if (!silent) {
    if (res.stdout) process.stdout.write(res.stdout);
    if (res.stderr) process.stderr.write(res.stderr);
  }
  const combined = ((res.stdout || '') + (res.stderr || '')).trim();
  const output = combined || (res.error ? res.error.message : '');
  const status = res.status ?? 1;
  return { ok: status === 0 && !res.error, status, output };
}

function runBootBaselineCheck() {
  if (!opts.verify) return null;
  const resolved =
    resolveVerifyCommand(config, config.bootVerifyTier || 'fast') ||
    resolveVerifyCommand(config, 'test') ||
    resolveVerifyCommand(config, 'full');
  if (!resolved) {
    return 'Baseline: SKIPPED (no verify command configured)';
  }
  const res = runVerifyCmd(resolved.cmd, { captureOutput: true, silent: true });
  if (res.ok) {
    return `Baseline: PASS (\`${resolved.cmd}\`, tier: ${resolved.tier})`;
  }
  const tail = (res.output || '')
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(-5)
    .join(' | ');
  return `Baseline: FAIL (\`${resolved.cmd}\`, tier: ${resolved.tier})${tail ? ` [${tail}]` : ''} — fix baseline before starting next step`;
}

function executeCheckpoint(
  plan,
  match,
  {
    resolvedVerify,
    requestedTier = 'test',
    maxRetries = 3,
    commit = false,
    message = '',
    force = false,
    dryRun = false,
    verified = '',
    noVerify = false,
    captureOutput = false,
    exitOnFail = true,
  } = {},
) {
  const abort = (msg, extra = {}) => {
    if (exitOnFail) fail(msg);
    return {
      passed: false,
      circuitBreaker: false,
      retryable: false,
      retries: parseInt(plan.meta.retryCount || '0', 10) || 0,
      maxRetries,
      errorMessage: msg,
      verifyOutput: '',
      nextItem: null,
      ...extra,
    };
  };

  if (!resolvedVerify || noVerify)
    return abort(`checkpoint requires verification for tier "${requestedTier}"`);
  if (!Number.isSafeInteger(maxRetries) || maxRetries < 1)
    return abort('checkpoint retry limit must be a positive integer');
  if (dryRun && commit)
    return abort('checkpoint --commit cannot be used with --dry-run');

  const previousRetries = parseInt(plan.meta.retryCount || '0', 10) || 0;
  const breakerText = (attempts) =>
    `CIRCUIT BREAKER TRIPPED (${attempts}/${maxRetries} failed verification attempts on \`${resolvedVerify.cmd}\`). Record a handoff before continuing.`;
  if (previousRetries >= maxRetries) {
    return abort(breakerText(previousRetries), {
      circuitBreaker: true,
      retries: previousRetries,
    });
  }

  const { lines } = findCheckboxes(plan.body);
  const originalPlanContents = readFileSync(plan.full);
  const stagedChanges = () => git(['diff', '--cached', '--binary', '--no-ext-diff']);
  const stagedPaths = () =>
    git(['diff', '--cached', '--name-only', '--no-renames', '-z'])
      .split('\0')
      .filter(Boolean);
  const originalIndexDiff = commit ? stagedChanges() : '';
  const checkpointPaths = commit ? [...new Set([...stagedPaths(), plan.rel])] : [];

  if (commit) {
    const unstagedPaths = git(['diff', '--name-only', '--no-renames', '-z'])
      .split('\0')
      .filter(Boolean);
    if (unstagedPaths.some((p) => p !== plan.rel && checkpointPaths.includes(p))) {
      return abort(
        'checkpoint has files with both staged and unstaged edits; stage the intended version first',
      );
    }
  }

  console.log(`• Running checkpoint verification (\`${resolvedVerify.cmd}\`)...`);
  const verifyRes = runVerifyCmd(resolvedVerify.cmd, {
    cwd: repoRoot,
    captureOutput,
  });
  if (!verifyRes.ok) {
    const currentRetries = previousRetries + 1;
    if (!readFileSync(plan.full).equals(originalPlanContents)) {
      return abort(
        'checkpoint verification changed the plan; inspect the change before retrying',
      );
    }
    plan.meta.retryCount = String(currentRetries);
    writePlan(plan);
    if (currentRetries >= maxRetries) {
      return abort(breakerText(currentRetries), {
        circuitBreaker: true,
        retryable: true,
        retries: currentRetries,
        verifyOutput: verifyRes.output,
      });
    }
    return abort(
      `checkpoint verification failed (attempt ${currentRetries}/${maxRetries}: \`${resolvedVerify.cmd}\`).`,
      {
        circuitBreaker: false,
        retryable: true,
        retries: currentRetries,
        verifyOutput: verifyRes.output,
      },
    );
  }

  if (!readFileSync(plan.full).equals(originalPlanContents)) {
    return abort(
      'checkpoint verification changed the plan; inspect the change before retrying',
    );
  }
  delete plan.meta.retryCount;

  if (commit) {
    const unstagedPaths = git(['diff', '--name-only', '--no-renames', '-z'])
      .split('\0')
      .filter(Boolean);
    if (
      stagedChanges() !== originalIndexDiff ||
      unstagedPaths.some((p) => p !== plan.rel && checkpointPaths.includes(p))
    ) {
      return abort(
        'checkpoint changes moved during verification; inspect the index before retrying',
      );
    }
    const hyg = checkHygiene();
    if (!hyg.clean && !force) {
      return abort(
        `checkpoint commit blocked by hygiene issues:\n- ${hyg.issues.join('\n- ')}`,
      );
    }
  }

  const inCriteria = match.section.toLowerCase() === 'acceptance criteria';
  const shortSha = git(['rev-parse', '--short', 'HEAD'], { allowFail: true }) || 'working-tree';
  let verifiedText = verified || '';
  if (inCriteria && !verifiedText && !VERIFIED_RE.test(match.text)) {
    verifiedText = `verify ${resolvedVerify.tier} passed (exit code 0) @${shortSha}`;
  }

  let updatedText = match.text;
  if (verifiedText) {
    if (VERIFIED_RE.test(updatedText)) {
      updatedText = updatedText.replace(
        /verified(?:\((?:test|cmd|manual|inspect)\))?:.*$/i,
        `verified(test): ${verifiedText}`,
      );
    } else {
      updatedText = `${updatedText} verified(test): ${verifiedText}`;
    }
  }

  lines[match.lineIndex] = `${match.prefix}x${match.delim}${updatedText}`;
  plan.body = lines.join('\n');
  writePlan(plan);

  if (commit) {
    const commitMsg =
      message ||
      `feat(checkpoint): complete [${match.openIndex}] - ${match.text.replace(/[:"']/g, '').slice(0, 50)}`;
    try {
      execFileSync(
        'git',
        [
          '--literal-pathspecs',
          'commit',
          '--only',
          '-m',
          commitMsg,
          '--',
          ...checkpointPaths,
        ],
        { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      );
    } catch (error) {
      writeFileSync(plan.full, originalPlanContents);
      return abort(
        `checkpoint commit rejected; plan restored: ${error.stderr?.trim() || error.message}`,
      );
    }
    const commitHash = git(['rev-parse', '--short', 'HEAD']);
    console.log(`✓ Git checkpoint committed: ${commitHash} "${commitMsg}"`);
  }
  console.log(`✓ Ticked [${match.openIndex}]: - [x] ${updatedText}`);

  const afterItems = findCheckboxes(plan.body).items.filter(
    (it) => it.openIndex !== null,
  );
  const nextStep =
    afterItems.find((it) => it.section.toLowerCase() === 'steps') ||
    afterItems[0] ||
    null;
  if (nextStep) {
    console.log(
      `Next open item [${nextStep.openIndex}]: - [ ] ${nextStep.text} (section: ${nextStep.section})`,
    );
  } else {
    console.log(
      `All criteria and steps in ${plan.rel} are now completed! Ready for review.`,
    );
  }

  return {
    passed: true,
    circuitBreaker: false,
    retryable: false,
    retries: 0,
    maxRetries,
    errorMessage: '',
    verifyOutput: verifyRes.output,
    updatedText,
    nextItem: nextStep,
  };
}

function runExternalPrompt(cmd, brief, { planRel, stepId, role, model, cwd = repoRoot } = {}) {
  const promptDir = mkdtempSync(join(tmpdir(), 'adw-run-'));
  const promptFile = join(promptDir, 'prompt.md');
  const activeRole = String(role || 'builder').trim().toLowerCase() || 'builder';
  const resolvedModel = model !== undefined ? model : resolveRoleModel(activeRole);
  writeFileSync(promptFile, brief, 'utf8');
  try {
    const res = spawnSync(cmd, {
      cwd,
      shell: true,
      input: brief,
      encoding: 'utf8',
      stdio: ['pipe', 'inherit', 'inherit'],
      env: {
        ...process.env,
        ADW_PLAN: planRel || '',
        ADW_STEP: String(stepId || ''),
        ADW_ROLE: activeRole,
        ADW_MODEL: resolvedModel || '',
        ADW_PROMPT_FILE: promptFile,
      },
    });
    return {
      status: res.status ?? 1,
      error: res.error || null,
    };
  } finally {
    rmSync(promptDir, { recursive: true, force: true });
  }
}

function pruneLinkedWorktrees({ dirs, dryRun = false, filter }) {
  let totalPruned = 0;
  let candidates = 0;
  for (const dir of dirs) {
    const [main, ...linked] = registeredWorktrees(dir);
    if (main.bare) continue;
    for (const entry of linked) {
      const path = entry.path;
      if (
        entry.locked ||
        !existsSync(path) ||
        containsPath(path, repoRoot) ||
        containsPath(path, process.cwd()) ||
        !containsPath(join(realpathSync(main.path), '.worktrees'), realpathSync(path))
      ) {
        continue;
      }
      try {
        if (worktreeGit(path, ['status', '--porcelain=v1', '-z', '--untracked-files=all'])) {
          continue;
        }
        if (filter && !filter({ main, entry })) continue;
      } catch {
        continue;
      }
      candidates++;
      if (dryRun) {
        console.log(`[dry-run] Would prune worktree in ${basename(main.path)}: ${path}`);
        continue;
      }
      try {
        worktreeGit(main.path, ['worktree', 'remove', '--', path]);
        console.log(`Pruned worktree in ${basename(main.path)}: ${entry.branch || basename(path)}`);
        totalPruned++;
      } catch (error) {
        console.warn(`Could not prune ${path}: ${error.stderr?.trim() || error.message}`);
      }
    }
  }
  if (dryRun) console.log(`[dry-run] ${candidates} worktree(s) eligible.`);
  console.log(`Prune complete: ${totalPruned} worktree(s) pruned.`);
  return { totalPruned, candidates };
}

function printTable(columns, rows) {
  const widths = Object.fromEntries(
    columns.map((c) => [c.key, Math.max(c.label.length, ...rows.map((r) => String(r[c.key]).length))]),
  );
  const formatRow = (obj, isHeader = false) =>
    columns
      .map((c) => {
        const val = String(isHeader ? c.label : obj[c.key]);
        return c.align === 'right' ? val.padStart(widths[c.key]) : val.padEnd(widths[c.key]);
      })
      .join('  ');
  const headerLine = formatRow(null, true);
  console.log(headerLine);
  console.log('-'.repeat(headerLine.length));
  for (const r of rows) console.log(formatRow(r));
}

function openInEditor(filePaths, { force = false } = {}) {
  if (
    process.env.CI === '1' ||
    process.env.ADW_NO_OPEN === '1' ||
    (!force && process.env.NODE_TEST_CONTEXT) ||
    (!force && config.editor?.autoOpen === false)
  ) {
    return null;
  }
  const existing = (filePaths || []).filter((p) => p && existsSync(p));
  if (!existing.length) return null;

  const probe = (cmd) => {
    const res = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', [cmd], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return res.status === 0;
  };
  const editorCmd =
    process.env.ADW_EDITOR ||
    config.editor?.command ||
    ['antigravity', 'agy', 'cursor', 'code'].find(probe) ||
    '';
  if (!editorCmd) return null;
  if (process.env.NODE_TEST_CONTEXT) return editorCmd;

  try {
    const c = spawn(editorCmd, ['--reuse-window', ...existing], {
      cwd: repoRoot,
      detached: true,
      stdio: 'ignore',
      shell: process.platform === 'win32',
    });
    c.unref();
    return editorCmd;
  } catch {
    return null;
  }
}

const ctx = {
  opts, rest, fail, git, process, resolve, basename, join, existsSync, readFileSync, homedir, dirname, statSync, lstatSync, workflowRoot, spawnSync, mkdirSync, writeFileSync, renderRoadmap, here,
  repoRoot, execFileSync, allPlans, architectureBlueprints, section,
  getKnownRepoDirs, collectRepoStats, hookBlocksByClient, codexSessionStats, printTable, percentile, round1, printRepoStatsReport,
  config, today, scanPlansIncludingArchive, findCheckboxes, parsePlanTypeFromMeta, openInEditor,
};

const lifecycleCommands = createCommands({
  ctx,
  isRequireReviewProvenance,
  process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
});

const commands = {
  ...lifecycleCommands,
  async ready() { return lifecycleCommands.ready(); },
  async map() { return lifecycleCommands.map(); },
};

if (!commands[command])
  fail(
    `unknown command "${command || ''}". Commands: ${Object.keys(commands).join(', ')}`,
  );
await commands[command]();
