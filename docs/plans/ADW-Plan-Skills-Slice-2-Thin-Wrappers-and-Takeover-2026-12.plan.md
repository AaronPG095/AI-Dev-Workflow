---
title: Plan - Feature: Skills Slice 2 Thin Wrappers and Takeover
ticket: local://ADW:ADW-Plan-Skills-Slice-2-Thin-Wrappers-and-Takeover-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.3.0
impact: minor
dependsOn: docs/plans/archive/2026-12/ADW-Plan-Skills-Slice-1-ADW-Loop-Playbook-and-Contract-2026-12.plan.md
blueprint: docs/architecture/ADW-Blueprint-Skill-Quality-and-Autonomous-Loop-Hardening.md
devTicketKey: ADW:ADW-Plan-Skills-Slice-2-Thin-Wrappers-and-Takeover-2026-12
agent: Gemini
branch: feat/skills-slice-2-thin-wrappers-and-takeover
worktree: AI-Dev-Workflow
startedAt: 2026-12-21
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 532e408a-a934-4474-a992-cc1f3bd194c6
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 232957b40d9b88694cf0d1448df6309597ed432b9b25126ba1b787f32c9fdfe2
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/167
---
# Skills Slice 2 Thin Wrappers and Takeover

## Summary

Enrich the remaining thin 1-line `/adw-*` slash-command wrappers (`adw-audit`, `adw-eval`, `adw-stats`, `adw-takeover`, and `adw-improve`) in `scripts/lib/command-registry.mjs` with their real CLI flags, approval boundaries, and synthesis/follow-up guidance, and upgrade `takeover/SKILL.md` to cover dirty trees, competing active plans, linked worktrees, and `resume` vs `prime`.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Skill-Quality-and-Autonomous-Loop-Hardening.md`

- `scripts/lib/command-registry.mjs` still defines `adw-audit`, `adw-eval`, `adw-stats`, and `adw-takeover` as bare 1-line command stubs, and `adw-improve` does not explicitly note that `ticket.mjs improve` ignores scope/loop tokens passed in `$ARGUMENTS`.
- `.agents/skills/takeover/SKILL.md` (10 lines) lacks guidance for dirty working trees, competing/multiple active plans (`scripts/lib/commands/takeover.mjs:7-20`), linked worktrees, and choosing `resume` vs `prime`.
- `README.md` documents the real CLI flags: `audit` (`--apply --profile <lean|restore>`, `--dedupe-skills`, `--json`), `eval` (`--lint`, `--tasks`, `--skill <name>`, `--strict`, `--json`), and `stats` (`--fleet`, `--days <N>`, `--all-overlaps`, `--compact`, `--codex`, `--ui [--once] [--port <n>]`, `--json`).

## Open questions

None

## Acceptance criteria

- [x] AC1: WHEN `generateSlashSkills()` runs THE SYSTEM SHALL emit enriched, mirrored playbooks for `adw-audit`, `adw-eval`, `adw-stats`, `adw-takeover`, and `adw-improve` documenting their real CLI flags, approval boundaries, and follow-up actions while preserving `$ARGUMENTS`. verified(test): 5 enriched wrappers mirrored and tested
- [x] AC2: WHEN an agent reads `takeover/SKILL.md` THE SYSTEM SHALL document handling dirty working trees, competing/multiple active plans, linked worktrees, and choosing `prime` vs `resume`. verified(inspect): takeover SKILL.md covers dirty trees, competing plans, worktrees, resume/prime
- [x] AC3: WHEN `.agents/skills/` and `.claude/skills/` are compared THE SYSTEM SHALL have zero mirror drift across all 28+ skill files. verified(cmd): MIRROR_PARITY_OK 28/28 files
- [x] AC4: WHEN `node --test scripts/tests/*.test.mjs` and `node scripts/ticket.mjs eval` run THE SYSTEM SHALL pass with zero regressions and new test coverage for the enriched slash wrappers. verified(test): commands.test.mjs 93/93 pass, adw eval 24/24 pass

## Steps

- [x] Enrich `adw-audit`, `adw-eval`, `adw-stats`, `adw-takeover`, and `adw-improve` in `scripts/lib/command-registry.mjs` and regenerate mirrored `.agents/skills/` and `.claude/skills/` files (AC1, AC3) verified(test): commands.test.mjs 93/93 pass, eval 24/24 pass, mirror parity 28/28
- [x] Expand `.agents/skills/takeover/SKILL.md` and mirror identically to `.claude/skills/takeover/SKILL.md` covering dirty trees, competing plans, worktrees, and `resume` vs `prime` (AC2, AC3) verified(test): commands.test.mjs 93/93 pass, eval 24/24 pass, mirror parity 28/28
- [x] Add regression tests in `scripts/tests/commands.test.mjs` verifying all five enriched slash wrappers are mirrored and preserve `$ARGUMENTS` and their documented flags/boundaries (AC1, AC4) verified(test): commands.test.mjs 93/93 pass, eval 24/24 pass, mirror parity 28/28
- [x] Run `node --test scripts/tests/*.test.mjs`, `node scripts/ticket.mjs eval`, `node scripts/ticket.mjs doctor --compact`, `node scripts/ticket.mjs roadmap lint --strict`, and mirror parity check (AC3, AC4) verified(test): commands.test.mjs 93/93 pass, eval 24/24 pass, mirror parity 28/28

## Risks

- Changing generated slash wrapper content must not break `scripts/tests/commands.test.mjs` tests that assert `sync.mjs` / `install-global.mjs` behavior and `$ARGUMENTS` pass-through.

## Out of scope

- Slice 3: De-densifying `dev-workflow/SKILL.md`, adding `review --codex` to `quick-review`/`dev-workflow`, and replacing hardcoded model IDs in `repo-health`/`portfolio-compass`.
- Slice 4: Tightening `scripts/lib/eval-harness.mjs` rules.

## Notes

> Approved by Aaron: "Execute all work remaining in Phase 1 and Phase 2 of the active milestone."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-21 09:48 UTC, Gemini (review: pass): AC1-AC4 satisfied with zero mirror drift (28/28), verified CLI flags and approval boundaries, and 93/93 commands tests passing. [reviewer: 532e408a-a934-4474-a992-cc1f3bd194c6]
