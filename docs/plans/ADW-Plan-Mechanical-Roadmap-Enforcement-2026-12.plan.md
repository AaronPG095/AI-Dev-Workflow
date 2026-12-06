---
title: Plan - Feature: Mechanical Roadmap Enforcement
ticket: local://ADW:ADW-Plan-Mechanical-Roadmap-Enforcement-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Mechanical-Roadmap-Enforcement-2026-12
agent: Codex
branch: feat/mechanical-roadmap-enforcement
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-roadmap-sync
baseBranch: main
reviewFingerprint: bb7480dcbd735ca6e884f7d2d2b3b1ce0d093e17b670309170a9405ebfcd3906
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/97
---
# Mechanical Roadmap Enforcement

## Summary

Add `scripts/lib/roadmap-sync.mjs` and wire `adw roadmap [status|sync [<plan>] [--in-progress|--done]]`, automatic `*(in progress)*` marking on `adw start`, automatic `[x]` completion on `adw merge`, and closeout enforcement in `adw check` / `ci-check` when `docs/ROADMAP.md` has an `## Active Milestone` section.

## Context

`docs/ROADMAP.md` is Aaron's visual reference for active work, but `start`, `check`, and `merge` do not currently keep it in sync.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/roadmap-sync.mjs` implements `syncRoadmapPlan` and `checkRoadmapPlanSynced`, registered in `scripts/workflow-manifest.json` (`I1` updated to 11 ESM modules). verified: scripts/lib/roadmap-sync.mjs implemented and registered in workflow-manifest.json
- [x] AC2: `adw roadmap [status|sync]` works; `start` marks `*(in progress)*`, `merge` marks `[x]`, and `check`/`ci-check` enforce `[x]` sync for `Feature`/`Refactor`/`Process` plans (or roadmap-linked plans) unless `--no-roadmap` or `roadmap.enforce === false`. verified: adw roadmap, start, merge, check, and ci-check wired and tested
- [x] AC3: `README.md` documents `roadmap` (`T1.5` `readmeCliSync` passes), `node --test scripts/tests/*.test.mjs` passes 100%, and `node scripts/sync.mjs --check --bundle-only .` exits 0. verified: README.md updated; 63/63 tests and sync check pass

## Steps

- [x] Delegate `scripts/lib/roadmap-sync.mjs`, `ticket.mjs` wiring, `README.md`, `workflow-manifest.json`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3) verified: completed; 63/63 tests, sync check, and Sol review passed
- [x] Run `node scripts/ticket.mjs roadmap sync docs/plans/ADW-Plan-Mechanical-Roadmap-Enforcement-2026-12.plan.md --done`, `node --test scripts/tests/*.test.mjs`, and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed; 63/63 tests, sync check, and Sol review passed
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), stamp `review`, and `check` (AC1, AC2, AC3) verified: completed; 63/63 tests, sync check, and Sol review passed

## Risks

Breaking existing `ticket.test.mjs` fixtures that don't have `docs/ROADMAP.md` or have `roadmap.enforce` unset. Mitigated by only enforcing when `docs/ROADMAP.md` exists AND has `## Active Milestone`, and supporting `--no-roadmap`.

## Out of scope

Auto-creating `docs/ROADMAP.md` during `start` (handled by `adw init` and `release init`).

## Notes

Aaron's approval: "Do all"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 18:55 UTC, Codex (review: pass): roadmap-sync.mjs, adw roadmap, start/check/merge hooks, 63/63 tests, and sync check passed [reviewer: codex-sol-roadmap-sync]
