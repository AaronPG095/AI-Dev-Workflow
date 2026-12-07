---
title: Plan - Feature: Bounded Loop Ledger And Max
ticket: local://ADW:ADW-Plan-Bounded-Loop-Ledger-And-Max-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Bounded-Loop-Ledger-And-Max-2026-12
agent: Codex
---
# Bounded Loop Ledger And Max

## Summary

Upgrade `runRoadmapLoop` in `scripts/lib/roadmap-loop.mjs` to support multi-plan `--max <N>` bounded execution, a resumable JSONL ledger (`.git/adw-loop-ledger.jsonl`), recomputing `selectRoadmapLoopQueue` after each confirmed merge, and stopping cleanly on `--max`, `codex-quota`, `phase-done`, `milestone-done`, or repeated failure.

## Context

Slice 2 (`fbce82e`) added single-plan `executeRoadmapPlan`. Slice 3 connects it into a bounded, resumable multi-plan loop.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `runRoadmapLoop` iterates up to `--max` (or until `complete` / `blocked`), recomputes `selectRoadmapLoopQueue` after each merge, and appends per-iteration entries to `.git/adw-loop-ledger.jsonl`.
- [ ] AC2: `runRoadmapLoop` skips/resumes cleanly if a plan is already recorded as `merged` in the ledger and stops cleanly on quota exhaustion or failure without marking failed plans merged.
- [ ] AC3: Unit tests in `scripts/tests/commands.test.mjs` (multi-plan `--max`, resume after interruption, quota/failure stop, and ledger persistence) and `node --test scripts/tests/commands.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Delegate resumable ledger, multi-plan `--max` loop, `README.md`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3)
- [ ] Verify tests and `node scripts/sync.mjs --check --bundle-only .` (AC3)
- [ ] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3)

## Risks

Duplicate PRs or infinite loops if the ledger is not checked or `selectRoadmapLoopQueue` returns the same plan. Mitigated by recording `merged` entries in `.git/adw-loop-ledger.jsonl` and breaking if `nextPlan.plan` was already attempted in the same run.

## Out of scope

Cross-repo fleet loops.

## Notes

Aaron's approval: "Go."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
