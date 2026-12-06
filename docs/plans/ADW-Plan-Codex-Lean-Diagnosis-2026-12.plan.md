---
title: Plan - Feature: Codex Lean Diagnosis
ticket: local://ADW:ADW-Plan-Codex-Lean-Diagnosis-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Codex-Lean-Diagnosis-2026-12
agent: Codex
branch: codex/lean-diagnosis
worktree: AI-Dev-Workflow
startedAt: 2026-12-05
reviewedBy: Codex
reviewVerdict: pass
reviewModel: gpt-6.2-sol
reviewSession: /root/diagnosis_fallback_reviewer
baseBranch: main
reviewFingerprint: d9cbe8b170c8b0281d73ad7049343dcc30fe62703ec83a521c3df274551d08b6
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/85
---
# Codex Lean Diagnosis

## Summary

Reduce paid orchestration turns for failure diagnosis. Exercise the worker dispatch and local evidence path and measure parent context separately.

## Context

The controlled pilot found five excess execution calls in fresh diagnosis and two redundant worker messages in inspection. scripts/lib/codex-support-routing.mjs already provides local-only request preparation and result validation.

## Open questions

None.

## Acceptance criteria

- [x] AC1: Real routed worker packets ask for one terminal response, permit blockers and batch independent evidence. Existing route limits and receipts stay accurate. verified(cmd): Validated native Luna high packet and byte receipt with real spawn; normal guided packet now explicitly reserves send_message for a blocked decision; original --file and bare route contracts retained.
- [x] AC2: One host action runs the check once with Gatekeeper, preserves the exit status and retrievable evidence, selects deterministic failure evidence first and validates local-only fallback. verified(cmd): Live artifact art_557570e2 contains test, differing values and assertion line together, exit 1. Focused integration and source validation tests passed; host local router verified separately, Windows CLI launcher unavailable under execution policy.
- [x] AC3: Tests and a real paired diagnosis exercise establish correctness and record requests, latency and available parent/worker telemetry, including attribution limits, before rollout. verified(cmd): 124 combined tests passed and final focused 12/12 passed. Matched pilot recorded requests and limits. Live late TAP and plain text preserved exit 7 and failure stack; missing executable returned failed. Independent Sol medium review passed.

## Steps

- [x] Update dispatch and cover regressions (AC1). verified(cmd): Validated native Luna high packet and byte receipt with real spawn; normal guided packet now explicitly reserves send_message for a blocked decision; original --file and bare route contracts retained.
- [x] Implement and document the diagnosis action and verify fallback boundaries (AC2). verified(cmd): Live artifact art_557570e2 contains test, differing values and assertion line together, exit 1. Focused integration and source validation tests passed; host local router verified separately, Windows CLI launcher unavailable under execution policy.
- [x] Run tests, compare diagnosis paths and compare long/fresh parent contexts, record findings and obtain independent review (AC3). verified(cmd): 124 combined tests passed and final focused 12/12 passed. Matched pilot recorded requests and limits. Live late TAP and plain text preserved exit 7 and failure stack; missing executable returned failed. Independent Sol medium review passed.

## Risks

Missing failure evidence or a misleading router summary could hide a failure. Preserve raw evidence, validate extracted lines and report unavailable metrics explicitly.

## Out of scope

Global and downstream rollout, changes to paid model defaults and account-level savings claims.

## Notes

Aaron authorized the proposed milestone with “Plan this implemented with Luna test and review it”.

## Progress log
- 2026-12-05 11:07 UTC, Codex: Planner requested/observed gpt-6.2-sol medium, worker 01a245df-193f-75d0-a8d5-e14391420ca3, packet 499 bytes, first input 29816 (host session). Direct control requested/observed gpt-6-luna high, worker 01a245e2-259f-72e0-b0cd-582b62e7c000, first input 24108, 4 requests, exit 1 and assertion mismatch verified.
- 2026-12-05 19:49 UTC, Codex (review: block): Actual Windows nonzero child exit flattened to 1; targeted Gatekeeper FTS prefixes/flag mismatch and truncated TAP treated as complete. Fix and rerun. (model: gpt-6.2-sol)
- 2026-12-05 19:54 UTC, Codex: Full suite 123/123 before review fixes; corrected real Gatekeeper returned exit 7, late TAP test, differing values and stack from art_e6e9d4fe. Windows CLI launcher remains unavailable on this host. Matched worker calls 4 direct vs 7 and 5 Gatekeeper. Rollout held.
- 2026-12-05 19:55 UTC, Codex (review: block): Exit 7 and real late TAP passed; missing executable can report success on Windows and long non-TAP failure can route unrelated prefix. Fix both. (model: gpt-6.2-sol)
- 2026-12-05 20:01 UTC, Codex (review: pass): Fixed both rounds of blockers. Real Gatekeeper checks verified exact exit, missing executable, contiguous TAP and late plain-text failure evidence. Focused suite 12/12. [reviewer: /root/eff_review] (model: gpt-6.2-sol)
- 2026-12-05 20:01 UTC, Codex: Session receipts: builder requested and observed gpt-6-luna high, worker 01a245e1-0a63-75e2-b16d-788a8aa1ecc5, 712-byte packet, 24,156 first input and 92 requests in initial implementation turn. Reviewer requested and observed gpt-6.2-sol medium, worker 01a247bf-de82-7750-a3b8-1eeddbc4026d, first input 29,855 from session telemetry. Meter charges unverified.
- 2026-12-06 15:42 UTC, Codex: Aaron approved with “Agreed.” Reopened existing draft PR to correct AC2 failure selection. Preserve the existing selector and add typed exceptions only when it has no usable result. Independently test prior regressions, then compare paired whole-task usage. Preserve the pre-existing working-tree edit.
- 2026-12-06 16:08 UTC, Codex: Fallback verified on final live Gatekeeper 8/8 and focused 12/12. Combined suite 124/124. Sol medium re-review passed. Matched real regression diagnosis took 2 model requests per arm, 16.61 s direct and 22.32 s Gatekeeper with retrievable art_55f533ac. No evidence of paid request savings. Wider rollout held.
- 2026-12-06 16:08 UTC, Codex (review: pass): Verified both blocker fixes, including capped search and clearing selection on ambiguity. Parent live 8/8 and focused 12/12. [reviewer: /root/diagnosis_fallback_reviewer] (model: gpt-6.2-sol)

