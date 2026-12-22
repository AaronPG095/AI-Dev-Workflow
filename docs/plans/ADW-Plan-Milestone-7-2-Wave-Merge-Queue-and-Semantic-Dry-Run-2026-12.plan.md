---
title: Plan - Feature: Milestone 7.2 Wave Merge Queue and Semantic Dry Run
ticket: local://ADW:ADW-Plan-Milestone-7-2-Wave-Merge-Queue-and-Semantic-Dry-Run-2026-12
status: planned
priority: high
state: flow
due: 
appetite: M
version: 7.2.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-7-2-Wave-Merge-Queue-and-Semantic-Dry-Run-2026-12
agent: Gemini
---
# Milestone 7.2 Wave Merge Queue and Semantic Dry Run

## Summary

Add `scripts/lib/wave-queue.mjs` providing hotspot contention partitioning (`detectHotspotConflicts`) and disposable-worktree semantic integration dry-runs (`runSemanticIntegrationDryRun`), wire both into `wave` (`--verify-integration`), register in `scripts/workflow-manifest.json`, and promote `7.2.0` to `## Recently Shipped`.

## Context

- Parallel wave worktrees can collide on hotspot files (`docs/ROADMAP.md`, `scripts/workflow-manifest.json`, `package.json`) or pass individual checks while breaking semantically when merged together.
- `scripts/tests/distribution-sync.test.mjs:1074` characterizes the exact `scripts/lib/*` count (`40 → 41`).

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/wave-queue.mjs` exports `DEFAULT_HOTSPOT_FILES`, `detectHotspotConflicts`, and `runSemanticIntegrationDryRun` (always cleaning up temporary worktrees/branches in `finally`).
- [ ] AC2: `wave` reports hotspot conflicts and `wave --verify-integration` runs `runSemanticIntegrationDryRun`, exiting non-zero on conflict or verification failure.
- [ ] AC3: `scripts/workflow-manifest.json`, `distribution-sync.test.mjs:1074` (`40 → 41`), `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `7.2.0` shipped (`Active milestone: None currently active.`).
- [ ] AC4: Full test suite (`node --test scripts/tests/*.test.mjs`), `doctor`, `hygiene`, `eval --strict`, `eval --tasks`, `roadmap lint --strict`, and `sync.mjs . --check --bundle-only` all pass.

## Steps

- [ ] Create `scripts/lib/wave-queue.mjs` and `scripts/tests/wave-queue.test.mjs` (AC1)
- [ ] Wire `detectHotspotConflicts` and `--verify-integration` into `fleet-roadmap.mjs` and `BOOLEAN_FLAGS` in `ticket.mjs` (AC2)
- [ ] Update manifest, `distribution-sync.test.mjs`, `README.md`, `CHANGELOG.md`, `ticket.config.json`, and `docs/ROADMAP.md` (AC3)
- [ ] Run full test suite and verification checks (AC4)

## Risks

- Temporary integration worktree or branch left behind on merge conflict or verify failure; mitigated by `try / finally` cleanup with `--force`.
- Existing `wave` dashboard tests affected by output changes; mitigated by keeping default output unchanged when no conflicts exist and running `fleet-worktrees.test.mjs` + full suite.

## Out of scope

- `## Backlog (Unassigned)` items.

## Notes

- Approval: Aaron replied `"/adw-loop Through all remaining milestones in the roadmap using antigravity."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
