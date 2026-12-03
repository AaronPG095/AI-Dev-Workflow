---
title: Plan - Process: Release Closeout 0.9.0
ticket: local://ADW:ADW-Plan-Release-Closeout-0-9-0-2026-12
status: planned
priority: high
state: flow
due: 
appetite: S
version: 0.9.0
impact: none
devTicketKey: ADW:ADW-Plan-Release-Closeout-0-9-0-2026-12
agent: Codex
---
# Release Closeout 0.9.0

## Summary

Close out release train 0.9.0, reconcile docs/ROADMAP.md and CHANGELOG.md, update currentVersion in scripts/ticket.config.json, and verify all release gates.

## Context

Plans in release train 0.9.0 (3 total, 0 still open):
- `docs/plans/ADW-Plan-Workflow-V5-Execution-UX-2026-12.plan.md` (ready, impact: minor) — Plan - Feature: Workflow V5 Execution UX
- `docs/plans/ADW-Plan-Workflow-V5-Skills-And-Prompt-Hardening-2026-12.plan.md` (ready, impact: minor) — Plan - Feature: Workflow V5 Skills And Prompt Hardening
- `docs/plans/ADW-Plan-Workflow-V5-Takeover-And-Templates-2026-12.plan.md` (ready, impact: minor) — Plan - Feature: Workflow V5 Takeover And Templates

## Open questions

None

## Acceptance criteria

- [ ] AC1: All plans targeting version `0.9.0` are closed out and `node scripts/ticket.mjs release status 0.9.0` reports 0 open/in-progress plans.
- [ ] AC2: `CHANGELOG.md` contains the generated `## [0.9.0]` section via `node scripts/ticket.mjs release notes 0.9.0 --write`.
- [ ] AC3: `docs/ROADMAP.md` marks `0.9.0` as Shipped and `scripts/ticket.config.json` updates `versioning.currentVersion` to `0.9.0`.
- [ ] AC4: Full verification (`node scripts/ticket.mjs verify --all`) passes cleanly on the release closeout branch.

## Steps

- [ ] Verify all train plans for 0.9.0 are closed out with `node scripts/ticket.mjs release status 0.9.0` (AC1)
- [ ] Generate and write release notes to CHANGELOG.md with `node scripts/ticket.mjs release notes 0.9.0 --write` (AC2)
- [ ] Update docs/ROADMAP.md and set `versioning.currentVersion` to `0.9.0` in `scripts/ticket.config.json` (AC3)
- [ ] Run `node scripts/ticket.mjs verify --all` and record verification evidence (AC4)

## Risks

Shipping a release while a train plan is still in-progress or unverified — mitigated by checking `release status` in AC1 before writing release notes.

## Out of scope

Features assigned to subsequent release trains.

## Notes

Scaffolded via `node scripts/ticket.mjs release closeout 0.9.0`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
