---
title: Plan - Feature: Explain Takeover
ticket: local://ADW:ADW-Plan-Explain-Takeover-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Explain-Takeover-2026-12
agent: Codex
branch: feat/explain-takeover
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: takeover-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 789935632ffadd217db81b403761b77e29706b0d9629519a5b9dd2510dc1b223
---
# Explain Takeover

## Summary

Keep `adw takeover` read-only while reporting rebase state, dirty files, and active worktrees. Prefer a verified handoff or matching branch over timestamps, and show competing candidates when ambiguous.

## Context

`scripts/lib/commands/takeover.mjs` implements `takeover`. We will add `selectTakeoverCandidate({ candidates, handoff, currentBranch })` and report `rebaseInProgress`, `dirtyFiles`, and `worktrees` in `takeover` output, plus unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `takeover` remains read-only and reports rebase state, dirty files, and worktrees. verified: selectTakeoverCandidate unit test
- [x] AC2: `selectTakeoverCandidate()` prefers a verified handoff or matching branch over timestamps, and returns competing candidates when ambiguous. verified: selectTakeoverCandidate unit test
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `selectTakeoverCandidate()`. verified: selectTakeoverCandidate unit test

## Steps

- [x] Add `selectTakeoverCandidate()` and rebase/dirty/worktree reporting in `scripts/lib/commands/takeover.mjs` (AC1, AC2) verified: selectTakeoverCandidate unit test
- [x] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3) verified: selectTakeoverCandidate unit test

## Risks

Ambiguous candidates could be silently auto-selected; mitigate by returning `ambiguous: true` with all competing candidates when no unique handoff/branch match exists.

## Out of scope

Mutating git state or plan files during takeover.

## Notes

Approved by user ("Loop through 3.1 using codex and free-local.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-13 21:15 UTC, Gemini (review: warn): AC1-AC3 satisfied: read-only takeover with rebase/dirty/worktree reporting and deterministic selectTakeoverCandidate(). [reviewer: takeover-verify]
- 2026-12-13 21:15 UTC, Gemini (review: warn): AC1-AC3 satisfied: read-only takeover with rebase/dirty/worktree reporting and deterministic selectTakeoverCandidate(). [reviewer: takeover-verify]
