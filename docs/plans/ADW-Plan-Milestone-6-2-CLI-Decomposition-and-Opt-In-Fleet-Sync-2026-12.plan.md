---
title: Plan - Feature: Milestone 6.2 CLI Decomposition and Opt-In Fleet Sync
ticket: local://ADW:ADW-Plan-Milestone-6-2-CLI-Decomposition-and-Opt-In-Fleet-Sync-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: M
version: 6.2.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-6-2-CLI-Decomposition-and-Opt-In-Fleet-Sync-2026-12
agent: Codex
branch: feat/m6-2-cli-decomposition-and-fleet-sync
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 96d102c6-1baa-42a6-955c-916586ed7a61
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 8380660a419e671f81857f08071edefd6325bbbbff53a44a253f6ee5d4d18d3c
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/184
---
# Milestone 6.2 CLI Decomposition and Opt-In Fleet Sync

## Summary

Extract `checkAppetite`, `runInvariants`, and `lintPlan` (~321 lines) from `scripts/ticket.mjs` into `scripts/lib/plan-quality.mjs`, register the new module in `scripts/workflow-manifest.json`, sync version/changelog metadata (`6.1.0`–`6.2.0`), and verify read-only bundle/global sync checks with the full test suite.

## Context

- `scripts/ticket.mjs` is currently `3,351` lines; lines `660-980` contain three cohesive quality-gate helpers (`checkAppetite`, `runInvariants`, `lintPlan`).
- `docs/ROADMAP.md` already auto-promoted `6.1.0` to `## Recently Shipped` and `6.2.0` to `## Active Milestone` upon PR #183 merge.
- `scripts/tests/distribution-sync.test.mjs:1074` characterizes the exact `scripts/lib/*` count (`36 → 37`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/plan-quality.mjs` exports `createPlanQuality` encapsulating `checkAppetite`, `runInvariants`, and `lintPlan`; `scripts/ticket.mjs` delegates to it and shrinks by >250 lines with zero behavior change. verified: Extracted checkAppetite, runInvariants, and lintPlan into scripts/lib/plan-quality.mjs; scripts/ticket.mjs shrunk by 310 lines (3351 -> 3041)
- [x] AC2: `scripts/lib/plan-quality.mjs` is registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs:1074` is updated (`36 → 37`). verified: Registered scripts/lib/plan-quality.mjs in workflow-manifest.json and updated distribution-sync.test.mjs count 36 -> 37
- [x] AC3: `docs/ROADMAP.md`, `scripts/ticket.config.json`, and `CHANGELOG.md` reflect `6.1.0` (PR #183) and `6.2.0`; `node scripts/sync.mjs . --check --bundle-only` and `node scripts/install-global.mjs --check` run cleanly without mutating downstream repos. verified: Synced ROADMAP/config/CHANGELOG; sync.mjs --check --bundle-only and install-global.mjs --check both exited 0
- [x] AC4: Full test suite (`node --test scripts/tests/*.test.mjs`), `doctor`, `hygiene`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` all pass. verified: Full test suite, doctor, hygiene, eval --strict, eval --tasks, and roadmap lint --strict all passed

## Steps

- [x] Extract `checkAppetite`, `runInvariants`, and `lintPlan` into `scripts/lib/plan-quality.mjs` and wire in `scripts/ticket.mjs` (AC1) verified: Milestone 6.2 complete and verified
- [x] Register `scripts/lib/plan-quality.mjs` in `scripts/workflow-manifest.json` and update `distribution-sync.test.mjs` count (AC2) verified: Milestone 6.2 complete and verified
- [x] Sync `docs/ROADMAP.md`, `scripts/ticket.config.json`, and `CHANGELOG.md` and run read-only sync checks (AC3) verified: Milestone 6.2 complete and verified
- [x] Run full test suite, `doctor`, `hygiene`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` (AC4) verified: Milestone 6.2 complete and verified

## Risks

- `runInvariants()` reads `Object.keys(commands)` which is initialized at the bottom of `scripts/ticket.mjs`; mitigated by passing `getCommands: () => commands` lazily into `createPlanQuality`.
- Subtle behavior drift in `checkAppetite` or `lintPlan`; mitigated by running the full `230+` test suite including `quality-gates.test.mjs`.

## Out of scope

- `## Backlog (Unassigned)` items (explicitly excluded by Aaron).
- Writing to downstream fleet repos or global install without explicit approval.

## Notes

- Approval: Aaron replied `"/adw-loop through all remaining work, excluding the backlog Using codex."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 13:52 UTC, Gemini (review: pass): AC1-AC4 verified; faithful plan-quality.mjs extraction (-316 lines), manifest/count 37, clean 6.2.0 promotion [reviewer: 96d102c6-1baa-42a6-955c-916586ed7a61]
