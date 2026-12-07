---
title: Plan - Bug: Fix Loop Quota And Release Roadmap Check
ticket: local://ADW:ADW-Plan-Fix-Loop-Quota-And-Release-Roadmap-Check-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Fix-Loop-Quota-And-Release-Roadmap-Check-2026-12
agent: Gemini
branch: fix/loop-quota-codex
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-quota-fix
baseBranch: main
reviewFingerprint: 6c781ec4b6381aa871cbbbcf8cbae69ec45776fa7ca46625a096c1b2ed023e42
---
# Fix Loop Quota And Release Roadmap Check

## Summary

Support `adw loop quota codex` in `scripts/ticket.mjs` + `README.md` and allow `Process` release-closeout plans checked off `[x]` under `## Shipped Milestones` to pass `checkRoadmapPlanSynced`.

## Context

PR #105 (`no-plan`) touched `scripts/ticket.mjs` (which `no-plan` disallows) and PR #103 (`release/1.3.0`) failed `ci-check` because `checkRoadmapPlanSynced` only scanned `## Active Milestone`.

## Reproduction

Running `node scripts/ticket.mjs check docs/plans/ADW-Plan-Release-Closeout-1-3-0-2026-12.plan.md` on `release/1.3.0` fails even when `1.3.0` is checked off under `## Shipped Milestones`.

## Root cause

`checkRoadmapPlanSynced` in `scripts/lib/roadmap-sync.mjs` only checks `activeChecklistLines(data)` and does not recognize `[x]` `Process` closeout entries under `## Shipped Milestones`.

## Regression test

Verified via `node --test --test-name-pattern="T1\.5:|roadmap" scripts/tests/quality-gates.test.mjs scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `adw loop quota codex` maps to `roadmap loop --run --until codex-quota` and `README.md` is updated (`T1.5` passes). verified: adw loop quota codex implemented and T1.5 passes
- [x] AC2: `checkRoadmapPlanSynced` returns `{ ok: true }` for `Process` plans checked off `[x]` in `docs/ROADMAP.md`. verified: checkRoadmapPlanSynced allows [x] Process closeout plans

## Steps

- [x] Update `scripts/lib/roadmap-sync.mjs` and verify `T1.5` + `commands.test.mjs` (AC1, AC2) verified: completed

## Risks

Allowing arbitrary plans to bypass `Active Milestone` checks. Mitigated by restricting the fallback strictly to `normalizedType === 'process'` with an explicit `- [x]` line containing `planPath`.

## Out of scope

Changing `Feature` or `Refactor` roadmap enforcement.

## Notes

Aaron's approval: "Go."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-07 14:13 UTC, Codex (review: pass): adw loop quota codex and Process closeout roadmap check verified; T1.5 and roadmap tests pass [reviewer: codex-sol-quota-fix]
- 2026-12-07 14:14 UTC, Codex (review: pass): adw loop quota codex and Process closeout roadmap check verified; 18/18 tests pass [reviewer: codex-sol-quota-fix]
