---
title: Plan - Feature: Milestone 5.8 Phase Adaptive Policies
ticket: local://ADW:ADW-Plan-Milestone-5-8-Phase-Adaptive-Policies-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.8.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-5-8-Phase-Adaptive-Policies-2026-12
agent: Gemini
branch: feat/m5-8-phase-adaptive-policies
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: abeb4bb3-7bed-49a9-b900-47dec681ce82
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: e30ac7fc867a5e3ccf9e511ecec83e927eb66fdc9b555f8e66cd6f1fb3eb4cc1
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/178
---
# Milestone 5.8 Phase Adaptive Policies

## Summary

Promote Milestone 5.7.0 to `Recently Shipped`, activate Milestone 5.8.0, and add a pure Node.js 22+ opt-in phase-adaptive policy evaluator (`scripts/lib/adaptive-policy.mjs`) with predeclared thresholds, sandbox candidate promotion, and automatic rollback on degradation.

## Context

- Milestones 5.4.0 (PR #173), 5.5.0 (PR #175), 5.6.0 (PR #176), and 5.7.0 (PR #177) are shipped on `main`.
- `scripts/tests/distribution-sync.test.mjs:1074` currently asserts `34` `scripts/lib/*` ESM modules (will become `35`).

## Open questions

None

## Acceptance criteria

- [x] AC1: WHEN `docs/ROADMAP.md` is inspected THE SYSTEM SHALL list `5.7.0` under `Recently Shipped` and `5.8.0` under `Active Milestone` linked to this plan, passing `node scripts/ticket.mjs roadmap lint --strict`. verified(cmd): 5.7.0 in Recently Shipped, 5.8.0 active, roadmap lint 0 warnings
- [x] AC2: WHEN `evaluatePolicyCandidate()` evaluates a sandbox phase-adaptive policy against a baseline policy and predeclared thresholds THE SYSTEM SHALL promote only when opted in (`optIn: true`) and all thresholds pass with zero privacy violations, and automatically return `{ action: "rollback", activePolicy: baseline }` on any degradation. verified(test): evaluatePolicyCandidate hold/promote/rollback verified
- [x] AC3: WHEN `scripts/lib/adaptive-policy.mjs` and `scripts/tests/adaptive-policy.test.mjs` are added, registered in `scripts/workflow-manifest.json`, and `distribution-sync.test.mjs` count is updated to `35`, `node --test scripts/tests/adaptive-policy.test.mjs` and `eval --strict` pass. verified(test): adaptive-policy 3/3, manifest & lib count 35, eval 24/24

## Steps

- [x] Update `docs/ROADMAP.md` to promote `5.7.0` to `Recently Shipped` and activate `5.8.0` (AC1) verified(test): adaptive-policy 3/3, lib count 35, eval --strict 24/24, roadmap lint 0 warnings
- [x] Implement `scripts/lib/adaptive-policy.mjs` (pure Node.js 22+, zero deps) (AC2) verified(test): adaptive-policy 3/3, lib count 35, eval --strict 24/24, roadmap lint 0 warnings
- [x] Add `scripts/tests/adaptive-policy.test.mjs`, register in `scripts/workflow-manifest.json`, bump `distribution-sync.test.mjs` count to `35` (AC3) verified(test): adaptive-policy 3/3, lib count 35, eval --strict 24/24, roadmap lint 0 warnings
- [x] Run verification tests, `eval --strict`, and `roadmap lint --strict` (AC1, AC3) verified(test): adaptive-policy 3/3, lib count 35, eval --strict 24/24, roadmap lint 0 warnings

## Risks

- Zero external dependencies; opt-in defaults to `false` so existing workflows remain unchanged.

## Out of scope

- Any edits to sibling repositories (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`).
- Unrequested fleet rollouts.

## Notes

> Approved by Aaron: "/adw-loop- with codex All remaining milestones in the roadmap."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 12:02 UTC, Gemini (review: warn): AC1-AC3, zero deps, opt-in default false, manifest/count 35, and roadmap promotion check out; minor note: missing/NaN metrics skip threshold checks. [reviewer: abeb4bb3-7bed-49a9-b900-47dec681ce82]
