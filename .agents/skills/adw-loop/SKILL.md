---
name: adw-loop
description: Run roadmap/Codex loop (`adw loop`)
---

# /adw-loop

Run roadmap/Codex loop (`adw loop`)

Route between the two loop modes before executing. Arguments: `$ARGUMENTS`.

## 1. Choose the Right Loop Mode

- **CLI Roadmap Loop (`node scripts/ticket.mjs loop $ARGUMENTS`):** Executes *pre-existing* `.plan.md` files listed in `docs/ROADMAP.md` inside disposable worktrees (`start -> run -> review -> check -> ratchet -> pr -> merge`).
  - Supported arguments: `<N>` (alias for `--run --max <N>`), `quota [codex]` (alias for `--run --until codex-quota`), or explicit flags `--run`, `--max <N>`, `--until phase-done|milestone-done|codex-quota`, `--fleet`, `--dry-run`, `--json`.
  - No arguments defaults to `--dry-run` (read-only preview of ready vs. blocked plans).
- **Interactive Agent Loop (`recursive-improve`):** Use when `$ARGUMENTS` contains natural-language scopes/timeboxes (e.g., `3 slice`, `for 2h`, `until phase-done` without pre-existing plans) **or** when `agentic.runnerCmd` is not configured in `scripts/ticket.config.json`.

## 2. Execution Flow

1. **Preview first:** Run `node scripts/ticket.mjs loop` (or with `--dry-run` / `--json`) to inspect ready and blocked plans in the active milestone phase.
2. **Check runner config before `--run`:** Verify `agentic.runnerCmd` is set in `scripts/ticket.config.json` (or `--cmd` is supplied). If unset, do **not** run blindly and crash—either execute the ready plans interactively via the 6-step `dev-workflow` / `recursive-improve` loop, or ask the user to configure `agentic.runnerCmd` (see `.agents/skills/agentic-workflow/references/level-a.md`).
3. **Resume & ledger:** `scripts/lib/roadmap-loop.mjs` records merged and `ratchet-rejected` outcomes in `.git/adw-loop-ledger.jsonl` and skips already-merged plans when resuming.
4. **Loop v2 guardrails:** Never pass `--admin` or `-X ours`. Require independent review (`review --codex` or non-self reviewer), green CI, and a passing Ratchet Gate (no passing-test count or bundle-sync regression). Stop early on blocked plans, Codex quota exhaustion (`/usage limit|quota/i`), or consecutive failures.
