---
title: Plan - Feature: Codex Lean Diagnosis
ticket: local://ADW:ADW-Plan-Codex-Lean-Diagnosis-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Codex-Lean-Diagnosis-2026-12
agent: Codex
---
# Codex Lean Diagnosis

## Summary

Reduce paid orchestration turns for failure diagnosis. Exercise the worker dispatch and local evidence path and measure parent context separately.

## Context

The controlled pilot found five excess execution calls in fresh diagnosis and two redundant worker messages in inspection. scripts/lib/codex-support-routing.mjs already provides local-only request preparation and result validation.

## Open questions

None.

## Acceptance criteria

- [ ] AC1: Real routed worker packets ask for one terminal response, permit blockers and batch independent evidence. Existing route limits and receipts stay accurate.
- [ ] AC2: One host action runs the check once with Gatekeeper, preserves the exit status and retrievable evidence, selects deterministic failure evidence first and validates local-only fallback.
- [ ] AC3: Tests and a real paired diagnosis exercise establish correctness and record requests, latency and available parent/worker telemetry, including attribution limits, before rollout.

## Steps

- [ ] Update dispatch and cover regressions (AC1).
- [ ] Implement and document the diagnosis action and verify fallback boundaries (AC2).
- [ ] Run tests, compare diagnosis paths and compare long/fresh parent contexts, record findings and obtain independent review (AC3).

## Risks

Missing failure evidence or a misleading router summary could hide a failure. Preserve raw evidence, validate extracted lines and report unavailable metrics explicitly.

## Out of scope

Global and downstream rollout, changes to paid model defaults and account-level savings claims.

## Notes

Aaron authorized the proposed milestone with “Plan this implemented with Luna test and review it”.

## Progress log

