---
title: Plan - Feature: Milestone 3.2
ticket: local://ADW:ADW-Plan-Milestone-3-2-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-2-2026-12
agent: Codex
---
# Milestone 3.2

## Summary

Implement Milestone 3.2.0: Phase 7 (one writer per plan key per clone via `claimPlanWriter()` / `releasePlanWriter()`) and Phase 8 (idempotent interrupted closeout recovery via `recoverInterruptedCloseout()`), plus unit tests and `docs/ROADMAP.md` + `README.md` updates.

## Context

`scripts/lib/roadmap-loop.mjs` coordinates worktree execution. We will add `claimPlanWriter()`, `releasePlanWriter()`, and `recoverInterruptedCloseout()` in `scripts/lib/roadmap-loop.mjs`, plus unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `claimPlanWriter()` enforces one writer per plan key per clone while leaving other plans available.
- [ ] AC2: `recoverInterruptedCloseout()` verifies PR/commit state, retries only missing tracker updates, and stops if remote state is unknown.
- [ ] AC3: `docs/ROADMAP.md` marks 3.2.0 Shipped, `README.md` updates to `3.2.0`, and `node --test scripts/tests/commands.test.mjs` passes.

## Steps

- [ ] Add `claimPlanWriter()`, `releasePlanWriter()`, and `recoverInterruptedCloseout()` in `scripts/lib/roadmap-loop.mjs` (AC1, AC2)
- [ ] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3)

## Risks

Stale writer locks could block future runs; mitigate by supporting `releasePlanWriter()` and explicit owner/TTL checks.

## Out of scope

Distributed cross-machine locking.

## Notes

Approved by user ("Loop through it as well as 3.2, 3.3, 3.4, and 3.5.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
