---
title: Plan - Feature: Hook Parity
ticket: local://ADW:ADW-Plan-Hook-Parity-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 1.5.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Hook-Parity-2026-12
agent: Gemini
branch: feat/hook-parity
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol
baseBranch: main
reviewFingerprint: 8bb314eda390f904d47a13554e7ecf030baa5befc022c8597dd9a88ef224e676
---
# Hook Parity

## Summary

Unify branch-scoped plan resolution across `PreToolUse`, `SessionStart`, and `Stop` in `scripts/hooks/adw-hook.mjs` so all three hooks prefer exact branch matches, fall back only to unbranched plans, and never match another branch's plan.

## Context

- `scripts/hooks/adw-hook.mjs` resolves active plans differently in `PreToolUse`, `SessionStart`, and `Stop` (`handleStop` currently falls back to `active[0]` even when `p.branch` belongs to another branch).

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/hooks/adw-hook.mjs` defines a shared `resolveBranchScopedPlans(active, curBranch)` helper used by `PreToolUse`, `SessionStart`, and `Stop`. verified: resolveBranchScopedPlans verified
- [x] AC2: `PreToolUse`, `SessionStart`, and `Stop` prefer exact `p.branch === curBranch` matches, fall back to `!p.branch`, and never match a plan pinned to a different branch. verified: resolveBranchScopedPlans verified
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` verify `resolveBranchScopedPlans` behavior. verified: resolveBranchScopedPlans verified

## Steps

- [x] Step 1: Extract `resolveBranchScopedPlans` in `scripts/hooks/adw-hook.mjs` and wire it into `PreToolUse`, `SessionStart`, and `Stop` (satisfies AC1, AC2). verified: 41/41 commands.test.mjs pass
- [x] Step 2: Add unit test in `scripts/tests/commands.test.mjs` and run `node --test scripts/tests/commands.test.mjs` (satisfies AC3). verified: 41/41 commands.test.mjs pass

## Risks

- None; tightening branch scoping prevents cross-branch false positives.

## Out of scope

- Changing hook registration or installer behavior.

## Progress log

- 2026-12-07 17:01 UTC, Codex (review: pass): Unified branch-scoped plan resolution across PreToolUse, SessionStart, and Stop in adw-hook.mjs. [reviewer: codex-sol]
- 2026-12-07 18:43 UTC, Codex (review: pass): Merged main cleanly; 41/41 tests pass. [reviewer: codex-sol]
- 2026-12-07 18:47 UTC, Codex (review: pass): Verified and closed out in release/1.5.0. [reviewer: codex-sol]
