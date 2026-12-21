---
title: Plan - Feature: Phase 1 Shared Consumer Contract Fixtures and Sibling Paths
ticket: local://ADW:ADW-Plan-Phase-1-Shared-Consumer-Contract-Fixtures-and-Sibling-Paths-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.3.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Phase-1-Shared-Consumer-Contract-Fixtures-and-Sibling-Paths-2026-12
agent: Gemini
branch: feat/phase1-consumer-contract-fixtures
worktree: AI-Dev-Workflow
startedAt: 2026-12-21
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: e85b3f67-2ced-41bd-9487-1410107f5514
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 17f6a9c2f60f26644f24d12bd9f4f100cb65dd42ba3807714dcbf0fad498ab0e
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/172
---
# Phase 1 Shared Consumer Contract Fixtures and Sibling Paths

## Summary

Add shared `adw-context/v1` consumer contract fixtures (`scripts/tests/fixtures/adw-context-v1.fixtures.json`) covering valid/invalid payloads, fail-closed `privacy: "local"` cases, and sibling path detection (`Local-LLM-Router-Proxy`, `Context-Gatekeeper-MCP`, lowercase fallbacks, and config overrides). Wire fixture-driven tests into `scripts/tests/execution-context.test.mjs` and update `docs/architecture/ADW-Contract-Execution-Context.md` + `README.md` (`--local-unavailable`).

## Context

- Sibling directory resolution is already centralized in `scripts/lib/execution-context.mjs:19-22,92-119`; verified zero hardcoded sibling path resolutions remain elsewhere in `scripts/`.
- `docs/architecture/ADW-Contract-Execution-Context.md` does not yet reference shared consumer contract fixtures or `discoverToolchainCapabilities()`.
- Minor follow-up from Phase 1 Item 2 review: document `--local-unavailable` in `README.md`.

## Open questions

None

## Acceptance criteria

- [x] AC1: WHEN `scripts/tests/fixtures/adw-context-v1.fixtures.json` is loaded THE SYSTEM SHALL provide canonical valid/invalid `adw-context/v1` payloads, fail-closed `privacy: "local"` cases, and sibling path detection cases (`Local-LLM-Router-Proxy`, `Context-Gatekeeper-MCP`, lowercase fallbacks, `config.toolchain.siblings` overrides). verified(test): adw-context-v1.fixtures.json covers valid/invalid, privacy, sibling cases
- [x] AC2: WHEN `node --test scripts/tests/execution-context.test.mjs` runs THE SYSTEM SHALL execute fixture-driven contract assertions against `validateExecutionContext`, `assertLocalPrivacy`, `discoverSiblingTools`, and `discoverToolchainCapabilities`. verified(test): execution-context.test.mjs 6/6 fixture-driven tests pass
- [x] AC3: WHEN `docs/architecture/ADW-Contract-Execution-Context.md` and `README.md` are inspected THE SYSTEM SHALL reference `scripts/tests/fixtures/adw-context-v1.fixtures.json`, `discoverToolchainCapabilities()`, and `--local-unavailable`. verified(inspect): ADW-Contract-Execution-Context.md and README updated (--local-unavailable)
- [x] AC4: WHEN `node --test scripts/tests/*.test.mjs`, `node scripts/ticket.mjs eval --strict`, `node scripts/ticket.mjs roadmap lint --strict`, and `node scripts/ticket.mjs roadmap status` run THE SYSTEM SHALL pass with zero regressions and show Phase 1 `[10/10]` and Phase 2 `[4/4]`. verified(test): 207/207 tests pass, eval --strict 24/24 pass, Phase 1 10/10 & Phase 2 4/4

## Steps

- [x] Create `scripts/tests/fixtures/adw-context-v1.fixtures.json` with valid/invalid contexts, local privacy cases, and sibling path detection cases (AC1) verified(test): 207/207 tests pass, eval --strict 24/24 pass, roadmap lint 0 warnings
- [x] Add fixture-driven contract tests in `scripts/tests/execution-context.test.mjs` validating all fixtures (AC2) verified(test): 207/207 tests pass, eval --strict 24/24 pass, roadmap lint 0 warnings
- [x] Update `docs/architecture/ADW-Contract-Execution-Context.md` and `README.md` (`--local-unavailable` flag) (AC3) verified(test): 207/207 tests pass, eval --strict 24/24 pass, roadmap lint 0 warnings
- [x] Run full verification suite, `eval --strict`, `roadmap lint --strict`, and `roadmap status` (AC4) verified(test): 207/207 tests pass, eval --strict 24/24 pass, roadmap lint 0 warnings

## Risks

- Adding a JSON fixture under `scripts/tests/fixtures/` is read-only test data; verified clean by `distribution-sync.test.mjs` and `node --test scripts/tests/*.test.mjs`.

## Out of scope

- Any edits to sibling repositories (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`).
- Milestone 5.4.0–5.8.0 features.

## Notes

> Approved by Aaron: "Execute all work remaining in Phase 1 and Phase 2 of the active milestone." / "All as recommended."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-21 10:31 UTC, Gemini (review: pass): AC1-AC4 satisfied within scope; fixtures match execution-context.mjs, docs and README aligned, 207/207 tests, 24/24 eval --strict, 0-warning roadmap lint pass. [reviewer: e85b3f67-2ced-41bd-9487-1410107f5514]
