---
title: Plan - Feature: Milestone 7.2 Wave Merge Queue and Semantic Dry Run
ticket: local://ADW:ADW-Plan-Milestone-7-2-Wave-Merge-Queue-and-Semantic-Dry-Run-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: M
version: 7.2.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-7-2-Wave-Merge-Queue-and-Semantic-Dry-Run-2026-12
agent: Gemini
branch: feat/m7-2-wave-merge-queue-and-dry-run
worktree: AI-Dev-Workflow
startedAt: 2026-12-23
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 1aace132-5e1c-4214-8bfc-c090d0694b8e
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 0b8fa9e79eee092b3f3b11a9f944fdbd684d1fc2eda1d0e9c713f2bc83d22d2d
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/188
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

- [x] AC1: `scripts/lib/wave-queue.mjs` exports `DEFAULT_HOTSPOT_FILES`, `detectHotspotConflicts`, and `runSemanticIntegrationDryRun` (always cleaning up temporary worktrees/branches in `finally`). verified: scripts/lib/wave-queue.mjs created; wave-queue.test.mjs 3/3 passed (cleanup verified in finally)
- [x] AC2: `wave` reports hotspot conflicts and `wave --verify-integration` runs `runSemanticIntegrationDryRun`, exiting non-zero on conflict or verification failure. verified: detectHotspotConflicts and --verify-integration wired in fleet-roadmap.mjs and ticket.mjs BOOLEAN_FLAGS
- [x] AC3: `scripts/workflow-manifest.json`, `distribution-sync.test.mjs:1074` (`40 → 41`), `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `7.2.0` shipped (`Active milestone: None currently active.`). verified: manifest updated, distribution-sync 40->41 (maxFiles: 100), README/CHANGELOG/config/ROADMAP synced and 7.2.0 promoted
- [x] AC4: Full test suite (`node --test scripts/tests/*.test.mjs`), `doctor`, `hygiene`, `eval --strict`, `eval --tasks`, `roadmap lint --strict`, and `sync.mjs . --check --bundle-only` all pass. verified: 246/246 tests green, doctor 4/4, hygiene clean, eval --strict 24/24, eval --tasks 8/8, roadmap lint --strict 0 warnings, bundle up to date

## Steps

- [x] Create `scripts/lib/wave-queue.mjs` and `scripts/tests/wave-queue.test.mjs` (AC1) verified: Milestone 7.2 complete and verified
- [x] Wire `detectHotspotConflicts` and `--verify-integration` into `fleet-roadmap.mjs` and `BOOLEAN_FLAGS` in `ticket.mjs` (AC2) verified: Milestone 7.2 complete and verified
- [x] Update manifest, `distribution-sync.test.mjs`, `README.md`, `CHANGELOG.md`, `ticket.config.json`, and `docs/ROADMAP.md` (AC3) verified: Milestone 7.2 complete and verified
- [x] Run full test suite and verification checks (AC4) verified: Milestone 7.2 complete and verified

## Risks

- Temporary integration worktree or branch left behind on merge conflict or verify failure; mitigated by `try / finally` cleanup with `--force`.
- Existing `wave` dashboard tests affected by output changes; mitigated by keeping default output unchanged when no conflicts exist and running `fleet-worktrees.test.mjs` + full suite.

## Out of scope

- `## Backlog (Unassigned)` items.

## Notes

- Approval: Aaron replied `"/adw-loop Through all remaining milestones in the roadmap using antigravity."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 23:09 UTC, Gemini (review: pass): AC1-AC4 verified; guaranteed finally cleanup, hotspot queue & --verify-integration wired, 246/246 tests green, clean 7.2.0 promotion [reviewer: 1aace132-5e1c-4214-8bfc-c090d0694b8e]
