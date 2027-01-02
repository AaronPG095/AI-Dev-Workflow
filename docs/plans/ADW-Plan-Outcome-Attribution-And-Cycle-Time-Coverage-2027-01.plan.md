---
title: Plan - Feature: Outcome Attribution And Cycle Time Coverage
ticket: local://ADW:ADW-Plan-Outcome-Attribution-And-Cycle-Time-Coverage-2027-01
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Outcome-Attribution-And-Cycle-Time-Coverage-2027-01
agent: Codex
branch: feat/outcome-attribution-cycle-coverage
worktree: AI-Dev-Workflow
startedAt: 2027-01-02
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: e92f29188f13ceaf4886554f78e623ae115f31d6
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
reviewedBy: Codex
reviewVerdict: warn
reviewModel: gpt-6.3-astra
reviewSession: 01a2d644-2b80-71b3-9c16-8c55f18b26a5
reviewProvenance: codex-exec
baseBranch: main
reviewFingerprint: fc4fbe9ffb63fb3d8cbec702e0e1a3b15387eebf67d830583f8a428492cd95ea
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/215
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

- [x] AC1: `collectRepoStats()` in `scripts/lib/repo-stats.mjs` builds `firstCommitDateByFile` alongside `commitDateByFile` (zero extra git calls), falls back to `firstCommitDateByFile.get(p.rel)` when `p.meta.startedAt` is missing for completed (`done`/`shipped`/`merged`) plans, and returns `cycleTimeDays.coverage` (`{ measured, totalCompleted, pct }`). verified: repo-stats.mjs builds firstCommitDateByFile alongside commitDateByFile (zero extra git calls), falls back when startedAt is missing on completed plans, and returns cycleTimeDays.coverage (live ADW: 138/142 = 97.2%; fleet jumped 5/14 -> 9/14)
- [x] AC2: `collectRepoStats()` tracks `reviews.recentSelfReviews` (counting self-reviews on non-archived plans OR plans whose `endMs || startMs || commitDateByFile.get(p.rel)` is within the `days` cutoff window when `days > 0`, and all self-reviews when `days === 0` only for non-archived plans? No — clearly: count self-reviews where `!isArchived || (cutoffMs > 0 && planDateMs >= cutoffMs)`) alongside `reviews.selfReviews`, and `printRepoStatsReport()` in `scripts/lib/commands/stats.mjs` displays `recentSelfReviews` when `rv.selfReviews > 0` and cycle-time coverage when `ct.sampleSize > 0`. verified: repo-stats.mjs tracks reviews.recentSelfReviews and stats.mjs displays cycle-time coverage and [N recent] self-reviews
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` cover `firstCommitDateByFile` fallback, `cycleTimeDays.coverage`, and `reviews.recentSelfReviews` (old archived self-review excluded, recent/non-archived self-review counted); `commands.test.mjs`, `quality-gates-metrics.test.mjs`, `sync.mjs . --check --bundle-only`, `eval --strict`, and `roadmap lint --strict` all pass; live `stats --fleet --days 28 --compact` shows improved cycle-time coverage. verified: commands.test.mjs and quality-gates-metrics.test.mjs passed 48/48; bundle up to date; eval --strict 26/26; roadmap lint 0 warnings; live stats verified

## Steps

- [x] Implement `firstCommitDateByFile` fallback, `cycleTimeDays.coverage`, and `reviews.recentSelfReviews` in `scripts/lib/repo-stats.mjs`. (AC1, AC2) verified: All implementation steps completed by gpt-6-luna and verified
- [x] Surface cycle-time coverage and `recentSelfReviews` in `scripts/lib/commands/stats.mjs`. (AC2) verified: All implementation steps completed by gpt-6-luna and verified
- [x] Add unit tests in `scripts/tests/commands.test.mjs` and verify full checks + live fleet stats. (AC3) verified: All implementation steps completed by gpt-6-luna and verified

## Risks

- **Altering existing fixture cycle-time expectations:** Mitigated by keeping `p.meta.startedAt` strictly higher priority than `firstCommitDateByFile` and running `quality-gates-metrics.test.mjs`.
- **Single-commit squash-merged plans inflating `n` with `0d`:** Expected and honest when `firstCommit === lastCommit` (records `0` days), accurately reflecting completed plans rather than hiding them as `n/a`.

## Out of scope

No `MCP-Audit` pilot changes (eligibility gate not met), no downstream repo writes, no new npm dependencies, and no lifting of `HOLD FLEET ROLLOUT` on `codex-driver.mjs` (live Antigravity telemetry still pending).

## Notes

> User approval (2027-01-02): "4, then 2, then 1 /adw-loop with codex" (Delegated build to `gpt-6-luna` and independent review to `gpt-6.3-astra` via `review --codex`.)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2027-01-02 11:55 UTC, Codex (review: block): Restrict cycle-time samples to completed plans and handle same-day Git timestamps against date-only completion metadata. Add regression tests for both cases before approval. (model: gpt-6.3-astra)
- 2027-01-02 11:59 UTC, Codex (review: warn): AC1–AC3 are satisfied statically. Isolate the cycle-time fallback from escaped-defect attribution to avoid unintended metric changes. [reviewer: 01a2d644-2b80-71b3-9c16-8c55f18b26a5] (model: gpt-6.3-astra)
