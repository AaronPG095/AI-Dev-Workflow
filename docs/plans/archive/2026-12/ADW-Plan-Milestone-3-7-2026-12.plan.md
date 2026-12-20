---
title: Plan - Feature: Milestone 3.7
ticket: local://ADW:ADW-Plan-Milestone-3-7-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-7-2026-12
agent: Codex
branch: feat/milestone-3-7
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m37-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: e0d6cc62331d6f42cea13c6c8842ebed499d5475da1e3e6adc13101d8d5ae668
---
# Milestone 3.7

## Summary

Implement Milestone 3.7.0 (Phases 23–26): `scripts/lib/coordinated-delivery.mjs` with `scheduleSharedWork()`, `integrateParallelChanges()`, `containPartialFailures()`, and `proveFullPath()`, registered in `scripts/workflow-manifest.json`, plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update.

## Context

We will create `scripts/lib/coordinated-delivery.mjs` (registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs`), add unit tests in `scripts/tests/commands.test.mjs`, and close out `3.7.0` in `docs/ROADMAP.md` and `README.md`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/coordinated-delivery.mjs` exports `scheduleSharedWork()`, `integrateParallelChanges()`, `containPartialFailures()`, and `proveFullPath()`. verified: Milestone 3.7 unit tests
- [x] AC2: `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` include the new module (`27` ESM modules). verified: Milestone 3.7 unit tests
- [x] AC3: `docs/ROADMAP.md` marks 3.7.0 Shipped, `README.md` updates to `3.7.0`, and `node --test scripts/tests/commands.test.mjs` passes. verified: Milestone 3.7 unit tests

## Steps

- [x] Create `scripts/lib/coordinated-delivery.mjs` and register in `scripts/workflow-manifest.json` + `scripts/tests/distribution-sync.test.mjs` (AC1, AC2) verified: Milestone 3.7 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3) verified: Milestone 3.7 unit tests

## Risks

Missing usage data or consumer failures could trigger unsafe old-field removal; mitigate by pausing on missing usage data in `scheduleSharedWork()` and blocking removal in `containPartialFailures()`.

## Out of scope

Cross-org remote GitHub mutations.

## Notes

Approved by user ("Continue, loop through 3.7 and 4.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 09:51 UTC, Gemini (review: warn): AC1-AC3 satisfied: coordinated-delivery.mjs, manifest, ROADMAP 3.7.0 Shipped, README updated. [reviewer: m37-verify]
