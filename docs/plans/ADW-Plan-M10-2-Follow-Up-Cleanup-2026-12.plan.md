---
title: Plan - Feature: M10.2 Follow-Up Cleanup
ticket: local://ADW:ADW-Plan-M10-2-Follow-Up-Cleanup-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-M10-2-Follow-Up-Cleanup-2026-12
agent: Gemini
branch: chore/m10-2-followup-cleanup
worktree: AI-Dev-Workflow
startedAt: 2026-12-29
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: dfc5b597-2022-41eb-a91d-c28f669f141e
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 972811eab38591f57c86ef0cd34c082b83b48237d228da4374e9ab5bef173f7e
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/199
---
# M10.2 Follow-Up Cleanup

## Summary

Clean up two non-blocking findings from the Milestone `10.2.0` independent review ([PR #198](https://github.com/AaronPG095/AI-Dev-Workflow/pull/198)): remove the unused duplicate `checkDownstreamDrift` export in `scripts/lib/commands/ship-ops.mjs` and correct the off-by-1 line counts in `CHANGELOG.md`.

## Context

- `scripts/lib/commands/ship-ops.mjs:8-21` contains an unused duplicate `export function checkDownstreamDrift`. The active export is in `scripts/lib/commands/review-ship.mjs:13-22` (imported by `scripts/tests/commands.test.mjs:231`).
- `CHANGELOG.md:8` cites `ship-ops.mjs` (`515` lines) and `workspace-eval.mjs` (`354` lines), which are off by 1 from actual file lengths (and `ship-ops.mjs` drops to `500` lines after removing the duplicate export).
- Because `scripts/lib/commands/ship-ops.mjs` is in `WORKFLOW_FILES`, this change uses a plan doc rather than `no-plan`.

## Open questions

None

## Acceptance criteria

- [x] AC1: Remove unused duplicate `export function checkDownstreamDrift` from `scripts/lib/commands/ship-ops.mjs` while keeping the active export in `scripts/lib/commands/review-ship.mjs` intact and passing tests. verified: commands.test.mjs and commands-codex-routing.test.mjs 67/67 passed; active export in review-ship.mjs intact
- [x] AC2: Update `CHANGELOG.md` `[10.2.0]` entry with the exact line counts for `ship-ops.mjs` and `workspace-eval.mjs`. verified: Get-Content confirmed ship-ops.mjs=499 and workspace-eval.mjs=353, matching CHANGELOG.md

## Steps

- [x] Remove unused duplicate `checkDownstreamDrift` from `scripts/lib/commands/ship-ops.mjs`. (AC1)
- [x] Update `CHANGELOG.md` `10.2.0` module line counts to match actual file lengths. (AC2)
- [x] Run verification tests and doctor checks. (AC1, AC2)

## Risks

If `ship-ops.mjs` unexpectedly relied on the duplicate export or another caller imported it directly, `commands.test.mjs` or `commands-codex-routing.test.mjs` would fail.

## Out of scope

No behavior changes, no changes to `review-ship.mjs`, no changes to `workspace-eval.mjs`.

## Notes

> User approval (2026-12-29): "Complete all follow-ups."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-29 10:13 UTC, Gemini (review: pass): Removed the unused duplicate checkDownstreamDrift export from ship-ops.mjs (preserving the active export in review-ship.mjs) and corrected CHANGELOG.md [10.2.0] line counts to 499 and 353 with no unintended edits or regressions. [reviewer: dfc5b597-2022-41eb-a91d-c28f669f141e]
- 2026-12-29 10:14 UTC, Gemini (review: pass): Removed unused duplicate checkDownstreamDrift export from ship-ops.mjs, updated CHANGELOG.md [10.2.0] line counts to 499 and 353, and synced docs/ROADMAP.md completion entry (1d5a354) with no regressions. [reviewer: dfc5b597-2022-41eb-a91d-c28f669f141e]
