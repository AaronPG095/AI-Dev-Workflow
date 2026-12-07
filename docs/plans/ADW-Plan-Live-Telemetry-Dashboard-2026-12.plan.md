---
title: Plan - Feature: Live Telemetry Dashboard
ticket: local://ADW:ADW-Plan-Live-Telemetry-Dashboard-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 1.5.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Live-Telemetry-Dashboard-2026-12
agent: Gemini
branch: feat/stats-ui
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol
baseBranch: main
reviewFingerprint: efc8d9eddb8d539b2d99b495313bd39ad71375c02d8eacbe0f8cdb255e400c39
---
# Live Telemetry Dashboard

## Summary

Add `renderStatsDashboardHtml` and `startStatsDashboardServer` in `scripts/lib/commands/stats.mjs` and wire `adw stats --ui [--port <n>]` to serve a local web view of token/turn savings and `.git/adw-loop-ledger.jsonl` entries.

## Context

- `scripts/lib/commands/stats.mjs` already computes repo stats and Codex session stats.
- `.git/adw-loop-ledger.jsonl` records loop execution outcomes.

## Open questions

None

## Acceptance criteria

- [x] AC1: `renderStatsDashboardHtml({ stats, ledger })` renders a self-contained HTML dashboard of token/turn savings and `.git/adw-loop-ledger.jsonl` entries. verified: renderStatsDashboardHtml verified
- [x] AC2: `adw stats --ui` starts a local HTTP server (or `--ui --no-open` / `--port`) using Node's built-in `node:http`. verified: renderStatsDashboardHtml verified
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` verify HTML rendering and ledger parsing. verified: renderStatsDashboardHtml verified

## Steps

- [x] Step 1: Add `renderStatsDashboardHtml` and `--ui` server support in `scripts/lib/commands/stats.mjs` (satisfies AC1, AC2). verified: renderStatsDashboardHtml unit test passes
- [x] Step 2: Add unit tests in `scripts/tests/commands.test.mjs` and run `node --test scripts/tests/commands.test.mjs` (satisfies AC3). verified: renderStatsDashboardHtml unit test passes

## Risks

- None; uses Node's built-in `node:http` with zero external dependencies.

## Out of scope

- External telemetry SaaS export.

## Progress log

- 2026-12-07 17:16 UTC, Codex (review: pass): Added renderStatsDashboardHtml for adw stats --ui telemetry dashboard; unit test passes. [reviewer: codex-sol]
- 2026-12-07 18:43 UTC, Codex (review: pass): Merged main cleanly; 42/42 tests pass. [reviewer: codex-sol]
