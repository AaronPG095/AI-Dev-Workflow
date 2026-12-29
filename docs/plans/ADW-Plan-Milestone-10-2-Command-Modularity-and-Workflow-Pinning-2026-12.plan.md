---
title: Plan - feature: Milestone 10.2 Command Modularity and Workflow Pinning
ticket: local://ADW:ADW-Plan-Milestone-10-2-Command-Modularity-and-Workflow-Pinning-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-10-2-Command-Modularity-and-Workflow-Pinning-2026-12
agent: Gemini
branch: feat/m10-2-command-modularity-and-workflow-pinning
worktree: AI-Dev-Workflow
startedAt: 2026-12-29
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 8e5add82-a220-40af-b546-59b540a7a213
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: b09b4b280fa538c0bebde0c5fec88afb91c92449047358dc63a57e3f1354097d
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/198
---
# Milestone 10.2 Command Modularity and Workflow Pinning

## Summary

Add immutable reusable-workflow pinning (`--pin <ref>`) to `scripts/sync.mjs --universal` so downstream callers pin to release tags or commit SHAs instead of floating `@main`, and split the last two >1,000-line command modules (`review-ship.mjs` and `workspace-advanced.mjs`) into focused submodules under 1,000 lines each.

## Context

- `scripts/sync.mjs` renders `reusable-plan-check.yml@main` and `reusable-ticket-done.yml@main` with floating `@main`.
- `scripts/lib/commands/review-ship.mjs` (`1,102` lines) and `scripts/lib/commands/workspace-advanced.mjs` (`1,100` lines) are the only two remaining command modules over 1,000 lines.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/sync.mjs` accepts `--pin <ref>` (validating `/^[A-Za-z0-9._/-]+$/` without `..` or leading `-`, exiting non-zero on invalid/missing value) and pins both `plan-check.yml` and `ticket-done.yml` to `@<ref>` in `--universal` mode. verified: cmd:node --test scripts/tests/distribution-sync.test.mjs
- [x] AC2: `scripts/lib/commands/ship-ops.mjs` is extracted from `review-ship.mjs` (`ship`, `pr`, `done`, `merge`) and `scripts/lib/commands/workspace-eval.mjs` is extracted from `workspace-advanced.mjs` (`doctor`, `verify`, `hygiene`), leaving every file under `scripts/lib/commands/*.mjs` strictly under 1,000 lines with zero circular imports. verified: cmd:Get-ChildItem scripts/lib/commands/*.mjs (all <1000 lines)
- [x] AC3: Both new submodules are registered in `scripts/workflow-manifest.json`, added to `allCmdSrc` in `scripts/tests/commands-codex-routing.test.mjs`, and `shownFiles` in `scripts/tests/distribution-sync.test.mjs` is updated (`48 → 50`). verified: cmd:node --test scripts/tests/distribution-sync.test.mjs scripts/tests/commands-codex-routing.test.mjs
- [x] AC4: Tests cover `--pin <ref>` (valid & invalid), `README.md`, `CHANGELOG.md`, and `scripts/ticket.config.json` (`10.2.0`) are updated, and `distribution-sync.test.mjs` + `commands-codex-routing.test.mjs` pass with zero external deps. verified: cmd:node --test scripts/tests/distribution-sync.test.mjs scripts/tests/commands-codex-routing.test.mjs (53/53)

## Steps

- [x] Add validated `--pin <ref>` option to `scripts/sync.mjs` and pin both reusable workflow renderers (AC1)
- [x] Extract `ship-ops.mjs` and `workspace-eval.mjs` and register in manifest + tests (AC2, AC3)
- [x] Add `--pin` test and update `README.md`, `CHANGELOG.md`, and `scripts/ticket.config.json` (`10.2.0`) (AC4)

## Risks

- Splitting command modules could miss a destructured dependency or break `command-registry` source checks. Mitigate by passing the same `deps` object, importing the submodule directly in the parent factory, updating `allCmdSrc`, and running `distribution-sync.test.mjs` + `commands-codex-routing.test.mjs`.

## Out of scope

- Further decomposition of `scripts/ticket.mjs` or test files.
- `## Backlog (Unassigned)` items.

## Notes

- Approved by user: `"/adw-loop through all"`.
- Execution mode: Antigravity native (independent read-only `research` subagent review).

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-29 09:37 UTC, Gemini (review: pass): Milestone 10.2 passes review: --pin <ref> is validated and applied to both reusable workflows, all scripts/lib/commands/*.mjs modules are under 1,000 lines with manifest/test registrations updated and 53/53 tests passing, with only two minor non-blocking notes (unused duplicate checkDownstreamDrift export in ship-ops.mjs and off-by-1 line counts in CHANGELOG.md). [reviewer: 8e5add82-a220-40af-b546-59b540a7a213]
