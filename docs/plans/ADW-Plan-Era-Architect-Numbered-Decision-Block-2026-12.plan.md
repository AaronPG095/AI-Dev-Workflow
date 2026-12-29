---
title: Plan - Feature: Era Architect Numbered Decision Block
ticket: local://ADW:ADW-Plan-Era-Architect-Numbered-Decision-Block-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Era-Architect-Numbered-Decision-Block-2026-12
agent: Gemini
branch: feat/era-architect-numbered-decision-block
worktree: AI-Dev-Workflow
startedAt: 2026-12-29
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 6658aea4-e66d-4d8d-ba4c-84df8b17f9fe
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 4143e37831cba07a3b5a6e15f52f3f7c9bb1603c69b56a393376aa575cf8a17f
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/200
---
# Era Architect Numbered Decision Block

## Summary

Replace the 3-option (`Option A`/`B`/`C`) Visual Decision Card in `era-architect` with a 7-option numbered decision block (`1`–`7`) covering Aaron's highest-frequency `/adw-era` follow-ups (native `/adw-loop`, Codex `/adw-loop`, seed-only, Milestone 1 only, `/grill-me-list`, standalone blueprint, and housekeeping/`/adw-compass`), mirrored identically in `.agents/skills/` and `.claude/skills/`.

## Context

Current `.agents/skills/era-architect/SKILL.md` Section 3 only offers `Option A`/`B`/`C`. Session history shows Aaron's top responses are seeding + `/adw-loop` all (native or Codex), seed-only, `/grill-me-list`, and housekeeping/`/adw-compass`. Keep `.agents/skills/era-architect/SKILL.md` and `.claude/skills/era-architect/SKILL.md` byte-identical, under 70 lines, and preserving all existing `repo-health` / `RED` / `YELLOW` / `GREEN` / `Hard-stop` / `Scope: full-repo` / `Working Tree: clean` / `≤7 days` terms checked by `scripts/tests/commands-codex-routing.test.mjs:1329-1358`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `.agents/skills/era-architect/SKILL.md` and `.claude/skills/era-architect/SKILL.md` are byte-identical, under 70 lines, preserve all existing health-gate assertions, and define numbered options `1`–`7` with native and Codex `/adw-loop` choices plus a single-number reply shortcut. verified: 43 lines, byte-identical across .agents and .claude, all existing + 1-7 assertions pass
- [x] AC2: `scripts/tests/commands-codex-routing.test.mjs` asserts the numbered `1`–`7` decision block and native/Codex `/adw-loop` options in `era-architect`, and all tests and skill/task evals pass. verified: commands-codex-routing.test.mjs 34/34 passed; eval --strict 24/24 passed; eval --tasks 8/8 passed; bundle up to date
- [x] AC3: Global skill copies are synced via `node scripts/install-global.mjs` and `node scripts/install-global.mjs --check` passes. verified: install-global.mjs copied updated era-architect and install-global.mjs --check returned [OK] for all entries

## Steps

- [x] Update Section 3 of `.agents/skills/era-architect/SKILL.md` and mirror byte-identically to `.claude/skills/era-architect/SKILL.md`. (AC1)
- [x] Add regression assertions in `scripts/tests/commands-codex-routing.test.mjs` for the numbered `1`–`7` decision block. (AC2)
- [x] Run test suite, `eval --strict`, `eval --tasks`, and sync check. (AC1, AC2)
- [x] Run `node scripts/install-global.mjs` and verify with `--check`. (AC3)

## Risks

Breaking existing `era-architect` assertions in `commands-codex-routing.test.mjs` or drifting `.agents/skills/` vs `.claude/skills/` or global `~/.gemini/config/skills/` copies. Mitigated by running `commands-codex-routing.test.mjs`, `eval --strict`, `eval --tasks`, `sync.mjs . --check --bundle-only`, and `install-global.mjs`.

## Out of scope

No changes to `adw-era/SKILL.md`, `command-registry.mjs`, or other skills.

## Notes

> User approval (2026-12-29): "Agreed/approved."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-29 10:24 UTC, Gemini (review: pass): Mirrored 7-option numbered decision block in era-architect (43 lines, byte-identical) preserves all repo-health gates, adds routing test assertions, syncs ROADMAP.md cleanly, and introduces no drift or unintended edits. [reviewer: 6658aea4-e66d-4d8d-ba4c-84df8b17f9fe]
