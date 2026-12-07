---
title: Plan - Feature: JIT Memory Verification
ticket: local://ADW:ADW-Plan-JIT-Memory-Verification-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-JIT-Memory-Verification-2026-12
agent: Codex
branch: feat/jit-memory-verification
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-jit-recall
baseBranch: main
reviewFingerprint: e3ec77ab2d4690783bfe53fabeea021345fc6e01057e81b691f2936aaac58171
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/107
---
# JIT Memory Verification

## Summary

Add Just-in-Time (JIT) Memory Verification to `adw recall [--verify-jit]` (and `recallSearch`) so recalled `docs/lessons.md` and `docs/decisions/*.md` entries are cross-checked against current `main` file paths and symbols (`collectRepoSymbolMap`), flagging `[stale]` references instead of injecting outdated memory.

## Context

`1.4.0` Phase 3. `adw recall` currently returns raw lesson/ADR matches without verifying whether referenced file paths or symbols still exist in the repository.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/stats-lessons.mjs` (or `recall` in `scripts/ticket.mjs`) exports `verifyRecallEntryJit(root, entry, symbolIndex)` checking referenced file paths and backticked symbols against the current repo, returning `{ status: 'verified' | 'stale' | 'unscoped', missingRefs }`. verified: verifyRecallEntryJit exported and tested for verified, stale, unscoped
- [x] AC2: `adw recall "<query>" --verify-jit` (and `--json`) annotates each hit with its JIT verification status (`[verified]` / `[stale: ...]`). verified: adw recall --verify-jit annotates hits in JSON and text
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs`, `README.md`, and `node --test scripts/tests/commands.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass. verified: 40/40 commands tests, README.md, and sync.mjs --check --bundle-only . pass

## Steps

- [x] Delegate JIT memory verification (`verifyRecallEntryJit`, `recall --verify-jit`, `README.md`, and unit tests) to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3) verified: completed; 40/40 commands tests and sync check passed
- [x] Verify tests and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed; 40/40 commands tests and sync check passed
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3) verified: completed; 40/40 commands tests and sync check passed

## Risks

False-positive `[stale]` flags on prose backticks that aren't file paths. Mitigated by only checking backticked tokens that look like repo file paths (`scripts/...`, `docs/...`, `src/...`, or `*.mjs`/`*.ts`/`*.md`).

## Out of scope

Auto-deleting stale lessons from `docs/lessons.md`.

## Notes

Aaron's approval: "adw loop codex To end of 1.4"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-07 15:22 UTC, Codex (review: pass): verifyRecallEntryJit, recall --verify-jit, 40/40 commands tests, and sync check passed [reviewer: codex-sol-jit-recall]
