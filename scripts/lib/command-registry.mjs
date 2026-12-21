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
    summary: 'Run roadmap/Codex loop (`adw loop`)',
    instruction: [
      'Route between the two loop modes before executing. Arguments: `$ARGUMENTS`.',
      '',
      '## 1. Choose the Right Loop Mode',
      '',
      '- **CLI Roadmap Loop (`node scripts/ticket.mjs loop $ARGUMENTS`):** Executes *pre-existing* `.plan.md` files listed in `docs/ROADMAP.md` inside disposable worktrees (`start -> run -> review -> check -> ratchet -> pr -> merge`).',
      '  - Supported arguments: `<N>` (alias for `--run --max <N>`), `quota [codex]` (alias for `--run --until codex-quota`), or explicit flags `--run`, `--max <N>`, `--until phase-done|milestone-done|codex-quota`, `--fleet`, `--dry-run`, `--json`.',
      '  - No arguments defaults to `--dry-run` (read-only preview of ready vs. blocked plans).',
      '- **Interactive Agent Loop (`recursive-improve`):** Use when `$ARGUMENTS` contains natural-language scopes/timeboxes (e.g., `3 slice`, `for 2h`, `until phase-done` without pre-existing plans) **or** when `agentic.runnerCmd` is not configured in `scripts/ticket.config.json`.',
      '',
      '## 2. Execution Flow',
      '',
      '1. **Preview first:** Run `node scripts/ticket.mjs loop` (or with `--dry-run` / `--json`) to inspect ready and blocked plans in the active milestone phase.',
      '2. **Check runner config before `--run`:** Verify `agentic.runnerCmd` is set in `scripts/ticket.config.json` (or `--cmd` is supplied). If unset, do **not** run blindly and crash—either execute the ready plans interactively via the 6-step `dev-workflow` / `recursive-improve` loop, or ask the user to configure `agentic.runnerCmd` (see `.agents/skills/agentic-workflow/references/level-a.md`).',
      '3. **Resume & ledger:** `scripts/lib/roadmap-loop.mjs` records merged and `ratchet-rejected` outcomes in `.git/adw-loop-ledger.jsonl` and skips already-merged plans when resuming.',
      '4. **Loop v2 guardrails:** Never pass `--admin` or `-X ours`. Require independent review (`review --codex` or non-self reviewer), green CI, and a passing Ratchet Gate (no passing-test count or bundle-sync regression). Stop early on blocked plans, Codex quota exhaustion (`/usage limit|quota/i`), or consecutive failures.',
    ].join('\n'),
  },
  { name: 'adw-improve', summary: 'Audit and assess next step (`adw improve`)', instruction: 'Run `node scripts/ticket.mjs improve $ARGUMENTS` and follow `recursive-improve`.' },
  { name: 'adw-audit', summary: 'Run Codex config/token audit (`adw audit`)' },
  { name: 'adw-eval', summary: 'Run skill/prompt eval harness (`adw eval`)' },
  { name: 'adw-stats', summary: 'Show telemetry & token savings (`adw stats`)' },
  { name: 'adw-takeover', summary: 'Get cold-start takeover brief (`adw takeover`)' },
  { name: 'adw-refresh', summary: 'Refresh chat context & tool versions (`adw refresh`)', instruction: 'Run `node scripts/ticket.mjs refresh`, re-read `AGENTS.md` (Development process), active `.plan.md`, and `scripts/ticket.config.json` `agentic.modelProfiles.codex`, and summarize any tool/MCP updates in 3-5 bullets. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-continue', summary: 'Continue approved work (`adw resume <plan>`)', instruction: 'Run `node scripts/ticket.mjs takeover` then `node scripts/ticket.mjs resume <plan>` for the unique approved plan, or propose the next dependency-ready item. Stop on conflicts or missing approval. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-quick-review', summary: 'Run single-pass review (`quick-review`)', instruction: 'Follow `quick-review` (passing any `--base` through to `review`) to pack and stamp an independent review. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-era', summary: 'Blueprint next-era roadmap (`era-architect`)', instruction: 'Follow `era-architect` to research, audit, and blueprint the next-era roadmap in `docs/ROADMAP.md`. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-compass', summary: 'Run periodic Portfolio Compass review (`portfolio-compass`)', instruction: 'Follow `portfolio-compass` (starting with `node scripts/fleet-snapshot.mjs`) to audit the fleet, research market signals, run a Codex adversarial critique, present a Visual Decision Card, and record the ADR/roadmap decision. Arguments: `$ARGUMENTS`.' },
  { name: 'adw-health', summary: 'Run read-only repo health, bug & bottleneck audit (`repo-health`)', instruction: 'Follow `repo-health` to verify existing capabilities, check for bugs and performance bottlenecks, and report a GREEN/YELLOW/RED health verdict. Arguments: `$ARGUMENTS`.' },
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
