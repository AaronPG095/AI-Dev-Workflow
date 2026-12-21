---
title: Plan - Feature: Phase 1 Capability Discovery and Fail Closed Local Privacy
ticket: local://ADW:ADW-Plan-Phase-1-Capability-Discovery-and-Fail-Closed-Local-Privacy-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 5.3.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Phase-1-Capability-Discovery-and-Fail-Closed-Local-Privacy-2026-12
agent: Gemini
---
# Phase 1 Capability Discovery and Fail Closed Local Privacy

## Summary

Add `discoverToolchainCapabilities()` to `scripts/lib/execution-context.mjs`, expose structured ContextPlane/Router capabilities (with graceful degradation) in `adw refresh`, and enforce fail-closed `privacy: "local"` via `assertLocalPrivacy()` in `route --task` so local-only tasks never fall back to cloud tiers.

## Context

- `scripts/lib/execution-context.mjs` already exports `discoverSiblingTools()` and `assertLocalPrivacy()`, but has no unified capability snapshot helper.
- `scripts/lib/commands/workspace-ops.mjs:808-843` (`refresh()`) calls `discoverSiblingTools()` without reporting ContextPlane/Router capability or degradation status.
- `scripts/lib/commands/plan-ops.mjs:53-85` (`route()` `--task` branch) calls `resolveOffloadTier()` without running `assertLocalPrivacy()` when local inference is unavailable (`--local-unavailable` or `ADW_LOCAL_UNAVAILABLE=1`).

## Open questions

None

## Acceptance criteria

- [ ] AC1: WHEN `discoverToolchainCapabilities()` is called THE SYSTEM SHALL return a structured `adw-context/v1` capability snapshot for `contextPlane` and `router` reflecting `available`, `degraded`, and capability lists (degrading gracefully when absent).
- [ ] AC2: WHEN `node scripts/ticket.mjs refresh` runs THE SYSTEM SHALL include `capabilities` in `--json` output and a compact `Capabilities:` summary line in text output.
- [ ] AC3: WHEN `node scripts/ticket.mjs route --task <name> --privacy local` runs while local inference is unavailable (`--local-unavailable` or `ADW_LOCAL_UNAVAILABLE=1`) THE SYSTEM SHALL fail closed with `tier: "blocked"`, `reason: "local-unavailable"`, `allowCloudFallback: false`, and exit code `1`.
- [ ] AC4: WHEN `node --test scripts/tests/execution-context.test.mjs` and `node --test scripts/tests/*.test.mjs` run THE SYSTEM SHALL pass with zero regressions and new unit/CLI tests covering `discoverToolchainCapabilities`, `refresh --json`, and fail-closed `route`.

## Steps

- [ ] Export `discoverToolchainCapabilities()` from `scripts/lib/execution-context.mjs` (AC1)
- [ ] Wire `discoverToolchainCapabilities()` into `refresh()` in `scripts/lib/commands/workspace-ops.mjs` (AC2)
- [ ] Wire `assertLocalPrivacy()` fail-closed enforcement into `route()` `--task` branch in `scripts/lib/commands/plan-ops.mjs` (AC3)
- [ ] Add unit and CLI integration tests in `scripts/tests/execution-context.test.mjs` (including multi-plan `route --task --json` regression) and run full verification (AC4)

## Risks

- Changing `refresh()` JSON payload adds a `capabilities` property without removing existing `repos`/`reloadBrief` keys.
- Fail-closed privacy guard only blocks when `privacy === 'local'` and `localAvailable === false`, keeping default `non_sensitive` and available-local paths unchanged.

## Out of scope

- Shared consumer contract fixtures (Phase 1 Item 3).
- Any edits to sibling repositories (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`).

## Notes

> Approved by Aaron: "Execute all work remaining in Phase 1 and Phase 2 of the active milestone." / "All as recommended."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
