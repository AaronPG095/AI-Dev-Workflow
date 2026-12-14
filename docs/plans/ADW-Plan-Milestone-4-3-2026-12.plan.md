---
title: Plan - Feature: Milestone 4.3
ticket: local://ADW:ADW-Plan-Milestone-4-3-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-3-2026-12
agent: Codex
branch: feat/milestone-4-3
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m43-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 18ade28e78a7a90d3756c3c118712648e41beaed85fa7603ba81b257b6a69fe4
---
# Milestone 4.3

## Summary

Implement Milestone 4.3.0: add `runFleetCampaign()` in `scripts/lib/coordinated-delivery.mjs` to execute multi-repo delivery graphs with spend caps and resumable state, update `docs/ROADMAP.md` (`4.3.0` Shipped), update `README.md`, and add unit tests.

## Context

`scripts/lib/coordinated-delivery.mjs` holds multi-repo coordination helpers. We will add `runFleetCampaign()`, update `docs/ROADMAP.md` and `README.md`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/coordinated-delivery.mjs` exports `runFleetCampaign({ repos, spend, spendCeiling, completedRepos })` respecting spend caps and skipping already-completed repos. verified: Milestone 4.3 unit tests
- [x] AC2: `docs/ROADMAP.md` marks `4.3.0` Shipped and `README.md` updates to `4.3.0`. verified: Milestone 4.3 unit tests
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `runFleetCampaign()`. verified: Milestone 4.3 unit tests

## Steps

- [x] Add `runFleetCampaign()` to `scripts/lib/coordinated-delivery.mjs` (AC1) verified: Milestone 4.3 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC2, AC3) verified: Milestone 4.3 unit tests

## Risks

Resumed campaigns could re-run completed repos; mitigate by filtering out `completedRepos`.

## Out of scope

Live cross-repo git pushes.

## Notes

Approved by user ("Seed roadmap with suggested changes recommended, then loop through all.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 10:48 UTC, Gemini (review: warn): AC1-AC3 satisfied: runFleetCampaign(), ROADMAP 4.3.0 Shipped, README updated. [reviewer: m43-verify]
