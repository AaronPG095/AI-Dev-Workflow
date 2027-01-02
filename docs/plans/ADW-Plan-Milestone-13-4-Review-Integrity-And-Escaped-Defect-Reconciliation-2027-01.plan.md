---
title: Plan - Feature: Milestone 13.4 Review Integrity And Escaped Defect Reconciliation
ticket: local://ADW:ADW-Plan-Milestone-13-4-Review-Integrity-And-Escaped-Defect-Reconciliation-2027-01
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 13.4.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-13-4-Review-Integrity-And-Escaped-Defect-Reconciliation-2027-01
agent: Gemini
branch: feat/m13-4-review-integrity-reconciliation
worktree: AI-Dev-Workflow
startedAt: 2027-01-02
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a2d6c6-888c-7a93-822e-4616029a4194
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: a514c2369d56aa7c90bcfabf257faf316335ba04b3c0bdda3e68a02cb0a5305f
---
# Milestone 13.4 Review Integrity And Escaped Defect Reconciliation

## Summary

Reconcile all `6` ADW self-reviews reported in 90-day stats (`docs/audits/review-integrity-2027-01.md`), classify the `3` fleet escaped defects (`TokenHUD` ×2, `ContextPlane` ×1) without inferring causation, and fix the stale `meta.reviewSelfReason` attribution bug in `scripts/lib/repo-stats.mjs`.

## Context

- `stats --days 90` reported `selfReviews=6, recentSelfReviews=6`, even though `allowSelfReview: false` has been enforced since `2026-11-16 14:48 UTC`.
- Inspection of `docs/plans/archive/2026-11/` shows:
  - `5` pre-enforcement `[self-review: ...]` entries dated `2026-11-13` to `2026-11-16 13:30 UTC` (one mistakenly tagged independent re-review).
  - `1` attribution bug: `ADW-Plan-Enforce-Independent-Subagent-Reviews-2026-11` has an independent review (`[reviewer: faf669ac-52b3-4777-9fe0-c3ec42ccc138]`) in its progress log, yet `scripts/lib/repo-stats.mjs:234` fell back to stale `p.meta.reviewSelfReason` because `selfMatches.length === 0`.
- Fleet 28-day escaped defects (`n=3`) are all same-day (`+0d` to `+0.2d`) follow-up hardening/review-fix plans (`TokenHUD` ×2, `ContextPlane` ×1).

## Open questions

None.

## Acceptance criteria

- [x] AC1: `docs/audits/review-integrity-2027-01.md` classifies all `6` ADW self-reviews (5 historical pre-enforcement, 1 stale `reviewSelfReason` attribution bug) and all `3` fleet escaped defects without assuming causation. verified: commands.test.mjs 38/38, eval --tasks 8/8, roadmap lint 127L 0W
- [x] AC2: `scripts/lib/repo-stats.mjs` only falls back to `p.meta.reviewSelfReason` when the progress log has no review entries (`reviewMatches.length === 0`), preventing stale frontmatter from miscounting independently reviewed plans. verified: commands.test.mjs 38/38, eval --tasks 8/8, roadmap lint 127L 0W
- [x] AC3: Regression test in `scripts/tests/commands.test.mjs` proves a plan with `[reviewer: ...]` in its progress log and stale `reviewSelfReason` in frontmatter counts `selfReviews === 0`. verified: commands.test.mjs 38/38, eval --tasks 8/8, roadmap lint 127L 0W
- [x] AC4: `commands.test.mjs`, `eval --tasks`, and `roadmap lint --strict` all pass cleanly. verified: commands.test.mjs 38/38, eval --tasks 8/8, roadmap lint 127L 0W

## Steps

- [x] Create `docs/audits/review-integrity-2027-01.md` classifying all 6 ADW self-reviews and 3 fleet escaped defects (AC1) verified: commands.test.mjs 38/38, eval --tasks 8/8, roadmap lint 127L 0W
- [x] Fix `scripts/lib/repo-stats.mjs` `reviewSelfReason` fallback guard when `reviewMatches.length > 0` (AC2) verified: commands.test.mjs 38/38, eval --tasks 8/8, roadmap lint 127L 0W
- [x] Add regression test in `scripts/tests/commands.test.mjs` for stale `reviewSelfReason` on an independently reviewed plan (AC3, AC4) verified: commands.test.mjs 38/38, eval --tasks 8/8, roadmap lint 127L 0W
- [x] Verify tests, `eval --tasks`, and `roadmap lint --strict` (AC4) verified: commands.test.mjs 38/38, eval --tasks 8/8, roadmap lint 127L 0W

## Risks

- Changing `reviewSelfReason` fallback must still count genuinely self-reviewed plans that have `reviewMatches.length === 0` (metadata-only plans).

## Out of scope

- Rewriting archived November 2026 plan files.
- Cross-repo code edits inside `TokenHUD` or `ContextPlane` (`v11.3` tracks ContextPlane's post-mortem).

## Notes

Approved by Aaron (`2027-01-02`): "Seed all repo roadmaps with the relevant changes/improvements, including the new tool suggestions. Then adw-loop through all AI dev workflow milestones that remain with codex."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2027-01-02 14:21 UTC, Codex (review: pass): Audit classifies all 6 ADW self-reviews and 3 fleet escaped defects without assuming causation; repo-stats fallback fix and regression tests pass. [reviewer: 01a2d6c6-888c-7a93-822e-4616029a4194]
