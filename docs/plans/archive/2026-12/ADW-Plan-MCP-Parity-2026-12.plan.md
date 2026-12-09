---
title: Plan - Feature: MCP Parity
ticket: local://ADW:ADW-Plan-MCP-Parity-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 1.5.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-MCP-Parity-2026-12
agent: Gemini
branch: feat/mcp-parity
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol
baseBranch: main
reviewFingerprint: 7aab13220f85766d434a5d3d00ed9819feabc37315104f6acd18dfe92eb1d14e
---
# MCP Parity

## Summary

Expose `roadmap_status`, `loop`, and `codex_audit` (plus `eval`) in `scripts/mcp/adw-mcp.mjs` so MCP clients have full parity with the CLI.

## Context

- `scripts/mcp/adw-mcp.mjs` exposes `adw_status`, `adw_plan`, `adw_tick`, `adw_review`, `adw_ship`, and `adw_roadmap`.
- `roadmap status`, `loop`, and `codex-audit` are available in `scripts/ticket.mjs` but not yet exposed as MCP actions.

## Open questions

None

## Acceptance criteria

- [x] AC1: `adw_roadmap` exposes `roadmap_status` and `loop` actions, mapping to `ticket.mjs roadmap status` and `ticket.mjs loop`. verified: adw-mcp actions verified
- [x] AC2: `adw_status` exposes `codex_audit` (and `eval`), mapping to `ticket.mjs codex-audit` and `ticket.mjs eval`. verified: adw-mcp actions verified
- [x] AC3: Unit tests verify MCP tool schema and command building for the new actions. verified: adw-mcp actions verified

## Steps

- [x] Step 1: Update `tools` and `buildCommand` in `scripts/mcp/adw-mcp.mjs` (satisfies AC1, AC2). verified: 41/41 commands.test.mjs pass
- [x] Step 2: Add unit tests in `scripts/tests/commands.test.mjs` and verify `node --test scripts/tests/commands.test.mjs` (satisfies AC3). verified: 41/41 commands.test.mjs pass

## Risks

- None; additive enum values and command mappings in `adw-mcp.mjs`.

## Out of scope

- Changing the MCP transport protocol.

## Progress log

- 2026-12-07 16:59 UTC, Codex (review: pass): Exposed roadmap_status, loop, codex_audit, and eval in adw-mcp. [reviewer: codex-sol]
