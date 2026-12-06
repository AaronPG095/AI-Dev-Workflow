---
title: Plan - Feature: Roadmap Loop Preview
ticket: local://ADW:ADW-Plan-Roadmap-Loop-Preview-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Loop-Preview-2026-12
agent: Codex
---
# Roadmap Loop Preview

## Summary

Add `adw roadmap loop [--dry-run] [--max <N>] [--until <phase-done|milestone-done|codex-quota>] [--json]` (starting with read-only dry-run preview in Slice 2) that inspects `docs/ROADMAP.md` via `parseActiveMilestonePhases`, resolves eligible 1-PR plans in dependency order using `ready`, and previews the execution queue, stop condition, and blockers.

## Context

Slice 1 (`e7a0ab1`) added `parseActiveMilestonePhases` in `scripts/lib/roadmap-sync.mjs`. Slice 2 builds the read-only dry-run loop preview on top of it.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `adw roadmap loop --dry-run [--max <N>] [--until <stop>] [--json]` previews eligible plans in dependency order, showing stop condition and any blockers.
- [ ] AC2: `README.md` documents `roadmap loop` (`T1.5` `readmeCliSync` passes).
- [ ] AC3: Unit tests in `scripts/tests/commands.test.mjs` and `node --test scripts/tests/commands.test.mjs scripts/tests/quality-gates.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Delegate `roadmap loop --dry-run` implementation, `README.md`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3)
- [ ] Verify `node --test scripts/tests/commands.test.mjs scripts/tests/quality-gates.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC3)
- [ ] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3)

## Risks

Circular or missing `dependsOn` in plans stalling the preview. Mitigated by reusing `ready` dependency resolution and surfacing blocked items explicitly.

## Out of scope

Live loop execution (Slice 3).

## Notes

Aaron's approval: "Good, please implement all remaining"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
