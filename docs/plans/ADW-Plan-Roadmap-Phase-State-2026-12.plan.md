---
title: Plan - Feature: Roadmap Phase State
ticket: local://ADW:ADW-Plan-Roadmap-Phase-State-2026-12
status: planned
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Phase-State-2026-12
agent: Codex
---
# Roadmap Phase State

## Summary

Share active milestone and phase parsing in `scripts/lib/roadmap-sync.mjs` across `roadmap status`, `sync`, and `check`/`ci-check` so checked entries outside the active milestone/phase no longer mask unchecked entries inside the active phase.

## Context

`checkRoadmapPlanSynced` currently scans the whole `docs/ROADMAP.md` file instead of scoping to `## Active Milestone` (and its active `#### Phase N`).

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/roadmap-sync.mjs` parses `## Active Milestone` and `#### Phase N` blocks consistently and scopes `checkRoadmapPlanSynced` and `syncRoadmapPlan` to the active milestone/phase.
- [ ] AC2: `adw roadmap status` reports active milestone & per-phase completion counts (`[x]/[total]`), and `ci-check` distinguishes an absent roadmap from one removed at the candidate head.
- [ ] AC3: Unit tests in `scripts/tests/commands.test.mjs` and `node --test scripts/tests/*.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Delegate phase-state parsing, `roadmap status` phase breakdown, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3)
- [ ] Verify `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC3)
- [ ] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), stamp `review`, and `check` (AC1, AC2, AC3)

## Risks

Breaking existing `roadmap-sync` tests if phase headers are absent. Mitigated by treating milestones without `#### Phase` headers as a single implicit phase.

## Out of scope

Dry-run loop preview (Slice 2) and bounded loop execution (Slice 3).

## Notes

Aaron's approval: "Good, please implement all remaining"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
