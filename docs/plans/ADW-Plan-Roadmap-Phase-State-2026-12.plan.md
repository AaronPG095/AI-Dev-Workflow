---
title: Plan - Feature: Roadmap Phase State
ticket: local://ADW:ADW-Plan-Roadmap-Phase-State-2026-12
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Phase-State-2026-12
agent: Codex
branch: feat/roadmap-phase-state
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-phase-state
baseBranch: main
reviewFingerprint: d59e79e8dc907bc2254377cbf0fa12db71b4bb5db6b8743cde1cdd7ddd780d8f
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/98
---
# Roadmap Phase State

## Summary

Share active milestone and phase parsing in `scripts/lib/roadmap-sync.mjs` across `roadmap status`, `sync`, and `check`/`ci-check` so checked entries outside the active milestone/phase no longer mask unchecked entries inside the active phase.

## Context

`checkRoadmapPlanSynced` currently scans the whole `docs/ROADMAP.md` file instead of scoping to `## Active Milestone` (and its active `#### Phase N`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/roadmap-sync.mjs` parses `## Active Milestone` and `#### Phase N` blocks consistently and scopes `checkRoadmapPlanSynced` and `syncRoadmapPlan` to the active milestone/phase. verified: parseActiveMilestonePhases scopes syncRoadmapPlan and checkRoadmapPlanSynced to Active Milestone
- [x] AC2: `adw roadmap status` reports active milestone & per-phase completion counts (`[x]/[total]`), and `ci-check` distinguishes an absent roadmap from one removed at the candidate head. verified: roadmap status prints per-phase [done/total] counts; ci-check distinguishes absent vs removed roadmap
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` and `node --test scripts/tests/*.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass. verified: 39/39 tests and sync.mjs --check --bundle-only . pass

## Steps

- [x] Delegate phase-state parsing, `roadmap status` phase breakdown, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3) verified: completed; 39/39 tests, sync check, and Sol review passed
- [x] Verify `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed; 39/39 tests, sync check, and Sol review passed
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), stamp `review`, and `check` (AC1, AC2, AC3) verified: completed; 39/39 tests, sync check, and Sol review passed

## Risks

Breaking existing `roadmap-sync` tests if phase headers are absent. Mitigated by treating milestones without `#### Phase` headers as a single implicit phase.

## Out of scope

Dry-run loop preview (Slice 2) and bounded loop execution (Slice 3).

## Notes

Aaron's approval: "Good, please implement all remaining"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 22:26 UTC, Codex (review: pass): parseActiveMilestonePhases, roadmap status phase counts, 39/39 tests, and sync check passed [reviewer: codex-sol-phase-state]
