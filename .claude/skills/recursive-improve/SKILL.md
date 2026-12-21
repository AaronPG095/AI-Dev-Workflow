---
name: recursive-improve
description: Brainstorm, research, audit, and assess the highest-impact next step for any repository across four scales (slice, phase, milestone, initiative), or run an autonomous improvement loop bounded by count, Codex quota, timebox, or target completion. Use when asked "what should we improve next?", "audit this repo", "recursive improve", or "recursive improve loop".
---

# Recursive Project Improvement

Run a disciplined, **read-only** 5-stage audit and prioritization loop on the current repository, or execute an autonomous **Loop Mode** that ships improvements end-to-end.

## Scopes (Smallest → Largest)
Default interactive scope: **`slice`** (or **`phase`** when multiple related PRs belong together).

| Scope | Size | Output / Unit |
| :--- | :--- | :--- |
| **`slice`** | 1 PR (`S`/`M`) | Single `Plan` (`docs/plans/*.plan.md`). Default for `loop`. |
| **`phase`** | 2–4 PRs | Coherent `#### Phase N: <Name>` batch inside the active milestone, approved once and shipped 1 PR per Plan. |
| **`milestone`** | 1 release (`1.3.0`) | Full subversion milestone in `docs/ROADMAP.md` (with optional phases) + `release closeout`. |
| **`initiative`** | ≥2 milestones | Multi-release or cross-repo strategic arc (`docs/ROADMAP.md` + `docs/architecture/*Blueprint*.md`). |

## 5-Stage Read-Only Audit
1. **Orient:** Run `adw takeover` (or `node scripts/ticket.mjs takeover`), read `docs/ROADMAP.md`, `CHANGELOG.md`, recent `git log -n 10 --oneline`, and open PRs/issues (`gh pr list`, `gh issue list`).
2. **Audit:** Verify existing capabilities and tests first (referencing `repo-health` checks for `P0`/`P1` broken wiring, bugs, and performance bottlenecks), then inspect across 5 axes (prefer `context-gatekeeper` `repo_map` / `symbol_outline` on large repos): **User Value**, **Architecture & Coupling**, **Reliability & Tests**, **DX & Velocity**, **Hygiene & Security**.
3. **Brainstorm & Research:** Generate **3–5 concrete candidates** at the requested scope, grounded in observed `path:line` or telemetry.
4. **Score & Select #1 (Stabilize-First Priority Rule):** Observed `P0`/`P1` `repo-health` findings (broken wiring, bugs, bottlenecks, critical test gaps) automatically take **Option A (Recommended)** — and are auto-selected in `loop` mode — ahead of milestone feature slices. Otherwise rank by **Impact × Leverage ÷ Effort** and alignment with the active milestone; reject low-ROI busywork.
5. **Visual Decision Card:** Present **Option A (Recommended)** + **2 alternatives (B, C)** (milestone features may still appear as B/C interactively) with scope, appetite, and why now, ending with Approval Shorthand (`go`, `go, change X`, `B`, `C`, `grill-me`).

## Autonomous Loop Mode (`recursive-improve loop <stop-condition> [scope]`)
When the user asks to run an autonomous improvement loop (default scope: `slice`):

> **Three Execution Modes (Client-Agnostic):**
> - **Orchestrator / In-Session Mode (default in Antigravity, Claude Code, or Codex):** Audits, plans, implements, reviews (with an independent read-only subagent by default), and ships slices directly without requiring Codex or `agentic.runnerCmd`.
> - **Headless CLI Mode (`adw loop` / `scripts/lib/roadmap-loop.mjs`):** Executes *pre-existing* `.plan.md` files listed in `docs/ROADMAP.md` inside disposable worktrees (`start -> run -> review -> check -> ratchet -> pr -> merge`). Requires `agentic.runnerCmd` in `scripts/ticket.config.json` (or `--cmd`); resumes from `.git/adw-loop-ledger.jsonl`.
> - **Audit-First Mode (`recursive-improve`):** Used when no pre-existing plans exist or when natural-language stop conditions/timeboxes are given (`3 slice`, `for 2h`).

### Stop Conditions
- **Count:** `loop <N> [slice|phase]` — run up to `N` iterations (e.g., `loop 3 slice`).
- **Quota (Client-Agnostic or Codex):** `loop until quota [slice|phase]` (or `loop until codex-quota [slice|phase]`) — keep iterating until the active client's session usage/rate limit is reached (match `/usage limit|quota/i`), then stop cleanly without silently falling back to another paid provider.
- **Timebox:** `loop for <duration> [slice|phase]` (or `until <HH:MM>`) — stop before starting a new iteration once the time budget expires.
- **Target:** `loop until phase-done` or `loop until milestone-done` — stop once every item in the active `#### Phase N` or milestone is `[x]` and closed out.

### Loop Execution, Resume & Circuit-Breakers
- **Resuming:** For CLI `adw loop`, inspect `.git/adw-loop-ledger.jsonl` so already-merged plans are skipped. For interactive loops, run `node scripts/ticket.mjs takeover` + `resume` on any in-progress plan before starting a new iteration.
For each iteration `i`:
1. Run Stages 1–4 read-only on `main` and auto-select **Option A (Recommended)**.
2. Execute the full ADW 6-step workflow (`branch` → `new` → `create` → `start` → implement → verify → independent review → `check` → `pr` → `merge` → `pull main`).
3. Print a 1-line **Loop Progress Ledger** entry: `[Loop i] <PR/commit> — <what shipped> | <verification> | <remaining stop budget>`.
4. **Stop early & report** if any circuit-breaker trips: (a) 2 consecutive test/review failures on the same iteration, (b) Codex/model quota or auth limit reached (record `node scripts/ticket.mjs handoff` and leave a clean git tree), (c) diminishing returns (no high-ROI candidate left), or (d) a destructive/external decision needing human OK.
