---
title: Plan - Feature: Milestone 4.4 to 4.6
ticket: local://ADW:ADW-Plan-Milestone-4-4-to-4-6-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-4-to-4-6-2026-12
agent: Codex
---
# Milestone 4.4 to 4.6

## Summary

Implement Milestones 4.4.0, 4.5.0, and 4.6.0: `buildDashboardPayload()` in `scripts/lib/commands/stats.mjs`, `verifyCrossClientParity()` in `scripts/lib/eval-harness.mjs`, and `runSelfImprovementCycle()` in `scripts/lib/adw-self-eval.mjs`, plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update to `4.6.0`.

## Context

We will add `buildDashboardPayload()`, `verifyCrossClientParity()`, and `runSelfImprovementCycle()` to their respective modules, update `docs/ROADMAP.md` and `README.md`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/commands/stats.mjs` exports `buildDashboardPayload()`, `scripts/lib/eval-harness.mjs` exports `verifyCrossClientParity()`, and `scripts/lib/adw-self-eval.mjs` exports `runSelfImprovementCycle()`.
- [ ] AC2: `docs/ROADMAP.md` marks `4.4.0`, `4.5.0`, and `4.6.0` Shipped, and `README.md` updates to `4.6.0`.
- [ ] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for all 3 functions.

## Steps

- [ ] Add `buildDashboardPayload()`, `verifyCrossClientParity()`, and `runSelfImprovementCycle()` (AC1)
- [ ] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC2, AC3)

## Risks

Self-improvement cycle could auto-promote degraded candidates; mitigate by gating `runSelfImprovementCycle()` on `evaluateOfflineCandidate()` and requiring `staged: true` opt-in.

## Out of scope

Auto-promoting unapproved upgrades in production.

## Notes

Approved by user ("Seed roadmap with suggested changes recommended, then loop through all.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
