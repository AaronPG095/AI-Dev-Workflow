---
title: Plan - Feature: Roadmap Loop Preview
ticket: local://ADW:ADW-Plan-Roadmap-Loop-Preview-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Loop-Preview-2026-12
agent: Codex
branch: feat/roadmap-loop-preview
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-loop-preview
baseBranch: main
reviewFingerprint: 0211e0bfd1b166373ae7ac34fb4ac1ac0c5b7b323ac0602dda0fad054b78b404
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/99
---
# Roadmap Loop Preview

## Summary

Add `adw roadmap loop [--dry-run] [--max <N>] [--until <phase-done|milestone-done|codex-quota>] [--json]` (starting with read-only dry-run preview in Slice 2) that inspects `docs/ROADMAP.md` via `parseActiveMilestonePhases`, resolves eligible 1-PR plans in dependency order using `ready`, and previews the execution queue, stop condition, and blockers.

## Context

Slice 1 (`e7a0ab1`) added `parseActiveMilestonePhases` in `scripts/lib/roadmap-sync.mjs`. Slice 2 builds the read-only dry-run loop preview on top of it.

## Open questions

None

## Acceptance criteria

- [x] AC1: `adw roadmap loop --dry-run [--max <N>] [--until <stop>] [--json]` previews eligible plans in dependency order, showing stop condition and any blockers. verified: adw roadmap loop --dry-run --json previews eligible plans, stop condition, and blockers
- [x] AC2: `README.md` documents `roadmap loop` (`T1.5` `readmeCliSync` passes). verified: README.md documents roadmap loop; T1.5 readmeCliSync passes
- [x] AC3: Unit tests in `scripts/tests/commands.test.mjs` and `node --test scripts/tests/commands.test.mjs scripts/tests/quality-gates.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass. verified: 50/50 tests in commands+quality-gates and sync check pass

## Steps

- [x] Delegate `roadmap loop --dry-run` implementation, `README.md`, and unit tests to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2, AC3) verified: completed; 50/50 tests, sync check, and Sol review passed
- [x] Verify `node --test scripts/tests/commands.test.mjs scripts/tests/quality-gates.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed; 50/50 tests, sync check, and Sol review passed
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), `roadmap sync --done`, stamp `review`, and `check` (AC1, AC2, AC3) verified: completed; 50/50 tests, sync check, and Sol review passed

## Risks

Circular or missing `dependsOn` in plans stalling the preview. Mitigated by reusing `ready` dependency resolution and surfacing blocked items explicitly.

## Out of scope

Live loop execution (Slice 3).

## Notes

Aaron's approval: "Good, please implement all remaining"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 22:40 UTC, Codex (handoff): Done: Implemented roadmap loop dry-run preview, README command docs, and unit coverage; requested tests pass.; Next: Continue plan closeout after integrating Slice 2; retain remaining workflow steps and do not mark Task Done before merge.; Open: No open implementation questions.; Tree: 6 dirty file(s)
- 2026-12-06 22:40 UTC, Codex (review: pass): roadmap loop --dry-run, README docs, 50/50 tests, sync check, and Sol review passed [reviewer: codex-sol-loop-preview]
