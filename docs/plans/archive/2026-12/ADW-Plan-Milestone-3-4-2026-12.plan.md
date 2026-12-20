---
title: Plan - Feature: Milestone 3.4
ticket: local://ADW:ADW-Plan-Milestone-3-4-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-4-2026-12
agent: Codex
branch: feat/milestone-3-4
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m34-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 87792d506010c62205d68a94326d8c238e92174e42aa81d9c0a2f2600376e0e0
---
# Milestone 3.4

## Summary

Implement Milestone 3.4.0 (Phases 11–14): add `scripts/lib/delivery-planner.mjs` with `captureOutcomeSpec()`, `mapFederatedImpact()`, `compareDeliveryStrategies()`, and `draftWorkBreakdown()`, register in `scripts/workflow-manifest.json`, update `docs/ROADMAP.md` + `README.md`, and add unit tests.

## Context

We will create `scripts/lib/delivery-planner.mjs` (registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs`), add unit tests in `scripts/tests/commands.test.mjs`, and close out `3.4.0` in `docs/ROADMAP.md` and `README.md`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/delivery-planner.mjs` exports `captureOutcomeSpec()`, `mapFederatedImpact()`, `compareDeliveryStrategies()` (rejecting cycles), and `draftWorkBreakdown()` (reporting orphan requirements). verified: Milestone 3.4 unit tests
- [x] AC2: `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` include the new module (`24` ESM modules). verified: Milestone 3.4 unit tests
- [x] AC3: `docs/ROADMAP.md` marks 3.4.0 Shipped, `README.md` updates to `3.4.0`, and `node --test scripts/tests/commands.test.mjs` passes. verified: Milestone 3.4 unit tests

## Steps

- [x] Create `scripts/lib/delivery-planner.mjs` and register in `scripts/workflow-manifest.json` + `scripts/tests/distribution-sync.test.mjs` (AC1, AC2) verified: Milestone 3.4 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3) verified: Milestone 3.4 unit tests

## Risks

Cyclic dependency graphs could cause infinite loops; mitigate by detecting cycles in `compareDeliveryStrategies()` and returning `{ ok: false, reason: 'cycle-detected' }`.

## Out of scope

Automatic ticket creation or repository mutations during drafting.

## Notes

Approved by user ("Loop through it as well as 3.2, 3.3, 3.4, and 3.5.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-13 21:37 UTC, Gemini (review: warn): AC1-AC3 satisfied: delivery-planner.mjs, manifest, ROADMAP 3.4.0 Shipped, README updated. [reviewer: m34-verify]
