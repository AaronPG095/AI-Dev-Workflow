---
title: Blueprint: Skill Quality and Autonomous Loop Hardening
status: active
version: 5.3.0
plannerModel: gemini-4-neon-medium
created: 2026-12-21
---
# Architecture Blueprint: Skill Quality and Autonomous Loop Hardening

## Goal & Non-Goals

**Goal:** Upgrade ADW skills from thin 1-line command stubs and dense paragraphs into actionable, CLI-aligned, eval-enforced playbooks across 4 independently reviewable PR slices.

- Eliminate the gap between what `/adw-*` slash commands expose and what the underlying `scripts/ticket.mjs` CLI commands actually accept, do, and fail on (starting with `adw-loop`).
- Reconcile the two currently conflated loop modes (`adw loop` roadmap/worktree loop vs. `recursive-improve` interactive audit-and-ship loop).
- De-densify core workflow instructions (`dev-workflow`), align reviewer/model routing across skills (`quick-review`, `repo-health`, `portfolio-compass`), and prevent drift with automated `adw eval` checks.

**Non-Goals:**
- Redesigning the core 6-step ADW development lifecycle (`plan -> plan doc -> ticket -> implement -> review -> finish`).
- Adding any external npm dependencies (must remain pure Node.js 22+).
- Automatically rewriting downstream repositories or running fleet writes without explicit approval.

## Architecture & Boundaries

- **Single source of truth for `/adw-*` slash skills:** `scripts/lib/command-registry.mjs` (`SLASH_COMMANDS` + `generateSlashSkills()`). Generated files live mirrored in `.agents/skills/adw-*/SKILL.md` and `.claude/skills/adw-*/SKILL.md`.
- **Execution & loop layer:** `scripts/ticket.mjs` (CLI arg translation), `scripts/lib/commands/fleet-roadmap.mjs` (`roadmap loop`), `scripts/lib/roadmap-loop.mjs` (worktree execution, ledger, Loop v2 guardrails), `scripts/lib/commands/plan-ops.mjs` (`run` / `agentic.runnerCmd`).
- **Core skills:** `.agents/skills/` and `.claude/skills/` (`recursive-improve`, `takeover`, `dev-workflow`, `quick-review`, `repo-health`, `portfolio-compass`, `agentic-workflow/references/level-a.md`).
- **Quality gate:** `scripts/lib/eval-harness.mjs` (`evaluateSkillFile` / `evaluateSkills`) and regression tests in `scripts/tests/commands.test.mjs`.

```mermaid
flowchart LR
    S1["Slice 1: adw-loop Playbook + Loop Contract"] --> S2["Slice 2: Thin /adw-* Wrappers + takeover"]
    S2 --> S3["Slice 3: dev-workflow + Reviewer/Model Routing"]
    S3 --> S4["Slice 4: adw eval Quality Gates + Tests"]
```

## Contracts & Invariants

- `.agents/skills/` and `.claude/skills/` must remain byte-for-byte identical for all managed skills.
- `scripts/lib/command-registry.mjs` remains the single generator source for all `/adw-*` slash-command `SKILL.md` files.
- `scripts/workflow-manifest.json` and `README.md` must stay synchronized with any new flags, skill changes, or eval rules.
- `scripts/tests/commands.test.mjs` preservation guarantees (e.g., `sync.mjs` preserving user-modified `adw-loop/SKILL.md` wrappers) must continue to pass.
- Zero external npm dependencies; all verification runs via `node --test scripts/tests/*.test.mjs` and `node scripts/ticket.mjs eval`.

## PR Slice Breakdown

| Slice | Scope | Appetite | Impact | Dependencies | Target Files | Plan |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Rewrite `/adw-loop` playbook, reconcile `recursive-improve` loop mode with `adw loop` / `roadmap-loop.mjs`, improve missing `agentic.runnerCmd` error guidance, add runner example in `agentic-workflow/references/level-a.md`. | M | minor | None | `scripts/lib/command-registry.mjs`, `.agents/skills/adw-loop/SKILL.md`, `.claude/skills/adw-loop/SKILL.md`, `.agents/skills/recursive-improve/SKILL.md`, `.claude/skills/recursive-improve/SKILL.md`, `.agents/skills/agentic-workflow/references/level-a.md`, `.claude/skills/agentic-workflow/references/level-a.md`, `scripts/lib/commands/plan-ops.mjs`, `README.md`, `scripts/tests/commands.test.mjs` | `docs/plans/archive/2026-12/ADW-Plan-Skills-Slice-1-ADW-Loop-Playbook-and-Contract-2026-12.plan.md` |
| 2 | Enrich `adw-audit`, `adw-eval`, `adw-stats`, `adw-takeover`, and `adw-improve` in `command-registry.mjs` + upgrade `takeover/SKILL.md` (dirty trees, multiple plans, worktrees, `prime` vs `resume`). | M | minor | Slice 1 | `scripts/lib/command-registry.mjs`, mirrored `/adw-*` skills, mirrored `takeover/SKILL.md`, `scripts/tests/commands.test.mjs`, `README.md` | `docs/plans/ADW-Plan-Skills-Slice-2-Thin-Wrappers-and-Takeover-2026-12.plan.md` |
| 3 | De-densify `dev-workflow/SKILL.md` Step 5, make `/adw-loop` client-agnostic (3-mode routing + `--until quota`), add `review --codex` to `quick-review` & `dev-workflow`, clarify Antigravity reviewer dispatch (`invoke_subagent`/`codex_exec` vs `/swarm`), add Windows runner syntax in `level-a.md`, replace hardcoded `gpt-6.3-astra` in `repo-health` & `portfolio-compass` with `ticket.mjs route`. | M | minor | Slice 2 | `scripts/ticket.mjs`, `scripts/lib/commands/fleet-roadmap.mjs`, `scripts/lib/command-registry.mjs`, mirrored `dev-workflow`, `quick-review`, `repo-health`, `portfolio-compass`, `recursive-improve`, `level-a.md`, `README.md`, `scripts/tests/commands.test.mjs` | `docs/plans/ADW-Plan-Skills-Slice-3-Core-Skills-and-Client-Agnostic-Loop-2026-12.plan.md` |
| 4 | Tighten `scripts/lib/eval-harness.mjs` (`evaluateSkillFile`) to catch bare 1-line wrappers (except `adw-help`), hardcoded model IDs outside `level-b.md`, and mirror drift; add regression tests and update `README.md`. | M | minor | Slice 3 | `scripts/lib/eval-harness.mjs`, `scripts/tests/commands.test.mjs`, `README.md` | `docs/plans/ADW-Plan-Skills-Slice-4-Eval-Quality-Gates-and-Tests-2026-12.plan.md` |

Scaffold each child plan with `node scripts/ticket.mjs new "<Slice>" --blueprint docs/architecture/ADW-Blueprint-Skill-Quality-and-Autonomous-Loop-Hardening.md`.

## Approval

> Approved by Aaron: "Execute all work remaining in Phase 1 and Phase 2 of the active milestone."

## Living Updates & ADRs

- 2026-12-21: Initial blueprint created from skill quality audit covering `/adw-loop`, thin `/adw-*` wrappers, core skill density/routing drift, and `adw eval` blind spots.
