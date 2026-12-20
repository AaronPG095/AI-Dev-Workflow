---
title: Plan - Feature: Milestone 3.5
ticket: local://ADW:ADW-Plan-Milestone-3-5-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-5-2026-12
agent: Codex
branch: feat/milestone-3-5
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m35-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: c01f12c7e1fdd042499f6a3d81954bcdb7d6323f9093d2b2ce0cc09cbf54f232
---
# Milestone 3.5

## Summary

Implement Milestone 3.5.0 (Phases 15–18): durable event-history rebuild (`rebuildDurableHistory()`), explicit scoped permissions (`verifyScopedPermission()`), worker checkpoint transfer (`transferPlanCheckpoint()`), and local ops view (`buildLocalOpsView()`), plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update.

## Context

We will create `scripts/lib/durable-session.mjs` (registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs`), add unit tests in `scripts/tests/commands.test.mjs`, and close out `3.5.0` in `docs/ROADMAP.md` and `README.md`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/durable-session.mjs` exports `rebuildDurableHistory()`, `verifyScopedPermission()`, `transferPlanCheckpoint()`, and `buildLocalOpsView()`. verified: Milestone 3.5 unit tests
- [x] AC2: `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` include the new module (`25` ESM modules). verified: Milestone 3.5 unit tests
- [x] AC3: `docs/ROADMAP.md` marks 3.5.0 Shipped, `README.md` updates to `3.5.0`, and `node --test scripts/tests/commands.test.mjs` passes. verified: Milestone 3.5 unit tests

## Steps

- [x] Create `scripts/lib/durable-session.mjs` and register in `scripts/workflow-manifest.json` + `scripts/tests/distribution-sync.test.mjs` (AC1, AC2) verified: Milestone 3.5 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3) verified: Milestone 3.5 unit tests

## Risks

Obsolete worker claims could overwrite transferred checkpoints; mitigate by checking `claim.owner === client` and `currentHead === expectedHead` in `transferPlanCheckpoint()`.

## Out of scope

Live token monitoring (left to TokenHUD).

## Notes

Approved by user ("Loop through 3.5 and 3.6 using Codex.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 09:41 UTC, Gemini (review: warn): AC1-AC3 satisfied: durable-session.mjs, manifest, ROADMAP 3.5.0 Shipped, README updated. [reviewer: m35-verify]
