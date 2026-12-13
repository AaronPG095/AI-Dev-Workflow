---
title: Plan - Feature: Canonical Codex Resolver
ticket: local://ADW:ADW-Plan-Canonical-Codex-Resolver-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
blueprint: docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md
devTicketKey: ADW:ADW-Plan-Canonical-Codex-Resolver-2026-12
agent: Codex
---
# Canonical Codex Resolver

## Summary

Use one bundled Codex policy and diagnose downstream drift.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md`

## Open questions

None

## Acceptance criteria

- [ ] All four Codex roles resolve the agreed models at medium with or without a target profile
- [ ] Partial malformed or conflicting profiles and missing policy block dispatch with actionable diagnostics
- [ ] Examples and manifest agree and other clients retain their prior behavior

## Steps

- [ ] Implement and test the canonical role table and inheritance (AC1)
- [ ] Validate profile conflicts and missing policy (AC2)
- [ ] Check parity and run regressions (AC3)

## Risks

Prevent policy drift with positive and negative regression tests before independent review.

## Out of scope

Downstream writes, changing other clients and activating 3.1.0.

## Notes

> Approve Phase 0 routing PRs 1–4 in order, including gated merges

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
