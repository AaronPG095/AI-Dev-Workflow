---
title: Plan - Feature: Milestone 7.1 Trajectory Replay and Thin Core
ticket: local://ADW:ADW-Plan-Milestone-7-1-Trajectory-Replay-and-Thin-Core-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: M
version: 7.1.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-7-1-Trajectory-Replay-and-Thin-Core-2026-12
agent: Gemini
branch: feat/m7-1-trajectory-replay-and-thin-core
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 5bd97fad-6f93-4126-ae6d-7f05fab7e9a3
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 4ff265ad5155f508b3c61a7edd78a4dfcf11a04ddfb8fdd634baba5c0bea27e4
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/187
---
# Milestone 7.1 Trajectory Replay and Thin Core

## Summary

Add zero-dependency offline trajectory recording and deterministic replay scoring (`scripts/lib/trajectory-replay.mjs`, wired to `eval --replay <file> [--strict] [--json]`), extract Notion API helpers (`scripts/lib/notion-client.mjs`) and worktree helpers (`scripts/lib/worktree-ops.mjs`) from `scripts/ticket.mjs`, register all new files in `scripts/workflow-manifest.json`, and promote `7.1.0` → `7.2.0` in `docs/ROADMAP.md`.

## Context

- `scripts/ticket.mjs` is `3,042` lines; `notion-client` (`673-860`) and `worktree-ops` (`941-1089`, `2917-2959`) are clean extraction units.
- `scripts/tests/distribution-sync.test.mjs:1074` checks exact `scripts/lib/*` file count (`37 → 40`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/trajectory-replay.mjs` exports `recordTrajectoryStep`, `readTrajectory`, and `replayTrajectory` (stripping raw prompts/messages by default), and `eval --replay <file> [--strict] [--json]` scores trajectories offline. verified: trajectory-replay.mjs created and wired to eval --replay; trajectory-replay.test.mjs 3/3 passed
- [x] AC2: `scripts/lib/notion-client.mjs` and `scripts/lib/worktree-ops.mjs` extract Notion and worktree helpers from `scripts/ticket.mjs` with zero behavior change. verified: notion-client.mjs and worktree-ops.mjs extracted; scripts/ticket.mjs -328 net lines; ticket-lifecycle and fleet-worktrees green
- [x] AC3: New modules/tests are registered in `scripts/workflow-manifest.json`, `distribution-sync.test.mjs:1074` is updated (`37 → 40`), and `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `7.1.0` shipped / `7.2.0` active. verified: manifest updated, distribution-sync count 37->40 green, README/CHANGELOG/config/ROADMAP synced
- [x] AC4: `trajectory-replay.test.mjs`, `ticket-lifecycle.test.mjs`, `fleet-worktrees.test.mjs`, `distribution-sync.test.mjs`, `doctor`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` all pass. verified: 66/66 tests, doctor 4/4, eval --strict 24/24, eval --tasks 8/8, roadmap lint --strict 0 warnings

## Steps

- [x] Add `scripts/lib/trajectory-replay.mjs` and wire `eval --replay` in `workspace-ops.mjs` (AC1) verified: Milestone 7.1 complete and verified
- [x] Extract `scripts/lib/notion-client.mjs` and `scripts/lib/worktree-ops.mjs` from `scripts/ticket.mjs` (AC2) verified: Milestone 7.1 complete and verified
- [x] Update manifest, `distribution-sync.test.mjs`, `README.md`, `CHANGELOG.md`, `ticket.config.json`, and `docs/ROADMAP.md` (AC3) verified: Milestone 7.1 complete and verified
- [x] Add `scripts/tests/trajectory-replay.test.mjs` and run verification suites (AC4) verified: Milestone 7.1 complete and verified

## Risks

- Subtle closure mismatch during Notion/worktree extraction; mitigated by passing dependencies explicitly into `createNotionClient`/`createWorktreeOps` and running `ticket-lifecycle.test.mjs` + `fleet-worktrees.test.mjs`.
- Raw prompts leaking into trajectory files; mitigated by allowlisting sanitized step fields in `recordTrajectoryStep()`.

## Out of scope

- Parallel wave merge queue and semantic integration dry-run (`7.2.0`).

## Notes

- Approval: Aaron replied `"/adw-loop Through all remaining milestones in the roadmap using antigravity."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 23:02 UTC, Gemini (review: pass): AC1-AC4 verified; allowlisted trajectory replay, faithful notion/worktree extraction (-328 lines), manifest/count 40, clean 7.1.0->7.2.0 promotion [reviewer: 5bd97fad-6f93-4126-ae6d-7f05fab7e9a3]
