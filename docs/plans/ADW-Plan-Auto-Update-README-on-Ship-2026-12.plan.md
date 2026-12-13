---
title: Plan - Feature: Auto Update README on Ship
ticket: local://ADW:ADW-Plan-Auto-Update-README-on-Ship-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Auto-Update-README-on-Ship-2026-12
agent: Codex
---
# Auto Update README on Ship

## Summary

Automatically update `README.md` (current shipped milestone/version) whenever a milestone ships via `release` (`scripts/lib/commands/release.mjs`), and add this requirement to `docs/ROADMAP.md`.

## Context

`scripts/lib/commands/release.mjs` handles `release <version>`. We will add `updateReadmeMilestone({ readmePath, version, goal })` in `scripts/lib/commands/release.mjs` (updating a `<!-- ADW:MILESTONE -->` marker or version badge in `README.md`), call it during `release`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/commands/release.mjs` exports `updateReadmeMilestone()` which idempotently updates the shipped milestone/version in `README.md`.
- [ ] AC2: `docs/ROADMAP.md` includes the auto-update README item and marks `3.1.0` `Shipped`.
- [ ] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `updateReadmeMilestone()`.

## Steps

- [ ] Add `updateReadmeMilestone()` to `scripts/lib/commands/release.mjs` and marker in `README.md` (AC1)
- [ ] Update `docs/ROADMAP.md` (AC2)
- [ ] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3)

## Risks

Repeated `release` runs could duplicate lines in `README.md`; mitigate by using an idempotent `<!-- ADW:MILESTONE -->` block replacement.

## Out of scope

Rewriting unrelated sections of `README.md`.

## Notes

Planned with Codex Astra 6.3 Medium; approved by user ("Plan this with Codex. Add to roadmap. Loop through it as well as 3.2, 3.3, 3.4, and 3.5.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
