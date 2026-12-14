---
title: Plan - Feature: Milestone 4.4 to 4.6
ticket: local://ADW:ADW-Plan-Milestone-4-4-to-4-6-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-4-to-4-6-2026-12
agent: Codex
branch: feat/milestone-4-4-to-4-6
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m44-46-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 0476a74af9a0e029bd31b5edcdeb2ab99e2cccfaa0e2b62ace9eaf385aebabe2
---
# Milestone 4.4 to 4.6

## Summary

Implement Milestones 4.4.0, 4.5.0, and 4.6.0: `buildDashboardPayload()` in `scripts/lib/commands/stats.mjs`, `verifyCrossClientParity()` in `scripts/lib/eval-harness.mjs`, and `runSelfImprovementCycle()` in `scripts/lib/adw-self-eval.mjs`, plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update to `4.6.0`.

## Context

We will add `buildDashboardPayload()`, `verifyCrossClientParity()`, and `runSelfImprovementCycle()` to their respective modules, update `docs/ROADMAP.md` and `README.md`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/commands/stats.mjs` exports `buildDashboardPayload()`, `scripts/lib/eval-harness.mjs` exports `verifyCrossClientParity()`, and `scripts/lib/adw-self-eval.mjs` exports `runSelfImprovementCycle()`. verified: Milestone 4.4-4.6 unit tests
- [x] AC2: `docs/ROADMAP.md` marks `4.4.0`, `4.5.0`, and `4.6.0` Shipped, and `README.md` updates to `4.6.0`. verified: Milestone 4.4-4.6 unit tests
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for all 3 functions. verified: Milestone 4.4-4.6 unit tests

## Steps

- [x] Add `buildDashboardPayload()`, `verifyCrossClientParity()`, and `runSelfImprovementCycle()` (AC1) verified: Milestone 4.4-4.6 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC2, AC3) verified: Milestone 4.4-4.6 unit tests

## Risks

Self-improvement cycle could auto-promote degraded candidates; mitigate by gating `runSelfImprovementCycle()` on `evaluateOfflineCandidate()` and requiring `staged: true` opt-in.

## Out of scope

Auto-promoting unapproved upgrades in production.

## Notes

Approved by user ("Seed roadmap with suggested changes recommended, then loop through all.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 10:50 UTC, Gemini (review: warn): AC1-AC3 satisfied: buildDashboardPayload(), verifyCrossClientParity(), runSelfImprovementCycle(), ROADMAP 4.4-4.6 Shipped, README updated. [reviewer: m44-46-verify]
