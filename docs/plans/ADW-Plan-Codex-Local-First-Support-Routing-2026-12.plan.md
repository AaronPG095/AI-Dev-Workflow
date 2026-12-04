---
title: Plan - Feature: Codex Local First Support Routing
ticket: local://ADW:ADW-Plan-Codex-Local-First-Support-Routing-2026-12
status: shipped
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
branch: codex/local-first-support-routing
worktree: AI-Dev-Workflow
startedAt: 2026-12-04
reviewedBy: Codex
reviewVerdict: pass
reviewModel: gpt-6.2-sol
reviewSession: /root/support_routing_reviewer
baseBranch: main
reviewFingerprint: b695618ee703b760c4482a9d6e2f1a6a9ca87b3ff38b4bb331cebc9e4b401496
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/83
---
# Codex Local First Support Routing

## Summary

Make eligible Codex support work use deterministic scripts first and the Local LLM Router with privacy local when needed. Validate outputs and record why an eligible task fell back.

## Context

The Codex profile already lists commit_msg, log_trim and classify. Live Ollama probes have returned useful results and a prior classification returned labels outside the requested set. Support routing remains in the Codex host, with ADW owning the policy, validation and evidence. The orchestration blueprint gates remote execution separately.

## Open questions

None. The first implementation keeps remote traffic disabled. Provider eligibility is verified by fixtures.

## Acceptance criteria

- [x] AC1: The normal Codex support path resolves the existing routed allowlist, runs a deterministic transform when sufficient, otherwise produces a local-only MCP request for an eligible category. An ineligible task cannot be routed. Verify one live local request for each existing category. verified: Live prepared local requests for commit_msg, log_trim and classify reached Ollama gemma4:e2b and validated (3/3); focused fixtures cover script-first and ineligible requests.
- [x] AC2: Proposed results are checked against category-specific contracts and rejected outputs produce a reason and safe fallback. Record attempt and acceptance separately with provider metadata and no prompt content. Cover router unavailable and malformed output including out-of-set classification. verified: Focused 6/6 covers category contracts, metadata-only receipts, unavailable and malformed output, allowed labels and ordered source log fidelity.
- [x] AC3: A fixture-only verified-free decision requires explicit non-sensitive approval, named provider, current pricing proof, zero price and hard no-charge cap. Sensitive, unknown-price, exhausted-cap and unavailable-provider cases refuse remote. No remote request is sent by this slice. verified: Focused fixture rejects sensitive, stale, invalid timing, nonzero price, unavailable and exhausted-cap inputs; remoteRequestAllowed is false on every path.
- [x] AC4: Tests and documentation explain how to run local support, inspect compact evidence and preserve existing ADW decisions and independent review. verified: Combined CLI/routing suite 118/118, focused routing 6/6 after the isolated linear trim change, bundle check current and mirrored skills byte-identical.

## Steps

- [x] Implement local routing policy and validators with focused fixtures (AC1, AC2). verified: Focused tests and three live Ollama validations passed.
- [x] Add fail-closed verified-free decision fixtures and document the support path (AC3, AC4). verified: Focused fixture and bundle check passed; README and mirrored skill describe local-only transport and fallback.
- [x] Execute live local smoke tests and ADW regression verification (AC1, AC2, AC3, AC4). verified: Three prepared privacy-local calls validated on Ollama; combined 118/118 and focused 6/6 after final isolated trim fix.

## Risks

Router responses may be plausible but invalid or include untrusted text. The parent verifies results before use. Routing must not disclose raw command logs, credentials or private prompts externally; receipts retain metadata only.

## Out of scope

Remote provider enablement, routing mandatory Codex planning or independent review through support models, and global rollout.

## Notes

Aaron approved the milestone sequence and continued execution.

> Approved.

> Keep iterating until you finish those three milestones.

## Progress log
- 2026-12-04 16:58 UTC, Codex (review: block): Initial request omitted local privacy and used the wrong MCP labels field. Script and model validation differed, and invalid timing could bypass freshness in fixture eligibility. (model: gpt-6.2-sol)
- 2026-12-04 17:09 UTC, Codex (review: pass): Independent Sol review confirmed verbatim local MCP shape, shared validators, exact source line checks, fail-closed eligibility, and linear trim. Three local requests validated; 118 combined and 6 final focused tests passed. [reviewer: /root/support_routing_reviewer] (model: gpt-6.2-sol)


