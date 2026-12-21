---
title: Plan - Feature: Skills Slice 4 Eval Quality Gates and Tests
ticket: local://ADW:ADW-Plan-Skills-Slice-4-Eval-Quality-Gates-and-Tests-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.3.0
impact: minor
dependsOn: docs/plans/ADW-Plan-Skills-Slice-3-Core-Skills-and-Client-Agnostic-Loop-2026-12.plan.md
blueprint: docs/architecture/ADW-Blueprint-Skill-Quality-and-Autonomous-Loop-Hardening.md
devTicketKey: ADW:ADW-Plan-Skills-Slice-4-Eval-Quality-Gates-and-Tests-2026-12
agent: Gemini
branch: feat/skills-slice-4-eval-quality-gates
worktree: AI-Dev-Workflow
startedAt: 2026-12-21
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: c935a0d5-cf1e-45d5-b05a-83a7857bf188
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 307e04d6c39c10619f527f77f06a9facd9a46478be08e3484cad23c3e786c963
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/169
---
# Skills Slice 4 Eval Quality Gates and Tests

## Summary

Tighten `scripts/lib/eval-harness.mjs` so `adw eval` prevents skill regressions going forward: warn on bare 1-line command wrappers (except `adw-help`), warn on hardcoded Codex model IDs (`gpt-*`), and fail on `.agents/skills/` ↔ `.claude/skills/` mirror drift when `.claude/skills/` exists. Document the tightened checks and Slice 3's generic `until quota` note in `README.md`, and add regression tests.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Skill-Quality-and-Autonomous-Loop-Hardening.md`

- `scripts/lib/eval-harness.mjs:35-114` currently checks only frontmatter presence, non-empty body, relative markdown links, and known CLI subcommands — it passes bare 1-line wrappers and hardcoded model IDs with zero warnings.
- `scripts/tests/commands.test.mjs:242-254` tests `evaluateSkills()` on a temp dir without `.claude/skills/`.
- `README.md:179` still mentions `until codex-quota` without generic `until quota`; `README.md:371` documents `adw eval`.

## Open questions

None

## Acceptance criteria

- [x] AC1: WHEN `evaluateSkillFile()` runs on a bare 1-line command wrapper (excluding `adw-help`) THE SYSTEM SHALL emit a warning flagging missing flags, boundaries, or follow-up guidance. verified(test): thin wrapper warning + adw-help exemption tested
- [x] AC2: WHEN `evaluateSkillFile()` runs on a `SKILL.md` containing a hardcoded Codex model ID (`gpt-*`) THE SYSTEM SHALL emit a warning recommending `node scripts/ticket.mjs route --client codex --role <role>`. verified(test): hardcoded gpt-* model ID warning tested
- [x] AC3: WHEN `evaluateSkills({ rootDir })` runs in a repository containing `.claude/skills/` THE SYSTEM SHALL fail any skill whose `.claude/skills/<name>/SKILL.md` is missing or differs from `.agents/skills/<name>/SKILL.md` (while preserving temp-dir unit tests that omit `.claude/skills/`). verified(test): mirror drift error when .claude/skills exists tested
- [x] AC4: WHEN `node --test scripts/tests/*.test.mjs` and `node scripts/ticket.mjs eval --strict` run THE SYSTEM SHALL pass with zero errors/warnings on the repository's 24 skills, new regression tests covering all 3 gates, and updated `README.md` docs (including `README.md:179` generic `until quota` note). verified(test): 204/204 tests pass, eval --strict 24/24 pass, README updated

## Steps

- [x] Add thin-wrapper warning, hardcoded Codex model ID warning, and optional mirror-parity error gate to `scripts/lib/eval-harness.mjs` (AC1, AC2, AC3) verified(test): 204/204 tests pass, eval --strict 24/24 pass, roadmap lint 0 warnings
- [x] Update `README.md` near line 371 with the tightened `adw eval` checks and near line 179 with generic `until quota` (AC4) verified(test): 204/204 tests pass, eval --strict 24/24 pass, roadmap lint 0 warnings
- [x] Add regression tests in `scripts/tests/commands.test.mjs` covering thin wrappers, `adw-help` exemption, hardcoded model IDs, mirror drift, and repo-root 24/24 strict eval pass (AC1, AC2, AC3, AC4) verified(test): 204/204 tests pass, eval --strict 24/24 pass, roadmap lint 0 warnings
- [x] Run `node --test scripts/tests/*.test.mjs`, `node scripts/ticket.mjs eval --strict`, `node scripts/ticket.mjs doctor --compact`, and `node scripts/ticket.mjs roadmap lint --strict` (AC4) verified(test): 204/204 tests pass, eval --strict 24/24 pass, roadmap lint 0 warnings

## Risks

- A repo skill file might unexpectedly contain a `gpt-*` match in prose; running `node scripts/ticket.mjs eval --strict` immediately validates all 24 repo skills.

## Out of scope

- Phase 1 remaining items (`adw-context/v1` emit on `start`/`resume`/`route`, capability discovery, consumer contract fixtures).

## Notes

> Approved by Aaron: "Execute all work remaining in Phase 1 and Phase 2 of the active milestone." / "All as recommended."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-21 10:03 UTC, Gemini (review: pass): AC1-AC4 satisfied with minimal, well-scoped changes; 204/204 tests and eval --strict 24/24 pass with zero warnings/errors. [reviewer: c935a0d5-cf1e-45d5-b05a-83a7857bf188]
