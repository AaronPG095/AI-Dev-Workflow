---
title: Plan - Feature: Thin ADW MCP Server
ticket: local://ADW:ADW-Plan-Thin-ADW-MCP-Server-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 1.0.0
impact: minor
blueprint: docs/architecture/ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md
dependsOn: 
devTicketKey: ADW:ADW-Plan-Thin-ADW-MCP-Server-2026-12
agent: Codex
branch: feat/workflow-v5-adw-mcp
worktree: AI-Dev-Workflow
startedAt: 2026-12-03
reviewedBy: Codex
reviewVerdict: warn
reviewSession: 01a23c42-13c8-7e43-9b68-bee39cf938aa
reviewModel: gpt-6.2-sol
baseBranch: main
reviewFingerprint: a584288499bc67c4d1381db2264cc60bf1f9ab1c332941f2a94008eabfe5d00b
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/75
---
# Thin ADW MCP Server

## Summary

Implement Slice D2 of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`: add a zero-dependency stdio MCP server (`scripts/mcp/adw-mcp.mjs`, exposed via `adw-mcp` bin in `package.json`) with 6 coarse workflow tools (`adw_status`, `adw_plan`, `adw_tick`, `adw_review`, `adw_ship`, `adw_roadmap`) and 4 live `adw://` resources (`adw://rules/workflow`, `adw://rules/response-style`, `adw://templates/plan`, `adw://templates/roadmap`), wired into `scripts/install-global.mjs` and tested in `scripts/ticket.test.mjs`.

## Context

- `AI-Dev-Workflow` has zero external npm dependencies (`Node.js 22+`).
- `scripts/adw.mjs` / `scripts/ticket.mjs` already implement all deterministic CLI subcommands (`prime`, `resume`, `takeover`, `new`, `create`, `start`, `tick`, `defer`, `pack`, `review`, `check`, `pr`, `merge`, `release`).
- `scripts/install-global.mjs` manages global `npm link` binaries and client hooks.

## Open questions

None.

## Acceptance criteria

- [x] AC1: `scripts/mcp/adw-mcp.mjs` implements a zero-dependency newline-delimited JSON-RPC 2.0 MCP stdio server (`initialize`, `notifications/initialized`, `tools/list`, `tools/call`, `resources/list`, `resources/read`, `ping`). verified(test): Focused stdio test passed for JSON-RPC, six tools, local and universal delegation, and live resource listing and reading.
- [x] AC2: `tools/list` exposes 6 coarse tools (`adw_status`, `adw_plan`, `adw_tick`, `adw_review`, `adw_ship`, `adw_roadmap`) that delegate cleanly to `scripts/ticket.mjs` in the requested `cwd` (or `process.cwd()`). verified(test): Focused stdio test passed for JSON-RPC, six tools, local and universal delegation, and live resource listing and reading.
- [x] AC3: `resources/list` and `resources/read` serve `adw://rules/workflow`, `adw://rules/response-style`, `adw://templates/plan`, and `adw://templates/roadmap` from live repo files. verified(test): Focused stdio test passed for JSON-RPC, six tools, local and universal delegation, and live resource listing and reading.
- [x] AC4: `package.json` exposes `"adw-mcp": "scripts/mcp/adw-mcp.mjs"`, `scripts/install-global.mjs` checks/links `adw-mcp` on PATH alongside `adw`, and `README.md` documents `adw-mcp` setup for Codex/Claude/Antigravity. verified(inspect): Verified package bin and client examples. Installer --check found adw and reported the new adw-mcp bin missing on the current PATH.
- [x] AC5: `scripts/ticket.test.mjs` includes a hermetic stdio MCP protocol test (`initialize`, `tools/list`, `resources/list`, `resources/read`, `tools/call` `adw_status`), and `node --test scripts/ticket.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass. verified(test): node --test scripts/ticket.test.mjs passed 110 tests with 0 failures. node scripts/sync.mjs --check --bundle-only . exited 0.

## Steps

- [x] Implement `scripts/mcp/adw-mcp.mjs` (JSON-RPC 2.0 stdio, 6 coarse tools, 4 `adw://` resources) (AC1, AC2, AC3) verified(test): Focused stdio test passed for JSON-RPC, six tools, local and universal delegation, and live resource listing and reading.
- [x] Expose `adw-mcp` in `package.json` and verify/link in `scripts/install-global.mjs` (AC4) verified(inspect): Package bin wired to the server, existing npm link path retained, and installer --check probed both bins.
- [x] Update `README.md` and `scripts/ticket.test.mjs` with hermetic MCP stdio tests, and verify full suite + bundle check (AC4, AC5) verified(test): node --test scripts/ticket.test.mjs passed 110 tests with 0 failures. node scripts/sync.mjs --check --bundle-only . exited 0.

## Risks

- **MCP framing differences:** Support standard newline-delimited JSON-RPC (used by modern stdio MCP clients) and ignore blank lines cleanly.

## Out of scope

- Replacing `adw-hook.mjs` or git `pre-commit`/`pre-push` hooks (hooks remain the hard mechanical walls).

## Notes

> Merge and continue implementing everything still remaining in the roadmap, all on Codex.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-03 14:10 UTC, Codex (handoff): Done: Implemented and verified Slice D2. All five acceptance criteria and three steps have evidence.; Next: Record the independent review and ship when authorized.; Open: none; Tree: 6 dirty file(s)
- 2026-12-03 14:17 UTC, Codex (review: warn): AC1-AC5 verified: adw-mcp stdio tools/resources pass, install-global --check [OK] on host PATH, 110/110 tests and bundle check pass. [reviewer: 01a23c42-13c8-7e43-9b68-bee39cf938aa] (model: gpt-6.2-sol)
