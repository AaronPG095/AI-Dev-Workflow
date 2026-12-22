---
title: Plan - Feature: Roadmap Auto Promote Completed Milestones
ticket: local://ADW:ADW-Plan-Roadmap-Auto-Promote-Completed-Milestones-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.8.0
impact: patch
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Auto-Promote-Completed-Milestones-2026-12
agent: Gemini
branch: feat/roadmap-auto-promote-and-5-8-closeout
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 25a6d6c6-1872-4e45-9fbd-6b985f1e5667
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: b0f946d5c7c692629e7edfb64a2f32c7399107ca4aeac06c0a2727ca92a3cf6e
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/179
---
# Roadmap Auto Promote Completed Milestones

## Summary

Add `promoteCompletedMilestone()` to `scripts/lib/roadmap-sync.mjs` and invoke it automatically from `merge()` in `scripts/lib/commands/review-ship.mjs` so when the final deliverable in `## Active Milestone` is checked off (`[x]`), the completed milestone is automatically moved to `## Recently Shipped`, `## Current Status` is updated, and the next upcoming milestone (or `- None currently active.`) becomes active. Also close out `5.8.0` into `## Recently Shipped` in `docs/ROADMAP.md`.

## Context

- `scripts/lib/roadmap-sync.mjs:115-165` (`syncRoadmapPlan()`) only toggles individual plan checkboxes and never promotes a completed milestone heading to `## Recently Shipped`.
- `scripts/lib/commands/review-ship.mjs:823` calls `syncRoadmapPlan(..., 'done', config)` on merge.
- `docs/ROADMAP.md:10-15` currently leaves `5.8.0 — Phase-adaptive policies` under `## Active Milestone` with `- **Status:** In Progress` even though its sole deliverable is `[x]`.

## Open questions

None

## Acceptance criteria

- [x] AC1: WHEN `promoteCompletedMilestone()` runs on a roadmap whose `## Active Milestone` has ≥1 checklist items and ALL are `[x]` (none `*(in progress)*`) THE SYSTEM SHALL move the milestone to the top of `## Recently Shipped` with `- **Status:** Shipped`, update `## Current Status`, and promote the next `## Upcoming Milestones` heading (or `- None currently active.`) into `## Active Milestone`. verified(test): promoteCompletedMilestone promotes to Recently Shipped & next upcoming
- [x] AC2: WHEN `promoteCompletedMilestone()` runs while any item in `## Active Milestone` is still unchecked `[ ]` or `*(in progress)*` THE SYSTEM SHALL return `{ promoted: false }` without modifying the file. verified(test): open/in-progress items return promoted:false without edits
- [x] AC3: WHEN `ticket.mjs merge` completes in `scripts/lib/commands/review-ship.mjs` THE SYSTEM SHALL invoke `promoteCompletedMilestone()` after `syncRoadmapPlan(..., 'done', config)` so finished milestones never remain stuck as `In Progress`. verified(inspect): review-ship.mjs merge() invokes promoteCompletedMilestone()
- [x] AC4: WHEN `docs/ROADMAP.md` is inspected THE SYSTEM SHALL show `5.8.0` under `## Recently Shipped`, `## Active Milestone` as `- None currently active.`, and pass `node scripts/ticket.mjs roadmap lint --strict` and all regression tests. verified(cmd): 5.8.0 promoted to Recently Shipped, roadmap lint --strict 0 warnings

## Steps

- [x] Implement `promoteCompletedMilestone()` in `scripts/lib/roadmap-sync.mjs` (AC1, AC2) verified(test): promoteCompletedMilestone test pass, roadmap lint 0 warnings, eval 24/24
- [x] Wire `promoteCompletedMilestone()` into `merge()` in `scripts/lib/commands/review-ship.mjs` (AC3) verified(test): promoteCompletedMilestone test pass, roadmap lint 0 warnings, eval 24/24
- [x] Move `5.8.0` to `## Recently Shipped` in `docs/ROADMAP.md` (AC4) verified(test): promoteCompletedMilestone test pass, roadmap lint 0 warnings, eval 24/24
- [x] Add regression tests in `scripts/tests/commands.test.mjs` and verify `roadmap lint --strict`, `eval --strict`, and tests (AC1, AC2, AC4) verified(test): promoteCompletedMilestone test pass, roadmap lint 0 warnings, eval 24/24

## Risks

- Must preserve `roadmap lint --strict` invariants (`## Active Milestone` has either 1 milestone heading or `- None currently active.`).
- Must not alter roadmaps with open items or missing `## Active Milestone`.

## Out of scope

- Any changes to `Local-LLM-Router-Proxy` (handled separately in that repository with Aaron's approval).

## Notes

> Approved by Aaron: "Approved both."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 12:19 UTC, Gemini (review: pass): AC1-AC4 met; promoteCompletedMilestone() cleanly promotes finished milestones on merge, no-ops on open/in-progress items, preserves v2 invariants, ships 5.8.0. [reviewer: 25a6d6c6-1872-4e45-9fbd-6b985f1e5667]
- 2026-12-22 12:20 UTC, Gemini (review: pass): Fixed checkRoadmapPlanSynced() so promoted [x] items in Recently Shipped pass for feature/refactor/process plans. [reviewer: 25a6d6c6-1872-4e45-9fbd-6b985f1e5667]
