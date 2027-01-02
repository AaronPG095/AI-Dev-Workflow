---
title: Plan - Feature: Outcome Attribution And Cycle Time Coverage
ticket: local://ADW:ADW-Plan-Outcome-Attribution-And-Cycle-Time-Coverage-2027-01
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Outcome-Attribution-And-Cycle-Time-Coverage-2027-01
agent: Codex
---
# Outcome Attribution And Cycle Time Coverage

## Summary

Close the outcome-attribution gaps identified by the Astra 6.3 `/adw-system-radar --codex` run (`4 → 2 → 1`): add zero-extra-cost `firstCommitDateByFile` fallback and `cycleTimeDays.coverage` to `collectRepoStats()` so repos missing `startedAt` still report cycle times, and add `reviews.recentSelfReviews` so archived pre-enforcement self-reviews (`2026-11-13` to `2026-11-16`, `0` recent) are clearly distinguished from live bypasses.

## Context

- Step 4 reconciliation verified all 5 historical self-reviews (`1.8%`) in `AI-Dev-Workflow` are archived plans from `2026-11-13` to `2026-11-16` (`0` recent/live bypasses → Gate A stays `YELLOW`).
- Step 2 `MCP-Audit` pilot eligibility gate verified top review blocks are distinct credential-leak / file-identity-race / supply-chain findings (`0` escaped defects) — no single preventable deterministic check repeats across `>= 3` plans, so the pilot is cleanly skipped.
- `scripts/lib/repo-stats.mjs:124-175` computes `commitDateByFile` (latest commit per file) from `parseGitCommitLog`, ignores the earliest commit (`firstCommitDateByFile`), and drops cycle times whenever `p.meta.startedAt` is absent (causing `-` across 8/14 repos).
- `scripts/lib/commands/stats.mjs:96-110` displays `Cycle time:` without coverage and `Reviews:` without distinguishing recent vs. archived self-reviews.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `collectRepoStats()` in `scripts/lib/repo-stats.mjs` builds `firstCommitDateByFile` alongside `commitDateByFile` (zero extra git calls), falls back to `firstCommitDateByFile.get(p.rel)` when `p.meta.startedAt` is missing for completed (`done`/`shipped`/`merged`) plans, and returns `cycleTimeDays.coverage` (`{ measured, totalCompleted, pct }`).
- [ ] AC2: `collectRepoStats()` tracks `reviews.recentSelfReviews` (counting self-reviews on non-archived plans OR plans whose `endMs || startMs || commitDateByFile.get(p.rel)` is within the `days` cutoff window when `days > 0`, and all self-reviews when `days === 0` only for non-archived plans? No — clearly: count self-reviews where `!isArchived || (cutoffMs > 0 && planDateMs >= cutoffMs)`) alongside `reviews.selfReviews`, and `printRepoStatsReport()` in `scripts/lib/commands/stats.mjs` displays `recentSelfReviews` when `rv.selfReviews > 0` and cycle-time coverage when `ct.sampleSize > 0`.
- [ ] AC3: Unit tests in `scripts/tests/commands.test.mjs` cover `firstCommitDateByFile` fallback, `cycleTimeDays.coverage`, and `reviews.recentSelfReviews` (old archived self-review excluded, recent/non-archived self-review counted); `commands.test.mjs`, `quality-gates-metrics.test.mjs`, `sync.mjs . --check --bundle-only`, `eval --strict`, and `roadmap lint --strict` all pass; live `stats --fleet --days 28 --compact` shows improved cycle-time coverage.

## Steps

- [ ] Implement `firstCommitDateByFile` fallback, `cycleTimeDays.coverage`, and `reviews.recentSelfReviews` in `scripts/lib/repo-stats.mjs`. (AC1, AC2)
- [ ] Surface cycle-time coverage and `recentSelfReviews` in `scripts/lib/commands/stats.mjs`. (AC2)
- [ ] Add unit tests in `scripts/tests/commands.test.mjs` and verify full checks + live fleet stats. (AC3)

## Risks

- **Altering existing fixture cycle-time expectations:** Mitigated by keeping `p.meta.startedAt` strictly higher priority than `firstCommitDateByFile` and running `quality-gates-metrics.test.mjs`.
- **Single-commit squash-merged plans inflating `n` with `0d`:** Expected and honest when `firstCommit === lastCommit` (records `0` days), accurately reflecting completed plans rather than hiding them as `n/a`.

## Out of scope

No `MCP-Audit` pilot changes (eligibility gate not met), no downstream repo writes, no new npm dependencies, and no lifting of `HOLD FLEET ROLLOUT` on `codex-driver.mjs` (live Antigravity telemetry still pending).

## Notes

> User approval (2027-01-02): "4, then 2, then 1 /adw-loop with codex" (Delegated build to `gpt-6-luna` and independent review to `gpt-6.3-astra` via `review --codex`.)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
