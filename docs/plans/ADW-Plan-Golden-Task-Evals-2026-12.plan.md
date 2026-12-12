---
title: Plan - Feature: Golden-Task Evals
ticket: local://ADW:ADW-Plan-Golden-Task-Evals-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Golden-Task-Evals-2026-12
agent: Gemini
branch: feat/golden-task-evals
worktree: AI-Dev-Workflow
startedAt: 2026-12-12
---
# Golden-Task Evals

## Summary

Split `adw eval` into `adw eval --lint` (skill/frontmatter/link/command-reference lint) and `adw eval --tasks` (deterministic golden-task replay of historical merged PRs and CLI scenarios). Default `adw eval` continues to run `--lint` for backward compatibility.

## Context

`scripts/lib/eval-harness.mjs` currently runs skill lint checks. `scripts/ticket.mjs` dispatches `eval`. We will add golden-task fixtures and `runTaskEvals()` in `scripts/lib/eval-harness.mjs`, wire `--lint` and `--tasks` in `scripts/ticket.mjs`, and add unit tests.

## Open questions

None

## Acceptance criteria

- [x] AC1: `adw eval --lint` runs skill frontmatter, link, and command-reference lint checks (default `adw eval` preserves this behavior). verified: eval --lint (18/18), eval --tasks (4/4), commands.test.mjs (52/52)
- [x] AC2: `adw eval --tasks` replays deterministic golden-task fixtures (historical merged PRs / CLI scenarios) and reports pass/fail per task. verified: eval --lint (18/18), eval --tasks (4/4), commands.test.mjs (52/52)
- [x] AC3: `node --test scripts/tests/*.test.mjs` passes with tests covering `--lint` and `--tasks`, and `README.md` documents the new flags. verified: eval --lint (18/18), eval --tasks (4/4), commands.test.mjs (52/52)

## Steps

- [x] Add `runTaskEvals()` and golden-task fixtures in `scripts/lib/eval-harness.mjs` (AC2) verified: eval --lint (18/18), eval --tasks (4/4), commands.test.mjs (52/52)
- [x] Wire `--lint` and `--tasks` flags in `scripts/ticket.mjs` and `scripts/lib/command-registry.mjs` (AC1, AC2) verified: eval --lint (18/18), eval --tasks (4/4), commands.test.mjs (52/52)
- [x] Add unit tests for `--lint` and `--tasks` and update `README.md` (AC3) verified: eval --lint (18/18), eval --tasks (4/4), commands.test.mjs (52/52)
- [x] Fix Phase 6 checkbox in `docs/ROADMAP.md` (AC3) verified: eval --lint (18/18), eval --tasks (4/4), commands.test.mjs (52/52)

## Risks

Task evals could be flaky if they depend on network or external repos; mitigate by using deterministic local fixtures and isolated temp directories.

## Out of scope

LLM-judged evals or external API calls.

## Notes

Approved by user in roadmap loop ("Now please loop through all remaining tasks in 2.2 and 3 using Codex").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
