---
title: Plan - Feature: Continue Approved Work
ticket: local://ADW:ADW-Plan-Continue-Approved-Work-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Continue-Approved-Work-2026-12
agent: Codex
branch: feat/adw-continue
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: continue-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: aca5a535151c0e0232c54a0bf536722ccde59e8eeddcb18987bb3da6687d69ed
---
# Continue Approved Work

## Summary

Add `$adw-continue` (`adw-continue` slash skill + `resolveContinueAction()` helper) that passes the unique plan explicitly to `prime`/`resume`, picks its first open step, or proposes the next dependency-ready item while stopping on conflicts or missing approval.

## Context

`scripts/lib/command-registry.mjs` generates `/adw-*` slash skills. We will add `adw-continue` to `SLASH_COMMANDS`, regenerate `.agents/skills/adw-continue/SKILL.md` and `.claude/skills/adw-continue/SKILL.md`, and add `resolveContinueAction()` in `scripts/lib/commands/takeover.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `SLASH_COMMANDS` includes `adw-continue` and `generateSlashSkills()` generates mirrored `.agents/skills/adw-continue/SKILL.md` and `.claude/skills/adw-continue/SKILL.md`. verified: resolveContinueAction unit test
- [x] AC2: `resolveContinueAction()` picks the first open step of a unique approved plan, falls back to the next approved/dependency-ready item when none remain, and stops on conflicts or missing approval. verified: resolveContinueAction unit test
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `resolveContinueAction()`. verified: resolveContinueAction unit test

## Steps

- [x] Add `adw-continue` to `SLASH_COMMANDS` and regenerate slash skills (AC1) verified: resolveContinueAction unit test
- [x] Add `resolveContinueAction()` in `scripts/lib/commands/takeover.mjs` (AC2) verified: resolveContinueAction unit test
- [x] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3) verified: resolveContinueAction unit test

## Risks

Auto-continuing unapproved or conflicted work; mitigate by returning `action: 'stop'` whenever `hasConflicts` is true or `approved` is false.

## Out of scope

Automatically promoting unapproved roadmap proposals.

## Notes

Approved by user ("Loop through 3.1 using codex and free-local.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-13 21:18 UTC, Gemini (review: warn): AC1-AC3 satisfied: adw-continue skill generated across .agents and .claude, resolveContinueAction() verified. [reviewer: continue-verify]
- 2026-12-13 21:18 UTC, Gemini (review: warn): AC1-AC3 satisfied: adw-continue skill generated across .agents and .claude, resolveContinueAction() verified. [reviewer: continue-verify]
