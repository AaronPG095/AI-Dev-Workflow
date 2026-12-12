---
title: Plan - Feature: Executable Acceptance Criteria
ticket: local://ADW:ADW-Plan-Executable-Acceptance-Criteria-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Executable-Acceptance-Criteria-2026-12
agent: Gemini
branch: feat/executable-ac
worktree: AI-Dev-Workflow
startedAt: 2026-12-12
---
# Executable Acceptance Criteria

## Summary

Bind plan acceptance criteria to executable `tick --verify-cmd "<cmd>"` checks so `node scripts/ticket.mjs tick` runs the verification command before ticking, records the exit/pass evidence, and aborts if the command fails.

## Context

`scripts/lib/commands/plan-ops.mjs` handles `tick`. We will add `--verify-cmd <cmd>` support to `tick`, update `README.md`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `node scripts/ticket.mjs tick [<plan>] <index> --verify-cmd "<cmd>"` executes `<cmd>`, aborts without ticking if `<cmd>` exits non-zero, and ticks with `verified:` evidence if `<cmd>` exits 0. verified: tick --verify-cmd test passed
- [x] AC2: `README.md` documents `tick --verify-cmd`. verified: tick --verify-cmd test passed
- [x] AC3: `node --test scripts/tests/*.test.mjs` passes with CLI tests for `tick --verify-cmd` (both pass and fail cases). verified: tick --verify-cmd test passed

## Steps

- [x] Add `--verify-cmd` execution and fail-closed guard to `tick` in `scripts/lib/commands/plan-ops.mjs` (AC1) verified: tick --verify-cmd test passed
- [x] Document `tick --verify-cmd` in `README.md` (AC2) verified: tick --verify-cmd test passed
- [x] Add unit tests for `tick --verify-cmd` in `scripts/tests/commands.test.mjs` (AC3) verified: tick --verify-cmd test passed

## Risks

Shell command injection or slow commands; mitigate by running `--verify-cmd` only when explicitly passed by the caller and failing closed on non-zero exit.

## Out of scope

Automatic inference of verification commands from prose.

## Notes

Approved by user in roadmap loop ("Now please loop through all remaining tasks in 2.2 and 3 using Codex").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
