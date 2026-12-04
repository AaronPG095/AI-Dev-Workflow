---
title: Plan - Docs: Codex Efficiency Pilot
ticket: local://ADW:ADW-Plan-Codex-Efficiency-Pilot-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
blueprint: docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md
devTicketKey: ADW:ADW-Plan-Codex-Efficiency-Pilot-2026-12
agent: Codex
---
# Codex Efficiency Pilot

## Summary

Publish the scoped Codex efficiency measurements and record the rollout decision against the thresholds frozen before the candidate. Keep the failed first candidate in the report.

## Context

The first two milestones delivered Gatekeeper redirection, native model handoffs, and local-only support routing. Native direct polling is still outside the hook. The live pilot used one paired, read-only role audit on the same pinned source, with one corrected retry after a candidate failure. Antigravity has no comparable run-level telemetry in this workspace.

## Open questions

None. The pilot can produce a hold decision. Wider rollout requires stronger measured evidence from a larger, approved pilot.

## Acceptance criteria

- [ ] AC1: Publish a report with frozen baseline and thresholds, declared workload and client conditions, both candidate attempts, verification outcomes, calls, output volume, cached and uncached input, output, local usage, and runtime, with unavailable metrics labeled.
- [ ] AC2: Record the rollout decision in the roadmap from the evidence. Keep global and fleet rollout on hold unless the criteria pass. Preserve native polling and Antigravity parity as open issues.
- [ ] AC3: Verify the recorded arithmetic, benchmark links, and unchanged workflow scope, with an independent review.

## Steps

- [ ] Publish pilot input and measurements with limits (AC1).
- [ ] Update the scoped milestone status and verify the evidence (AC2, AC3).

## Risks

Small-sample cache variance can dominate a short task. A corrected retry cannot erase a failed first attempt. Request-level records do not reveal an account allowance split.

## Out of scope

Global hook install, fleet writes, funding or activating a remote provider, and claiming parity with Antigravity.

## Notes

Aaron approved continued iteration through all three milestones.

> Keep iterating until you finish those three milestones.

## Progress log


