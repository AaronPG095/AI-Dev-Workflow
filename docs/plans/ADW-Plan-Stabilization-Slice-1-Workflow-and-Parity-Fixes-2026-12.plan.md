---
title: Plan - Bug: Stabilization Slice 1 Workflow and Parity Fixes
ticket: local://ADW:ADW-Plan-Stabilization-Slice-1-Workflow-and-Parity-Fixes-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Stabilization-Slice-1-Workflow-and-Parity-Fixes-2026-12
agent: Gemini
branch: fix/stabilization-p0-p1-core
worktree: AI-Dev-Workflow
startedAt: 2026-12-20
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: b7949bdc7817edad541f36456b54229f369938be
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
reviewedBy: Codex
reviewVerdict: warn
reviewModel: gpt-6.3-astra
reviewSession: 01a29387-6b46-7e11-9ab8-9e1c79ecc315
reviewProvenance: codex-exec
baseBranch: main
reviewFingerprint: 9a829121536a0920e41d71414e83d69a1895e7d2778800ddba6bb496f31cc15c
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/163
---
# Stabilization Slice 1 Workflow and Parity Fixes

## Summary

Stabilization Slice 1 clears the P0 `Close ticket on merge` workflow `startup_failure` and three core P1 findings from the `repo-health` audit: untracked `.adw/` blocking `ticket.mjs review`, incomplete global `/adw-*` slash-command linking in `install-global.mjs`, and keyword-only regression test coverage.

## Context

- `.github/workflows/ticket-done.yml:44` uses `${{ inputs.pr || github.event.pull_request.number }}` in a `pull_request_target` workflow, causing 5/5 recent runs to fail with `startup_failure` (`0s`).
- `.gitignore` lacks `.adw/`, and `scripts/lib/commands/review-ship.mjs:485` does not exclude `.adw/**` from its untracked-file check.
- `scripts/install-global.mjs:17-29` links `adw-health` but omits the other 12 `/adw-*` slash wrappers in `SLASH_COMMANDS` (`scripts/lib/command-registry.mjs:8-22`).
- `scripts/tests/commands.test.mjs:2619-2628` asserts keywords rather than the specific health-gate and stabilize-first rules.

## Open questions

None

## Reproduction (Red Command)

`gh run list --workflow ticket-done.yml --limit 5` shows 5/5 `startup_failure` (`0s`) runs on `pull_request_target` merges.

## Root Cause

Commit `f04a210e` (PR #41) introduced bare `${{ inputs.pr || github.event.pull_request.number }}` in `.github/workflows/ticket-done.yml:44`, which is invalid in `pull_request_target` context.

## Regression Test

Static workflow expression check in `scripts/tests/commands.test.mjs` plus tightened health-gate, `install-global.mjs`, and `.adw/` exclusion tests.

## Acceptance criteria

- [x] AC1: `.github/workflows/ticket-done.yml` uses `github.event.inputs.pr || github.event.pull_request.number` (no bare `inputs.` in `pull_request_target`) and has a regression test guarding against it. verified: test: commands.test.mjs stabilization regression verifies github.event.inputs.pr and no bare inputs. in pull_request_target (198/198 pass)
- [x] AC2: `.adw/` is ignored in `.gitignore` and excluded in `scripts/lib/commands/review-ship.mjs` untracked-file check, with a test verifying `.adw/` does not block `review`. verified: test: commands.test.mjs verifies .adw/ in .gitignore and :(exclude,glob).adw/** in review-ship.mjs (198/198 pass)
- [x] AC3: `scripts/install-global.mjs` links all core `WORKFLOW_SKILLS` plus all `SLASH_COMMANDS` from `scripts/lib/command-registry.mjs` (and `scripts/sync.mjs` cleans them consistently on `--universal`), verified by test and `install-global.mjs --check`. verified: test: commands.test.mjs verifies install-global.mjs imports SLASH_COMMANDS and --dry-run covers all entries (198/198 pass)
- [x] AC4: `scripts/tests/commands.test.mjs` asserts the specific health-gate and stabilize-first rules (7-day freshness, `RED` research stop, `YELLOW` re-audit gate, `loop` auto-selection), and full test suite, `lint`, `hygiene`, and `roadmap lint --strict` pass. verified: test: 198/198 pass, lint clean, hygiene clean, roadmap lint --strict pass (0 warnings)

## Steps

- [x] Fix `.github/workflows/ticket-done.yml:44` expression (`github.event.inputs.pr`) (AC1)
- [x] Add `.adw/` to `.gitignore` and exclude `.adw/**` in `scripts/lib/commands/review-ship.mjs` (AC2)
- [x] Link all `SLASH_COMMANDS` in `scripts/install-global.mjs` and clean them in `scripts/sync.mjs` (AC3)
- [x] Add regression tests for AC1-AC4 in `scripts/tests/commands.test.mjs` (AC1, AC2, AC3, AC4)
- [x] Verify with full test suite, `lint`, `hygiene`, `roadmap lint --strict`, and `roadmap sync --done` (AC4)
- [x] Run independent `review --codex`, pass `check` and `ci-check`, open PR, pass CI, merge, and update global links (AC1, AC2, AC3, AC4)

## Risks

- Changing `install-global.mjs` to link all `SLASH_COMMANDS` could conflict with existing directories if a user placed non-symlink folders there; mitigated by `install-global.mjs --check` and dry-run verification.
- Re-testing `ticket-done.yml` only happens on actual PR merge; mitigated by checking the `Close ticket on merge` run after merging this PR.

## Out of scope

- Slow integration test refactoring (Slice 2).
- Archiving historical plans in `docs/plans/` or pruning `~/.codex/worktrees/` (Slice 2).
- Downstream fleet rollout (separate after `/adw-health` returns `GREEN`).

## Notes

> User approval (2026-12-20): "A" (Option A — Loop Slice 1 → Slice 2 → /adw-health re-audit, auto-merge after CI).

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-20 12:19 UTC, Codex (review: block): The expanded cleanup risks deleting user-owned skills, and regression coverage does not fully establish AC2–AC4. (model: gpt-6.3-astra)
- 2026-12-20 12:25 UTC, Codex (review: block): AC3 still permits deletion of user-owned files and lacks behavioral verification of global installation and managed cleanup. (model: gpt-6.3-astra)
- 2026-12-20 12:30 UTC, Codex (review: block): The new regression test breaks downstream test portability because it requires files absent from the distributed workflow bundle. Isolate canonical-only assertions and document the new installer options. (model: gpt-6.3-astra)
- 2026-12-20 12:34 UTC, Codex (review: block): AC3 introduces a fresh-install regression affecting both supported bootstrap installers. (model: gpt-6.3-astra)
- 2026-12-20 12:40 UTC, Codex (review: block): AC3 remains incomplete because universal cleanup skips two registered wrappers. The standalone bootstrap regression test also needs deterministic verification. (model: gpt-6.3-astra)
- 2026-12-20 12:44 UTC, Codex (review: block): AC3 still permits deletion outside the target repository through symlinked parents and skips slash-wrapper cleanup in standalone universal mode. (model: gpt-6.3-astra)
- 2026-12-20 12:49 UTC, Codex (review: block): Universal cleanup still risks deleting external core skills through symlinked parents. Extend the existing protection and regression coverage to all managed skills. (model: gpt-6.3-astra)
- 2026-12-20 12:53 UTC, Codex (review: warn): All four acceptance criteria are substantially covered. Global installation can still report success when unmanaged directories prevent required skills from linking. [reviewer: 01a29383-7ce1-7cb3-98e7-410f83fdcb58] (model: gpt-6.3-astra)
- 2026-12-20 12:58 UTC, Codex (review: warn): All four acceptance criteria are substantially covered. Global installation still reports success when unmanaged directories prevent required skills from linking. [reviewer: 01a29387-6b46-7e11-9ab8-9e1c79ecc315] (model: gpt-6.3-astra)
