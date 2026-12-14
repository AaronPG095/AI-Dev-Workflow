---
title: Plan - Feature: Milestone 3.5
ticket: local://ADW:ADW-Plan-Milestone-3-5-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-5-2026-12
agent: Codex
---
# Milestone 3.5

## Summary

Implement Milestone 3.5.0 (Phases 15–18): durable event-history rebuild (`rebuildDurableHistory()`), explicit scoped permissions (`verifyScopedPermission()`), worker checkpoint transfer (`transferPlanCheckpoint()`), and local ops view (`buildLocalOpsView()`), plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update.

## Context

We will create `scripts/lib/durable-session.mjs` (registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs`), add unit tests in `scripts/tests/commands.test.mjs`, and close out `3.5.0` in `docs/ROADMAP.md` and `README.md`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/durable-session.mjs` exports `rebuildDurableHistory()`, `verifyScopedPermission()`, `transferPlanCheckpoint()`, and `buildLocalOpsView()`.
- [ ] AC2: `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` include the new module (`25` ESM modules).
- [ ] AC3: `docs/ROADMAP.md` marks 3.5.0 Shipped, `README.md` updates to `3.5.0`, and `node --test scripts/tests/commands.test.mjs` passes.

## Steps

- [ ] Create `scripts/lib/durable-session.mjs` and register in `scripts/workflow-manifest.json` + `scripts/tests/distribution-sync.test.mjs` (AC1, AC2)
- [ ] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3)

## Risks

Obsolete worker claims could overwrite transferred checkpoints; mitigate by checking `claim.owner === client` and `currentHead === expectedHead` in `transferPlanCheckpoint()`.

## Out of scope

Live token monitoring (left to TokenHUD).

## Notes

Approved by user ("Loop through 3.5 and 3.6 using Codex.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
