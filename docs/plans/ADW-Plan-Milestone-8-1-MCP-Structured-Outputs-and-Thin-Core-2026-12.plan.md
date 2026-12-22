---
title: Plan - Feature: Milestone 8.1 MCP Structured Outputs and Thin Core
ticket: local://ADW:ADW-Plan-Milestone-8-1-MCP-Structured-Outputs-and-Thin-Core-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: M
version: 8.1.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-8-1-MCP-Structured-Outputs-and-Thin-Core-2026-12
agent: Gemini
branch: feat/m8-1-mcp-structured-and-thin-core
worktree: AI-Dev-Workflow
startedAt: 2026-12-23
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: b8ad5078-a23a-4e94-8c56-afc7e02f53f7
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: bd7ee9073e803dd40dd24f729cd1d245f86c9ce8f696b2dcb75fa29b51f2c813
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/190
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

- [x] AC1: Every tool in `scripts/mcp/adw-mcp.mjs` declares `outputSchema`, `tools/call` returns `structuredContent` (plus backward-compatible `content`), and `_meta.progressToken` emits monotonic `notifications/progress` events. verified: adw-mcp.mjs declares outputSchema, returns structuredContent, and emits progress notifications; adw-mcp.test.mjs passed
- [x] AC2: `scripts/lib/repo-stats.mjs` and `scripts/lib/step-runner.mjs` extract stats and step-runner helpers from `scripts/ticket.mjs`, bringing `scripts/ticket.mjs` under `2,000` lines. verified: repo-stats.mjs and step-runner.mjs extracted; scripts/ticket.mjs is now 1867 lines (<2000)
- [x] AC3: `scripts/workflow-manifest.json`, `distribution-sync.test.mjs:1074` (`42 → 44`), `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `8.1.0` shipped / `8.2.0` active. verified: manifest updated, distribution-sync 42->44 green, README/CHANGELOG/config/ROADMAP synced
- [x] AC4: `adw-mcp.test.mjs`, `commands.test.mjs`, `quality-gates-metrics.test.mjs`, `distribution-sync.test.mjs`, `doctor`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` all pass. verified: 31/31 tests, doctor 4/4, eval --strict 24/24, eval --tasks 8/8, roadmap lint --strict 0 warnings

## Steps

- [x] Upgrade `scripts/mcp/adw-mcp.mjs` with `outputSchema`, `structuredContent`, and `notifications/progress` (AC1) verified: Milestone 8.1 complete and verified
- [x] Extract `scripts/lib/repo-stats.mjs` and `scripts/lib/step-runner.mjs` from `scripts/ticket.mjs` (AC2) verified: Milestone 8.1 complete and verified
- [x] Update manifest, `distribution-sync.test.mjs`, `README.md`, `CHANGELOG.md`, `ticket.config.json`, and `docs/ROADMAP.md` (AC3) verified: Milestone 8.1 complete and verified
- [x] Add `scripts/tests/adw-mcp.test.mjs` and run verification suites (AC4) verified: Milestone 8.1 complete and verified

## Risks

- Subtle closure mismatch during `repo-stats`/`step-runner` extraction; mitigated by passing explicit deps and running `commands.test.mjs` + `quality-gates-metrics.test.mjs`.
- Breaking MCP clients that read `content[0].text`; mitigated by keeping `content` unchanged alongside `structuredContent`.

## Out of scope

- In-loop circuit breakers and gate attestations (`8.2.0`).

## Notes

- Approval: Aaron replied `"Option A and /adw-loop Through all three milestones."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 23:32 UTC, Gemini (review: pass): AC1-AC4 verified; 131/131 tests pass; adw-mcp structured outputs + progress, ticket.mjs 1867 lines (<2000), clean 8.1.0->8.2.0 promotion [reviewer: b8ad5078-a23a-4e94-8c56-afc7e02f53f7]
