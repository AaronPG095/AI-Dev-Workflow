---
title: Plan - Feature: Milestone 6.0 Phase 2 Wire Runtime Modules
ticket: local://ADW:ADW-Plan-Milestone-6-0-Phase-2-Wire-Runtime-Modules-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: S
version: 6.0.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-6-0-Phase-2-Wire-Runtime-Modules-2026-12
agent: Codex
branch: feat/m6-0-phase2-wire-runtime-modules
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: ab1d3e35-ee97-4ed6-b499-605974188619
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: a5bee28da11b5de7a13aa1e89bddc7c6fdd9062a2d6b322871a6f1d88140619b
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/181
---
# Milestone 6.0 Phase 2 Wire Runtime Modules

## Summary

Wire all five `5.4.0`–`5.8.0` library modules (`event-ledger.mjs`, `pilot-eval.mjs`, `adaptive-policy.mjs`, `context-plane-adapter.mjs`, `inference-adapter.mjs`) into existing live ADW CLI commands (`stats`, `eval`, `route`) with backward-compatible flags, README docs, and end-to-end CLI integration tests.

## Context

- `repo-health` flagged all five modules as unwired (`0` runtime imports outside unit tests).
- Wiring them into existing commands avoids adding new top-level commands while preserving `command-registry.mjs` and `eval --tasks` counts.

## Open questions

None

## Acceptance criteria

- [x] AC1: `stats --ledger [--ledger-path <path>] [--plan <planId>] [--json]` imports and calls `readEvents` + `summarizeCrossSystemEvents` from `scripts/lib/event-ledger.mjs`. verified: stats --ledger wired to event-ledger.mjs; verified via Phase 2 runtime wiring CLI test
- [x] AC2: `eval --pilot <file> [--strict] [--json]` and `eval --policy <file> [--strict] [--json]` import and call `evaluateMatchedPilot` (`pilot-eval.mjs`) and `evaluatePolicyCandidate` (`adaptive-policy.mjs`). verified: eval --pilot/--policy wired to pilot-eval.mjs and adaptive-policy.mjs; verified via Phase 2 runtime wiring CLI test
- [x] AC3: `route --task <task> [--context-query <text>] [--router-prompt <text>] [--max-tokens <n>] [--json]` imports and calls `buildBoundedContextRequest` (`context-plane-adapter.mjs`) and `buildRouterRequest` (`inference-adapter.mjs`), preserving existing default `route --task --json` output when neither flag is passed. verified: route --context-query/--router-prompt wired to context-plane-adapter.mjs and inference-adapter.mjs; existing route test still passes
- [x] AC4: `README.md` documents the new CLI flags and integration tests in `scripts/tests/commands.test.mjs` pass along with `doctor`, `eval --strict`, and `roadmap lint --strict`. verified: README.md updated; 20/20 unit, 2/2 CLI, doctor 4/4, eval --strict 24/24, roadmap lint --strict passed

## Steps

- [x] Wire `event-ledger.mjs` into `stats --ledger` and add `--ledger` to `BOOLEAN_FLAGS` (AC1) verified: Phase 2 wired and verified
- [x] Wire `pilot-eval.mjs` and `adaptive-policy.mjs` into `eval --pilot` and `eval --policy` (AC2) verified: Phase 2 wired and verified
- [x] Wire `context-plane-adapter.mjs` and `inference-adapter.mjs` into `route --context-query` and `route --router-prompt` (AC3) verified: Phase 2 wired and verified
- [x] Document new flags in `README.md` and add CLI integration tests (AC4) verified: Phase 2 wired and verified

## Risks

- Adding `--prompt` or `--query` could collide with existing `review --prompt` boolean flag; mitigated by using `--context-query` and `--router-prompt`.
- Changing default `route --task --json` output could break existing tests; mitigated by attaching `contextRequest`/`routerRequest` only when explicitly requested.

## Out of scope

- Archiving PR #174 plan, updating `ticket.config.json`/`CHANGELOG.md`, and optimizing slow tests (Phase 3).

## Notes

- Approval: Aaron replied `"Seed all into roadmap. /adw-loop with codex"`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 12:40 UTC, Gemini (review: warn): AC1-AC4 met; duplicate ROADMAP line removed and --pilot/--policy JSON/flag validation hardened [reviewer: ab1d3e35-ee97-4ed6-b499-605974188619]
