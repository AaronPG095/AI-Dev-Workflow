export const COMMAND_GROUPS = {
  Lifecycle: ['new', 'create', 'start', 'prime', 'resume', 'tick', 'defer', 'handoff', 'takeover', 'log', 'open', 'switch', 'split'],
  'Review & Ship': ['pack', 'review', 'check', 'ci-check', 'lint', 'ship', 'pr', 'merge', 'done', 'ci-done'],
  'Roadmap & Loop': ['roadmap', 'loop', 'improve', 'blueprint', 'ready', 'release', 'fleet', 'wave', 'route', 'step', 'checkpoint', 'run'],
  'Diagnostics & Telemetry': ['help', 'eval', 'refresh', 'audit', 'codex-audit', 'stats', 'doctor', 'verify', 'hygiene', 'recall', 'lesson', 'archive', 'overview', 'map', 'hook', 'adr', 'exec', 'wt', 'init', 'model-check'],
};

export const SLASH_COMMANDS = [
  { name: 'adw-help', summary: 'List all ADW CLI and slash commands' },
  {
    name: 'adw-loop',
    summary: 'Run autonomous roadmap/improvement loop (`adw loop`)',
    instruction: [
      'Client-agnostic autonomous loop for Antigravity orchestrator, Claude Code, Codex, or headless CLI runners. Arguments: `$ARGUMENTS`.',
      '',
      '## 1. Choose the Right Execution Mode',
      '',
      '1. **Orchestrator / In-Session Mode (default when `agentic.runnerCmd` is unset):** Execute ready roadmap plans sequentially in the current host session (`branch -> plan -> create -> start -> implement -> independent read-only subagent review -> check -> pr -> merge -> pull main`).',
      '   - In Antigravity, execute natively and review with an independent read-only `research` subagent (passing its `conversationId` as `--reviewer-id`). Do **not** invoke Codex (`codex_exec` / `review --codex`) unless the user explicitly asks for Codex.',
      '2. **Headless CLI Mode (`node scripts/ticket.mjs loop $ARGUMENTS`):** Executes *pre-existing* `.plan.md` files listed in `docs/ROADMAP.md` inside disposable worktrees (`start -> run -> review -> check -> ratchet -> pr -> merge`) when `agentic.runnerCmd` (or `--cmd`) is configured.',
      '   - Supported arguments: `<N>` (alias for `--run --max <N>`), `quota` (`--run --until quota`), `quota codex` (`--run --until codex-quota`), or explicit flags `--run`, `--max <N>`, `--until phase-done|milestone-done|quota|codex-quota`, `--fleet`, `--dry-run`, `--json`.',
      '   - No arguments defaults to `--dry-run` (read-only preview of ready vs. blocked plans).',
      '3. **Audit-First Mode (`recursive-improve`):** Use when no pre-existing plans exist or natural-language scopes/timeboxes (e.g., `3 slice`, `for 2h`) are given.',
      '',
      '## 2. Execution Flow & Guardrails',
      '',
      '1. **Preview first:** Run `node scripts/ticket.mjs loop` (or with `--dry-run` / `--json`) to inspect ready and blocked plans in the active milestone phase.',
      '2. **Check runner config before `--run`:** Verify `agentic.runnerCmd` is set in `scripts/ticket.config.json` (or `--cmd` is supplied). If unset, use Orchestrator / In-Session Mode instead of crashing (or ask the user to configure `agentic.runnerCmd`; see `.agents/skills/agentic-workflow/references/level-a.md`).',
      '3. **Resume & ledger:** `scripts/lib/roadmap-loop.mjs` records merged and `ratchet-rejected` outcomes in `.git/adw-loop-ledger.jsonl` and skips already-merged plans when resuming.',
      '4. **Loop v2 guardrails:** Never pass `--admin` or `-X ours`. Require independent review (native read-only subagent or `review --codex`), green CI, and a passing Ratchet Gate (no passing-test count or bundle-sync regression). Stop early on blocked plans, rate/quota exhaustion (`/usage limit|quota/i`), or consecutive failures.',
    ].join('\n'),
  },
  {
    name: 'adw-improve',
    summary: 'Audit and assess next step (`adw improve`)',
    instruction: [
      'Run `node scripts/ticket.mjs improve $ARGUMENTS` for read-only orientation (`ticket.mjs improve` ignores scope/loop tokens in `$ARGUMENTS`), then pass the user\'s `$ARGUMENTS` (scope `slice|phase|milestone|initiative`, or loop stop condition) directly into `recursive-improve`.',
      '',
      '- **Orientation only:** Do not edit files until Stages 1–4 of `recursive-improve` complete and a Visual Decision Card is approved (or loop mode is explicitly requested).',
    ].join('\n'),
  },
  {
    name: 'adw-audit',
    summary: 'Run Codex config/token audit (`adw audit`)',
    instruction: [
      'Run `node scripts/ticket.mjs audit $ARGUMENTS` (read-only by default). Arguments: `$ARGUMENTS`.',
      '',
      '- **Key flags:** `--apply --profile <lean|restore>`, `--dedupe-skills`, `--json`.',
      '- **Approval boundary:** Never run `--apply` or `--dedupe-skills` without explicit user OK before mutating `~/.codex/config.toml` or global skills.',
      '- **Output:** Summarize findings, drift, and the recommended profile concisely.',
    ].join('\n'),
  },
  {
    name: 'adw-eval',
    summary: 'Run skill/prompt eval harness (`adw eval`)',
    instruction: [
      'Run `node scripts/ticket.mjs eval $ARGUMENTS`. Arguments: `$ARGUMENTS`.',
      '',
      '- **Key flags:** `--lint`, `--tasks`, `--skill <name>`, `--strict`, `--json`.',
      '- **Output:** Report pass/warn/fail counts; for any warning or failure, cite the exact skill or task path and give a concrete fix direction.',
    ].join('\n'),
  },
  {
    name: 'adw-stats',
    summary: 'Show telemetry & token savings (`adw stats`)',
    instruction: [
      'Run `node scripts/ticket.mjs stats $ARGUMENTS`. Arguments: `$ARGUMENTS`.',
      '',
      '- **Key flags:** `--fleet`, `--days <N>`, `--all-overlaps`, `--compact`, `--codex`, `--ui [--once] [--port <n>]`, `--json`.',
      '- **Output:** Synthesize 3–5 actionable takeaways (token savings, waste/overlaps, throughput) instead of pasting raw output.',
    ].join('\n'),
  },
  {
    name: 'adw-takeover',
    summary: 'Get cold-start takeover brief (`adw takeover`)',
    instruction: [
      'Run `node scripts/ticket.mjs takeover $ARGUMENTS` and follow the `takeover` skill. Arguments: `$ARGUMENTS`.',
      '',
      '- Inspect branch/divergence, dirty files, linked worktrees, and competing active plans.',
      '- Read the active plan and its latest Progress log entry before editing; use `resume <plan>` to continue in-progress work or `prime [--verify]` for a cold start.',
    ].join('\n'),
  },
  { name: 'adw-refresh', summary: 'Refresh chat context & tool versions (`adw refresh`)', instruction: 'Run `node scripts/ticket.mjs refresh`, re-read `AGENTS.md` (Development process), active `.plan.md`, and `scripts/ticket.config.json` `agentic.modelProfiles.codex`, and summarize any tool/MCP updates in 3-5 bullets. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-continue', summary: 'Continue approved work (`adw resume <plan>`)', instruction: 'Run `node scripts/ticket.mjs takeover` then `node scripts/ticket.mjs resume <plan>` for the unique approved plan, or propose the next dependency-ready item. Stop on conflicts or missing approval. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-quick-review', summary: 'Run single-pass review (`quick-review`)', instruction: 'Follow `quick-review` (passing any `--base` through to `review`) to pack and stamp an independent review. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-era', summary: 'Blueprint next-era roadmap (`era-architect`)', instruction: 'Follow `era-architect` to run a health-scoped Strategic Challenge and blueprint the next-era roadmap in `docs/ROADMAP.md`. Pass `--challenge-only` to run the diagnostic only; it produces no execution card, roadmap seeding, or file writes. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-compass', summary: 'Run periodic Portfolio Compass review (`portfolio-compass`)', instruction: 'Follow `portfolio-compass` (starting with `node scripts/fleet-snapshot.mjs`) to audit the fleet, research market signals, run a Codex adversarial critique, present a Visual Decision Card, and record the ADR/roadmap decision. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-health', summary: 'Run read-only repo health, bug & bottleneck audit (`repo-health`)', instruction: 'Follow `repo-health` to verify existing capabilities, check for bugs and performance bottlenecks, and report a GREEN/YELLOW/RED health verdict. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-system-radar', summary: 'Audit entire AI engineering workflow with external research (`system-radar`)', instruction: 'Follow `system-radar` to run a read-only cross-system workflow audit across ADW, ContextPlane, Local-LLM-Router-Proxy, TokenHUD, MCP-Audit, global config, and `knownRepos` summary, paired with disciplined GitHub/web research (unless `--local-only`), dual health/evidence gates, a capped Watchlist/Deferred Pool + Rejected Log, and a `1`–`7` Visual Decision Card. Supports `--local-only`, `--challenge-only`, `--codex` (opt-in), and `--save`. Arguments: `$ARGUMENTS`.' },
];

export const KNOWN_COMMANDS = new Set(Object.values(COMMAND_GROUPS).flat());

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Generate mirrored `/adw-*` slash-command SKILL.md files with `$ARGUMENTS` pass-through.
 * @param {{ rootDir: string }} opts
 */
export function generateSlashSkills({ rootDir }) {
  const written = [];
  for (const s of SLASH_COMMANDS) {
    const cli = s.name.replace(/^adw-/, '');
    const actionLine = s.instruction || `Run \`node scripts/ticket.mjs ${cli} $ARGUMENTS\`.`;
    const content = `---\nname: ${s.name}\ndescription: ${s.summary}\n---\n\n# /${s.name}\n\n${s.summary}\n\n${actionLine}\n`;
    for (const base of ['.agents/skills', '.claude/skills']) {
      const dir = join(rootDir, base, s.name);
      mkdirSync(dir, { recursive: true });
      const target = join(dir, 'SKILL.md');
      writeFileSync(target, content);
      written.push(target);
    }
  }
  return written;
}
