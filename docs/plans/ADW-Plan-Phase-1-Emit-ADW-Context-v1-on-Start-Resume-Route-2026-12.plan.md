---
title: Plan - Feature: Phase 1 Emit ADW Context v1 on Start Resume Route
ticket: local://ADW:ADW-Plan-Phase-1-Emit-ADW-Context-v1-on-Start-Resume-Route-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.3.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Phase-1-Emit-ADW-Context-v1-on-Start-Resume-Route-2026-12
agent: Gemini
branch: feat/phase1-emit-adw-context-v1
worktree: AI-Dev-Workflow
startedAt: 2026-12-21
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 55feaaec-641e-4f79-9355-b80aeafc7f69
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 2ce4cc52c75fd48bb00bc1a85ccc06dc96476dec2befae9246b5183d52f10b3b
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/170
---
# Phase 1 Emit ADW Context v1 on Start Resume Route

## Summary

Wire the existing `buildExecutionContext()` helper (`scripts/lib/execution-context.mjs`) into `start`, `resume`, and `route` in `scripts/lib/commands/plan-ops.mjs` so every session transition and routing decision emits a validated `adw-context/v1` execution context (compact line in human output, full `executionContext` object in `--json`).

## Context

- `scripts/lib/execution-context.mjs` already exports `EXECUTION_CONTEXT_SCHEMA`, `buildExecutionContext`, `validateExecutionContext`, `assertLocalPrivacy`, and `discoverSiblingTools`.
- `docs/architecture/ADW-Contract-Execution-Context.md` documents the `adw-context/v1` schema (`schema_version`, `session_id`, `plan_id`, `phase`, `revision`, `privacy`, `budget`).
- `scripts/lib/commands/plan-ops.mjs:53-135` (`route`), `:1346-1383` (`start`), and `:1451-1522` (`resume`) do not yet emit `adw-context/v1`.

## Open questions

None

## Acceptance criteria

- [x] AC1: WHEN `node scripts/ticket.mjs start` runs THE SYSTEM SHALL build a valid `adw-context/v1` execution context (`phase: "implement"`, active `plan_id`, short Git `revision`) and emit it in output (compact summary line by default, full `executionContext` JSON when `--json` is passed). verified(test): start --json and text output emit valid adw-context/v1
- [x] AC2: WHEN `node scripts/ticket.mjs resume` runs THE SYSTEM SHALL build a valid `adw-context/v1` execution context (`phase: "implement"`, active `plan_id`, short Git `revision`) and emit it in output (compact `Context:` line by default, full `executionContext` JSON when `--json` is passed). verified(test): resume --json and text output emit valid adw-context/v1
- [x] AC3: WHEN `node scripts/ticket.mjs route` runs with `--task ... --json` or `--role ... --json` THE SYSTEM SHALL attach a valid `adw-context/v1` `executionContext` object (mapping role `planner`→`plan`, `builder`/`fixer`→`implement`, `reviewer`→`review`, task default→`idle`) while keeping `route --client codex --text` single-line output unchanged. verified(test): route --task/--role --json emit adw-context/v1; --text unchanged
- [x] AC4: WHEN `node --test scripts/tests/execution-context.test.mjs` and `node --test scripts/tests/*.test.mjs` run THE SYSTEM SHALL pass with zero regressions and new integration tests validating `adw-context/v1` emission on `start`, `resume`, and `route`. verified(test): 100/100 targeted tests pass, eval --strict 24/24 pass

## Steps

- [x] Wire `buildExecutionContext()` into `route`, `start`, and `resume` in `scripts/lib/commands/plan-ops.mjs` (AC1, AC2, AC3) verified(test): execution-context.test.mjs + commands.test.mjs 100/100 pass, eval --strict 24/24 pass
- [x] Add CLI integration tests in `scripts/tests/execution-context.test.mjs` for `start --json`, `resume --json`, `route --task --json`, and `route --role --json`/`--text` (AC4) verified(test): execution-context.test.mjs + commands.test.mjs 100/100 pass, eval --strict 24/24 pass
- [x] Run `node --test scripts/tests/execution-context.test.mjs`, `node --test scripts/tests/*.test.mjs`, `node scripts/ticket.mjs eval --strict`, and `node scripts/ticket.mjs roadmap lint --strict` (AC4) verified(test): execution-context.test.mjs + commands.test.mjs 100/100 pass, eval --strict 24/24 pass

## Risks

- Adding `executionContext` to `route --json` could trip any existing test asserting exact JSON equality; running the full test suite immediately verifies compatibility.
- Preserving existing stdout lines in `start`, `resume`, and `route --text` ensures zero breakage for human scripts and existing regex assertions.

## Out of scope

- ContextPlane/Router capability discovery with fail-closed local privacy (Phase 1 Item 2).
- Shared consumer contract fixtures and sibling path detection (Phase 1 Item 3).
- Any edits to sibling repositories (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`).

## Notes

> Approved by Aaron: "Execute all work remaining in Phase 1 and Phase 2 of the active milestone." / "All as recommended."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-21 10:14 UTC, Gemini (review: pass): AC1-AC4 satisfied: buildExecutionContext wired into start/resume/route, --text preserved, 100/100 targeted tests and 24/24 eval --strict pass. [reviewer: 55feaaec-641e-4f79-9355-b80aeafc7f69]
- 2026-12-21 10:18 UTC, Gemini (review: pass): Re-confirmed after d7cce31 fix: activePlanIdSafe uses non-destructive allPlans(repoRoot); route --task exits 0 in multi-plan repos; 100/100 targeted tests pass. [reviewer: 55feaaec-641e-4f79-9355-b80aeafc7f69]
