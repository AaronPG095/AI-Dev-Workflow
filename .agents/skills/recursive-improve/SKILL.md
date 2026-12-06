---
name: recursive-improve
description: Brainstorm, research, audit, and assess the single highest-impact next step or improvement for any repository, presenting it as a Visual Decision Card. Use when asked "what should we improve next?", "audit this repo", "recursive improve", or when looking for the highest-leverage next milestone or refactor.
---

# Recursive Project Improvement

Run a disciplined, **read-only** 5-stage audit and prioritization loop on the current repository to surface the single highest-impact next step.

## 1. Orient
- Run `adw takeover` (or `node scripts/ticket.mjs takeover`) to capture branch, active plans, and worktrees.
- Read `docs/ROADMAP.md` (if present), `CHANGELOG.md`, recent `git log -n 10 --oneline`, and open PRs/issues (`gh pr list`, `gh issue list`).
- Check test/build health without modifying files.

## 2. Audit
Inspect the codebase across five axes (prefer `context-gatekeeper` `repo_map` / `symbol_outline` on large repos):
- **User & Product Value:** Missing capabilities, broken flows, or unshipped roadmap promises.
- **Architecture & Coupling:** Tightly coupled modules, duplicated logic, or missing abstractions.
- **Reliability & Tests:** Untested edge cases, flaky checks, or missing guardrails.
- **DX & Velocity:** Slow feedback loops, manual toil, or stale docs/onboarding.
- **Hygiene & Security:** Dead code, leaked config, or drift against `AGENTS.md`.

## 3. Brainstorm & Research
- Generate **3–5 concrete candidate improvements** spanning distinct axes.
- Ground each candidate in observed files (`path:line`) or telemetry—never invent issues.

## 4. Score & Select #1
Rank candidates by **Impact × Leverage ÷ Effort** and alignment with the active milestone in `docs/ROADMAP.md`:
- Prefer changes that unlock downstream work, eliminate recurring friction, or ship real user value.
- Reject low-ROI busywork (cosmetic churn, premature abstractions, or micro-optimizations).

## 5. Visual Decision Card
Present the **#1 recommendation** plus **2 runner-up alternatives** in a concise table, followed by Approval Shorthand:

| Option | Improvement | Why Now / Impact | Appetite |
| :--- | :--- | :--- | :--- |
| **A (Recommended)** | `<#1 improvement>` | `<concrete leverage & evidence>` | `<S/M/L>` |
| **B** | `<alternative 2>` | `<tradeoff>` | `<S/M/L>` |
| **C** | `<alternative 3>` | `<tradeoff>` | `<S/M/L>` |

Reply with **`go`** (to scaffold/plan Option A), **`go, change X`**, **`B`**, **`C`**, or **`grill-me`**.
