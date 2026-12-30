---
name: era-architect
description: Health-gated next-era strategy and architecture review for any repository, pairing live repo-health/CI gates with a 3-step Strategic Challenge so maintenance, consolidation, contraction, and focused expansion compete fairly. Use when asked to "theorize the architecture", "plan the next era", "era architect", or "/adw-era".
---

# Era Architect

Design the next strategic direction from repository evidence. The **Strategic Challenge** runs automatically during `/adw-era`; `--challenge-only` runs the diagnostic only (no execution card, roadmap seeding, or file writes). Trigger the challenge on "paradigm shift", "diminishing returns", "expand vs contract", or "feature sprawl".

> **Health-First Rule:** Verify existing capabilities work across local checks and live CI *before* proposing any new surface area.

## 1. Grounding & Mandatory Health Gate (Read-Only)
- Run `adw takeover` and `adw roadmap status`; inspect `CHANGELOG.md`, `docs/architecture/`, and file sizes/hotspots.
- Run **`repo-health`** (`/adw-health`) — or reuse a saved `docs/audits/health-*.md` report **only** when it recorded `Scope: full-repo` and `Working Tree: clean`, the current tree is clean, and either `HEAD` matches or it is ≤7 days old with no code changes since that commit.
- **Always refresh applicable live CI evidence** before strategic branching, even when reusing a saved audit. A cached local `GREEN` verdict cannot override current failing CI.
- Record the verdict (`RED` / `YELLOW` / `GREEN`), `P0`/`P1`/`P2` counts, CI matrix state (`PASS` / `FAIL` / `UNKNOWN` / `N/A`), and `path:line` evidence.

## 2. Health-Gated Branching
- **`RED` (any `P0`):** **Hard-stop** — skip external feature research. Apply Strategic Challenge strictly to stabilization (repair, simplify, or delete broken existing surface) until all `P0`/`P1` findings are resolved.
- **`YELLOW` (0 `P0`, ≥1 `P1`):** Challenge stabilization scope and sequencing first. Future expansion may be outlined *only* behind an explicit **`GREEN` re-audit exit gate**.
- **`GREEN` (0 `P0`, 0 `P1`):** `GREEN` never implies expansion — only eligibility for strategic choice. Compare maintenance (including zero new phases), consolidation, contraction, and focused expansion. Conduct external research only where it could materially change the recommendation.

## 3. Strategic Challenge
1. **Find the real constraint:** State one primary outcome metric, 3 ranked bottlenecks, and known evidence vs unknowns (distinguish proxy metrics from real user outcomes).
2. **Invert the architecture:** Compare expand vs consolidate vs contract, give the strongest counterargument, and produce a `keep/deepen/freeze/delete` table.
3. **Make the thesis falsifiable:** State the baseline, smallest decisive experiment, success threshold, kill criterion, and complexity budget per phase.

### Four Rules
- `GREEN` never implies expansion (only eligibility for strategic choice).
- Live CI overrides stale local `GREEN` (failing supported-platform matrix blocks expansion; `UNKNOWN` withholds approval).
- Every expansion proposal must compete against a simpler alternative.
- Maintenance / zero new phases is a valid outcome (and never waives unresolved `P0`/`P1` findings).

## 4. Visual Decision Card
State the **`repo-health` verdict (`RED` / `YELLOW` / `GREEN`)**, `P0`/`P1` counts, and live CI state prominently at the top, then show the Strategic Challenge result before presenting choices (always leaving `## Backlog (Unassigned)` untouched):

| # | Action | Behavior |
| --- | --- | --- |
| **1** | **Seed & `/adw-loop` all (Antigravity native)** | Seed only the health-eligible recommendation into `docs/ROADMAP.md` and run `/adw-loop` in Antigravity native mode. |
| **2** | **Seed & `/adw-loop` all (Codex)** | Same as `1`, delegating implementation via `/adw-loop` with Codex. |
| **3** | **Seed `docs/ROADMAP.md` only** | Write the health-eligible recommendation without starting execution yet. |
| **4** | **Seed & execute Milestone 1 only** | Seed the recommendation, then implement and ship only its first milestone/phase and stop. |
| **5** | **Stress-test via `/grill-me-list` (or `/grill-me`)** | Run a one-pass batch questionnaire on scope, evidence, ordering, and tradeoffs before seeding. |
| **6** | **Write standalone blueprint first** | Write `docs/architecture/ADW-Blueprint-Next-Era.md` without editing `docs/ROADMAP.md`. |
| **7** | **Maintain / defer / housekeeping** | Accept zero new phases and leave `docs/ROADMAP.md` untouched (optional `7 maintain`, `7 compass`, or `/adw-compass`). |

Recommend whichever option the evidence justifies (do not statically default to `1` or `2`). Under `RED`/`YELLOW`, options `1`–`4` stay strictly scoped to stabilization (with the `GREEN` re-audit gate on `YELLOW`). Under `--challenge-only`, stop after Section 3 with no execution card or file writes.

Reply with a number (`1`–`7`) or add a modifier (e.g. `2 — skip M3`, `4 with codex`, `7 maintain`, `7 compass`).

## Roadmap contract
Follow `docs/_ROADMAP.template.md` for every roadmap edit. Before finalizing roadmap changes, run `adw roadmap lint --strict` and resolve all errors.
