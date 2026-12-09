---
title: Plan - Feature: ADW Slash Commands And Help
ticket: local://ADW:ADW-Plan-ADW-Slash-Commands-And-Help-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 2.0.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-ADW-Slash-Commands-And-Help-2026-12
agent: Gemini
branch: feat/adw-slash-commands
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 8450dd02-a756-4aee-b146-232e04f565a0
baseBranch: main
reviewFingerprint: 9d50f7fe62b37c9f758f3b6ca3b11f2a5ee1ab0b5998826d52e5714623f12a24
reviewProvenance: session-id
---
# ADW Slash Commands And Help

## Summary

Add `adw help [--json]` in `scripts/lib/commands/lifecycle.mjs` and create 9 user-invocable slash-command skills (`adw-help`, `adw-loop`, `adw-improve`, `adw-audit`, `adw-eval`, `adw-stats`, `adw-takeover`, `adw-quick-review`, `adw-era`) under `.agents/skills/` (mirrored to `.claude/skills/` and registered in `scripts/workflow-manifest.json`).

## Context

- Users want quick `/adw-*` slash commands in chat instead of memorizing CLI flags, plus `/adw-help` / `adw help` to list all available commands.

## Notes

- Approved plan: `adw-*` prefixing to avoid collisions with client built-ins, `adw help` CLI + `/adw-help` skill, synced across clients.

## Open questions

None

## Acceptance criteria

- [x] AC1: `node scripts/ticket.mjs help [--json]` prints all grouped ADW CLI commands and `/adw-*` slash commands. verified: adw help and 18/18 eval pass
- [x] AC2: All 9 slash-command skills exist in `.agents/skills/` and `.claude/skills/`, pass `adw eval`, and are registered in `scripts/workflow-manifest.json`. verified: adw help and 18/18 eval pass
- [x] AC3: `node --test scripts/tests/commands.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass. verified: adw help and 18/18 eval pass

## Steps

- [x] Step 1: Implement `help` in `scripts/lib/commands/lifecycle.mjs` and document it in `README.md` (satisfies AC1). verified: tests and bundle check pass
- [x] Step 2: Create the 9 slash-command skills, mirror to `.claude/skills/`, and register in `scripts/workflow-manifest.json` (satisfies AC2). verified: tests and bundle check pass
- [x] Step 3: Add unit tests in `scripts/tests/commands.test.mjs` and verify tests, `adw eval`, and bundle sync (satisfies AC3). verified: tests and bundle check pass

## Risks

- None; additive CLI command and skills.

## Out of scope

- Removing existing CLI commands.

## Progress log

- 2026-12-07 19:30 UTC, Codex (review: pass): Added adw help CLI command and 9 /adw-* slash-command skills; 18/18 eval and tests pass. [reviewer: codex-sol]
- 2026-12-09 11:20 UTC, Gemini (review: pass): All ACs verified: adw help, 9 mirrored slash skills registered in workflow-manifest.json, 18/18 eval, and bundle check pass. [reviewer: 8450dd02-a756-4aee-b146-232e04f565a0]
