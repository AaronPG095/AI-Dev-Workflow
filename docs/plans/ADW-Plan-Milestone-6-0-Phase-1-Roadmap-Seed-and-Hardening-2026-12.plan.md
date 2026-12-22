---
title: Plan - Feature: Milestone 6.0 Phase 1 Roadmap Seed and Hardening
ticket: local://ADW:ADW-Plan-Milestone-6-0-Phase-1-Roadmap-Seed-and-Hardening-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: S
version: 6.0.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-6-0-Phase-1-Roadmap-Seed-and-Hardening-2026-12
agent: Codex
branch: feat/m6-0-phase1-roadmap-seed-and-hardening
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 27c55a85-3b98-4ce9-9e22-5e07630d5bcf
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: be5bc45e4b632a230f3f01d0d8efe76eb5087c25f8374000b2aac74dae11c70c
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/180
---
# Milestone 6.0 Phase 1 Roadmap Seed and Hardening

## Summary

Seed Milestone `6.0.0` (Stabilization, Runtime Wiring & Hygiene) and `GREEN`-gated Era 2 milestones (`6.1.0`, `6.2.0`) into `docs/ROADMAP.md`, clean up the misplaced PR #179 bullet in `5.8.0`, guard `syncRoadmapPlan()` against inserting into an empty `## Active Milestone` or already-shipped milestone, preserve milestone metadata bullets in `insertionIndex()`, and make `evaluatePolicyCandidate()` fail closed on missing or non-finite metrics.

## Context

- `docs/ROADMAP.md` currently shows `5.8.0` shipped with an empty `## Active Milestone` and a misplaced PR #179 bullet above `- **Status:** Shipped` (`docs/ROADMAP.md:19`).
- `scripts/lib/roadmap-sync.mjs:96-113` (`insertionIndex` / `insertRoadmapItem`) inserts after `### ` heading instead of after milestone metadata bullets (`- **Status:**`, `- **Goal:**`, etc.), and `syncRoadmapPlan()` (`scripts/lib/roadmap-sync.mjs:115-165`) inserts `[x]` items into an empty `## Active Milestone` on `merge`.
- `scripts/lib/adaptive-policy.mjs:33-57` (`evaluatePolicyCandidate`) skips threshold checks when metrics are omitted or `NaN` (fail-open).

## Open questions

None

## Acceptance criteria

- [x] AC1: `docs/ROADMAP.md` seeds Milestone `6.0.0` (3 phases + GREEN exit gate) and `6.1.0`/`6.2.0` under `## Upcoming Milestones`, cleans up `5.8.0` under `## Recently Shipped`, and passes `roadmap lint --strict` with 0 warnings. verified: roadmap lint --strict passed (87 lines, 0 warnings); eval --tasks passed (8/8); adaptive-policy.test.mjs 4/4 and syncRoadmapPlan regression test passed
- [x] AC2: `syncRoadmapPlan(..., 'done')` returns `{ ok: true, changed: false }` when `## Active Milestone` has no `### ` heading or the plan is already checked `[x]` under `## Recently Shipped`; `insertionIndex()` places new items after milestone metadata bullets. verified: syncRoadmapPlan(), insertionIndex(), and promoteCompletedMilestone() guards added in scripts/lib/roadmap-sync.mjs
- [x] AC3: `evaluatePolicyCandidate()` fails closed (`action: 'rollback'`, `rolledBack: true`, `activePolicy: baseline`) when `optIn` is true and required metrics are missing or non-finite. verified: evaluatePolicyCandidate() fails closed on missing/NaN/negative metrics in scripts/lib/adaptive-policy.mjs
- [x] AC4: Regression tests in `scripts/tests/adaptive-policy.test.mjs` and `scripts/tests/commands.test.mjs` pass. verified: adaptive-policy.test.mjs 4/4, syncRoadmapPlan regression test, and eval --tasks 8/8 passed

## Steps

- [x] Seed `docs/ROADMAP.md` with `6.0.0` active, `6.1.0`/`6.2.0` upcoming, and tidy `5.8.0` shipped entry (AC1) verified: Phase 1 implemented and verified
- [x] Guard `syncRoadmapPlan()` and preserve metadata bullets in `insertionIndex()` in `scripts/lib/roadmap-sync.mjs` (AC2) verified: Phase 1 implemented and verified
- [x] Make `evaluatePolicyCandidate()` fail closed on missing/non-finite metrics in `scripts/lib/adaptive-policy.mjs` (AC3) verified: Phase 1 implemented and verified
- [x] Add/update regression tests and verify `roadmap lint --strict` (AC4) verified: Phase 1 implemented and verified

## Risks

- A strict `roadmap lint --strict` failure if heading/metadata ordering drifts from `docs/_ROADMAP.template.md`; mitigated by running `roadmap lint --strict` before commit.
- Existing `commands.test.mjs` roadmap sync tests expecting insertion right after `### `; mitigated by running the full `commands.test.mjs` suite.

## Out of scope

- Wiring `5.4.0`–`5.8.0` modules into live CLI commands (Phase 2).
- Archiving PR #174 plan, bumping `ticket.config.json`/`CHANGELOG.md`, and test speed optimization (Phase 3).
- Closing stale open PRs or pruning external worktrees.

## Notes

- Approval: Aaron replied `"Seed all into roadmap. /adw-loop with codex"`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 12:36 UTC, Gemini (review: pass): AC1-AC4 verified; fail-closed privacyViolations and canonicalRoadmapPath fixes verified in 1378f7b [reviewer: 27c55a85-3b98-4ce9-9e22-5e07630d5bcf]
- 2026-12-22 12:36 UTC, Gemini (review: pass): AC1-AC4 verified; docs/ROADMAP.md Phase 1 checkbox synced [reviewer: 27c55a85-3b98-4ce9-9e22-5e07630d5bcf]
