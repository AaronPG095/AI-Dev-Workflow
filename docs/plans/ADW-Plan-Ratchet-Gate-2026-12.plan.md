---
title: Plan - Feature: Ratchet Gate
ticket: local://ADW:ADW-Plan-Ratchet-Gate-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Ratchet-Gate-2026-12
agent: Codex
branch: feat/ratchet-gate
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-ratchet
baseBranch: main
reviewFingerprint: c9fe84765b1696405f6ad9efe23156641128a524e831af1a3e30f28604af43c7
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/106
---
# Ratchet Gate

## Summary

Add a deterministic **Ratchet Gate** (`captureRatchetBaseline`, `evaluateRatchetGate`) in `scripts/lib/roadmap-loop.mjs` and wire it into `executeRoadmapPlan` (between `check` and `pr`/`merge`, or via `--ratchet` / default in `runRoadmapLoop`) so any iteration that regresses passing test count or bundle sync is rejected before merge and recorded as `ratchet-rejected` in `.git/adw-loop-ledger.jsonl`.

## Context

`1.4.0` Phase 2. `roadmap-loop.mjs` currently runs `start -> run -> review -> check -> pr -> merge` without comparing post-run test count / bundle sync against a pre-run baseline.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/roadmap-loop.mjs` exports `captureRatchetBaseline(root, opts)` and `evaluateRatchetGate(baseline, candidate)` checking passing test count (`candidate.passCount >= baseline.passCount`) and bundle sync (`candidate.bundleOk !== false`). verified: captureRatchetBaseline and evaluateRatchetGate exported and tested
- [x] AC2: `executeRoadmapPlan` runs the ratchet gate before `pr`/`merge` when `opts.ratchet !== false` (or `opts.captureBaseline` is provided), rejecting regressions with `{ ok: false, stage: 'ratchet', ... }` and recording `ratchet-rejected` in `.git/adw-loop-ledger.jsonl`. verified: executeRoadmapPlan runs ratchet before pr/merge and records ratchet-rejected in ledger
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` and `node --test scripts/tests/commands.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass. verified: 38/38 commands tests and sync.mjs --check --bundle-only . pass

## Steps

- [x] Delegate `captureRatchetBaseline`, `evaluateRatchetGate`, `executeRoadmapPlan` wiring, `README.md`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3) verified: completed; 38/38 commands tests and sync check passed
- [x] Verify tests and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed; 38/38 commands tests and sync check passed
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3) verified: completed; 38/38 commands tests and sync check passed

## Risks

Running full test suite twice per loop iteration slowing down execution. Mitigated by allowing `baseline` to be captured once at loop start (`runRoadmapLoop`) and reused across iterations, with injectable `measureRatchet` for fast tests.

## Out of scope

Auto-reverting external GitHub PRs already opened.

## Notes

Aaron's approval: "adw loop codex To end of 1.4"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-07 15:15 UTC, Codex (review: pass): Ratchet Gate, ledger rejection, 38/38 commands tests, and sync check passed [reviewer: codex-sol-ratchet]
