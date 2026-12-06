---
title: Plan - Process: Release Closeout 1.1.0
ticket: local://ADW:ADW-Plan-Release-Closeout-1-1-0-2026-12
status: planned
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Release-Closeout-1-1-0-2026-12
agent: Gemini
---
# Release Closeout 1.1.0

## Summary

Close out milestone `1.1.0` (`adw init` + `SessionStart` guard in PR #87, `recursive-improve` skill in PR #88), update `CHANGELOG.md` and `scripts/ticket.config.json` (`1.1.0` / `1.2.0`), and add `1.2.0` (`Codex Efficiency V2 — High-Leverage Token & Orchestration Overhaul`) as the new Active Milestone in `docs/ROADMAP.md`.

## Context

Both `1.1.0` deliverables are implemented and verified. Next milestone `1.2.0` targets the ~25k Turn-1 floor, model defaults, turn-multiplication loops, and parent+worker telemetry in Codex.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `docs/ROADMAP.md` marks `1.1.0` Shipped and adds `1.2.0` (`Codex Efficiency V2`) as Active Milestone.
- [ ] AC2: `CHANGELOG.md` and `scripts/ticket.config.json` reflect `1.1.0` shipped and `1.2.0` activeTrain.
- [ ] AC3: `node --test --test-name-pattern="T1\.5:|init|session-start|workflow skills" scripts/ticket.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Update `docs/ROADMAP.md` with `1.1.0` Shipped and `1.2.0` Active Milestone (AC1)
- [ ] Update `CHANGELOG.md` and `scripts/ticket.config.json` (AC2)
- [ ] Verify tests/sync, run independent review, stamp `review`, and `check` (AC3)

## Risks

Stale roadmap or version metadata if `CHANGELOG.md` and `ticket.config.json` diverge. Mitigated by `sync.mjs --check --bundle-only .` and independent review.

## Out of scope

Implementing `1.2.0` Codex Efficiency V2 changes (separate PRs).

## Notes

Aaron's approval: "All right, I've reset my Codex usage. Please add the Codex fixes, improvements, etc. etc. to the roadmap. And then focus on shipping the remaining milestones in the plan here in anti-gravity"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
