---
title: Plan - Feature: Skill Eval Harness
ticket: local://ADW:ADW-Plan-Skill-Eval-Harness-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 1.5.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Skill-Eval-Harness-2026-12
agent: Gemini
branch: docs/rename-contextplane
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol
baseBranch: main
reviewFingerprint: 977d0e8629cb1a9274686f0f7fd6b1ea5874876fc8f4f4ff31a01be8f6d75bfa
---
# Skill Eval Harness

## Summary

Add `adw eval` (`scripts/lib/eval-harness.mjs` wired into `scripts/ticket.mjs`) to validate `SKILL.md` files under `.agents/skills/` against structural, link, and CLI-reference checks, with `--skill <name>`, `--json`, and `--strict` flags.

## Context

- `scripts/ticket.mjs` dispatches CLI subcommands to modules under `scripts/lib/`.
- Skills live in `.agents/skills/<name>/SKILL.md` (mirrored to `.claude/skills/`).
- No automated harness currently verifies that `SKILL.md` frontmatter, relative links, or referenced `adw` / `ticket.mjs` subcommands remain valid after edits.

## Open questions

None

## Acceptance criteria

- [x] AC1: `node scripts/ticket.mjs eval` discovers `.agents/skills/*/SKILL.md` (or `--skill <name>`) and validates frontmatter (`name`, `description`), non-empty body, relative file links, and referenced CLI subcommands. verified: adw eval 9/9 passed; 41/41 commands.test.mjs pass
- [x] AC2: `--json` outputs structured results, `--strict` fails on warnings, and exit code is non-zero on failures. verified: adw eval 9/9 passed; 41/41 commands.test.mjs pass
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` pass and `README.md` documents `eval`. verified: adw eval 9/9 passed; 41/41 commands.test.mjs pass

## Steps

- [x] Step 1: Implement `scripts/lib/eval-harness.mjs` with skill discovery, frontmatter/link/CLI checks, and report formatting. verified: 41/41 commands.test.mjs pass
- [x] Step 2: Wire `eval` command into `scripts/ticket.mjs` and document it in `README.md`. verified: 41/41 commands.test.mjs pass
- [x] Step 3: Add unit tests in `scripts/tests/commands.test.mjs` and verify `node --test scripts/tests/commands.test.mjs`. verified: 41/41 commands.test.mjs pass

## Risks

- False-positive warnings on prose examples in `SKILL.md` if CLI command regex is too broad; mitigate by matching explicit `ticket.mjs <cmd>` / `adw <cmd>` patterns against known subcommands.

## Out of scope

- Live LLM execution of skills against external repos.

## Progress log

- 2026-12-07 16:56 UTC, Codex (review: pass): Implemented adw eval harness with frontmatter, link, and CLI checks; 41/41 tests pass. [reviewer: codex-sol]
- 2026-12-07 16:56 UTC, Codex (review: pass): Implemented adw eval harness with frontmatter, link, and CLI checks; 41/41 tests pass. [reviewer: codex-sol]
- 2026-12-07 18:43 UTC, Codex (review: pass): Merged main cleanly; 41/41 tests pass. [reviewer: codex-sol]
- 2026-12-07 18:47 UTC, Codex (review: pass): Verified and closed out in release/1.5.0. [reviewer: codex-sol]
