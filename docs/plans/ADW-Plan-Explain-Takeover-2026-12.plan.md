---
title: Plan - Feature: Explain Takeover
ticket: local://ADW:ADW-Plan-Explain-Takeover-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Explain-Takeover-2026-12
agent: Codex
---
# Explain Takeover

## Summary

Keep `adw takeover` read-only while reporting rebase state, dirty files, and active worktrees. Prefer a verified handoff or matching branch over timestamps, and show competing candidates when ambiguous.

## Context

`scripts/lib/commands/takeover.mjs` implements `takeover`. We will add `selectTakeoverCandidate({ candidates, handoff, currentBranch })` and report `rebaseInProgress`, `dirtyFiles`, and `worktrees` in `takeover` output, plus unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `takeover` remains read-only and reports rebase state, dirty files, and worktrees.
- [ ] AC2: `selectTakeoverCandidate()` prefers a verified handoff or matching branch over timestamps, and returns competing candidates when ambiguous.
- [ ] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `selectTakeoverCandidate()`.

## Steps

- [ ] Add `selectTakeoverCandidate()` and rebase/dirty/worktree reporting in `scripts/lib/commands/takeover.mjs` (AC1, AC2)
- [ ] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3)

## Risks

Ambiguous candidates could be silently auto-selected; mitigate by returning `ambiguous: true` with all competing candidates when no unique handoff/branch match exists.

## Out of scope

Mutating git state or plan files during takeover.

## Notes

Approved by user ("Loop through 3.1 using codex and free-local.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
