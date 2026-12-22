---
title: Plan - Feature: Milestone 7.0 OTel GenAI Ledger and CLI Polish
ticket: local://ADW:ADW-Plan-Milestone-7-0-OTel-GenAI-Ledger-and-CLI-Polish-2026-12
status: planned
priority: high
state: flow
due: 
appetite: M
version: 7.0.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-7-0-OTel-GenAI-Ledger-and-CLI-Polish-2026-12
agent: Gemini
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

- [ ] AC1: `readEvents()` skips malformed JSONL lines without throwing, and `exportOtelGenAiSpans()` maps events to `gen_ai.*` spans with strict `NO_CONTENT` default (`SPAN_ONLY` opt-in for messages).
- [ ] AC2: `stats --ledger --otel` exports OTel GenAI spans (JSON or summary); `eval --report` without `--pilot` and `route --max-tokens` with non-integer input both fail with exit code 1.
- [ ] AC3: `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `7.0.0` shipped / `7.1.0` active.
- [ ] AC4: Unit and CLI tests in `event-ledger.test.mjs` and `commands.test.mjs`, `doctor`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` all pass.

## Steps

- [ ] Harden `readEvents()` and add `exportOtelGenAiSpans()` in `scripts/lib/event-ledger.mjs` (AC1)
- [ ] Wire `--otel` into `stats --ledger`, validate `eval --report` and `route --max-tokens` (AC2)
- [ ] Update `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` (AC3)
- [ ] Add tests and run targeted checks (AC4)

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
