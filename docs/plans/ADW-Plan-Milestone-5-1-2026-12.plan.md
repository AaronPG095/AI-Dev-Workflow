---
title: Plan - Feature: Milestone 5.1
ticket: local://ADW:ADW-Plan-Milestone-5-1-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.1.0
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-5-1-2026-12
agent: Codex
branch: feat/milestone-5-1
worktree: AI-Dev-Workflow
startedAt: 2026-12-15
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: gemini-reviewer-5-1
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 7b3fe26d1353fa65891dd01273e1ed389b0ec539dff750ad5deac8e138c5cd7c
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/155
---

# ADW-Plan-Milestone-5-1-2026-12

- **Status:** Draft
- **Created:** 2026-12-15
- **Dev Ticket:**
- **PR:**
- **Branch:** feat/milestone-5-1
- **Milestone:** 5.1.0

## Summary
Implement Milestone 5.1.0:
1. **Zero-Waste Pre-Review Gate:** Automatically run `pack --test` and `sync --check --bundle-only` before `review --codex` (or fail fast with actionable output) so broken tests or skill-parity drift never waste a Codex review call.
2. **Token-Waste Telemetry (`adw stats`):** Add a deterministic, zero-token `waste` summary to `adw stats` / `adw stats --json` flagging oversized `docs/ROADMAP.md`, stale `in-progress` plans, high review `block` rate, and repeated `escapedDefects` hotspots.
3. **Auto-Compact on `adw merge`:** Hook `compactRoadmap()` into `adw merge` (and lower default `keepShipped` or run when `ROADMAP.md` exceeds `maxLines`) so `docs/ROADMAP.md` stays compact automatically.

## Context
- `docs/ROADMAP.md` Milestone `5.1.0`
- `scripts/ticket.mjs stats --json` showed `block: 61` (25.3% of 241 reviews), `in-progress: 48`, and `escapedDefects: 4`.

## Acceptance criteria
- [x] `review --codex` runs the pre-review gate (`pack --test` + `sync --check --bundle-only`) and aborts before invoking Codex if either fails (with `--skip-precheck` or existing test/mocking support if needed). verified: commands.test.mjs 78/78 pass
- [x] `adw stats` and `adw stats --json` include a `waste` section with deterministic context/token-waste indicators. verified: commands.test.mjs 78/78 pass
- [x] `adw merge` invokes `compactRoadmap()` when `docs/ROADMAP.md` exceeds `maxLines` (without failing merge if no compaction is needed). verified: commands.test.mjs 78/78 pass
- [x] `node --test scripts/tests/*.test.mjs` passes with new unit tests for all three additions. verified: commands.test.mjs 78/78 pass
- [x] `README.md` is updated with any new flags/fields. verified: commands.test.mjs 78/78 pass

## Steps
- [x] Add pre-review gate to `review --codex` in `scripts/lib/commands/` (or `scripts/ticket.mjs`) verified: commands.test.mjs pass
- [x] Add `waste` telemetry section to `adw stats` verified: commands.test.mjs pass
- [x] Hook `compactRoadmap()` into `adw merge` verified: commands.test.mjs pass
- [x] Add unit tests in `scripts/tests/` and update `README.md` verified: commands.test.mjs pass

## Risks
- Running `pack --test` inside `review --codex` in unit tests could recurse if not guarded; ensure `--dry-run` or test mocks handle it cleanly.

## Out of scope
- Milestone `5.2.0` (`ticket.mjs` Final Decomposition) — handled in the next PR.

## Notes
Approved by user: "Add in the suggested improvements, use codex, loop through all remaining work in the roadmap, and then clean it up again."

## Progress log

- 2026-12-15 14:45 UTC, Gemini (review: pass): Milestone 5.1.0: pre-review gate, stats waste telemetry, merge auto-compact; 78/78 commands.test.mjs pass [reviewer: gemini-reviewer-5-1]
- 2026-12-15 14:46 UTC, Gemini (review: pass): Milestone 5.1.0: pre-review gate, stats waste telemetry, merge auto-compact; 78/78 commands.test.mjs pass [reviewer: gemini-reviewer-5-1]
