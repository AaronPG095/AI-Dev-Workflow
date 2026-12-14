---
title: Plan - Feature: Milestone 3.6
ticket: local://ADW:ADW-Plan-Milestone-3-6-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-6-2026-12
agent: Codex
branch: feat/milestone-3-6
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m36-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 7e939ed7c853a9256f5a6053508f0f606719ae9fe0116cc4663cdc1654684577
---
# Milestone 3.6

## Summary

Implement Milestone 3.6.0 (Phases 19–22): `scripts/lib/verifiable-evidence.mjs` with `createProvenanceRecord()`, `verifyProvenanceRecord()`, `verifyReviewProvenance()`, `checkContractCompatibility()`, and `rehearseRelease()`, registered in `scripts/workflow-manifest.json`, plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update.

## Context

We will create `scripts/lib/verifiable-evidence.mjs` (registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs`), add unit tests in `scripts/tests/commands.test.mjs`, and close out `3.6.0` in `docs/ROADMAP.md` and `README.md`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/verifiable-evidence.mjs` exports `createProvenanceRecord()`, `verifyProvenanceRecord()`, `verifyReviewProvenance()`, `checkContractCompatibility()`, and `rehearseRelease()`. verified: Milestone 3.6 unit tests
- [x] AC2: `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` include the new module (`26` ESM modules). verified: Milestone 3.6 unit tests
- [x] AC3: `docs/ROADMAP.md` marks 3.6.0 Shipped, `README.md` updates to `3.6.0`, and `node --test scripts/tests/commands.test.mjs` passes. verified: Milestone 3.6 unit tests

## Steps

- [x] Create `scripts/lib/verifiable-evidence.mjs` and register in `scripts/workflow-manifest.json` + `scripts/tests/distribution-sync.test.mjs` (AC1, AC2) verified: Milestone 3.6 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3) verified: Milestone 3.6 unit tests

## Risks

Altered inputs or stale review approvals could pass verification; mitigate by hashing inputs in `createProvenanceRecord()` and checking `review.revision === currentRevision` in `verifyReviewProvenance()`.

## Out of scope

Remote CI runner provisioning.

## Notes

Approved by user ("Loop through 3.5 and 3.6 using Codex.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 09:43 UTC, Gemini (review: warn): AC1-AC3 satisfied: verifiable-evidence.mjs, manifest, ROADMAP 3.6.0 Shipped, README updated. [reviewer: m36-verify]
