---
title: Plan - Feature: Workflow V5 Execution UX
ticket: local://ADW:ADW-Plan-Workflow-V5-Execution-UX-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 0.9.0
impact: minor
blueprint: docs/architecture/ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md
dependsOn: 
devTicketKey: ADW:ADW-Plan-Workflow-V5-Execution-UX-2026-12
agent: Gemini
---
# Workflow V5 Execution UX

## Summary

Implement Slice A of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`: local commits on Step ticks (`tick --commit` / `git.commitOnStepTick`) and `handoff --commit`, best-effort editor auto-open for the active plan and `docs/ROADMAP.md` (`openInEditor`, `ticket.mjs open`, `session-start`), Post-Merge Debrief in `ticket.mjs merge`, and `AI-Dev-Workflow`'s own `docs/ROADMAP.md`.

## Context

- `scripts/ticket.mjs`: `tick`, `handoff`, `new`, `start`, `prime`, `resume`, `release init`, `merge`, and flag parser.
- `scripts/hooks/adw-hook.mjs`: `handleSessionStart` prints live status at session start.
- `scripts/ticket.test.mjs` and `README.md`.

## Open questions

None.

## Acceptance criteria

- [ ] AC1: `ticket.mjs tick` supports `--commit` / `--no-commit` and `config.git.commitOnStepTick`, creating a local commit only on Step ticks (never AC ticks, never pushing), and `ticket.mjs handoff --commit` creates a local commit.
- [ ] AC2: `ticket.mjs` implements `openInEditor(paths)` (guarded against `CI`, `NODE_TEST_CONTEXT`, `ADW_NO_OPEN=1`, `editor.autoOpen === false`) and `open [<plan>]`, wired into `new`, `start`, `prime`, `resume`, `release init`, and `adw-hook.mjs session-start`.
- [ ] AC3: `ticket.mjs merge` prints a compact `--- Post-Merge Debrief ---` block with the next unticked `docs/ROADMAP.md` item, `install-global.mjs --check` hint, and `knownRepos` count.
- [ ] AC4: `docs/architecture/ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md` and `docs/ROADMAP.md` are initialized and committed.
- [ ] AC5: `README.md`, `.agents/skills/dev-workflow/SKILL.md` (mirrored to `.claude/skills/dev-workflow/SKILL.md`), and `scripts/ticket.test.mjs` are updated, and `node --test scripts/ticket.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Implement `--commit` / `--no-commit` in `tick` and `--commit` in `handoff` (AC1)
- [ ] Implement `openInEditor`, `open` command, and `session-start` auto-open (AC2)
- [ ] Implement Post-Merge Debrief in `ticket.mjs merge` (AC3)
- [ ] Update `README.md`, `dev-workflow/SKILL.md` (both mirrors), and `scripts/ticket.test.mjs`, and verify full suite + bundle check (AC4, AC5)

## Risks

- **Auto-open during tests/CI:** Mitigated by checking `CI`, `NODE_TEST_CONTEXT`, `ADW_NO_OPEN=1`, and `editor.autoOpen === false` before spawning.

## Out of scope

- Slices B, C, and D of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`.

## Notes

> Good, then plan approved.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
