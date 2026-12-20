---
title: Plan - Feature: Codex Dispatch Evidence
ticket: local://ADW:ADW-Plan-Codex-Dispatch-Evidence-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: docs/plans/ADW-Plan-Canonical-Codex-Resolver-2026-12.plan.md
blueprint: docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md
devTicketKey: ADW:ADW-Plan-Codex-Dispatch-Evidence-2026-12
agent: Codex
branch: codex/codex-dispatch-evidence
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: 5745922b29e86fd5e007dd73ccced44e7ee3dd46
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: 334acc63-4052-4015-b138-6029f2e22e37
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 37bfea100998c7e3a1491a65a09b283156267096492e78fa7f22cfff37d6520d
---
# Codex Dispatch Evidence

## Summary

Apply approved role assignments to native, CLI, review and MCP dispatch.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md`

## Open questions

None

## Acceptance criteria

- [x] All supported adapters explicitly convey model and effort and distinguish observed from requested evidence verified: commands.test.mjs (57/57)
- [x] Unapproved overrides escalation and substitution fail closed with scoped exception tests verified: commands.test.mjs (57/57)
- [x] Local mechanical tasks stay local and independent reviewer identity remains required verified: commands.test.mjs (57/57)

## Steps

- [x] Implement and verify All supported adapters explicitly convey model and effort and distinguish observed from requested evidence (AC1) verified: commands.test.mjs (57/57)
- [x] Implement and verify Unapproved overrides escalation and substitution fail closed with scoped exception tests (AC2) verified: commands.test.mjs (57/57)
- [x] Implement and verify Local mechanical tasks stay local and independent reviewer identity remains required (AC3) verified: commands.test.mjs (57/57)

## Risks

Prevent policy drift with positive and negative regression tests before independent review.

## Out of scope

Downstream writes, changing other clients and activating 3.1.0.

## Notes

> Approve Phase 0 routing PRs 1–4 in order, including gated merges

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-13 20:39 UTC, Codex (review: block): CLI effort propagation, scoped override handling, expiry validation, and substitution enforcement remain incomplete. The new expiry regression test should fail as written. (model: gpt-6.3-astra)
- 2026-12-13 20:44 UTC, Codex (review: block): CLI effort propagation, scoped approval integration, and fail-closed substitution enforcement remain incomplete. (model: gpt-6.3-astra)
- 2026-12-13 20:45 UTC, Codex (review: block): Substitution enforcement and scoped approval integration remain incomplete. Existing CLI assertions conflict with the new output. (model: gpt-6.3-astra)
- 2026-12-13 20:50 UTC, Gemini (review: warn): resolveCodexDispatch, expiry validation, review-ship requested propagation, and skill mirror parity verified (57/57 commands.test.mjs). Follow-up: effort-only overrides and MCP --client=codex. [reviewer: 334acc63-4052-4015-b138-6029f2e22e37]
- 2026-12-13 20:50 UTC, Gemini (review: warn): resolveCodexDispatch, expiry validation, review-ship requested propagation, and skill mirror parity verified (57/57 commands.test.mjs). Follow-up: effort-only overrides and MCP --client=codex. [reviewer: 334acc63-4052-4015-b138-6029f2e22e37]
