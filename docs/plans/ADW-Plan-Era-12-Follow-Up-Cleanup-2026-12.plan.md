---
title: Plan - Feature: Era 12 Follow-Up Cleanup
ticket: local://ADW:ADW-Plan-Era-12-Follow-Up-Cleanup-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Era-12-Follow-Up-Cleanup-2026-12
agent: Gemini
branch: fix/era-12-followup-cleanup
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: 1cf1f7cd788f2bcdecff2c7756ff29538a15cbe8
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
reviewedBy: Codex
reviewVerdict: pass
reviewModel: gpt-6.3-astra
reviewSession: 01a2c834-fd75-70d0-a10d-ebf5c014e774
reviewProvenance: codex-exec
baseBranch: main
reviewFingerprint: ef7ef35ffab0b2f5cce8915d06346ad8f103a760957f90dda3dffb77ab3f4971
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/209
---
# Era 12 Follow-Up Cleanup

## Summary

Close the 4 minor non-blocking follow-ups from Era 12 reviews (`scripts/lib/codex-driver.mjs` and `CHANGELOG.md:18`) before tagging `v12.3.0`.

## Context

- `scripts/lib/codex-driver.mjs:130,140,159` tracks only the latest `builderSessionId` rather than a `Set` of all prior build/fix session IDs.
- `scripts/lib/codex-driver.mjs:180` ignores non-string `ci.status` values when `ci.ok === true`.
- `scripts/lib/codex-driver.mjs:19` interpolates `reasoning` into a TOML string without validating against quotes/newlines.
- `CHANGELOG.md:18` phrasing `(rejecting pass|warn|block and multiline verdicts)` should clarify `(rejecting the literal placeholder \`pass|warn|block\` and multiline verdicts)`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `runSinglePlanDriver()` tracks all prior build/fix session IDs in a `Set` and blocks self-review against any prior ID. verified: builderSessionIds Set blocks self-review against any prior build or fix session ID; tested in codex-driver.test.mjs
- [x] AC2: `runSinglePlanDriver()` rejects non-string `ci.status` values (when `ci.status !== undefined`) as `ci_failed`. verified: Non-string ci.status fails closed with ci_failed; tested in codex-driver.test.mjs
- [x] AC3: `buildCodexExecArgs()` validates `reasoning` matches `/^[A-Za-z0-9_-]+$/` (throws `TypeError` otherwise) to prevent malformed TOML. verified: buildCodexExecArgs validates reasoning against /^[A-Za-z0-9_-]+$/; tested with quote/newline injection
- [x] AC4: `CHANGELOG.md:18` clarifies literal placeholder phrasing, and regression tests in `scripts/tests/codex-driver.test.mjs` pass. verified: CHANGELOG.md:18 clarified and codex-driver.test.mjs 15/15 passed

## Steps

- [x] Update `scripts/lib/codex-driver.mjs` for AC1, AC2, and AC3. (AC1, AC2, AC3)
- [x] Clarify `CHANGELOG.md:18` and add regression tests in `scripts/tests/codex-driver.test.mjs`. (AC4)
- [x] Run `codex-driver.test.mjs` and `roadmap lint --strict`. (AC4)

## Risks

Restricting `reasoning` to `/^[A-Za-z0-9_-]+$/` could reject future effort names containing other characters; all valid Codex effort values (`low`, `medium`, `high`, `xhigh`) match.

## Out of scope

No fleet rollout, no changes to `docs/ROADMAP.md` backlog, no new features.

## Notes

> User approval (2026-12-30): "Finish all, clean up/follow-ups. Do 1, 2, and then 3."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 18:21 UTC, Codex (review: block): AC3 remains incomplete because an explicitly supplied empty reasoning string bypasses validation. The remaining changes satisfy their stated intent. (model: gpt-6.3-astra)
- 2026-12-30 18:24 UTC, Codex (review: block): AC2 remains incomplete because non-serializable CI status values can throw instead of returning `ci_failed`. The remaining changes satisfy their stated intent. (model: gpt-6.3-astra)
- 2026-12-30 18:27 UTC, Codex (review: pass): Static review confirms all four acceptance criteria are addressed, including both previously reported blockers. No blocking regressions identified. Test execution remains with the caller. [reviewer: 01a2c834-fd75-70d0-a10d-ebf5c014e774] (model: gpt-6.3-astra)
