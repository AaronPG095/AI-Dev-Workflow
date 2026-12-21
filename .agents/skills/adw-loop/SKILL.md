---
name: adw-loop
description: Run autonomous roadmap/improvement loop (`adw loop`)
---

# /adw-loop

Run autonomous roadmap/improvement loop (`adw loop`)

Client-agnostic autonomous loop for Antigravity orchestrator, Claude Code, Codex, or headless CLI runners. Arguments: `$ARGUMENTS`.

## 1. Choose the Right Execution Mode

1. **Orchestrator / In-Session Mode (default when `agentic.runnerCmd` is unset):** Execute ready roadmap plans sequentially in the current host session (`branch -> plan -> create -> start -> implement -> independent read-only subagent review -> check -> pr -> merge -> pull main`).
   - In Antigravity, execute natively and review with an independent read-only `research` subagent (passing its `conversationId` as `--reviewer-id`). Do **not** invoke Codex (`codex_exec` / `review --codex`) unless the user explicitly asks for Codex.
2. **Headless CLI Mode (`node scripts/ticket.mjs loop $ARGUMENTS`):** Executes *pre-existing* `.plan.md` files listed in `docs/ROADMAP.md` inside disposable worktrees (`start -> run -> review -> check -> ratchet -> pr -> merge`) when `agentic.runnerCmd` (or `--cmd`) is configured.
   - Supported arguments: `<N>` (alias for `--run --max <N>`), `quota` (`--run --until quota`), `quota codex` (`--run --until codex-quota`), or explicit flags `--run`, `--max <N>`, `--until phase-done|milestone-done|quota|codex-quota`, `--fleet`, `--dry-run`, `--json`.
   - No arguments defaults to `--dry-run` (read-only preview of ready vs. blocked plans).
3. **Audit-First Mode (`recursive-improve`):** Use when no pre-existing plans exist or natural-language scopes/timeboxes (e.g., `3 slice`, `for 2h`) are given.

## 2. Execution Flow & Guardrails

1. **Preview first:** Run `node scripts/ticket.mjs loop` (or with `--dry-run` / `--json`) to inspect ready and blocked plans in the active milestone phase.
2. **Check runner config before `--run`:** Verify `agentic.runnerCmd` is set in `scripts/ticket.config.json` (or `--cmd` is supplied). If unset, use Orchestrator / In-Session Mode instead of crashing (or ask the user to configure `agentic.runnerCmd`; see `.agents/skills/agentic-workflow/references/level-a.md`).
3. **Resume & ledger:** `scripts/lib/roadmap-loop.mjs` records merged and `ratchet-rejected` outcomes in `.git/adw-loop-ledger.jsonl` and skips already-merged plans when resuming.
4. **Loop v2 guardrails:** Never pass `--admin` or `-X ours`. Require independent review (native read-only subagent or `review --codex`), green CI, and a passing Ratchet Gate (no passing-test count or bundle-sync regression). Stop early on blocked plans, rate/quota exhaustion (`/usage limit|quota/i`), or consecutive failures.
