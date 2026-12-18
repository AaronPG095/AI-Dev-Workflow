---
title: Plan - Feature: Milestone 5.3 Execution Context and Toolchain Doctor
ticket: local://ADW:ADW-Plan-Milestone-5-3-Execution-Context-and-Toolchain-Doctor-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-5-3-Execution-Context-and-Toolchain-Doctor-2026-12
agent: Gemini
branch: feat/m5-3-execution-context
worktree: AI-Dev-Workflow
startedAt: 2026-12-17
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: c0ff8fe6-8141-4768-8c85-b0d88422ec05
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 59ff964b169aa6d0bb92bd93ddc3085ccd12d29b5f6664171220f40c9cea9eaa
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/159
---
# Milestone 5.3 Execution Context and Toolchain Doctor

## Summary

Implement Milestone 5.3.0: document the `adw-context/v1` shared execution context contract (`docs/architecture/ADW-Contract-Execution-Context.md`), add `scripts/lib/execution-context.mjs` (context builder, validator, fail-closed local privacy guard, and sibling tool discovery), and wire `discoverSiblingTools()` into `refresh()` in `scripts/lib/commands/workspace-ops.mjs` so `adw refresh` finds `Local-LLM-Router-Proxy` and `Context-Gatekeeper-MCP`.

## Context

- `scripts/lib/commands/workspace-ops.mjs:807-854` hardcodes `local-llm-router` and `context-plane` directory names, missing `Local-LLM-Router-Proxy` and `Context-Gatekeeper-MCP`.
- No shared `adw-context/v1` contract or fail-closed local privacy helper exists yet.

## Open questions

None

## Acceptance criteria

- [x] AC1: `docs/architecture/ADW-Contract-Execution-Context.md` documents `adw-context/v1` schema, capability discovery, graceful degradation, and fail-closed `privacy: "local"` enforcement. verified: execution-context.test.mjs + distribution-sync.test.mjs 21/21 pass, adw refresh finds Local-LLM-Router-Proxy & Context-Gatekeeper-MCP
- [x] AC2: `scripts/lib/execution-context.mjs` exports `EXECUTION_CONTEXT_SCHEMA`, `buildExecutionContext`, `validateExecutionContext`, `assertLocalPrivacy`, and `discoverSiblingTools`. verified: execution-context.test.mjs + distribution-sync.test.mjs 21/21 pass, adw refresh finds Local-LLM-Router-Proxy & Context-Gatekeeper-MCP
- [x] AC3: `refresh()` in `scripts/lib/commands/workspace-ops.mjs` uses `discoverSiblingTools()` and finds `Local-LLM-Router-Proxy` and `Context-Gatekeeper-MCP` (preserving `--pull` and `--json`). verified: execution-context.test.mjs + distribution-sync.test.mjs 21/21 pass, adw refresh finds Local-LLM-Router-Proxy & Context-Gatekeeper-MCP
- [x] AC4: `scripts/tests/execution-context.test.mjs`, `scripts/tests/distribution-sync.test.mjs`, `scripts/tests/commands.test.mjs`, and `node --check scripts/ticket.mjs` all pass. verified: execution-context.test.mjs + distribution-sync.test.mjs 21/21 pass, adw refresh finds Local-LLM-Router-Proxy & Context-Gatekeeper-MCP

## Steps

- [x] Document `adw-context/v1` contract in `docs/architecture/ADW-Contract-Execution-Context.md` (AC1) verified: execution-context.test.mjs + distribution-sync.test.mjs 21/21 pass, adw refresh finds Local-LLM-Router-Proxy & Context-Gatekeeper-MCP
- [x] Implement `scripts/lib/execution-context.mjs` (AC2) verified: execution-context.test.mjs + distribution-sync.test.mjs 21/21 pass, adw refresh finds Local-LLM-Router-Proxy & Context-Gatekeeper-MCP
- [x] Wire `discoverSiblingTools()` into `refresh()` in `scripts/lib/commands/workspace-ops.mjs` (AC3) verified: execution-context.test.mjs + distribution-sync.test.mjs 21/21 pass, adw refresh finds Local-LLM-Router-Proxy & Context-Gatekeeper-MCP
- [x] Add `scripts/tests/execution-context.test.mjs`, update `distribution-sync.test.mjs` if needed, and verify (AC4) verified: execution-context.test.mjs + distribution-sync.test.mjs 21/21 pass, adw refresh finds Local-LLM-Router-Proxy & Context-Gatekeeper-MCP

## Risks

- Adding a new `scripts/lib/*.mjs` module may require updating the expected module count in `scripts/tests/distribution-sync.test.mjs`; mitigated by running `distribution-sync.test.mjs`.

## Out of scope

- Implementing 5.4.0–5.8.0 features or modifying sibling repos.

## Notes

Approved by Aaron: "Loop through 5.3."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-17 07:41 UTC, Gemini (review: pass): adw-context/v1 contract, execution-context.mjs helpers, refresh() integration, and tests are clean and passing. [reviewer: c0ff8fe6-8141-4768-8c85-b0d88422ec05]
- 2026-12-17 07:42 UTC, Gemini (review: pass): adw-context/v1 contract, execution-context.mjs helpers, refresh() integration, and tests are clean and passing. [reviewer: c0ff8fe6-8141-4768-8c85-b0d88422ec05]
- 2026-12-18 09:32 UTC, Gemini (review: pass): Merged main after PR #158; roadmap synced cleanly. [reviewer: c0ff8fe6-8141-4768-8c85-b0d88422ec05]
