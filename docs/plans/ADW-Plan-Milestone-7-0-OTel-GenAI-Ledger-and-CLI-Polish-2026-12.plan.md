---
title: Plan - Feature: Milestone 7.0 OTel GenAI Ledger and CLI Polish
ticket: local://ADW:ADW-Plan-Milestone-7-0-OTel-GenAI-Ledger-and-CLI-Polish-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: M
version: 7.0.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-7-0-OTel-GenAI-Ledger-and-CLI-Polish-2026-12
agent: Gemini
branch: feat/m7-0-otel-ledger-and-cli-polish
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: ada6022b-e719-44a3-b8f0-9b66cbf2744a
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: b5e4ceb67e4993e28cbc98915726b57720a3df9697f0e5890e1ab293e63205fe
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/186
---
# Milestone 7.0 OTel GenAI Ledger and CLI Polish

## Summary

Add zero-dependency OpenTelemetry GenAI (`gen_ai.*`, `NO_CONTENT` default) span export on `scripts/lib/event-ledger.mjs`, make `readEvents()` tolerate malformed JSONL lines, wire `stats --ledger --otel`, and tighten CLI flag validation for `eval --report` (requires `--pilot`) and `route --max-tokens` (non-negative integer).

## Context

- `scripts/lib/event-ledger.mjs:43-51` throws `SyntaxError` on malformed JSONL lines.
- `scripts/lib/commands/workspace-ops.mjs` silently ignores `--report` when `--pilot` is omitted.
- `scripts/lib/commands/plan-ops.mjs:102` silently falls back on non-numeric `--max-tokens`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `readEvents()` skips malformed JSONL lines without throwing, and `exportOtelGenAiSpans()` maps events to `gen_ai.*` spans with strict `NO_CONTENT` default (`SPAN_ONLY` opt-in for messages). verified: readEvents skips malformed JSONL and exportOtelGenAiSpans enforces NO_CONTENT default; event-ledger.test.mjs 2/2 passed
- [x] AC2: `stats --ledger --otel` exports OTel GenAI spans (JSON or summary); `eval --report` without `--pilot` and `route --max-tokens` with non-integer input both fail with exit code 1. verified: stats --ledger --otel, eval --report guard, and route --max-tokens validation verified in commands.test.mjs 3/3 passed
- [x] AC3: `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `7.0.0` shipped / `7.1.0` active. verified: README, CHANGELOG, ticket.config.json, and ROADMAP updated; 7.0.0 promoted cleanly
- [x] AC4: Unit and CLI tests in `event-ledger.test.mjs` and `commands.test.mjs`, `doctor`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` all pass. verified: doctor 4/4, eval --strict 24/24, eval --tasks 8/8, roadmap lint --strict 0 warnings

## Steps

- [x] Harden `readEvents()` and add `exportOtelGenAiSpans()` in `scripts/lib/event-ledger.mjs` (AC1) verified: Milestone 7.0 complete and verified
- [x] Wire `--otel` into `stats --ledger`, validate `eval --report` and `route --max-tokens` (AC2) verified: Milestone 7.0 complete and verified
- [x] Update `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` (AC3) verified: Milestone 7.0 complete and verified
- [x] Add tests and run targeted checks (AC4) verified: Milestone 7.0 complete and verified

## Risks

- Accidental content leakage in OTel spans; mitigated by omitting `gen_ai.input.messages`/`output.messages` unless `captureContent === 'SPAN_ONLY'`.
- Breaking existing `stats --ledger` or `route` behavior; mitigated by keeping `--otel` strictly opt-in and validating `--max-tokens` only when provided.

## Out of scope

- Trajectory replay and core `ticket.mjs` extraction (`7.1.0`).
- Parallel wave merge queue and semantic dry-run (`7.2.0`).

## Notes

- Approval: Aaron replied `"/adw-loop Through all remaining milestones in the roadmap using antigravity."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 22:56 UTC, Gemini (review: warn): AC1-AC4 met; 102/102 tests pass; removed duplicate 7.0.0 shipped line in docs/ROADMAP.md [reviewer: ada6022b-e719-44a3-b8f0-9b66cbf2744a]
