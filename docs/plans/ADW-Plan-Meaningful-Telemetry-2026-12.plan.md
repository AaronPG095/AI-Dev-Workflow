---
title: Plan - Feature: Meaningful Telemetry
ticket: local://ADW:ADW-Plan-Meaningful-Telemetry-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Meaningful-Telemetry-2026-12
agent: Gemini
branch: feat/meaningful-telemetry
worktree: AI-Dev-Workflow
startedAt: 2026-12-12
---
# Meaningful Telemetry

## Summary

Extend `adw stats` (`scripts/lib/commands/stats.mjs`) to compute and report meaningful telemetry per merged PR: rework rate, escaped defects, reviewer disagreement rate, and token cost per merged PR. Also close out `3.0.0` in `docs/ROADMAP.md`.

## Context

`scripts/lib/commands/stats.mjs` computes repo telemetry. We will add `computeMeaningfulTelemetry()` and include it in `adw stats --json` and text output, plus unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/commands/stats.mjs` exports `computeMeaningfulTelemetry()` tracking rework rate, escaped defects, reviewer disagreement rate, and token cost per merged PR. verified: computeMeaningfulTelemetry unit test
- [x] AC2: `adw stats --json` includes `telemetry` with those 4 metrics, and `adw stats` prints them. verified: computeMeaningfulTelemetry unit test
- [x] AC3: `docs/ROADMAP.md` checks off Phase 9 and Phase 10 and marks `3.0.0` Shipped; `node --test scripts/tests/*.test.mjs` passes with unit tests for `computeMeaningfulTelemetry()`. verified: computeMeaningfulTelemetry unit test

## Steps

- [x] Add `computeMeaningfulTelemetry()` and wire into `stats` in `scripts/lib/commands/stats.mjs` (AC1, AC2) verified: computeMeaningfulTelemetry unit test
- [x] Update `docs/ROADMAP.md` (Phase 9/10 checkboxes and `3.0.0` Shipped) (AC3) verified: computeMeaningfulTelemetry unit test
- [x] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3) verified: computeMeaningfulTelemetry unit test

## Risks

Missing git/ledger history on fresh repos; mitigate by defaulting counts to 0 when history is absent.

## Out of scope

External SaaS telemetry dashboards.

## Notes

Approved by user in roadmap loop ("Now please loop through all remaining tasks in 2.2 and 3 using Codex").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
