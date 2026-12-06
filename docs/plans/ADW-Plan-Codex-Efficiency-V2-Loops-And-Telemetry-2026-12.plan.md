---
title: Plan - Feature: Codex Efficiency V2 Loops And Telemetry
ticket: local://ADW:ADW-Plan-Codex-Efficiency-V2-Loops-And-Telemetry-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Codex-Efficiency-V2-Loops-And-Telemetry-2026-12
agent: Codex
---
# Codex Efficiency V2 Loops And Telemetry

## Summary

Implement Milestone `1.2.0` Slice 2: add duplicate-skill detection & `--dedupe-skills` to `codex-audit`, block bulk multi-skill `SKILL.md` reads (>=3 skills in one command) in `scripts/hooks/adw-hook.mjs`, add `stats --codex` for Codex hook & session telemetry, document both in `README.md`, and add unit tests.

## Context

`codex-audit` currently reports 59 global skills (with duplicates across `~/.codex/skills` and `~/.agents/skills`) and Codex burns Turn-1 tokens re-reading multiple `SKILL.md` files in one shell call.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `codex-audit` reports `duplicateSkills` and `--dedupe-skills` removes duplicate copies in `<codexHome>/skills` that also exist in `<home>/.agents/skills` (never touching `.system`).
- [ ] AC2: `adw-hook.mjs` `pre-tool` blocks bulk multi-skill `Get-Content` / `cat` dumps reading >=3 `SKILL.md` files in one command.
- [ ] AC3: `stats --codex` summarizes Codex hook blocks and `<codexHome>/sessions` token/turn counts; `README.md` is updated and `node --test scripts/tests/*.test.mjs` + `sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Delegate `--dedupe-skills`, multi-skill hook guard, `stats --codex`, `README.md`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3)
- [ ] Verify `node --test scripts/tests/*.test.mjs`, `node scripts/sync.mjs --check --bundle-only .`, and live `gpt-6-luna` probe + `stats --codex` (AC3)
- [ ] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), stamp `review`, and `check` (AC1, AC2, AC3)

## Risks

`--dedupe-skills` deleting a unique skill. Mitigated by requiring an exact matching directory name in `<home>/.agents/skills`, never touching `.system`, and keeping `--dedupe-skills` opt-in.

## Out of scope

Modifying `scripts/lib/` modularization (handled in a separate refactor PR).

## Notes

Aaron's approval: "Do all."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
