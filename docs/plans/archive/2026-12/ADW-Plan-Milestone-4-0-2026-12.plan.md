---
title: Plan - Feature: Milestone 4.0
ticket: local://ADW:ADW-Plan-Milestone-4-0-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-0-2026-12
agent: Codex
branch: feat/milestone-4-0
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m40-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 85fddf46683b2f9367475ca3d2ea2820a2b5490c09aad1162a46b6ddcb0c50c7
---
# Milestone 4.0

## Summary

Implement Milestone 4.0.0 (Phases 27–30): `scripts/lib/adw-self-eval.mjs` with `correlateTraceEvents()`, `benchmarkWorkflowVariants()`, `evaluateOfflineCandidate()`, and `stageOptInUpgrade()`, registered in `scripts/workflow-manifest.json`, plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update.

## Context

We will create `scripts/lib/adw-self-eval.mjs` (registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs`), add unit tests in `scripts/tests/commands.test.mjs`, and close out `4.0.0` in `docs/ROADMAP.md` and `README.md`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/adw-self-eval.mjs` exports `correlateTraceEvents()`, `benchmarkWorkflowVariants()`, `evaluateOfflineCandidate()`, and `stageOptInUpgrade()`. verified: Milestone 4.0 unit tests
- [x] AC2: `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` include the new module (`28` ESM modules). verified: Milestone 4.0 unit tests
- [x] AC3: `docs/ROADMAP.md` marks 4.0.0 Shipped, `README.md` updates to `4.0.0`, and `node --test scripts/tests/commands.test.mjs` passes. verified: Milestone 4.0 unit tests

## Steps

- [x] Create `scripts/lib/adw-self-eval.mjs` and register in `scripts/workflow-manifest.json` + `scripts/tests/distribution-sync.test.mjs` (AC1, AC2) verified: Milestone 4.0 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3) verified: Milestone 4.0 unit tests

## Risks

A faster candidate workflow could skip required checks; mitigate by rejecting any candidate with `skippedChecks.length > 0` in `evaluateOfflineCandidate()`.

## Out of scope

Unapproved live rollout of candidate upgrades.

## Notes

Approved by user ("Continue, loop through 3.7 and 4.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 09:53 UTC, Gemini (review: warn): AC1-AC3 satisfied: adw-self-eval.mjs, manifest, ROADMAP 4.0.0 Shipped, README updated. [reviewer: m40-verify]
