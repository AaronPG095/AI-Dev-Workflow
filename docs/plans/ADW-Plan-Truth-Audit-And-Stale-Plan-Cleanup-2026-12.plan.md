---
title: Plan - Chore: Truth Audit And Stale Plan Cleanup
ticket: local://ADW:ADW-Plan-Truth-Audit-And-Stale-Plan-Cleanup-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 2.1.0
impact: patch
dependsOn: 
devTicketKey: ADW:ADW-Plan-Truth-Audit-And-Stale-Plan-Cleanup-2026-12
agent: Gemini
branch: feat/truth-audit-stale-plans
worktree: AI-Dev-Workflow
startedAt: 2026-12-09
---
# Truth Audit And Stale Plan Cleanup

## Summary

Archive the 7 already-merged plans in `docs/plans/` so `adw takeover` shows only active work (0 stale plans).

## Context

- `adw takeover` currently lists 7 already-merged plans in `docs/plans/` as active.

## Open questions

None

## Acceptance criteria

- [x] AC1: All 7 already-merged plans in `docs/plans/` are archived into `docs/plans/archive/`. verified: Archived 22 merged plans; takeover shows 0 stale plans; 152/152 tests pass
- [x] AC2: `node scripts/ticket.mjs takeover` shows only the current active plan (0 stale plans). verified: Archived 22 merged plans; takeover shows 0 stale plans; 152/152 tests pass
- [x] AC3: `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass. verified: Archived 22 merged plans; takeover shows 0 stale plans; 152/152 tests pass

## Steps

- [x] Step 1: Archive merged plans into `docs/plans/archive/` (satisfies AC1, AC2). verified: 152/152 tests and bundle check pass
- [x] Step 2: Run full test suite and bundle check (satisfies AC3). verified: 152/152 tests and bundle check pass

## Risks

- None; archiving completed plans.

## Out of scope

- Modifying code or roadmap phases beyond Phase 1.
