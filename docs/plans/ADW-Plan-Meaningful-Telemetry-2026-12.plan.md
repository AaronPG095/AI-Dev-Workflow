---
title: Plan - Feature: Meaningful Telemetry
ticket: local://ADW:ADW-Plan-Meaningful-Telemetry-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Meaningful-Telemetry-2026-12
agent: Gemini
---
# Meaningful Telemetry

## Summary

Extend `adw stats` (`scripts/lib/commands/stats.mjs`) to compute and report meaningful telemetry per merged PR: rework rate, escaped defects, reviewer disagreement rate, and token cost per merged PR. Also close out `3.0.0` in `docs/ROADMAP.md`.

## Context

`scripts/lib/commands/stats.mjs` computes repo telemetry. We will add `computeMeaningfulTelemetry()` and include it in `adw stats --json` and text output, plus unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/commands/stats.mjs` exports `computeMeaningfulTelemetry()` tracking rework rate, escaped defects, reviewer disagreement rate, and token cost per merged PR.
- [ ] AC2: `adw stats --json` includes `telemetry` with those 4 metrics, and `adw stats` prints them.
- [ ] AC3: `docs/ROADMAP.md` checks off Phase 9 and Phase 10 and marks `3.0.0` Shipped; `node --test scripts/tests/*.test.mjs` passes with unit tests for `computeMeaningfulTelemetry()`.

## Steps

- [ ] Add `computeMeaningfulTelemetry()` and wire into `stats` in `scripts/lib/commands/stats.mjs` (AC1, AC2)
- [ ] Update `docs/ROADMAP.md` (Phase 9/10 checkboxes and `3.0.0` Shipped) (AC3)
- [ ] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3)

## Risks

Missing git/ledger history on fresh repos; mitigate by defaulting counts to 0 when history is absent.

## Out of scope

External SaaS telemetry dashboards.

## Notes

Approved by user in roadmap loop ("Now please loop through all remaining tasks in 2.2 and 3 using Codex").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
