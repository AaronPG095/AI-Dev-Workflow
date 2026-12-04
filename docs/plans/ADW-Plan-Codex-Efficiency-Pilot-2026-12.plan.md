---
title: Plan - Docs: Codex Efficiency Pilot
ticket: local://ADW:ADW-Plan-Codex-Efficiency-Pilot-2026-12
status: shipped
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
branch: codex/efficiency-pilot-results
worktree: AI-Dev-Workflow
startedAt: 2026-12-04
reviewedBy: Codex
reviewVerdict: pass
reviewSession: /root/pilot_report_reviewer
reviewModel: gpt-6.2-sol
baseBranch: main
reviewFingerprint: 1c7003d7098c6c152dd6b666f8d395c436749c5714e382cf6be48ed4123b518c
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/84
---
# Codex Efficiency Pilot

## Summary

Publish the scoped Codex efficiency measurements and record the rollout decision against the thresholds frozen before the candidate. Keep the failed first candidate in the report.

## Context

The first two milestones delivered Gatekeeper redirection, native model handoffs, and local-only support routing. Native direct polling is still outside the hook. The live pilot used one paired, read-only role audit on the same pinned source, with one corrected retry after a candidate failure. Antigravity has no comparable run-level telemetry in this workspace.

## Open questions

None. The pilot can produce a hold decision. Wider rollout requires stronger measured evidence from a larger, approved pilot.

## Acceptance criteria

- [x] AC1: Publish a report with frozen baseline and thresholds, declared workload and client conditions, both candidate attempts, verification outcomes, calls, output volume, cached and uncached input, output, local usage, and runtime, with unavailable metrics labeled. verified: Pilot report matches the frozen baseline and both logged candidate attempts; verified table includes tool volume, model requests, polls, input split and output, duration, and separate local smoke evidence.
- [x] AC2: Record the rollout decision in the roadmap from the evidence. Keep global and fleet rollout on hold unless the criteria pass. Preserve native polling and Antigravity parity as open issues. verified: Roadmap links merged PRs 81-83 and the pilot disposition. Candidate missed verification or uncached targets; native polling, parity and global rollout remain open.
- [x] AC3: Verify the recorded arithmetic, benchmark links, and unchanged workflow scope, with an independent review. verified: Sanitized report JSON parses; relative links and all arithmetic verified against frozen benchmark evidence; git diff HEAD --check passed; independent Sol medium reviewer passed.

## Steps

- [x] Publish pilot input and measurements with limits (AC1). verified: Published the protocol, pre-registered thresholds, and all three recorded runs; no failed attempt omitted.
- [x] Update the scoped milestone status and verify the evidence (AC2, AC3). verified: Roadmap preserves earlier release work and records only verified scoped milestones and the rollout hold. Independent docs review passed.

## Risks

Small-sample cache variance can dominate a short task. A corrected retry cannot erase a failed first attempt. Request-level records do not reveal an account allowance split.

## Out of scope

Global hook install, fleet writes, funding or activating a remote provider, and claiming parity with Antigravity.

## Notes

Aaron approved continued iteration through all three milestones.

> Keep iterating until you finish those three milestones.

## Progress log
- 2026-12-04 17:22 UTC, Codex (review: pass): Independent Sol review confirmed arithmetic, retained first failure, rollout hold, resolvable sanitized data, and unavailable measurements disclosed; whitespace clean. [reviewer: /root/pilot_report_reviewer] (model: gpt-6.2-sol)


