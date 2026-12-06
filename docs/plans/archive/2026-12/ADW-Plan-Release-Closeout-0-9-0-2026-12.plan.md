---
title: Plan - Process: Release Closeout 0.9.0
ticket: local://ADW:ADW-Plan-Release-Closeout-0-9-0-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: S
version: 0.9.0
impact: none
devTicketKey: ADW:ADW-Plan-Release-Closeout-0-9-0-2026-12
agent: Codex
branch: release/v0.9.0
worktree: AI-Dev-Workflow
startedAt: 2026-12-03
reviewedBy: Codex
reviewVerdict: warn
reviewSession: 01a23c88-07c3-7ba3-b7f3-c153958f25ed
reviewModel: gpt-6.2-sol
baseBranch: main
reviewFingerprint: 6883a1ff36eea71d7c117bd2c6af42329d4a5c4919f18525bf07f9bd6f19a5f4
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/77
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

- [x] AC1: All plans targeting version `0.9.0` are closed out and `node scripts/ticket.mjs release status 0.9.0` reports 0 open/in-progress plans. verified: release status 0.9.0 shows 0 open plans; CHANGELOG.md and docs/ROADMAP.md updated
- [x] AC2: `CHANGELOG.md` contains the generated `## [0.9.0]` section via `node scripts/ticket.mjs release notes 0.9.0 --write`. verified: release status 0.9.0 shows 0 open plans; CHANGELOG.md and docs/ROADMAP.md updated
- [x] AC3: `docs/ROADMAP.md` marks `0.9.0` as Shipped and `scripts/ticket.config.json` updates `versioning.currentVersion` to `0.9.0`. verified: release status 0.9.0 shows 0 open plans; CHANGELOG.md and docs/ROADMAP.md updated
- [x] AC4: Full verification (`node scripts/ticket.mjs verify --all`) passes cleanly on the release closeout branch. verified: release status 0.9.0 shows 0 open plans; CHANGELOG.md and docs/ROADMAP.md updated

## Steps

- [x] Verify all train plans for 0.9.0 are closed out with `node scripts/ticket.mjs release status 0.9.0` (AC1) verified: completed
- [x] Generate and write release notes to CHANGELOG.md with `node scripts/ticket.mjs release notes 0.9.0 --write` (AC2) verified: completed
- [x] Update docs/ROADMAP.md and set `versioning.currentVersion` to `0.9.0` in `scripts/ticket.config.json` (AC3) verified: completed
- [x] Run `node scripts/ticket.mjs verify --all` and record verification evidence (AC4) verified: completed

## Risks

Shipping a release while a train plan is still in-progress or unverified — mitigated by checking `release status` in AC1 before writing release notes.

## Out of scope

Features assigned to subsequent release trains.

## Notes

Scaffolded via `node scripts/ticket.mjs release closeout 0.9.0`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-03 15:32 UTC, Codex (review: warn): CHANGELOG.md, currentVersion 0.9.0, activeTrain 1.0.0, and docs/ROADMAP.md verified; bundle check passes. [reviewer: 01a23c88-07c3-7ba3-b7f3-c153958f25ed] (model: gpt-6.2-sol)
