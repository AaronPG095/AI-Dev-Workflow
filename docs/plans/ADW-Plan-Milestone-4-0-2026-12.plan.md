---
title: Plan - Feature: Milestone 4.0
ticket: local://ADW:ADW-Plan-Milestone-4-0-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-0-2026-12
agent: Codex
---
# Milestone 4.0

## Summary

Implement Milestone 4.0.0 (Phases 27–30): `scripts/lib/adw-self-eval.mjs` with `correlateTraceEvents()`, `benchmarkWorkflowVariants()`, `evaluateOfflineCandidate()`, and `stageOptInUpgrade()`, registered in `scripts/workflow-manifest.json`, plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update.

## Context

We will create `scripts/lib/adw-self-eval.mjs` (registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs`), add unit tests in `scripts/tests/commands.test.mjs`, and close out `4.0.0` in `docs/ROADMAP.md` and `README.md`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/adw-self-eval.mjs` exports `correlateTraceEvents()`, `benchmarkWorkflowVariants()`, `evaluateOfflineCandidate()`, and `stageOptInUpgrade()`.
- [ ] AC2: `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` include the new module (`28` ESM modules).
- [ ] AC3: `docs/ROADMAP.md` marks 4.0.0 Shipped, `README.md` updates to `4.0.0`, and `node --test scripts/tests/commands.test.mjs` passes.

## Steps

- [ ] Create `scripts/lib/adw-self-eval.mjs` and register in `scripts/workflow-manifest.json` + `scripts/tests/distribution-sync.test.mjs` (AC1, AC2)
- [ ] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3)

## Risks

A faster candidate workflow could skip required checks; mitigate by rejecting any candidate with `skippedChecks.length > 0` in `evaluateOfflineCandidate()`.

## Out of scope

Unapproved live rollout of candidate upgrades.

## Notes

Approved by user ("Continue, loop through 3.7 and 4.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
