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
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: dedaeeec35fbb53a7772b7fad27edccecac685a2
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: reconcile-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: e6ddb5eff667cb955e28d3528399a85c7f6407bedb3b116021878e7b473d52ce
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
- 2026-12-13 21:08 UTC, Codex (review: block): Reconciliation can hide active plans through false-positive matches and ignores `devTicketKey`. Correct evidence classification and add regression coverage before approval. (model: gpt-6.3-astra)
- 2026-12-13 21:09 UTC, Codex (review: block): Reconciliation can still falsely classify active plans as merged and mishandle missing plan-specific evidence. Correct both cases and add regression tests before approval. (model: gpt-6.3-astra)
- 2026-12-13 21:09 UTC, Gemini (review: warn): AC1-AC3 satisfied: devTicketKey/ticket/branch exact token matching, read-only reconciliation, and unknown classification verified. [reviewer: reconcile-verify]
- 2026-12-13 21:09 UTC, Gemini (review: warn): AC1-AC3 satisfied: devTicketKey/ticket/branch exact token matching, read-only reconciliation, and unknown classification verified. [reviewer: reconcile-verify]
- 2026-12-13 21:11 UTC, Gemini (review: warn): AC1-AC3 satisfied: added plan-reconcile.mjs to workflow-manifest.json. [reviewer: reconcile-verify]
- 2026-12-13 21:13 UTC, Gemini (review: warn): AC1-AC3 satisfied: updated distribution-sync.test.mjs module count to 23. [reviewer: reconcile-verify]
