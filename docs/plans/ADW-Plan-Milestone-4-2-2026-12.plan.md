---
title: Plan - Feature: Milestone 4.2
ticket: local://ADW:ADW-Plan-Milestone-4-2-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-2-2026-12
agent: Codex
---
# Milestone 4.2

## Summary

Implement Milestone 4.2.0: add `checkDownstreamDrift()` in `scripts/lib/commands/review-ship.mjs` to detect when `workflow-manifest.json` files changed and emit a post-merge sync reminder, update `docs/ROADMAP.md` (`4.2.0` Shipped), update `README.md`, and add unit tests.

## Context

`scripts/lib/commands/review-ship.mjs` handles `merge`. We will add `checkDownstreamDrift({ changedFiles, manifestFiles })`, update `docs/ROADMAP.md` and `README.md`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/commands/review-ship.mjs` exports `checkDownstreamDrift({ changedFiles, manifestFiles })` returning `{ syncNeeded, matchedFiles, command }`.
- [ ] AC2: `docs/ROADMAP.md` marks `4.2.0` Shipped and `README.md` updates to `4.2.0`.
- [ ] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `checkDownstreamDrift()`.

## Steps

- [ ] Add `checkDownstreamDrift()` to `scripts/lib/commands/review-ship.mjs` (AC1)
- [ ] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC2, AC3)

## Risks

False negatives if manifest paths use backslashes on Windows; mitigate by normalizing paths with `.replace(/\\/g, '/')`.

## Out of scope

Automatically pushing to remote downstream repos without user consent.

## Notes

Approved by user ("Seed roadmap with suggested changes recommended, then loop through all.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
