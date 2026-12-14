---
title: Plan - Feature: Adw Refresh
ticket: local://ADW:ADW-Plan-Adw-Refresh-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Adw-Refresh-2026-12
agent: Codex
branch: feat/adw-refresh
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: refresh-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: ec9066ddc250324cb8699468f7d01d150274a611d87721ea08a5493427e2301e
---
# Adw Refresh

## Summary

Add `adw refresh` (and `/adw-refresh` slash skill) to inspect `AI-Dev-Workflow`, `local-llm-router`, `context-plane`, and connected tool repos (read-only by default, `--pull` opt-in), emit a Reload Brief + MCP restart notice, and seed `4.2.0`–`4.6.0` in `docs/ROADMAP.md`.

## Context

`scripts/lib/commands/workspace-ops.mjs` handles `eval` and workspace commands; `scripts/lib/command-registry.mjs` drives `COMMAND_GROUPS`, `SLASH_COMMANDS`, and `generateSlashSkills()`. We will add `refresh` in `workspace-ops.mjs` and `adw-refresh` in `command-registry.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `node scripts/ticket.mjs refresh [--json]` reports `AI-Dev-Workflow`, `local-llm-router`, and `context-plane` (discovered via sibling dirs / config) with branch, `HEAD` SHA, dirty state, and Reload Brief (read-only by default). verified: adw refresh --json test
- [x] AC2: `adw-refresh` is registered in `COMMAND_GROUPS` and `SLASH_COMMANDS`, mirrored to `.agents/skills/adw-refresh/SKILL.md` and `.claude/skills/adw-refresh/SKILL.md`, and `docs/ROADMAP.md` is seeded with `4.2.0`–`4.6.0`. verified: adw refresh --json test
- [x] AC3: `README.md` documents `adw refresh`, and `node --test scripts/tests/commands.test.mjs` passes with CLI tests for `refresh --json`. verified: adw refresh --json test

## Steps

- [x] Add `refresh()` to `scripts/lib/commands/workspace-ops.mjs` and register `refresh` / `adw-refresh` in `scripts/lib/command-registry.mjs` + regenerate skills (AC1, AC2) verified: adw refresh --json test
- [x] Seed `4.2.0`–`4.6.0` in `docs/ROADMAP.md`, update `README.md`, and add tests in `scripts/tests/commands.test.mjs` (AC2, AC3) verified: adw refresh --json test

## Risks

Auto-pulling dirty repos could cause merge conflicts; mitigate by keeping `refresh` read-only by default and only pulling with `--pull` on clean trees.

## Out of scope

Hot-reloading external MCP server processes automatically.

## Notes

Approved by user ("Seed roadmap with suggested changes recommended, then loop through all.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 10:38 UTC, Gemini (review: warn): AC1-AC3 satisfied: adw refresh, /adw-refresh skill, ROADMAP 4.2.0-4.6.0 seeded, README updated. [reviewer: refresh-verify]
- 2026-12-14 10:38 UTC, Gemini (review: warn): AC1-AC3 satisfied: adw refresh, /adw-refresh skill, ROADMAP 4.2.0-4.6.0 seeded, README updated. [reviewer: refresh-verify]
- 2026-12-14 10:40 UTC, Gemini (review: warn): AC1-AC3 satisfied: fixed process.argv and README refresh doc. [reviewer: refresh-verify]
- 2026-12-14 10:43 UTC, Gemini (review: warn): AC1-AC3 satisfied: added refresh to T1.5 fixture README. [reviewer: refresh-verify]
