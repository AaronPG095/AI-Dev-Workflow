---
title: Plan - Feature: Milestone 5.3 Execution Context and Toolchain Doctor
ticket: local://ADW:ADW-Plan-Milestone-5-3-Execution-Context-and-Toolchain-Doctor-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-5-3-Execution-Context-and-Toolchain-Doctor-2026-12
agent: Gemini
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

- [ ] AC1: `docs/architecture/ADW-Contract-Execution-Context.md` documents `adw-context/v1` schema, capability discovery, graceful degradation, and fail-closed `privacy: "local"` enforcement.
- [ ] AC2: `scripts/lib/execution-context.mjs` exports `EXECUTION_CONTEXT_SCHEMA`, `buildExecutionContext`, `validateExecutionContext`, `assertLocalPrivacy`, and `discoverSiblingTools`.
- [ ] AC3: `refresh()` in `scripts/lib/commands/workspace-ops.mjs` uses `discoverSiblingTools()` and finds `Local-LLM-Router-Proxy` and `Context-Gatekeeper-MCP` (preserving `--pull` and `--json`).
- [ ] AC4: `scripts/tests/execution-context.test.mjs`, `scripts/tests/distribution-sync.test.mjs`, `scripts/tests/commands.test.mjs`, and `node --check scripts/ticket.mjs` all pass.

## Steps

- [ ] Document `adw-context/v1` contract in `docs/architecture/ADW-Contract-Execution-Context.md` (AC1)
- [ ] Implement `scripts/lib/execution-context.mjs` (AC2)
- [ ] Wire `discoverSiblingTools()` into `refresh()` in `scripts/lib/commands/workspace-ops.mjs` (AC3)
- [ ] Add `scripts/tests/execution-context.test.mjs`, update `distribution-sync.test.mjs` if needed, and verify (AC4)

## Risks

- Adding a new `scripts/lib/*.mjs` module may require updating the expected module count in `scripts/tests/distribution-sync.test.mjs`; mitigated by running `distribution-sync.test.mjs`.

## Out of scope

- Implementing 5.4.0–5.8.0 features or modifying sibling repos.

## Notes

Approved by Aaron: "Loop through 5.3."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
