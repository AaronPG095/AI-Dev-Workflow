---
title: Plan - Feature: Milestone 5.3 Context Wiring and Contract Suite
ticket: local://ADW:ADW-Plan-Milestone-5-3-Context-Wiring-and-Contract-Suite-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-5-3-Context-Wiring-and-Contract-Suite-2026-12
agent: Codex
branch: feat/m5-3-context-wiring
worktree: AI-Dev-Workflow
startedAt: 2026-12-18
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 84449e32-9b8d-449d-a13b-3a3a9054bdf8
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: cdf577f6e97420960e498f01beebdef51161a4c496dfde28511b472238b243a5
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/160
---
# Milestone 5.3 Context Wiring and Contract Suite

## Summary

Complete the remaining three Milestone 5.3.0 items: (1) emit `adw-context/v1` (`buildExecutionContext`) on `start`, `resume`, and `route`; (2) wire capability discovery (`discoverSiblingTools`) and fail-closed `privacy: "local"` enforcement (`assertLocalPrivacy`) with graceful degradation when ContextPlane or Local LLM Router is unavailable; (3) add a shared consumer-driven contract fixture suite (`docs/contracts/adw-context-v1.fixtures.json` + tests) and HEAD-change restart detection in `adw refresh` / `doctor`.

## Context

- `scripts/lib/execution-context.mjs` already provides `buildExecutionContext`, `validateExecutionContext`, `assertLocalPrivacy`, and `discoverSiblingTools`.
- `scripts/lib/commands/plan-ops.mjs` implements `route()` (line 53), `start()` (line 1346), and `resume()` (line 1451).
- `scripts/lib/commands/workspace-ops.mjs` implements `refresh()` (line 808) and `doctor()` (line 1067).

## Open questions

None

## Acceptance criteria

- [x] AC1: `route`, `start`, and `resume` emit/include valid `adw-context/v1` metadata (`buildExecutionContext`) in JSON/structured output and preserve existing CLI behavior. verified: execution-context.test.mjs 4/4 + commands.test.mjs 83/83 pass
- [x] AC2: Capability discovery for ContextPlane and Local LLM Router degrades gracefully when missing, and `assertLocalPrivacy` enforces fail-closed `privacy: "local"` (zero cloud fallback). verified: execution-context.test.mjs 4/4 + commands.test.mjs 83/83 pass
- [x] AC3: Shared consumer-driven contract fixture file (`docs/contracts/adw-context-v1.fixtures.json`) is validated by tests, and `adw refresh` / `doctor` detect sibling HEAD changes (against a recorded baseline) that require an MCP restart. verified: execution-context.test.mjs 4/4 + commands.test.mjs 83/83 pass
- [x] AC4: `node --check scripts/ticket.mjs` and `node --test scripts/tests/execution-context.test.mjs scripts/tests/commands.test.mjs` pass. verified: execution-context.test.mjs 4/4 + commands.test.mjs 83/83 pass

## Steps

- [x] Emit `adw-context/v1` on `route`, `start`, and `resume` in `scripts/lib/commands/plan-ops.mjs` (AC1) verified: execution-context.test.mjs 4/4 + commands.test.mjs 83/83 pass
- [x] Wire capability discovery + fail-closed `privacy: "local"` enforcement in `execution-context.mjs` / `plan-ops.mjs` (AC2) verified: execution-context.test.mjs 4/4 + commands.test.mjs 83/83 pass
- [x] Add `docs/contracts/adw-context-v1.fixtures.json` and HEAD-change restart detection in `workspace-ops.mjs` (`refresh` / `doctor`) (AC3) verified: execution-context.test.mjs 4/4 + commands.test.mjs 83/83 pass
- [x] Add unit tests in `scripts/tests/execution-context.test.mjs` and run full verification (AC4) verified: execution-context.test.mjs 4/4 + commands.test.mjs 83/83 pass

## Risks

- Changing `route`, `start`, `resume`, or `refresh` text output could break existing CLI tests; mitigated by keeping existing human-readable text intact and attaching `executionContext` / `capabilities` / `restartNeeded` cleanly to JSON/structured payloads or additive lines.

## Out of scope

- Modifying `Context-Gatekeeper-MCP` or `Local-LLM-Router-Proxy` (currently on active feature branches) or running 5.4.0–5.8.0.

## Notes

Approved by Aaron: Option A ("Finish 5.3.0 in AI-Dev-Workflow first... using codex").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-18 11:24 UTC, Gemini (review: pass): plan-ops.mjs privacy normalization, execution-context capabilities, refresh/doctor HEAD detection, and contract fixtures pass all ACs. [reviewer: 84449e32-9b8d-449d-a13b-3a3a9054bdf8]
