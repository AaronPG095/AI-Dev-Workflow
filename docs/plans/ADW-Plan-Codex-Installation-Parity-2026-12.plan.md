---
title: Plan - Feature: Codex Installation Parity
ticket: local://ADW:ADW-Plan-Codex-Installation-Parity-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: docs/plans/ADW-Plan-Response-Style-Enforcement-2026-12.plan.md
blueprint: docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md
devTicketKey: ADW:ADW-Plan-Codex-Installation-Parity-2026-12
agent: Codex
---
# Codex Installation Parity

## Summary

Verify installation and sync of canonical routing without changing downstream repositories.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md`

## Open questions

None

## Acceptance criteria

- [ ] Clean and upgraded installs resolve all roles and retain hooks and mirrored skills
- [ ] Read-only fleet audit distinguishes inherited conflicting and unverifiable configurations
- [ ] Fresh session probes and documentation record evidence and enforcement limits

## Steps

- [ ] Implement and verify Clean and upgraded installs resolve all roles and retain hooks and mirrored skills (AC1)
- [ ] Implement and verify Read-only fleet audit distinguishes inherited conflicting and unverifiable configurations (AC2)
- [ ] Implement and verify Fresh session probes and documentation record evidence and enforcement limits (AC3)

## Risks

Prevent policy drift with positive and negative regression tests before independent review.

## Out of scope

Downstream writes, changing other clients and activating 3.1.0.

## Notes

> Approve Phase 0 routing PRs 1–4 in order, including gated merges

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
