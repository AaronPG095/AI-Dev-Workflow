---
title: Plan - Feature: Milestone 6.0 Phase 2 Wire Runtime Modules
ticket: local://ADW:ADW-Plan-Milestone-6-0-Phase-2-Wire-Runtime-Modules-2026-12
status: planned
priority: high
state: flow
due: 
appetite: S
version: 6.0.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-6-0-Phase-2-Wire-Runtime-Modules-2026-12
agent: Codex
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

- [ ] AC1: `stats --ledger [--ledger-path <path>] [--plan <planId>] [--json]` imports and calls `readEvents` + `summarizeCrossSystemEvents` from `scripts/lib/event-ledger.mjs`.
- [ ] AC2: `eval --pilot <file> [--strict] [--json]` and `eval --policy <file> [--strict] [--json]` import and call `evaluateMatchedPilot` (`pilot-eval.mjs`) and `evaluatePolicyCandidate` (`adaptive-policy.mjs`).
- [ ] AC3: `route --task <task> [--context-query <text>] [--router-prompt <text>] [--max-tokens <n>] [--json]` imports and calls `buildBoundedContextRequest` (`context-plane-adapter.mjs`) and `buildRouterRequest` (`inference-adapter.mjs`), preserving existing default `route --task --json` output when neither flag is passed.
- [ ] AC4: `README.md` documents the new CLI flags and integration tests in `scripts/tests/commands.test.mjs` pass along with `doctor`, `eval --strict`, and `roadmap lint --strict`.

## Steps

- [ ] Wire `event-ledger.mjs` into `stats --ledger` and add `--ledger` to `BOOLEAN_FLAGS` (AC1)
- [ ] Wire `pilot-eval.mjs` and `adaptive-policy.mjs` into `eval --pilot` and `eval --policy` (AC2)
- [ ] Wire `context-plane-adapter.mjs` and `inference-adapter.mjs` into `route --context-query` and `route --router-prompt` (AC3)
- [ ] Document new flags in `README.md` and add CLI integration tests (AC4)

## Risks

- Adding `--prompt` or `--query` could collide with existing `review --prompt` boolean flag; mitigated by using `--context-query` and `--router-prompt`.
- Changing default `route --task --json` output could break existing tests; mitigated by attaching `contextRequest`/`routerRequest` only when explicitly requested.

## Out of scope

- Archiving PR #174 plan, updating `ticket.config.json`/`CHANGELOG.md`, and optimizing slow tests (Phase 3).

## Notes

- Approval: Aaron replied `"Seed all into roadmap. /adw-loop with codex"`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
