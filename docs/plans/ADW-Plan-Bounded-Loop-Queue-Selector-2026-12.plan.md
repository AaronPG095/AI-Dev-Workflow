---
title: Plan - Feature: Bounded Loop Queue Selector
ticket: local://ADW:ADW-Plan-Bounded-Loop-Queue-Selector-2026-12
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Bounded-Loop-Queue-Selector-2026-12
agent: Codex
branch: feat/bounded-loop-queue-selector
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a24f50-575e-7183-bf29-3d20272c04ff
baseBranch: main
reviewFingerprint: 78259a60673e6edb53899e06401c50461756f5645fe35b64e0f68fe182affb29
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/100
---
# Bounded Loop Queue Selector

## Summary

Extract the roadmap loop queue selector into `scripts/lib/roadmap-loop.mjs` (shared by `roadmap loop --dry-run` and future live execution), distinguishing `ready`, `blocked`, and `phase-complete` states, and register it in `scripts/workflow-manifest.json`.

## Context

`1.3.0` Phase 2 Slice 1. `roadmap loop --dry-run` currently lives inline inside `scripts/ticket.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/roadmap-loop.mjs` exports `selectRoadmapLoopQueue(root, opts)` returning `{ state: 'ready' | 'blocked' | 'complete', milestone, phase, nextPlan, ready, blocked, stopCondition }`. verified: selectRoadmapLoopQueue exported and tested for ready, blocked, complete
- [x] AC2: `scripts/ticket.mjs` `roadmap loop --dry-run` delegates to `selectRoadmapLoopQueue` with zero behavior regression, and `scripts/workflow-manifest.json` + `I1` (`12` ESM modules) are updated. verified: roadmap loop delegates to selectRoadmapLoopQueue; manifest and I1 updated to 12
- [x] AC3: `node --test scripts/tests/commands.test.mjs scripts/tests/distribution-sync.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass. verified: 41/41 tests and sync.mjs --check --bundle-only . pass

## Steps

- [x] Delegate `scripts/lib/roadmap-loop.mjs`, `ticket.mjs` wiring, `workflow-manifest.json`, and tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3) verified: completed; 41/41 tests and sync check passed
- [x] Verify tests and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed; 41/41 tests and sync check passed
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3) verified: completed; 41/41 tests and sync check passed

## Risks

`I1` module count in `distribution-sync.test.mjs` failing if not updated for `roadmap-loop.mjs`. Mitigated by updating `I1` to `12` and running `distribution-sync.test.mjs`.

## Out of scope

Live worktree execution (Slice 2) and resumable ledger (Slice 3).

## Notes

Aaron's approval: "Go."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-07 07:04 UTC, Codex (review: pass): Wrapped selectRoadmapLoopQueue in fail() so missing milestone/phase exits cleanly; 41/41 tests and sync check pass [reviewer: 01a24f50-575e-7183-bf29-3d20272c04ff]
