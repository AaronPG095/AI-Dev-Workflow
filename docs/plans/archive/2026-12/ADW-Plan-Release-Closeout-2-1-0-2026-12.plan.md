---
title: Plan - Release: Release Closeout 2.1.0
ticket: local://ADW:ADW-Plan-Release-Closeout-2-1-0-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 2.1.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Release-Closeout-2-1-0-2026-12
agent: Gemini
branch: release/2.1.0
worktree: AI-Dev-Workflow
startedAt: 2026-12-09
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: d52773ce-8e1a-4a91-93e2-e520e67a7eec
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: fc8879e9ee6e8353305f7880cae8d0abb66b66028cc5a61dc5dbb093b35eabc0
---
# Release Closeout 2.1.0

## Summary

Close out Milestone `2.1.0` in `docs/ROADMAP.md` (marking all 4 phases `[x]` and `2.1.0` `Shipped`), promote `2.2.0` to `Active Milestone`, and update `scripts/ticket.config.json` (`currentVersion: "2.1.0"`, `activeTrain: "2.2.0"`).

## Context

- All 4 phases of `2.1.0` (plus `adw help` / `/adw-*` slash commands) are merged on `main` (`88b4317`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `docs/ROADMAP.md` marks `2.1.0` `Shipped` with all phases `[x]` and promotes `2.2.0` to `Active Milestone`. verified: ROADMAP.md and ticket.config.json updated
- [x] AC2: `scripts/ticket.config.json` sets `currentVersion: "2.1.0"` and `activeTrain: "2.2.0"`. verified: ROADMAP.md and ticket.config.json updated
- [x] AC3: `node scripts/ticket.mjs roadmap status` shows `Active Milestone: 2.2.0` and `node scripts/sync.mjs --check --bundle-only .` passes. verified: ROADMAP.md and ticket.config.json updated

## Steps

- [x] Step 1: Update `docs/ROADMAP.md` and `scripts/ticket.config.json` (satisfies AC1, AC2). verified: roadmap status and bundle check pass
- [x] Step 2: Verify `roadmap status` and bundle check (satisfies AC3). verified: roadmap status and bundle check pass

## Risks

- None; release closeout.

## Out of scope

- Implementing `2.2.0` phases.

## Progress log

- 2026-12-09 11:25 UTC, Gemini (review: warn): 2.1.0 marked Shipped, 2.2.0 promoted to Active Milestone; fixed Upcoming Milestones header and closeout placement. [reviewer: d52773ce-8e1a-4a91-93e2-e520e67a7eec]
