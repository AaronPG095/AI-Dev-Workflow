---
title: Plan - Feature: Roadmap Compact 5.0
ticket: local://ADW:ADW-Plan-Roadmap-Compact-5-0-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Compact-5-0-2026-12
agent: Gemini
branch: feat/roadmap-compact-5-0
worktree: AI-Dev-Workflow
startedAt: 2026-12-15
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m50-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 3553db963496d52c47c6474828cb4b1494fe9e7dbe2917993518a9007d2e8c4e
---
# Roadmap Compact 5.0

## Summary

Implement Milestone 5.0.0: add `compactRoadmap()` in `scripts/lib/roadmap-sync.mjs` and `adw roadmap compact [--max-lines 150] [--keep-shipped 2] [--dry-run]` in `scripts/lib/commands/fleet-roadmap.mjs`, archive older shipped milestones from `docs/ROADMAP.md` into `docs/archive/ROADMAP-ARCHIVE.md`, seed `5.0.0`–`5.2.0`, and add unit tests.

## Context

`docs/ROADMAP.md` is 351 lines. `scripts/lib/roadmap-sync.mjs` manages roadmap syncing; `scripts/lib/commands/fleet-roadmap.mjs` dispatches `roadmap` subcommands.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/roadmap-sync.mjs` exports `compactRoadmap()` archiving older `Shipped` milestone sections into `docs/archive/ROADMAP-ARCHIVE.md` when `docs/ROADMAP.md` exceeds `maxLines`, keeping the latest `keepShipped` shipped milestones + active/upcoming/backlog. verified: Milestone 5.0 unit tests and roadmap compact
- [x] AC2: `node scripts/ticket.mjs roadmap compact` runs cleanly, `docs/ROADMAP.md` is compacted (< 150 lines) with `5.0.0`–`5.2.0` seeded (`5.0.0` Shipped), and `README.md` updates to `5.0.0`. verified: Milestone 5.0 unit tests and roadmap compact
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `compactRoadmap()`. verified: Milestone 5.0 unit tests and roadmap compact

## Steps

- [x] Add `compactRoadmap()` to `scripts/lib/roadmap-sync.mjs` and wire `roadmap compact` in `scripts/lib/commands/fleet-roadmap.mjs` (AC1, AC2) verified: Milestone 5.0 unit tests and roadmap compact
- [x] Run `roadmap compact` on `docs/ROADMAP.md`, seed `5.0.0`–`5.2.0`, update `README.md`, and add unit tests in `scripts/tests/commands.test.mjs` (AC2, AC3) verified: Milestone 5.0 unit tests and roadmap compact

## Risks

Compacting could drop non-shipped sections; mitigate by only moving `### X.Y.Z` sections whose `- **Status:** Shipped` and keeping the latest `keepShipped` (default 2).

## Out of scope

Archiving `In Progress` or `Planned` milestones.

## Notes

User approval (#1A, #2A): "Approved."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-15 13:37 UTC, Gemini (review: warn): AC1-AC3 satisfied: compactRoadmap(), adw roadmap compact, ROADMAP compacted (<150 lines) with 5.0.0-5.2.0 seeded, README updated. [reviewer: m50-verify]
- 2026-12-15 13:45 UTC, Gemini (review: warn): AC1-AC3 satisfied: compactRoadmap(), adw roadmap compact, ROADMAP compacted (<150 lines), 5.0.0-5.2.0 seeded. [reviewer: m50-verify]
- 2026-12-15 13:46 UTC, Gemini (review: warn): AC1-AC3 satisfied: added Active Milestone heading, ROADMAP compacted (<150 lines), 5.0.0-5.2.0 seeded. [reviewer: m50-verify]
- 2026-12-15 13:46 UTC, Gemini (review: warn): AC1-AC3 satisfied: added Active Milestone heading, ROADMAP compacted (<150 lines), 5.0.0-5.2.0 seeded. [reviewer: m50-verify]
