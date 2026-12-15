---
title: Plan - Feature: Roadmap Compact 5.0
ticket: local://ADW:ADW-Plan-Roadmap-Compact-5-0-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Compact-5-0-2026-12
agent: Gemini
---
# Roadmap Compact 5.0

## Summary

Implement Milestone 5.0.0: add `compactRoadmap()` in `scripts/lib/roadmap-sync.mjs` and `adw roadmap compact [--max-lines 150] [--keep-shipped 2] [--dry-run]` in `scripts/lib/commands/fleet-roadmap.mjs`, archive older shipped milestones from `docs/ROADMAP.md` into `docs/archive/ROADMAP-ARCHIVE.md`, seed `5.0.0`–`5.2.0`, and add unit tests.

## Context

`docs/ROADMAP.md` is 351 lines. `scripts/lib/roadmap-sync.mjs` manages roadmap syncing; `scripts/lib/commands/fleet-roadmap.mjs` dispatches `roadmap` subcommands.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/roadmap-sync.mjs` exports `compactRoadmap()` archiving older `Shipped` milestone sections into `docs/archive/ROADMAP-ARCHIVE.md` when `docs/ROADMAP.md` exceeds `maxLines`, keeping the latest `keepShipped` shipped milestones + active/upcoming/backlog.
- [ ] AC2: `node scripts/ticket.mjs roadmap compact` runs cleanly, `docs/ROADMAP.md` is compacted (< 150 lines) with `5.0.0`–`5.2.0` seeded (`5.0.0` Shipped), and `README.md` updates to `5.0.0`.
- [ ] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `compactRoadmap()`.

## Steps

- [ ] Add `compactRoadmap()` to `scripts/lib/roadmap-sync.mjs` and wire `roadmap compact` in `scripts/lib/commands/fleet-roadmap.mjs` (AC1, AC2)
- [ ] Run `roadmap compact` on `docs/ROADMAP.md`, seed `5.0.0`–`5.2.0`, update `README.md`, and add unit tests in `scripts/tests/commands.test.mjs` (AC2, AC3)

## Risks

Compacting could drop non-shipped sections; mitigate by only moving `### X.Y.Z` sections whose `- **Status:** Shipped` and keeping the latest `keepShipped` (default 2).

## Out of scope

Archiving `In Progress` or `Planned` milestones.

## Notes

User approval (#1A, #2A): "Approved."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
