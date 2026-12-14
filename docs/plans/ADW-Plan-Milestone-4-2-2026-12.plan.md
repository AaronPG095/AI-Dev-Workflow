---
title: Plan - Feature: Milestone 4.2
ticket: local://ADW:ADW-Plan-Milestone-4-2-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-2-2026-12
agent: Codex
branch: feat/milestone-4-2
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m42-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 23f2478177d69b7b1ce7c37f6f998d37401179f1496d3b348b46ada02cc34da9
---
# Milestone 4.2

## Summary

Implement Milestone 4.2.0: add `checkDownstreamDrift()` in `scripts/lib/commands/review-ship.mjs` to detect when `workflow-manifest.json` files changed and emit a post-merge sync reminder, update `docs/ROADMAP.md` (`4.2.0` Shipped), update `README.md`, and add unit tests.

## Context

`scripts/lib/commands/review-ship.mjs` handles `merge`. We will add `checkDownstreamDrift({ changedFiles, manifestFiles })`, update `docs/ROADMAP.md` and `README.md`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/commands/review-ship.mjs` exports `checkDownstreamDrift({ changedFiles, manifestFiles })` returning `{ syncNeeded, matchedFiles, command }`. verified: Milestone 4.2 unit tests
- [x] AC2: `docs/ROADMAP.md` marks `4.2.0` Shipped and `README.md` updates to `4.2.0`. verified: Milestone 4.2 unit tests
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `checkDownstreamDrift()`. verified: Milestone 4.2 unit tests

## Steps

- [x] Add `checkDownstreamDrift()` to `scripts/lib/commands/review-ship.mjs` (AC1) verified: Milestone 4.2 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC2, AC3) verified: Milestone 4.2 unit tests

## Risks

False negatives if manifest paths use backslashes on Windows; mitigate by normalizing paths with `.replace(/\\/g, '/')`.

## Out of scope

Automatically pushing to remote downstream repos without user consent.

## Notes

Approved by user ("Seed roadmap with suggested changes recommended, then loop through all.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 10:46 UTC, Gemini (review: warn): AC1-AC3 satisfied: checkDownstreamDrift(), ROADMAP 4.2.0 Shipped, README updated. [reviewer: m42-verify]
