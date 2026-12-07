---
title: Plan - Feature: Bounded Loop Worktree Exec
ticket: local://ADW:ADW-Plan-Bounded-Loop-Worktree-Exec-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Bounded-Loop-Worktree-Exec-2026-12
agent: Codex
branch: feat/bounded-loop-worktree-exec
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-loop-exec
baseBranch: main
reviewFingerprint: 025e24385c57cb39be82ad23bc93da0192cefeb9b6e86ad50e99cb47d44b2c76
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/101
---
# Bounded Loop Worktree Exec

## Summary

Add `executeRoadmapPlan(root, planItem, opts)` in `scripts/lib/roadmap-loop.mjs` and wire `adw roadmap loop --run` (single-plan execution in Slice 2) to run one approved plan in an isolated worktree through `start` -> `run` -> independent `review` -> `check` -> `merge` (and clean up the worktree).

## Context

Slice 1 (`3980ffe`) extracted `selectRoadmapLoopQueue` into `scripts/lib/roadmap-loop.mjs`. Slice 2 adds single-plan isolated worktree execution.

## Open questions

None

## Acceptance criteria

- [x] AC1: `executeRoadmapPlan` in `scripts/lib/roadmap-loop.mjs` creates/uses an isolated git worktree, runs `start` -> `run` -> `review` -> `check` -> `merge` (or stops on failure without marking done), and cleans up the worktree. verified: executeRoadmapPlan runs start->run->review->check->pr->merge in isolated worktree and cleans up
- [x] AC2: `adw roadmap loop --run` executes the next ready plan from `selectRoadmapLoopQueue` (with `--dry-run` still read-only). verified: adw roadmap loop --run wired with --dry-run remaining read-only
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` (using isolated temp git repos + mock runner) and `node --test scripts/tests/commands.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass. verified: executeRoadmapPlan tests (3/3), commands.test.mjs (28/28), and sync check pass

## Steps

- [x] Delegate `executeRoadmapPlan`, `roadmap loop --run` wiring, `README.md`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3) verified: completed; 28/28 commands tests, sync check, and pr-before-merge fix verified
- [x] Verify tests and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed; 28/28 commands tests, sync check, and pr-before-merge fix verified
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3) verified: completed; 28/28 commands tests, sync check, and pr-before-merge fix verified

## Risks

Leaving orphaned worktrees or dirty branches if `run` or `check` fails. Mitigated by always cleaning up the temporary worktree in a `finally` block (preserving branch only on failure for debugging).

## Out of scope

Multi-plan resumable ledger and `--max` loop iteration (Slice 3).

## Notes

Aaron's approval: "Go."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-07 07:22 UTC, Codex (review: pass): Added pr stage before merge per Sol review; executeRoadmapPlan tests, 28/28 commands tests, and sync check pass [reviewer: codex-sol-loop-exec]
- 2026-12-07 07:22 UTC, Codex (review: pass): executeRoadmapPlan tests (3/3) pass with pr stage before merge [reviewer: codex-sol-loop-exec]
