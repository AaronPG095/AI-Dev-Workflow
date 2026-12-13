---
title: Plan - Feature: Standardize Handoffs
ticket: local://ADW:ADW-Plan-Standardize-Handoffs-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Standardize-Handoffs-2026-12
agent: Codex
---
# Standardize Handoffs

## Summary

Standardize a versioned ADW handoff record (`createHandoffRecord()` and `recheckHandoffAgainstGit()`) shared across Antigravity, Codex, Claude, and Cursor with `planKey`, `branch`, `head`, `lastVerifiedStep`, `nextAction`, `blockers`, and optional TokenHUD context. Also cover Phase 5 (client switch replay tests) and Phase 6 (`detectQueueExhaustion()`).

## Context

`scripts/lib/commands/takeover.mjs` holds takeover/continue helpers. We will add `createHandoffRecord()`, `recheckHandoffAgainstGit()`, and `detectQueueExhaustion()` in `scripts/lib/commands/takeover.mjs`, plus client-switch replay tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `createHandoffRecord()` produces a versioned (`schemaVersion: 1`) handoff record with `planKey`, `branch`, `head`, `lastVerifiedStep`, `nextAction`, `blockers`, and optional `tokenHudContext`; `recheckHandoffAgainstGit()` flags stale `branch`/`head`.
- [ ] AC2: `detectQueueExhaustion()` distinguishes `blocked`, `held`, and `completed` work and offers `$adw-era` only when the approved queue is exhausted.
- [ ] AC3: `node --test scripts/tests/commands.test.mjs` passes with client-switch replay tests (Antigravity -> Codex and reverse, unfinished plan, multiple candidates, merged work, offline PR lookup, interrupted rebase).

## Steps

- [ ] Add `createHandoffRecord()`, `recheckHandoffAgainstGit()`, and `detectQueueExhaustion()` to `scripts/lib/commands/takeover.mjs` (AC1, AC2)
- [ ] Add client-switch replay tests in `scripts/tests/commands.test.mjs` and run tests (AC3)

## Risks

Stale handoff records could mislead a new client; mitigate by comparing `record.head` and `record.branch` against live Git state in `recheckHandoffAgainstGit()`.

## Out of scope

Automatic promotion of `$adw-era` proposals.

## Notes

Approved by user ("Loop through 3.1 using codex and free-local.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
