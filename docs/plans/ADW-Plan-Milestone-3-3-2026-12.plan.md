---
title: Plan - Feature: Milestone 3.3
ticket: local://ADW:ADW-Plan-Milestone-3-3-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-3-2026-12
agent: Codex
---
# Milestone 3.3

## Summary

Implement Milestone 3.3.0: add `computeContinuationStats()` in `scripts/lib/commands/stats.mjs` tracking completed, blocked, and recovered handoff attempts by reason (deduplicated by `attemptId`, excluding prompts and handoff text), plus unit tests and `docs/ROADMAP.md` + `README.md` updates.

## Context

`scripts/lib/commands/stats.mjs` holds telemetry helpers. We will add `computeContinuationStats({ attempts })` and unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `computeContinuationStats()` counts completed, blocked, and recovered attempts by reason, deduplicating restarts by `attemptId`.
- [ ] AC2: Output excludes `prompt` and `handoffText` fields.
- [ ] AC3: `docs/ROADMAP.md` marks 3.3.0 Shipped, `README.md` updates to `3.3.0`, and `node --test scripts/tests/commands.test.mjs` passes.

## Steps

- [ ] Add `computeContinuationStats()` to `scripts/lib/commands/stats.mjs` (AC1, AC2)
- [ ] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3)

## Risks

Duplicate restart events could inflate counts; mitigate by deduplicating on `attemptId`.

## Out of scope

External telemetry uploads.

## Notes

Approved by user ("Loop through it as well as 3.2, 3.3, 3.4, and 3.5.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
