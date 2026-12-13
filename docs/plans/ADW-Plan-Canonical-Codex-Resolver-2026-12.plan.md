---
title: Plan - Feature: Canonical Codex Resolver
ticket: local://ADW:ADW-Plan-Canonical-Codex-Resolver-2026-12
status: shipped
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
branch: codex/continuity-roadmap
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
reviewedBy: Codex
reviewVerdict: pass
reviewModel: gpt-6.3-astra
reviewSession: 01a26f11-a219-70a3-afb7-7b6416ba89de
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 2c55415024467750dcc1b34850a65b5bd58732caa1796036feac9a95936b9ba9
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/131
---
# Canonical Codex Resolver

## Summary

Use one bundled Codex policy and diagnose downstream drift.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md`

## Open questions

None

## Acceptance criteria

- [x] All four Codex roles resolve the agreed models at medium with or without a target profile verified(test): Four exact role probes passed locally and via ContextPlane inheritance. Focused routing, model-check, distribution tests and bundle parity passed.
- [x] Partial malformed or conflicting profiles and missing policy block dispatch with actionable diagnostics verified(test): Focused routing, inheritance, model-check and distribution tests passed. Bundle is up to date.
- [x] Examples and manifest agree and other clients retain their prior behavior verified(test): Focused routing, inheritance, model-check and distribution tests passed. Bundle is up to date.

## Steps

- [x] Implement and test the canonical role table and inheritance (AC1) verified(test): Focused routing, inheritance, model-check and distribution tests passed. Bundle is up to date.
- [x] Validate profile conflicts and missing policy (AC2) verified(test): Focused routing, inheritance, model-check and distribution tests passed. Bundle is up to date.
- [x] Check parity and run regressions (AC3) verified(test): Focused routing, inheritance, model-check and distribution tests passed. Bundle is up to date.

## Risks

Prevent policy drift with positive and negative regression tests before independent review.

## Out of scope

Downstream writes, changing other clients and activating 3.1.0.

## Notes

> Approve Phase 0 routing PRs 1–4 in order, including gated merges

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-13 11:03 UTC, Codex (review: block): AC2 null target profile throws an unhelpful TypeError. Validate profile shape and test actionable diagnostics. (model: gpt-6.3-astra)
- 2026-12-13 11:05 UTC, Codex (review: pass): Astra medium independent re-review passed. Five malformed profile probes and focused resolver regression passed. Missing profiles inherit canonical policy. [reviewer: 01a26f11-a219-70a3-afb7-7b6416ba89de] (model: gpt-6.3-astra)
