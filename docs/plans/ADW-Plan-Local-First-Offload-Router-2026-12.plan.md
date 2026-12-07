---
title: Plan - Feature: Local-First Offload Router
ticket: local://ADW:ADW-Plan-Local-First-Offload-Router-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 1.5.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Local-First-Offload-Router-2026-12
agent: Gemini
branch: feat/offload-router
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol
baseBranch: main
reviewFingerprint: aebba16238aac172ed2f91f5aa4a6f921bee7ae7fd1b9524131f902cd16d260b
---
# Local-First Offload Router

## Summary

Add `scripts/lib/offload-router.mjs` implementing the 5-tier local-first routing pipeline (`deterministic -> ollama -> verified-free -> luna -> sol`) with privacy and complexity gating, and add unit tests in `scripts/tests/commands.test.mjs`.

## Context

- `AGENTS.md` and `agentic-workflow` specify offloading mechanical tasks to local/cheap tiers before spending frontier tokens.
- No standalone deterministic-first offload router module currently exists in `scripts/lib/`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `resolveOffloadTier({ task, privacy, complexity, available })` routes through `deterministic -> ollama -> verified-free -> luna -> sol`. verified: resolveOffloadTier verified
- [x] AC2: `privacy: "local"` restricts routing to `deterministic` or `ollama` (never external cloud tiers). verified: resolveOffloadTier verified
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` verify tier selection, privacy enforcement, and fallback behavior. verified: resolveOffloadTier verified

## Steps

- [x] Step 1: Implement `scripts/lib/offload-router.mjs` and register it in `scripts/workflow-manifest.json` (satisfies AC1, AC2). verified: resolveOffloadTier unit test passes
- [x] Step 2: Add unit tests in `scripts/tests/commands.test.mjs` and run `node --test scripts/tests/commands.test.mjs` (satisfies AC3). verified: resolveOffloadTier unit test passes

## Risks

- None; pure routing module with zero external dependencies.

## Out of scope

- Replacing external MCP `llm-router` server.

## Progress log

- 2026-12-07 17:14 UTC, Codex (review: pass): Added 5-tier local-first offload-router.mjs with privacy gating and unit tests. [reviewer: codex-sol]
- 2026-12-07 18:42 UTC, Codex (review: pass): Merged main cleanly; 42/42 tests pass. [reviewer: codex-sol]
- 2026-12-07 18:44 UTC, Codex (review: pass): Updated libMap.shownFiles to 14 for offload-router.mjs. [reviewer: codex-sol]
- 2026-12-07 18:47 UTC, Codex (review: pass): Verified and closed out in release/1.5.0. [reviewer: codex-sol]
