---
title: Plan - Feature: Milestone 3.2
ticket: local://ADW:ADW-Plan-Milestone-3-2-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-2-2026-12
agent: Codex
branch: feat/milestone-3-2
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m32-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 360f71e677ead2ee67f0b62b1ba37dace97971fd51b065a6dfa0f481ce35d3ac
---
# Milestone 3.2

## Summary

Implement Milestone 3.2.0: Phase 7 (one writer per plan key per clone via `claimPlanWriter()` / `releasePlanWriter()`) and Phase 8 (idempotent interrupted closeout recovery via `recoverInterruptedCloseout()`), plus unit tests and `docs/ROADMAP.md` + `README.md` updates.

## Context

`scripts/lib/roadmap-loop.mjs` coordinates worktree execution. We will add `claimPlanWriter()`, `releasePlanWriter()`, and `recoverInterruptedCloseout()` in `scripts/lib/roadmap-loop.mjs`, plus unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `claimPlanWriter()` enforces one writer per plan key per clone while leaving other plans available. verified: Milestone 3.2 unit tests
- [x] AC2: `recoverInterruptedCloseout()` verifies PR/commit state, retries only missing tracker updates, and stops if remote state is unknown. verified: Milestone 3.2 unit tests
- [x] AC3: `docs/ROADMAP.md` marks 3.2.0 Shipped, `README.md` updates to `3.2.0`, and `node --test scripts/tests/commands.test.mjs` passes. verified: Milestone 3.2 unit tests

## Steps

- [x] Add `claimPlanWriter()`, `releasePlanWriter()`, and `recoverInterruptedCloseout()` in `scripts/lib/roadmap-loop.mjs` (AC1, AC2) verified: Milestone 3.2 unit tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3) verified: Milestone 3.2 unit tests

## Risks

Stale writer locks could block future runs; mitigate by supporting `releasePlanWriter()` and explicit owner/TTL checks.

## Out of scope

Distributed cross-machine locking.

## Notes

Approved by user ("Loop through it as well as 3.2, 3.3, 3.4, and 3.5.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-13 21:33 UTC, Gemini (review: warn): AC1-AC3 satisfied: claimPlanWriter(), recoverInterruptedCloseout(), ROADMAP 3.2.0 Shipped, README updated. [reviewer: m32-verify]
