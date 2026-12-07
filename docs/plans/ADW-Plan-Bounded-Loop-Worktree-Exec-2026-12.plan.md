---
title: Plan - Feature: Bounded Loop Worktree Exec
ticket: local://ADW:ADW-Plan-Bounded-Loop-Worktree-Exec-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Bounded-Loop-Worktree-Exec-2026-12
agent: Codex
---
# Bounded Loop Worktree Exec

## Summary

Add `executeRoadmapPlan(root, planItem, opts)` in `scripts/lib/roadmap-loop.mjs` and wire `adw roadmap loop --run` (single-plan execution in Slice 2) to run one approved plan in an isolated worktree through `start` -> `run` -> independent `review` -> `check` -> `merge` (and clean up the worktree).

## Context

Slice 1 (`3980ffe`) extracted `selectRoadmapLoopQueue` into `scripts/lib/roadmap-loop.mjs`. Slice 2 adds single-plan isolated worktree execution.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `executeRoadmapPlan` in `scripts/lib/roadmap-loop.mjs` creates/uses an isolated git worktree, runs `start` -> `run` -> `review` -> `check` -> `merge` (or stops on failure without marking done), and cleans up the worktree.
- [ ] AC2: `adw roadmap loop --run` executes the next ready plan from `selectRoadmapLoopQueue` (with `--dry-run` still read-only).
- [ ] AC3: Unit tests in `scripts/tests/commands.test.mjs` (using isolated temp git repos + mock runner) and `node --test scripts/tests/commands.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Delegate `executeRoadmapPlan`, `roadmap loop --run` wiring, `README.md`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3)
- [ ] Verify tests and `node scripts/sync.mjs --check --bundle-only .` (AC3)
- [ ] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3)

## Risks

Leaving orphaned worktrees or dirty branches if `run` or `check` fails. Mitigated by always cleaning up the temporary worktree in a `finally` block (preserving branch only on failure for debugging).

## Out of scope

Multi-plan resumable ledger and `--max` loop iteration (Slice 3).

## Notes

Aaron's approval: "Go."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
