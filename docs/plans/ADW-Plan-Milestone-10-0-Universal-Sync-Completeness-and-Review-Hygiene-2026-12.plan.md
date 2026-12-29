---
title: Plan - feature: Milestone 10.0 Universal Sync Completeness and Review Hygiene
ticket: local://ADW:ADW-Plan-Milestone-10-0-Universal-Sync-Completeness-and-Review-Hygiene-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-10-0-Universal-Sync-Completeness-and-Review-Hygiene-2026-12
agent: Gemini
branch: feat/m10-0-universal-sync-and-review-hygiene
worktree: AI-Dev-Workflow
startedAt: 2026-12-29
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 3cbbad05-299b-4404-b386-5a61ff64a9d4
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 20d22568f76f78318026b7a549c6c5bccccba619a1bd371bd18dc171a42432f7
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/196
---
# Milestone 10.0 Universal Sync Completeness and Review Hygiene

## Summary

Eliminate the two real downstream blockers hit across `Durable-Workflow-Engine`, `Fluent-Studio-Atlas`, and `FluentOverlay`: upgrade `scripts/sync.mjs --universal` to migrate `.github/workflows/ticket-done.yml`, retire obsolete vendored scripts (`scripts/hooks/adw-hook.mjs`, `scripts/install.{ps1,sh}`), and flag stale `scripts/ticket.mjs` callers on `--check`; and stop `autoCaptureBlockerResolutionLesson()` from creating brand-new untracked `docs/lessons.md` files during `review`.

## Context

- `scripts/sync.mjs:330-420` — universal mode migrates `plan-check.yml` and deletes `scripts/adw-hook.mjs`, but misses `.github/workflows/ticket-done.yml`, `scripts/hooks/adw-hook.mjs`, and `scripts/install.{ps1,sh}`.
- `scripts/ticket.mjs:1679` — `autoCaptureBlockerResolutionLesson()` appends directly to `docs/lessons.md` even when absent in downstream repos, causing pre-push dirty-tree failures.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/sync.mjs` exports `renderReusableTicketDoneWorkflow(branchesJson, ref)` and `--universal` migrates existing `.github/workflows/ticket-done.yml` callers to `reusable-ticket-done.yml@main` and removes `scripts/hooks/adw-hook.mjs`, `scripts/install.ps1`, and `scripts/install.sh`. verified: cmd:node --test scripts/tests/distribution-sync.test.mjs
- [x] AC2: `scripts/sync.mjs` exports `findStaleTicketCliCallers(repo)` and `--universal --check` exits non-zero when executable callers still reference deleted `scripts/ticket.mjs`. verified: cmd:node --test scripts/tests/distribution-sync.test.mjs
- [x] AC3: `autoCaptureBlockerResolutionLesson()` in `scripts/ticket.mjs` skips creating a new untracked `docs/lessons.md` when it does not already exist unless `config.lessons?.autoCreate === true`. verified: cmd:node --check scripts/ticket.mjs
- [x] AC4: Unit tests cover AC1–AC3, `CHANGELOG.md` and `scripts/ticket.config.json` (`10.0.0`) are updated, and `distribution-sync.test.mjs` + `commands-codex-routing.test.mjs` pass with zero external deps. verified: cmd:node --test scripts/tests/distribution-sync.test.mjs (19/19)

## Steps

- [x] Add `renderReusableTicketDoneWorkflow`, `findStaleTicketCliCallers`, and universal-mode migration/removal rules in `scripts/sync.mjs` (AC1, AC2)
- [x] Guard `autoCaptureBlockerResolutionLesson()` against creating untracked `docs/lessons.md` in `scripts/ticket.mjs` (AC3)
- [x] Add unit tests and update `CHANGELOG.md` and `scripts/ticket.config.json` (`10.0.0`) (AC4)

## Risks

- Removing `scripts/install.{ps1,sh}` on non-universal repos would break vendored setups. Mitigate by scoping removals strictly to `opts.universal && (!isSelf || opts.bootstrap) && !opts.bundleOnly`.
- Existing lesson tests could expect `docs/lessons.md` auto-creation. Mitigate by running `commands-codex-routing.test.mjs` and guarding only when absent and `config.lessons?.autoCreate !== true`.

## Out of scope

- Immutable `--pin <ref>` workflow pinning and command-module splits (deferred to 10.2.0).
- Fleet snapshot telemetry extensions (deferred to 10.1.0).
- `## Backlog (Unassigned)` items.

## Notes

- Approved by user: `"/adw-loop through all"`.
- Execution mode: Antigravity native (independent read-only `research` subagent review).

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-29 09:21 UTC, Gemini (review: pass): Milestone 10.0.0 verified at ed3b736; universal ticket-done migration, obsolete script removal, stale caller check (with isSelfRepo guard), and lesson autoCreate hygiene all pass. [reviewer: 3cbbad05-299b-4404-b386-5a61ff64a9d4]
