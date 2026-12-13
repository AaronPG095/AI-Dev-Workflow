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
---
# Codex Dispatch Evidence

## Summary

Apply approved role assignments to native, CLI, review and MCP dispatch.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md`

## Open questions

None

## Acceptance criteria

- [ ] All supported adapters explicitly convey model and effort and distinguish observed from requested evidence
- [ ] Unapproved overrides escalation and substitution fail closed with scoped exception tests
- [ ] Local mechanical tasks stay local and independent reviewer identity remains required

## Steps

- [ ] Implement and verify All supported adapters explicitly convey model and effort and distinguish observed from requested evidence (AC1)
- [ ] Implement and verify Unapproved overrides escalation and substitution fail closed with scoped exception tests (AC2)
- [ ] Implement and verify Local mechanical tasks stay local and independent reviewer identity remains required (AC3)

## Risks

Prevent policy drift with positive and negative regression tests before independent review.

## Out of scope

Downstream writes, changing other clients and activating 3.1.0.

## Notes

> Approve Phase 0 routing PRs 1–4 in order, including gated merges

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
