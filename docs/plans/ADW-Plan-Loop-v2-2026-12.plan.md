---
title: Plan - Feature: Loop v2
ticket: local://ADW:ADW-Plan-Loop-v2-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Loop-v2-2026-12
agent: Gemini
---
# Loop v2

## Summary

Harden `adw loop` (`scripts/lib/roadmap-loop.mjs`) with Loop v2 deterministic guardrails: require green CI (`gh pr checks --watch`), independent `review --codex` (or non-self review), and `Stop`-hook gate; forbid `--admin` and `-X ours` in loop/merge flows. Also close out `2.2.0` and promote `3.0.0` in `docs/ROADMAP.md`.

## Context

`scripts/lib/roadmap-loop.mjs` orchestrates `executeRoadmapPlan`. We will add a `verifyLoopGuardrails` helper that rejects `--admin` / `-X ours` flags, enforces independent review (`review --codex` / non-self), green CI check, and `Stop`-hook gate, plus unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/roadmap-loop.mjs` exports `verifyLoopGuardrails()` / enforces green CI, independent review, and `Stop`-hook gate, and rejects `--admin` or `-X ours`.
- [ ] AC2: `docs/ROADMAP.md` closes out `2.2.0` (`Shipped`) and promotes `3.0.0` (`In Progress`).
- [ ] AC3: `node --test scripts/tests/*.test.mjs` passes with unit tests for Loop v2 guardrails.

## Steps

- [ ] Add `verifyLoopGuardrails()` and integrate into `scripts/lib/roadmap-loop.mjs` (AC1)
- [ ] Close out `2.2.0` and promote `3.0.0` in `docs/ROADMAP.md` (AC2)
- [ ] Add unit tests in `scripts/tests/commands.test.mjs` and run test suite (AC3)

## Risks

Guardrails could block legitimate local dry-runs if applied to preview mode; mitigate by applying merge/CI guardrails only to `--run` execution paths.

## Out of scope

Modifying GitHub branch protection settings remotely.

## Notes

Approved by user in roadmap loop ("Now please loop through all remaining tasks in 2.2 and 3 using Codex").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
