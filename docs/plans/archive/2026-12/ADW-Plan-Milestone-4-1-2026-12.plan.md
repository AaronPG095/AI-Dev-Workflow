---
title: Plan - Feature: Milestone 4.1
ticket: local://ADW:ADW-Plan-Milestone-4-1-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-4-1-2026-12
agent: Codex
branch: feat/milestone-4-1
worktree: AI-Dev-Workflow
startedAt: 2026-12-14
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: m41-verify
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 1c377b16c1a7ffcd281933b42636eae38ea1b98edd0e380cef36032002b56923
---
# Milestone 4.1

## Summary

Implement Milestone 4.1.0 (Phases 1–4): add `validateCodexExecPayload()`, `serializeCodexPrompt()`, and `buildThinOrchestratorDispatch()` in `scripts/lib/codex-routing.mjs`, add `codex-dispatch-hardening` golden task in `scripts/lib/eval-harness.mjs`, add unit tests in `scripts/tests/commands.test.mjs`, update `docs/ROADMAP.md` (`4.1.0` Shipped), and update `README.md`.

## Context

`scripts/lib/codex-routing.mjs` holds canonical Codex routing helpers. We will add `validateCodexExecPayload()`, `serializeCodexPrompt()`, and `buildThinOrchestratorDispatch()` there, plus `codex-dispatch-hardening` in `scripts/lib/eval-harness.mjs` and unit tests in `scripts/tests/commands.test.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/codex-routing.mjs` exports `validateCodexExecPayload()`, `serializeCodexPrompt()`, and `buildThinOrchestratorDispatch()` enforcing explicit `workdir`, `model`, `reasoning_effort`, `sandbox`, skill paths, and intact multi-line/Windows-path prompts. verified: Milestone 4.1 unit & eval tests
- [x] AC2: `GOLDEN_TASKS` in `scripts/lib/eval-harness.mjs` includes `codex-dispatch-hardening`. verified: Milestone 4.1 unit & eval tests
- [x] AC3: `docs/ROADMAP.md` marks 4.1.0 Shipped, `README.md` updates to `4.1.0`, and `node --test scripts/tests/commands.test.mjs` passes. verified: Milestone 4.1 unit & eval tests

## Steps

- [x] Add `validateCodexExecPayload()`, `serializeCodexPrompt()`, and `buildThinOrchestratorDispatch()` in `scripts/lib/codex-routing.mjs` (AC1) verified: Milestone 4.1 unit & eval tests
- [x] Add `codex-dispatch-hardening` golden task in `scripts/lib/eval-harness.mjs` (AC2) verified: Milestone 4.1 unit & eval tests
- [x] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3) verified: Milestone 4.1 unit & eval tests

## Risks

Multi-line or Windows-path prompts could be truncated or drift from `workdir`; mitigate by normalizing/validating non-empty `workdir` and preserving newlines in `serializeCodexPrompt()`.

## Out of scope

Modifying external Codex CLI binaries.

## Notes

Approved by user ("Loop through 4.1.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-14 10:11 UTC, Gemini (review: warn): AC1-AC3 satisfied: codex-routing.mjs dispatch hardening, eval-harness codex-dispatch-hardening, ROADMAP 4.1.0 Shipped, README updated. [reviewer: m41-verify]
- 2026-12-14 10:13 UTC, Gemini (review: warn): AC1-AC3 satisfied: synchronous codex-dispatch-hardening golden task. [reviewer: m41-verify]
