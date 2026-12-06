---
title: Plan - Process: Release Closeout 1.2.0
ticket: local://ADW:ADW-Plan-Release-Closeout-1-2-0-2026-12
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Release-Closeout-1-2-0-2026-12
agent: Codex
branch: release/1.2.0
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a24c80-f767-7900-ac1d-23e2bf78d803
baseBranch: main
reviewFingerprint: 5944a490318414a2a22793d6e924c4ccce39f48503d8ae745d3d823ed17f6883
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/94
---
# Release Closeout 1.2.0

## Summary

Close out milestone `1.2.0` (`Codex Efficiency V2` — PR #91 `codex-audit` + `route -m`, PR #93 `--dedupe-skills` + multi-skill hook guard + `stats --codex`), move `1.2.0` to `Shipped Milestones` in `docs/ROADMAP.md`, and update `CHANGELOG.md` and `scripts/ticket.config.json` (`1.2.0` / `1.3.0`).

## Context

All 4 items of `1.2.0` are implemented, verified (`119/119` tests), and measured (`~25,350 -> 13,983` Sol / `10,313` Luna tokens).

## Open questions

None

## Acceptance criteria

- [x] AC1: `docs/ROADMAP.md` checks off all `1.2.0` items and moves `1.2.0` to `Shipped Milestones`. verified: docs/ROADMAP.md marks 1.2.0 Shipped with all 4 items checked off
- [x] AC2: `CHANGELOG.md` and `scripts/ticket.config.json` reflect `1.2.0` shipped and `1.3.0` activeTrain. verified: CHANGELOG.md and scripts/ticket.config.json updated to 1.2.0 / 1.3.0
- [x] AC3: `node scripts/sync.mjs --check --bundle-only .` and independent Sol review pass. verified: sync.mjs --check --bundle-only . exits 0

## Steps

- [x] Update `docs/ROADMAP.md`, `CHANGELOG.md`, and `scripts/ticket.config.json` (AC1, AC2) verified: completed
- [x] Verify `node scripts/sync.mjs --check --bundle-only .` and run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`) (AC3) verified: completed

## Risks

Stale version metadata if `CHANGELOG.md` and `ticket.config.json` diverge. Mitigated by `sync.mjs --check --bundle-only .` and independent Sol review.

## Out of scope

Modularizing `scripts/ticket.mjs` (handled in Phase 3 PR).

## Notes

Aaron's approval: "Do all."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 17:58 UTC, Codex (review: pass): 1.2.0 moved under Shipped Milestones and plan path fixed; CHANGELOG, ticket.config.json, and sync check verified [reviewer: 01a24c80-f767-7900-ac1d-23e2bf78d803]
