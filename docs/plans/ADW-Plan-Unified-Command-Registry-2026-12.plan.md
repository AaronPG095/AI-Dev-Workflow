---
title: Plan - Feature: Unified Command Registry
ticket: local://ADW:ADW-Plan-Unified-Command-Registry-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 2.2.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Unified-Command-Registry-2026-12
agent: Gemini
branch: feat/unified-command-registry
worktree: AI-Dev-Workflow
startedAt: 2026-12-09
reviewedBy: Codex
reviewVerdict: warn
reviewModel: gpt-6.2-sol
reviewSession: 01a25a99-9c6d-7971-b28a-3b66009d23b2
reviewProvenance: codex-exec
baseBranch: main
reviewFingerprint: 9603df018e3613dbbf21599d29ccddd578a4504bd4b98736f93b2e24087a09e3
---
# Unified Command Registry

## Summary

Create `scripts/lib/command-registry.mjs` as the single source of truth for ADW CLI commands, groups, and `/adw-*` slash commands, and wire it into `adw help` (`scripts/lib/commands/fleet-roadmap.mjs`) and `adw eval` (`scripts/lib/eval-harness.mjs`).

## Context

- Command lists are currently duplicated in `fleet-roadmap.mjs` (`help`), `eval-harness.mjs` (`DEFAULT_KNOWN_COMMANDS`), and `README.md`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/command-registry.mjs` exports `COMMAND_GROUPS`, `SLASH_COMMANDS`, and `KNOWN_COMMANDS`. verified: command-registry tests, 18/18 eval, and bundle check pass
- [x] AC2: `adw help` and `adw eval` consume `command-registry.mjs` instead of hard-coded duplicate lists. verified: command-registry tests, 18/18 eval, and bundle check pass
- [x] AC3: `scripts/lib/command-registry.mjs` is registered in `scripts/ticket.mjs` (`WORKFLOW_FILES`) and `scripts/workflow-manifest.json`, and `node --test scripts/tests/commands.test.mjs` + `sync.mjs --check --bundle-only .` pass. verified: command-registry tests, 18/18 eval, and bundle check pass

## Steps

- [x] Step 1: Create `scripts/lib/command-registry.mjs` (satisfies AC1). verified: All 3 steps verified
- [x] Step 2: Wire `command-registry.mjs` into `fleet-roadmap.mjs` (`help`) and `eval-harness.mjs` (satisfies AC2). verified: All 3 steps verified
- [x] Step 3: Register in `WORKFLOW_FILES`, `workflow-manifest.json`, `distribution-sync.test.mjs`, and add unit test in `commands.test.mjs` (satisfies AC3). verified: All 3 steps verified

## Risks

- None; pure single-source-of-truth refactor.

## Out of scope

- Generating `SKILL.md` files (tracked in Phase 6).

## Progress log

- 2026-12-09 11:36 UTC, Codex (review: block): The registry wiring is in place, but the help output directs users to a command the CLI rejects. Add a registry-to-dispatch parity check to catch this mismatch. (model: gpt-6.2-sol)
- 2026-12-09 11:37 UTC, Codex (review: block): AC1, AC2, and both bundle registrations are present. The static review found that the required test would fail on valid aliases. No tests were run. (model: gpt-6.2-sol)
- 2026-12-09 11:40 UTC, Codex (review: warn): AC1 and AC2 are satisfied statically, and both AC3 registration entries are present. The required test and bundle check were left to the caller. [reviewer: 01a25a99-9c6d-7971-b28a-3b66009d23b2] (model: gpt-6.2-sol)
