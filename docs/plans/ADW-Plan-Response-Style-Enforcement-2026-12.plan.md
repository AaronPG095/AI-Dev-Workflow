---
title: Plan - Feature: Response Style Enforcement
ticket: local://ADW:ADW-Plan-Response-Style-Enforcement-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: docs/plans/ADW-Plan-Codex-Dispatch-Evidence-2026-12.plan.md
blueprint: docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md
devTicketKey: ADW:ADW-Plan-Response-Style-Enforcement-2026-12
agent: Codex
---
# Response Style Enforcement

## Summary

Carry mandatory response style through execution and evaluate observable messages.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md`

## Open questions

None

## Acceptance criteria

- [ ] Start resume delegation and review instructions include the full response contract
- [ ] A compliant final cannot mask missing progress and links in intermediate messages
- [ ] Corrected transcripts pass and native visibility limits are documented

## Steps

- [ ] Implement and verify Start resume delegation and review instructions include the full response contract (AC1)
- [ ] Implement and verify A compliant final cannot mask missing progress and links in intermediate messages (AC2)
- [ ] Implement and verify Corrected transcripts pass and native visibility limits are documented (AC3)

## Risks

Prevent policy drift with positive and negative regression tests before independent review.

## Out of scope

Downstream writes, changing other clients and activating 3.1.0.

## Notes

> Approve Phase 0 routing PRs 1–4 in order, including gated merges

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
