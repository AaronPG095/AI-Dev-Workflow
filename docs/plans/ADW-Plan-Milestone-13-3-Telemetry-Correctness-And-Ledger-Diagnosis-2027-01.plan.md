---
title: Plan - Feature: Milestone 13.3 Telemetry Correctness And Ledger Diagnosis
ticket: local://ADW:ADW-Plan-Milestone-13-3-Telemetry-Correctness-And-Ledger-Diagnosis-2027-01
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 13.3.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-13-3-Telemetry-Correctness-And-Ledger-Diagnosis-2027-01
agent: Gemini
branch: feat/m13-3-telemetry-correctness-and-ledger
worktree: AI-Dev-Workflow
startedAt: 2027-01-02
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a2d6bf-bcc9-79e1-b900-ce3d077d88b4
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: adf04d3132d0780102a9ff419e80e6afffe12325fa98b253e7662d5c6edb6c9d
---
# Milestone 13.3 Telemetry Correctness And Ledger Diagnosis

## Summary

Fix the zero-coercion bug in `scripts/lib/commands/stats.mjs` so missing `tokens/PR` telemetry renders as `UNKNOWN` (never `0`), seed the System Radar (`2027-01-02`) updates in `docs/ROADMAP.md` (archiving `9.1.0`–`10.2.0` to `docs/archive/ROADMAP-ARCHIVE.md`), and record `docs/audits/ledger-diagnosis-2027-01.md` explaining why `.adw/events.jsonl` has `0` events.

## Context

- `scripts/lib/commands/stats.mjs:11-28`: `computeMeaningfulTelemetry()` defaults `totalTokens = 0`, returning `tokenCostPerMergedPr: 0` when no token source is provided.
- `scripts/lib/commands/stats.mjs:107`: prints `tokens/PR=${t.tokenCostPerMergedPr}` directly.
- `scripts/lib/commands/stats.mjs:216`: passes `codexStats?.codex?.sessions?.totalTokens || 0` in single-repo mode; fleet mode omits `totalTokens` unless wired.
- `scripts/lib/event-ledger.mjs:10`: defines `appendEvent()`, which currently has **0 production callers** across `scripts/lib/`.
- `docs/ROADMAP.md`: seeds `13.3.0`, `13.4.0`, `13.5.0`, moves `13.2.0` (`MCP-Audit #35`) to `Recently Shipped`, and archives `9.1.0`–`10.2.0` (stays at `131` lines, `0` warnings).

## Open questions

None.

## Acceptance criteria

- [x] AC1: `computeMeaningfulTelemetry()` returns `tokenCostPerMergedPr: null` when `totalTokens` is `null`/`undefined`/non-finite (never silently coercing missing telemetry to `0`), and `printRepoStatsReport()` renders `tokens/PR=UNKNOWN` when `null`. verified: commands.test.mjs 37/37, adw-mcp + commands-codex-routing 37/37, roadmap lint 128L 0W, stats --fleet prints tokens/PR=UNKNOWN
- [x] AC2: Both single-repo and fleet paths in `stats.mjs` pass `null` when `--codex` session tokens are not collected, so `adw stats --fleet` prints `tokens/PR=UNKNOWN` rather than `tokens/PR=0`. verified: commands.test.mjs 37/37, adw-mcp + commands-codex-routing 37/37, roadmap lint 128L 0W, stats --fleet prints tokens/PR=UNKNOWN
- [x] AC3: `docs/audits/ledger-diagnosis-2027-01.md` documents the verified root cause (`appendEvent` has 0 production callers in ADW; ContextPlane/Router emission tracked in `v11.3` / `M38`) and verifies the exact ledger contract (`source`, `type`, `session_id`, `plan_id`, `phase`). verified: commands.test.mjs 37/37, adw-mcp + commands-codex-routing 37/37, roadmap lint 128L 0W, stats --fleet prints tokens/PR=UNKNOWN
- [x] AC4: Existing and new unit tests pass (`node --test scripts/tests/*.test.mjs`) and `roadmap lint --strict` passes with `0` warnings. verified: commands.test.mjs 37/37, adw-mcp + commands-codex-routing 37/37, roadmap lint 128L 0W, stats --fleet prints tokens/PR=UNKNOWN

## Steps

- [x] Update `computeMeaningfulTelemetry()`, `printRepoStatsReport()`, and `stats()` callers in `scripts/lib/commands/stats.mjs` so missing `totalTokens` returns `null` and prints `UNKNOWN` (AC1, AC2) verified: commands.test.mjs 37/37, adw-mcp + commands-codex-routing 37/37, roadmap lint 128L 0W, stats --fleet prints tokens/PR=UNKNOWN
- [x] Add regression tests covering `null`/`undefined` `totalTokens`, numeric `totalTokens`, and `UNKNOWN` formatting (AC1, AC2, AC4) verified: commands.test.mjs 37/37, adw-mcp + commands-codex-routing 37/37, roadmap lint 128L 0W, stats --fleet prints tokens/PR=UNKNOWN
- [x] Write `docs/audits/ledger-diagnosis-2027-01.md` documenting why `.adw/events.jsonl` has `0` events and the cross-repo event contract (AC3) verified: commands.test.mjs 37/37, adw-mcp + commands-codex-routing 37/37, roadmap lint 128L 0W, stats --fleet prints tokens/PR=UNKNOWN
- [x] Run `node --test scripts/tests/*.test.mjs` and `node scripts/ticket.mjs roadmap lint --strict` (AC4) verified: commands.test.mjs 37/37, adw-mcp + commands-codex-routing 37/37, roadmap lint 128L 0W, stats --fleet prints tokens/PR=UNKNOWN

## Risks

- Existing tests asserting `tokenCostPerMergedPr === 0` when `totalTokens` is omitted may fail and need updating to expect `null` (when omitted) vs `0` (only when explicitly `totalTokens: 0` with `mergedPrs > 0`, or wait — check existing tests carefully before deciding!).

## Out of scope

- Building any new daemon, SQLite DB, or desktop telemetry app.
- Wiring live `ContextPlane` or `Local-LLM-Router-Proxy` emitters (tracked in their own repos: `v11.3` and `M38`).
- Starting `13.4.0` or `13.5.0` (separate PRs).

## Notes

Approved by Aaron (`2027-01-02`): "Seed all repo roadmaps with the relevant changes/improvements, including the new tool suggestions. Then adw-loop through all AI dev workflow milestones that remain with codex."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2027-01-02 14:14 UTC, Codex (review: pass): Both single-repo and fleet callers return null for missing/empty CODEX_HOME telemetry; invalid inputs stay null; ledger diagnosis verified. [reviewer: 01a2d6bf-bcc9-79e1-b900-ce3d077d88b4]
