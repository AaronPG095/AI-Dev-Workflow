---
title: Plan - Feature: Reconcile Plans
ticket: local://ADW:ADW-Plan-Reconcile-Plans-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Reconcile-Plans-2026-12
agent: Codex
branch: feat/reconcile-plans
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
---
# Reconcile Plans

## Summary

Reconcile plans against PRs and Git history (including squash merges) by matching stable ticket keys and branches. Exclude confirmed merges from active candidates, report missing evidence as `unknown`, and leave files intact.

## Context

We will add `reconcilePlans({ plans, gitLog, prs })` in `scripts/lib/roadmap-sync.mjs` (or `scripts/lib/plan-reconcile.mjs`) so candidate selection can classify plans as `merged`, `open`, or `unknown` without mutating files.

## Open questions

None

## Acceptance criteria

- [x] AC1: `reconcilePlans()` matches stable ticket keys (`devTicketKey` / `ticket`) and branches to PRs and Git history (including squash-merge commit subjects). verified: reconcilePlans unit test
- [x] AC2: Confirmed merges are excluded from active `candidates`; missing evidence is reported as `unknown` and files are left intact (read-only). verified: reconcilePlans unit test
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit tests covering squash merges, branch/ticket matching, and `unknown` evidence. verified: reconcilePlans unit test

## Steps

- [x] Implement `reconcilePlans()` in `scripts/lib/plan-reconcile.mjs` (AC1, AC2) verified: reconcilePlans unit test
- [x] Add unit tests in `scripts/tests/commands.test.mjs` and run tests (AC3) verified: reconcilePlans unit test

## Risks

False-positive merge detection could hide an active plan; mitigate by requiring exact ticket key, branch, or plan-filename match in merged PRs/commits and returning `unknown` when evidence is missing.

## Out of scope

Mutating plan files or Notion tickets during reconciliation.

## Notes

Approved by user ("Loop through 3.1 using codex and free-local.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
