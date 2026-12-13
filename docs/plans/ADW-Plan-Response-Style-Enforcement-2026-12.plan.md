---
title: Plan - Feature: Response Style Enforcement
ticket: local://ADW:ADW-Plan-Response-Style-Enforcement-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Response-Style-Enforcement-2026-12
agent: Codex
branch: feat/response-style-enforcement
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
---
# Response Style Enforcement

## Summary

Carry mandatory `response-style` rules through execution (`prime`/`step`/`review --prompt`) and add an observable message evaluator in `scripts/lib/eval-harness.mjs` (`evaluateResponseStyle(message)`).

## Context

`.agents/skills/response-style/SKILL.md` defines the cross-client response formatting standard. We will add `evaluateResponseStyle(text)` in `scripts/lib/eval-harness.mjs` and include a `response-style-enforcement` golden task in `GOLDEN_TASKS`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/eval-harness.mjs` exports `evaluateResponseStyle(text)` checking for concise structure, clickable `file://` links when paths are cited, and no raw placeholder/filler tokens. verified: eval --tasks (6/6)
- [x] AC2: `GOLDEN_TASKS` includes `response-style-enforcement` verifying `response-style` skill and `evaluateResponseStyle()` behavior. verified: eval --tasks (6/6)
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests for `evaluateResponseStyle()`. verified: eval --tasks (6/6)

## Steps

- [x] Add `evaluateResponseStyle(text)` and `response-style-enforcement` golden task in `scripts/lib/eval-harness.mjs` (AC1, AC2) verified: eval --tasks (6/6)
- [x] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3) verified: eval --tasks (6/6)

## Risks

Overly strict heuristics could flag valid short answers; mitigate by checking only clear violations (e.g. unlinked local file paths or empty/placeholder output).

## Out of scope

Rewriting third-party client UIs.

## Notes

Approved by user ("loop through the next milestone using Codex usage: Planning and Reviewing (Astra 6.3 Medium), Implementation/Building (Luna 6 Medium)").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
