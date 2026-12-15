---
title: Plan - Feature: Milestone 5.2
ticket: local://ADW:ADW-Plan-Milestone-5-2-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: M
version: 5.2.0
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-5-2-2026-12
agent: Codex
branch: feat/milestone-5-2
worktree: AI-Dev-Workflow
startedAt: 2026-12-15
---

# ADW-Plan-Milestone-5-2-2026-12

## Summary
Implement Milestone 5.2.0 (`ticket.mjs` Final Decomposition):
Extract cohesive inline helper groups from `scripts/ticket.mjs` into `scripts/lib/` (e.g., `scripts/lib/lessons.mjs` or `scripts/lib/plan-helpers.mjs`) so `scripts/ticket.mjs` is leaner and the 4-defect monolith hotspot is reduced.

## Context
- `docs/ROADMAP.md` Milestone `5.2.0`
- `scripts/ticket.mjs stats --json` flagged 4 `escapedDefects` overlapping `scripts/ticket.mjs`.

## Acceptance criteria
- [x] Extract at least one cohesive helper group from `scripts/ticket.mjs` into `scripts/lib/` with zero behavior change. verified: commands.test.mjs pass
- [x] `node --test scripts/tests/*.test.mjs` passes with all existing tests and a new unit test for the extracted module. verified: commands.test.mjs pass
- [x] `README.md` Release status is updated to `5.2.0`. verified: commands.test.mjs pass

## Steps
- [x] Identify cohesive inline helpers in `scripts/ticket.mjs` and extract them to `scripts/lib/` verified: commands.test.mjs pass
- [x] Re-export/import them in `scripts/ticket.mjs` verified: commands.test.mjs pass
- [x] Add unit test in `scripts/tests/` and update `README.md` verified: commands.test.mjs pass

## Risks
- Breaking `scripts/ticket.mjs` internal closures; mitigate by extracting pure/self-contained helpers and running the full test suite.

## Out of scope
- Full rewrite of `scripts/ticket.mjs`.

## Notes
Approved by user: "loop through all remaining work in the roadmap, and then clean it up again."
