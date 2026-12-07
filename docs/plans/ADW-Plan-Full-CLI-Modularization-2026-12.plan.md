---
title: Plan - Feature: Full CLI Modularization
ticket: local://ADW:ADW-Plan-Full-CLI-Modularization-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 1.5.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Full-CLI-Modularization-2026-12
agent: Gemini
branch: feat/cli-modularization
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol
baseBranch: main
reviewFingerprint: 80ed13d5ee8f4e95d98187d5dfd9db1aa181ce210b202aa9a6e16e9b511816b1
---
# Full CLI Modularization

## Summary

Extract remaining lifecycle, review/ship, and utility commands from `scripts/ticket.mjs` into `scripts/lib/commands/` modules, reducing `scripts/ticket.mjs` from ~290 KB to `<120 KB` while preserving 100% of CLI behavior and tests.

## Context

- `scripts/ticket.mjs` is currently ~290 KB (7,968 lines), making it expensive to load into context.
- `scripts/lib/commands/` already holds `codex-audit.mjs`, `init.mjs`, `takeover.mjs`, `stats.mjs`, and `release.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/ticket.mjs` is `<120 KB` on disk after extracting command modules into `scripts/lib/commands/`. verified: ticket.mjs <120KB; 146/146 tests pass; bundle up to date
- [x] AC2: All existing `node --test scripts/tests/*.test.mjs` tests pass without regression. verified: ticket.mjs <120KB; 146/146 tests pass; bundle up to date
- [x] AC3: `node scripts/sync.mjs --check --bundle-only .` passes. verified: ticket.mjs <120KB; 146/146 tests pass; bundle up to date

## Steps

- [x] Step 1: Extract command groups into `scripts/lib/commands/` and wire them into `scripts/ticket.mjs` (satisfies AC1). verified: 146/146 tests pass
- [x] Step 2: Run `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (satisfies AC2, AC3). verified: 146/146 tests pass

## Risks

- Missing a shared helper in the context object passed to extracted commands; mitigate by running the full test suite.

## Out of scope

- Changing CLI flags or output formats.

## Progress log

- 2026-12-07 17:11 UTC, Codex (review: pass): Extracted lifecycle commands into scripts/lib/commands/lifecycle.mjs; ticket.mjs <120 KB; 146/146 tests pass. [reviewer: codex-sol]
