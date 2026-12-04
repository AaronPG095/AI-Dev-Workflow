---
title: Plan - Feature: Codex ADW Role Dispatch
ticket: local://ADW:ADW-Plan-Codex-ADW-Role-Dispatch-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
blueprint: docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md
devTicketKey: ADW:ADW-Plan-Codex-ADW-Role-Dispatch-2026-12
agent: Codex
---
# Codex ADW Role Dispatch

## Summary

Make a routed ADW handoff into a validated input for native Codex agent dispatch. Record the observed worker and route in compact evidence so the configured model split can be checked in real work.

## Context

PR 81 merged scoped Context Gatekeeper redirection. The orchestration blueprint defines Sol medium for planning and independent review, Luna for scoped implementation and fixes, and fresh context for scoped workers. The existing route command already resolves models. Codex owns native spawning and actual runtime telemetry.

## Open questions

None. Lack of host telemetry is reported as unverified. UTF-8 bytes are an intentionally conservative portable preflight budget, not a reported model token count.

## Acceptance criteria

- [ ] AC1: A Codex handoff preflight uses the existing resolved route to emit native spawn arguments with fresh context and exact role model and reasoning. The complete supplied message is limited to 4,000 UTF-8 bytes by default. Over-budget or escalated requests require a recorded reason. Existing bare route output remains compatible.
- [ ] AC2: ADW guidance and evidence distinguish requested and observed model, reasoning, independent worker ID, handoff size, and first-input telemetry, and record exceptions without embedding the packet or transcript. Missing telemetry is recorded as unverified. A compact parent/worker record shows actual Codex planning, implementation and independent review for a normal ADW slice.
- [ ] AC3: Regression tests cover default role mapping, the fresh-context packet, unsupported/oversize inputs, exception disclosure, and legacy route output. User-facing instructions document the command, evidence path, and fallback.

## Steps

- [ ] Implement scoped packet preflight and focused tests (AC1, AC3).
- [ ] Connect the Codex workflow instructions and document runtime receipts and guardrails (AC2, AC3).
- [ ] Verify on the actual native workflow, record the parent and worker evidence, and run regression tests (AC1, AC2, AC3).

## Risks

A requested route is not proof of actual model choice. Use observed local records where available. Fresh role packets still carry system and tool definitions, so measure initial input separately from the packet. Older route callers need unchanged output.

## Out of scope

Router or remote-provider implementation, desktop polling enforcement, and global or fleet rollout. PR 3 covers local-first support routing. PR 4 covers matched usage and quality measurement.

## Notes

Aaron approved the milestone sequence and instructed continued iteration through all three milestones.

> Approved.

> Keep iterating until you finish those three milestones.

## Progress log

