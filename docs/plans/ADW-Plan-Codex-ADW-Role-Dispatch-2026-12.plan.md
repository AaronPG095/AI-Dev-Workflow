---
title: Plan - Feature: Codex ADW Role Dispatch
ticket: local://ADW:ADW-Plan-Codex-ADW-Role-Dispatch-2026-12
status: shipped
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
branch: codex/adw-role-dispatch
worktree: AI-Dev-Workflow
startedAt: 2026-12-04
reviewedBy: Codex
reviewVerdict: pass
reviewModel: gpt-6.2-sol
reviewSession: /root/role_dispatch_final_review
baseBranch: main
reviewFingerprint: ebb014105df3fbea53efcbcc4c746496c05519a2d6ab947d1ef7a2ffaf4d769b
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/82
---
# Codex ADW Role Dispatch

## Summary

Make a routed ADW handoff into a validated input for native Codex agent dispatch. Record the observed worker and route in compact evidence so the configured model split can be checked in real work.

## Context

PR 81 merged scoped Context Gatekeeper redirection. The orchestration blueprint defines Sol medium for planning and independent review, Luna for scoped implementation and fixes, and fresh context for scoped workers. The existing route command already resolves models. Codex owns native spawning and actual runtime telemetry.

## Open questions

None. Lack of host telemetry is reported as unverified. UTF-8 bytes are an intentionally conservative portable preflight budget, not a reported model token count.

## Acceptance criteria

- [x] AC1: A Codex handoff preflight uses the existing resolved route to emit native spawn arguments with fresh context and exact role model and reasoning. The complete supplied message is limited to 4,000 UTF-8 bytes by default. Over-budget or escalated requests require a recorded reason. Existing bare route output remains compatible. verified: Focused role-to-model test passed. Live reviewer preflight emitted complete native args for a 400-byte message using fresh Sol medium; native client accepted the args.
- [x] AC2: ADW guidance and evidence distinguish requested and observed model, reasoning, independent worker ID, handoff size, and first-input telemetry, and record exceptions without embedding the packet or transcript. Missing telemetry is recorded as unverified. A compact parent/worker record shows actual Codex planning, implementation and independent review for a normal ADW slice. verified: Codex local turn_context and token_count receipts matched fresh planner 01a241ca (Sol medium, 31,020 first-input tokens), builder 01a241d9 (Luna high, 25,416), and distinct final reviewer 01a241e9 (Sol medium, 30,961; 400-byte preflight). Parent checkpoint: 66 requests, 11,289,762 input including 11,260,928 cached, 13,065 output; spans PR1 closeout plus PR2, not a matched comparison.
- [x] AC3: Regression tests cover default role mapping, the fresh-context packet, unsupported/oversize inputs, exception disclosure, and legacy route output. User-facing instructions document the command, evidence path, and fallback. verified: Full node test suite passed 112/112 on corrected files; focused routing cases and matching skill mirrors verified.

## Steps

- [x] Implement scoped packet preflight and focused tests (AC1, AC3). verified: Focused role-routing test passed, including compatibility, native task name, oversize and escalation exceptions, and malformed argument and encoding cases.
- [x] Connect the Codex workflow instructions and document runtime receipts and guardrails (AC2, AC3). verified: README and byte-identical .agents/.claude Level B guidance document native handoff, receipts, budgets, and unverified telemetry.
- [x] Verify on the actual native workflow, record the parent and worker evidence, and run regression tests (AC1, AC2, AC3). verified: 112/112 passed. Live role receipts recorded in AC2 and complete Sol reviewer spawn accepted from the validated packet.

## Risks

A requested route is not proof of actual model choice. Use observed local records where available. Fresh role packets still carry system and tool definitions, so measure initial input separately from the packet. Older route callers need unchanged output.

## Out of scope

Router or remote-provider implementation, desktop polling enforcement, and global or fleet rollout. PR 3 covers local-first support routing. PR 4 covers matched usage and quality measurement.

## Notes

Aaron approved the milestone sequence and instructed continued iteration through all three milestones.

> Approved.

> Keep iterating until you finish those three milestones.

## Progress log
- 2026-12-04 16:31 UTC, Codex (review: block): Initial packet omitted required task_name, malformed flag input could return legacy JSON, and invalid UTF-8 could silently change the message. (model: gpt-6.2-sol)
- 2026-12-04 16:42 UTC, Codex (review: pass): Independent Sol review confirmed required task_name, strict route flags and exact valid UTF-8. Legacy output is compatible, live reviewer route was observed, and final suite passed 112/112. [reviewer: /root/role_dispatch_final_review] (model: gpt-6.2-sol)

