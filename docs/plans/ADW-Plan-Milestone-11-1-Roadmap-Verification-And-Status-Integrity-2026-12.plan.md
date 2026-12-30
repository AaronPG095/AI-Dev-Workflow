---
title: Plan - Feature: Milestone 11.1 Roadmap Verification And Status Integrity
ticket: local://ADW:ADW-Plan-Milestone-11-1-Roadmap-Verification-And-Status-Integrity-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-11-1-Roadmap-Verification-And-Status-Integrity-2026-12
agent: Codex
branch: fix/m11-1-roadmap-verification-integrity
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
reviewedBy: Codex
reviewVerdict: warn
reviewSession: 01a2c73d-7654-7b41-a1cf-9f622b23abce
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 4cf463fcfd8e5c1ebbc915ed082a3996564c67d94443b79778ced276343a3cfa
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/202
---
# Milestone 11.1 Roadmap Verification And Status Integrity

## Summary

Seed Era 11 stabilization milestones (`11.1.0`–`11.3.0`) behind a `GREEN` re-audit exit gate and fix the three roadmap verification/reporting issues surfaced by the Codex adversarial `repo-health` audit (`YELLOW`, `01a2c725-2454-7741-bd22-d7e7b3acd059`).

## Context

- `scripts/lib/roadmap-sync.mjs:365-370` — `checkRoadmapPlanSynced()` uses substring `line.includes(posix.normalize(planPath))` across all lines of `docs/ROADMAP.md`, so a checked `Example.plan.md.bak` under `## Standing Principles` falsely satisfies `Example.plan.md`.
- `scripts/lib/roadmap-sync.mjs:143-195` — `syncRoadmapPlan()` leaves completed standalone entries sitting under `## Active Milestone` above `- None currently active.` (PRs `#199`–`#201`).
- `scripts/lib/commands/fleet-roadmap.mjs:645-646` — `roadmap status` prints `no ## Active Milestone section.` even when the section exists with `- None currently active.`, and `lintRoadmap()` allows stray checklist entries alongside `- None currently active.`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `checkRoadmapPlanSynced()` matches exact canonicalized `.plan.md` paths only within eligible sections (`## Active Milestone` and `## Recently Shipped`), rejecting substring matches like `Example.plan.md.bak` or entries under `## Standing Principles`. verified: checkRoadmapPlanSynced uses exact canonicalized path matching inside Recently Shipped only; negative regression tests pass
- [x] AC2: `docs/ROADMAP.md` seeds Era 11 (`11.1.0` active, `11.2.0` and `11.3.0` upcoming, `## Backlog (Unassigned)` untouched) and removes the three stray completed standalone PR lines from `## Active Milestone`. verified: docs/ROADMAP.md seeds Era 11 (11.1.0-11.3.0), clears stray PR lines, Backlog untouched
- [x] AC3: `roadmap status` distinguishes missing `## Active Milestone` from inactive (`- None currently active.`), and `lintRoadmap()` flags stray checklist items alongside `- None currently active.`. verified: roadmap status distinguishes missing vs inactive section; lintRoadmap flags stray checklist lines with - None currently active.
- [x] AC4: Regression tests cover AC1 and AC3, and `commands-roadmap-loop.test.mjs`, `commands.test.mjs`, and `roadmap lint --strict` pass. verified: commands-roadmap-loop.test.mjs 38/38 passed; roadmap lint --strict 0 warnings

## Steps

- [x] Fix `checkRoadmapPlanSynced()` exact path matching and eligible-section scoping in `scripts/lib/roadmap-sync.mjs`. (AC1)
- [x] Fix `roadmap status` inactive message in `scripts/lib/commands/fleet-roadmap.mjs` and contradictory checklist check in `lintRoadmap()`. (AC3)
- [x] Seed Era 11 (`11.1.0`–`11.3.0`) and clean stray entries in `docs/ROADMAP.md`. (AC2)
- [x] Add negative regression tests in `scripts/tests/commands-roadmap-loop.test.mjs` and run tests + `roadmap lint --strict`. (AC4)

## Risks

Existing tests that place synthetic checked entries outside `## Active Milestone`/`## Recently Shipped` could fail if they relied on the loose substring match. Mitigated by running `commands-roadmap-loop.test.mjs` and `commands.test.mjs`.

## Out of scope

`sync.mjs` YAML quoting (`11.2.0`), `distribution-sync.test.mjs` speedup, `ticket.mjs` dead imports, and `README.md:49` (`11.3.0`).

## Notes

> User approval (2026-12-30): "2" (Seed & `/adw-loop` all Era 11 stabilization milestones with Codex)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 13:57 UTC, Codex (review: warn): Both previously reported edge cases are fixed, with one non-blocking heading-whitespace inconsistency remaining in shipped-plan verification. [reviewer: 01a2c73d-7654-7b41-a1cf-9f622b23abce]
