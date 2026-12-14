---
title: Plan - Feature: Milestone 4.3
ticket: local://ADW:ADW-Plan-Milestone-4-3-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-3-2026-12
agent: Codex
---
# Milestone 4.3

## Summary

Implement Milestone 4.3.0: add `runFleetCampaign()` in `scripts/lib/coordinated-delivery.mjs` to execute multi-repo delivery graphs with spend caps and resumable state, update `docs/ROADMAP.md` (`4.3.0` Shipped), update `README.md`, and add unit tests.

## Context

`scripts/lib/coordinated-delivery.mjs` holds multi-repo coordination helpers. We will add `runFleetCampaign()`, update `docs/ROADMAP.md` and `README.md`, and add unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/coordinated-delivery.mjs` exports `runFleetCampaign({ repos, spend, spendCeiling, completedRepos })` respecting spend caps and skipping already-completed repos.
- [ ] AC2: `docs/ROADMAP.md` marks `4.3.0` Shipped and `README.md` updates to `4.3.0`.
- [ ] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `runFleetCampaign()`.

## Steps

- [ ] Add `runFleetCampaign()` to `scripts/lib/coordinated-delivery.mjs` (AC1)
- [ ] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC2, AC3)

## Risks

Resumed campaigns could re-run completed repos; mitigate by filtering out `completedRepos`.

## Out of scope

Live cross-repo git pushes.

## Notes

Approved by user ("Seed roadmap with suggested changes recommended, then loop through all.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
