---
title: Plan - Feature: Auto Update README on Ship
ticket: local://ADW:ADW-Plan-Auto-Update-README-on-Ship-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Auto-Update-README-on-Ship-2026-12
agent: Codex
branch: feat/auto-readme-on-ship
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: readme-ship-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: a22d750fc29d7b94539aadde090c3933815fe42f85a878d9321d243560102cee
---
# Auto Update README on Ship

## Summary

Automatically update `README.md` (current shipped milestone/version) whenever a milestone ships via `release` (`scripts/lib/commands/release.mjs`), and add this requirement to `docs/ROADMAP.md`.

## Context

`scripts/lib/commands/release.mjs` handles `release <version>`. We will add `updateReadmeMilestone({ readmePath, version, goal })` in `scripts/lib/commands/release.mjs` (updating a `<!-- ADW:MILESTONE -->` marker or version badge in `README.md`), call it during `release`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/commands/release.mjs` exports `updateReadmeMilestone()` which idempotently updates the shipped milestone/version in `README.md`. verified: updateReadmeMilestone unit test
- [x] AC2: `docs/ROADMAP.md` includes the auto-update README item and marks `3.1.0` `Shipped`. verified: updateReadmeMilestone unit test
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `updateReadmeMilestone()`. verified: updateReadmeMilestone unit test

## Steps

- [x] Add `updateReadmeMilestone()` to `scripts/lib/commands/release.mjs` and marker in `README.md` (AC1) verified: updateReadmeMilestone unit test
- [x] Update `docs/ROADMAP.md` (AC2) verified: updateReadmeMilestone unit test
- [x] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3) verified: updateReadmeMilestone unit test

## Risks

Repeated `release` runs could duplicate lines in `README.md`; mitigate by using an idempotent `<!-- ADW:MILESTONE -->` block replacement.

## Out of scope

Rewriting unrelated sections of `README.md`.

## Notes

Planned with Codex Astra 6.3 Medium; approved by user ("Plan this with Codex. Add to roadmap. Loop through it as well as 3.2, 3.3, 3.4, and 3.5.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-13 21:31 UTC, Gemini (review: warn): AC1-AC3 satisfied: updateReadmeMilestone() idempotently updates README.md Release status, 3.1.0 marked Shipped. [reviewer: readme-ship-verify]
