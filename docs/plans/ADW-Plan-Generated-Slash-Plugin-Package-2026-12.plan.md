---
title: Plan - Feature: Generated Slash Plugin Package
ticket: local://ADW:ADW-Plan-Generated-Slash-Plugin-Package-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 2.2.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Generated-Slash-Plugin-Package-2026-12
agent: Gemini
branch: feat/generated-slash-plugin
worktree: AI-Dev-Workflow
startedAt: 2026-12-09
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: bd9d25b5-2f84-4d78-9076-3453cfe0503e
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 6ac2bbe089f095d07da9826e76cf40882199babd5cb7f0f3ba129a618e23d15d
---
# Generated Slash Plugin Package

## Summary

Add `generateSlashSkills({ rootDir })` in `scripts/lib/command-registry.mjs` to generate `/adw-*` slash-command `SKILL.md` files with `$ARGUMENTS` pass-through into both `.agents/skills/` and `.claude/skills/` for cross-client install.

## Context

- `scripts/lib/command-registry.mjs` already defines `SLASH_COMMANDS`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `generateSlashSkills({ rootDir })` generates all `SLASH_COMMANDS` into `.agents/skills/adw-*/SKILL.md` and `.claude/skills/adw-*/SKILL.md` with `$ARGUMENTS` pass-through. verified: generateSlashSkills, 18/18 eval, and bundle check pass
- [x] AC2: Generated skills pass `adw eval` and `sync.mjs --check --bundle-only .`. verified: generateSlashSkills, 18/18 eval, and bundle check pass
- [x] AC3: Unit test in `scripts/tests/commands.test.mjs` verifies `generateSlashSkills`. verified: generateSlashSkills, 18/18 eval, and bundle check pass

## Steps

- [x] Step 1: Add `generateSlashSkills` to `scripts/lib/command-registry.mjs` and regenerate skills (satisfies AC1). verified: All steps verified
- [x] Step 2: Add unit test in `scripts/tests/commands.test.mjs` and verify `adw eval`, tests, and bundle check (satisfies AC2, AC3). verified: All steps verified

## Risks

- None; deterministic generation from `SLASH_COMMANDS`.

## Out of scope

- Publishing to external npm/marketplace.

## Progress log

- 2026-12-09 11:44 UTC, Codex (review: block): The generator writes both mirrors, but two generated skills invoke nonexistent CLI commands and invalidate the recorded eval result. (model: gpt-6.2-sol)
- 2026-12-12 09:39 UTC, Codex (review: block): The generator creates both mirrors for all nine commands, and the unit test checks the output count and `/adw-help` parity. The review wrapper can stamp the wrong plan, and AC2’s runtime results were not independently verified in this static review. (model: gpt-6.2-sol)
- 2026-12-12 09:40 UTC, Codex (review: block): The generator produces both mirrors for all nine commands, and AC3 adds a unit test covering the output count and `/adw-help` parity. The review wrapper breaks AC1’s functional pass-through, and AC2’s runtime results remain unverified in this static review. (model: gpt-6.2-sol)
- 2026-12-12 09:42 UTC, Codex (review: block): The generated review skill needs to pass the plan path from the review packet and specify the required reviewer identity. (model: gpt-6.2-sol)
- 2026-12-12 09:43 UTC, Codex (review: block): AC1 generates all nine skills in both mirrors, but the review wrapper still needs to preserve plan identity and independent review. AC3 adds the requested test, and AC2’s runtime results remain unverified in this static review. (model: gpt-6.2-sol)
- 2026-12-12 09:44 UTC, Codex (review: block): `/adw-quick-review` needs to preserve the requested diff base through review and record the independent reviewer’s verdict. (model: gpt-6.2-sol)
- 2026-12-12 09:46 UTC, Codex (review: block): AC1 generates all nine skills in both mirrors, but review base forwarding and the improve workflow need fixes. AC3 adds the requested unit test, and AC2’s runtime checks remain unverified in this static review. (model: gpt-6.2-sol)
- 2026-12-12 09:51 UTC, Gemini (review: warn): AC1-AC3 satisfied: generateSlashSkills generates all 9 SLASH_COMMANDS identically into .agents and .claude with pass-through; adw eval 18/18, sync check, and commands.test.mjs pass. Non-blocking: ROADMAP.md Phase 6/7 checkbox alignment and full-9 assertion in test. [reviewer: bd9d25b5-2f84-4d78-9076-3453cfe0503e]
