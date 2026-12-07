---
title: Plan - Feature: Fleet-Wide Loop
ticket: local://ADW:ADW-Plan-Fleet-Wide-Loop-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 1.5.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Fleet-Wide-Loop-2026-12
agent: Gemini
branch: feat/fleet-loop
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol
baseBranch: main
reviewFingerprint: 975954533768f0dc35fa639d819e662bdcb0b2d67282b725c1b615bf02cc6b35
---
# Fleet-Wide Loop

## Summary

Add `runFleetRoadmapLoop` in `scripts/lib/roadmap-loop.mjs` and wire `--fleet` into `adw loop` in `scripts/ticket.mjs` so `adw loop --fleet` iterates across `knownRepos` with per-repo quota budgets.

## Context

- `scripts/lib/roadmap-loop.mjs` currently runs `runRoadmapLoop` for a single repository.
- `scripts/ticket.mjs` has `getKnownRepoDirs()` returning configured `knownRepos`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `runFleetRoadmapLoop` in `scripts/lib/roadmap-loop.mjs` iterates across `repoDirs` with a per-repo `maxPerRepo` quota budget and aggregates per-repo results. verified: runFleetRoadmapLoop verified
- [x] AC2: `adw loop --fleet [--max <n>] [--run]` in `scripts/ticket.mjs` invokes `runFleetRoadmapLoop` across `getKnownRepoDirs()`. verified: runFleetRoadmapLoop verified
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` verify `runFleetRoadmapLoop` per-repo quota enforcement and aggregation. verified: runFleetRoadmapLoop verified

## Steps

- [x] Step 1: Implement `runFleetRoadmapLoop` in `scripts/lib/roadmap-loop.mjs` (satisfies AC1). verified: 42/42 commands.test.mjs pass
- [x] Step 2: Wire `--fleet` into `loop` in `scripts/ticket.mjs` (satisfies AC2). verified: 42/42 commands.test.mjs pass
- [x] Step 3: Add unit tests in `scripts/tests/commands.test.mjs` and run `node --test scripts/tests/commands.test.mjs` (satisfies AC3). verified: 42/42 commands.test.mjs pass

## Risks

- None; additive `--fleet` flag on `loop` with isolated per-repo budgets.

## Out of scope

- Parallel cross-repo execution.

## Progress log

- 2026-12-07 17:13 UTC, Codex (review: pass): Added runFleetRoadmapLoop across knownRepos with per-repo quota budgets; 42/42 tests pass. [reviewer: codex-sol]
