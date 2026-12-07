---
title: Plan - Feature: Bounded Loop Ledger And Max
ticket: local://ADW:ADW-Plan-Bounded-Loop-Ledger-And-Max-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Bounded-Loop-Ledger-And-Max-2026-12
agent: Codex
branch: feat/bounded-loop-ledger-and-max
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-independent-roadmap-ledger-review
reviewModel: gpt-6.2-sol
baseBranch: main
reviewFingerprint: e91106046cc3d3abf413330008bb7d6b02c8605b61f2470639c640398810050b
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/102
---
# Bounded Loop Ledger And Max

## Summary

Upgrade `runRoadmapLoop` in `scripts/lib/roadmap-loop.mjs` to support multi-plan `--max <N>` bounded execution, a resumable JSONL ledger (`.git/adw-loop-ledger.jsonl`), recomputing `selectRoadmapLoopQueue` after each confirmed merge, and stopping cleanly on `--max`, `codex-quota`, `phase-done`, `milestone-done`, or repeated failure.

## Context

Slice 2 (`fbce82e`) added single-plan `executeRoadmapPlan`. Slice 3 connects it into a bounded, resumable multi-plan loop.

## Open questions

None

## Acceptance criteria

- [x] AC1: `runRoadmapLoop` iterates up to `--max` (or until `complete` / `blocked`), recomputes `selectRoadmapLoopQueue` after each merge, and appends per-iteration entries to `.git/adw-loop-ledger.jsonl`. verified(test): Multi-plan, resume, quota, failure, progress, and JSON coverage; commands.test.mjs 32/32 and bundle-only sync check passed
- [x] AC2: `runRoadmapLoop` skips/resumes cleanly if a plan is already recorded as `merged` in the ledger and stops cleanly on quota exhaustion or failure without marking failed plans merged. verified(test): Multi-plan, resume, quota, failure, progress, and JSON coverage; commands.test.mjs 32/32 and bundle-only sync check passed
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` (multi-plan `--max`, resume after interruption, quota/failure stop, and ledger persistence) and `node --test scripts/tests/commands.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass. verified(test): Multi-plan, resume, quota, failure, progress, and JSON coverage; commands.test.mjs 32/32 and bundle-only sync check passed

## Steps

- [x] Delegate resumable ledger, multi-plan `--max` loop, `README.md`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3) verified(cmd): Implementation delegated to routed builder; independent review and required verification complete
- [x] Verify tests and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified(cmd): Implementation delegated to routed builder; independent review and required verification complete
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3) verified(cmd): Independent Sol review passed; roadmap synced done; latest diff packed and review stamped; ticket check passed after this tick

## Risks

Duplicate PRs or infinite loops if the ledger is not checked or `selectRoadmapLoopQueue` returns the same plan. Mitigated by recording `merged` entries in `.git/adw-loop-ledger.jsonl` and breaking if `nextPlan.plan` was already attempted in the same run.

## Out of scope

Cross-repo fleet loops.

## Notes

Aaron's approval: "Go."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-07 07:36 UTC, Codex (review: pass): Bounded queue recomputation, ledger resume, repeat detection, quota stdout/stderr classification, failure status, CLI progress, tests, and sync verified; no blocking findings. [reviewer: codex-independent-roadmap-ledger-review] (model: gpt-6.2-sol)
- 2026-12-07 07:37 UTC, Codex (review: pass): Reviewed latest packed diff including quota output capture and stderr classification; no blocking findings. Requested tests and sync passed. [reviewer: codex-independent-roadmap-ledger-review] (model: gpt-6.2-sol)
- 2026-12-07 07:38 UTC, Codex (review: pass): Final independent review of latest plan packet: AC1-AC3 verified, roadmap synced, quota output capture included; no blocking findings. [reviewer: codex-independent-roadmap-ledger-review] (model: gpt-6.2-sol)
