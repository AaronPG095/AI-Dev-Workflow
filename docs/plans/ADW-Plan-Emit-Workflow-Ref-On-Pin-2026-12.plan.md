---
title: Plan - Feature: Emit Workflow Ref On Pin
ticket: local://ADW:ADW-Plan-Emit-Workflow-Ref-On-Pin-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Emit-Workflow-Ref-On-Pin-2026-12
agent: Gemini
branch: fix/emit-workflow-ref-on-pin
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
reviewedBy: Codex
reviewVerdict: warn
reviewSession: 01a2c721-6e14-7ee2-a3f5-d9c6b3ae4053
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 747ed26ebb8744d634beb0b6e51b9dabccf2ff1c32f58e0b5fe9d6946e009cf0
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/201
---
# Emit Workflow Ref On Pin

## Summary

Emit `with: { workflow-ref: <ref> }` automatically from `renderReusablePlanCheckWorkflow` and `renderReusableTicketDoneWorkflow` in `scripts/sync.mjs` so `--pin <ref>` pins both the reusable workflow definition and the checked-out `adw-cli` ref (fixing the pinning gap caught by Codex during the v10.2.0 fleet rollout).

## Context

- `scripts/sync.mjs:202-248` passes `@${ref}` in `uses:`, while `.github/workflows/reusable-plan-check.yml` and `.github/workflows/reusable-ticket-done.yml` default `inputs.workflow-ref` to `main`.
- Without `workflow-ref: <ref>` in the caller's `with:` block, `--pin v10.2.0` still checks out `adw-cli` from `main`.
- Existing `--pin` test lives in `scripts/tests/distribution-sync.test.mjs:1280-1300`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `renderReusablePlanCheckWorkflow(branches, ref)` emits `with:\n      workflow-ref: ${ref}` when `ref` is not `main` (and both renderers always pass `workflow-ref: ${ref}` when pinned). verified: renderReusablePlanCheckWorkflow and renderReusableTicketDoneWorkflow emit workflow-ref: <ref> when ref !== main
- [x] AC2: `scripts/tests/distribution-sync.test.mjs` verifies both rendered workflows include `workflow-ref: <ref>` under `with:` when `--pin <ref>` is passed, and all tests pass. verified: distribution-sync.test.mjs 19/19 passed; bundle up to date

## Steps

- [x] Update `renderReusablePlanCheckWorkflow` and `renderReusableTicketDoneWorkflow` in `scripts/sync.mjs` to emit `workflow-ref: ${ref}`. (AC1)
- [x] Extend `--pin` test assertions in `scripts/tests/distribution-sync.test.mjs`. (AC2)
- [x] Run `distribution-sync.test.mjs` and `sync.mjs . --check --bundle-only`. (AC1, AC2)

## Risks

Malformed YAML indentation in generated workflow callers; mitigated by asserting exact emitted lines and verifying with `distribution-sync.test.mjs`.

## Out of scope

No changes to reusable workflow files themselves or downstream repos (already patched to `workflow-ref: v10.2.0` in the v10.2.0 rollout).

## Notes

> User approval (2026-12-30): "Complete follow-ups. Then /adw-era"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 13:27 UTC, Codex (review: warn): Both renderers and regression assertions satisfy the planned version-tag behavior, with a non-blocking YAML scalar edge case for ambiguous refs (e.g. null/true). [reviewer: 01a2c721-6e14-7ee2-a3f5-d9c6b3ae4053]
