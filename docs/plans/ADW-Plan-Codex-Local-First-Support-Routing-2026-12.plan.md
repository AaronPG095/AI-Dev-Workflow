---
title: Plan - Feature: Codex Local First Support Routing
ticket: local://ADW:ADW-Plan-Codex-Local-First-Support-Routing-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
blueprint: docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md
devTicketKey: ADW:ADW-Plan-Codex-Local-First-Support-Routing-2026-12
agent: Codex
---
# Codex Local First Support Routing

## Summary

Make eligible Codex support work use deterministic scripts first and the Local LLM Router with privacy local when needed. Validate outputs and record why an eligible task fell back.

## Context

The Codex profile already lists commit_msg, log_trim and classify. Live Ollama probes have returned useful results and a prior classification returned labels outside the requested set. Support routing remains in the Codex host, with ADW owning the policy, validation and evidence. The orchestration blueprint gates remote execution separately.

## Open questions

None. The first implementation keeps remote traffic disabled. Provider eligibility is verified by fixtures.

## Acceptance criteria

- [ ] AC1: The normal Codex support path resolves the existing routed allowlist, runs a deterministic transform when sufficient, otherwise produces a local-only MCP request for an eligible category. An ineligible task cannot be routed. Verify one live local request for each existing category.
- [ ] AC2: Proposed results are checked against category-specific contracts and rejected outputs produce a reason and safe fallback. Record attempt and acceptance separately with provider metadata and no prompt content. Cover router unavailable and malformed output including out-of-set classification.
- [ ] AC3: A fixture-only verified-free decision requires explicit non-sensitive approval, named provider, current pricing proof, zero price and hard no-charge cap. Sensitive, unknown-price, exhausted-cap and unavailable-provider cases refuse remote. No remote request is sent by this slice.
- [ ] AC4: Tests and documentation explain how to run local support, inspect compact evidence and preserve existing ADW decisions and independent review.

## Steps

- [ ] Implement local routing policy and validators with focused fixtures (AC1, AC2).
- [ ] Add fail-closed verified-free decision fixtures and document the support path (AC3, AC4).
- [ ] Execute live local smoke tests and ADW regression verification (AC1, AC2, AC3, AC4).

## Risks

Router responses may be plausible but invalid or include untrusted text. The parent verifies results before use. Routing must not disclose raw command logs, credentials or private prompts externally; receipts retain metadata only.

## Out of scope

Remote provider enablement, routing mandatory Codex planning or independent review through support models, and global rollout.

## Notes

Aaron approved the milestone sequence and continued execution.

> Approved.

> Keep iterating until you finish those three milestones.

## Progress log


