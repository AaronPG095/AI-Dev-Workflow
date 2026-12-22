---
title: Plan - Feature: Roadmap Auto Promote Completed Milestones
ticket: local://ADW:ADW-Plan-Roadmap-Auto-Promote-Completed-Milestones-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 5.8.0
impact: patch
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Auto-Promote-Completed-Milestones-2026-12
agent: Gemini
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

- [ ] AC1: WHEN `promoteCompletedMilestone()` runs on a roadmap whose `## Active Milestone` has ≥1 checklist items and ALL are `[x]` (none `*(in progress)*`) THE SYSTEM SHALL move the milestone to the top of `## Recently Shipped` with `- **Status:** Shipped`, update `## Current Status`, and promote the next `## Upcoming Milestones` heading (or `- None currently active.`) into `## Active Milestone`.
- [ ] AC2: WHEN `promoteCompletedMilestone()` runs while any item in `## Active Milestone` is still unchecked `[ ]` or `*(in progress)*` THE SYSTEM SHALL return `{ promoted: false }` without modifying the file.
- [ ] AC3: WHEN `ticket.mjs merge` completes in `scripts/lib/commands/review-ship.mjs` THE SYSTEM SHALL invoke `promoteCompletedMilestone()` after `syncRoadmapPlan(..., 'done', config)` so finished milestones never remain stuck as `In Progress`.
- [ ] AC4: WHEN `docs/ROADMAP.md` is inspected THE SYSTEM SHALL show `5.8.0` under `## Recently Shipped`, `## Active Milestone` as `- None currently active.`, and pass `node scripts/ticket.mjs roadmap lint --strict` and all regression tests.

## Steps

- [ ] Implement `promoteCompletedMilestone()` in `scripts/lib/roadmap-sync.mjs` (AC1, AC2)
- [ ] Wire `promoteCompletedMilestone()` into `merge()` in `scripts/lib/commands/review-ship.mjs` (AC3)
- [ ] Move `5.8.0` to `## Recently Shipped` in `docs/ROADMAP.md` (AC4)
- [ ] Add regression tests in `scripts/tests/commands.test.mjs` and verify `roadmap lint --strict`, `eval --strict`, and tests (AC1, AC2, AC4)

## Risks

- Must preserve `roadmap lint --strict` invariants (`## Active Milestone` has either 1 milestone heading or `- None currently active.`).
- Must not alter roadmaps with open items or missing `## Active Milestone`.

## Out of scope

- Any changes to `Local-LLM-Router-Proxy` (handled separately in that repository with Aaron's approval).

## Notes

> Approved by Aaron: "Approved both."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
