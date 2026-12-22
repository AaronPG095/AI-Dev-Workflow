---
title: Plan - Feature: Milestone 8.1 MCP Structured Outputs and Thin Core
ticket: local://ADW:ADW-Plan-Milestone-8-1-MCP-Structured-Outputs-and-Thin-Core-2026-12
status: planned
priority: high
state: flow
due: 
appetite: M
version: 8.1.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-8-1-MCP-Structured-Outputs-and-Thin-Core-2026-12
agent: Gemini
---
# Milestone 8.1 MCP Structured Outputs and Thin Core

## Summary

Upgrade `scripts/mcp/adw-mcp.mjs` with JSON Schema `outputSchema`, typed `structuredContent`, and `_meta.progressToken` `notifications/progress` events on all 6 tools, and extract `repo-stats.mjs` (`1747–2128`) and `step-runner.mjs` (`2129–2634`) from `scripts/ticket.mjs` to bring the entrypoint below `2,000` lines.

## Context

- `scripts/mcp/adw-mcp.mjs` currently returns text-only `content` without `outputSchema`, `structuredContent`, or progress notifications.
- `scripts/ticket.mjs` is `2,716` lines; extracting `repo-stats.mjs` (382 lines) and `step-runner.mjs` (506 lines) drops it to ~`1,850` lines.
- `scripts/tests/distribution-sync.test.mjs:1074` characterizes the exact `scripts/lib/*` count (`42 → 44`, `maxFiles: 100`).

## Open questions

None

## Acceptance criteria

- [ ] AC1: Every tool in `scripts/mcp/adw-mcp.mjs` declares `outputSchema`, `tools/call` returns `structuredContent` (plus backward-compatible `content`), and `_meta.progressToken` emits monotonic `notifications/progress` events.
- [ ] AC2: `scripts/lib/repo-stats.mjs` and `scripts/lib/step-runner.mjs` extract stats and step-runner helpers from `scripts/ticket.mjs`, bringing `scripts/ticket.mjs` under `2,000` lines.
- [ ] AC3: `scripts/workflow-manifest.json`, `distribution-sync.test.mjs:1074` (`42 → 44`), `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `8.1.0` shipped / `8.2.0` active.
- [ ] AC4: `adw-mcp.test.mjs`, `commands.test.mjs`, `quality-gates-metrics.test.mjs`, `distribution-sync.test.mjs`, `doctor`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` all pass.

## Steps

- [ ] Upgrade `scripts/mcp/adw-mcp.mjs` with `outputSchema`, `structuredContent`, and `notifications/progress` (AC1)
- [ ] Extract `scripts/lib/repo-stats.mjs` and `scripts/lib/step-runner.mjs` from `scripts/ticket.mjs` (AC2)
- [ ] Update manifest, `distribution-sync.test.mjs`, `README.md`, `CHANGELOG.md`, `ticket.config.json`, and `docs/ROADMAP.md` (AC3)
- [ ] Add `scripts/tests/adw-mcp.test.mjs` and run verification suites (AC4)

## Risks

- Subtle closure mismatch during `repo-stats`/`step-runner` extraction; mitigated by passing explicit deps and running `commands.test.mjs` + `quality-gates-metrics.test.mjs`.
- Breaking MCP clients that read `content[0].text`; mitigated by keeping `content` unchanged alongside `structuredContent`.

## Out of scope

- In-loop circuit breakers and gate attestations (`8.2.0`).

## Notes

- Approval: Aaron replied `"Option A and /adw-loop Through all three milestones."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
