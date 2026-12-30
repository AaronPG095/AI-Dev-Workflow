---
title: Plan - Feature: Milestone 13.0 Era 12 Matched Pilot Measurement
ticket: local://ADW:ADW-Plan-Milestone-13-0-Era-12-Matched-Pilot-Measurement-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-13-0-Era-12-Matched-Pilot-Measurement-2026-12
agent: Codex
branch: feat/m13-0-era12-pilot-harness
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
baseBranch: main
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: e40a7d0f4a6c928313baa2f4ae76d9ef50f664cb
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a2c8c1-1893-7c30-b0dd-b11e358a3a30
reviewProvenance: codex-exec
reviewModel: gpt-6.3-astra
reviewFingerprint: 049e10f0ea5952a73fb806c07158ee4fb7dab81ffa8aeaabba1f05762a77b3c8
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/210
---
# Milestone 13.0 Era 12 Matched Pilot Measurement

## Summary

Implement a zero-dependency deterministic 8-scenario pilot harness (`scripts/tests/era12-pilot.test.mjs`) exercising `scripts/lib/codex-driver.mjs` against all 8 scenarios from `docs/architecture/ADW-Era-12-Orchestration-Pilot-2026-12.md`, record the measured harness results clearly separated from pending live account token telemetry, and keep ADW in maintenance mode with no new CLI surface area.

## Context

- `docs/architecture/ADW-Era-12-Orchestration-Pilot-2026-12.md` defines 8 matched scenarios comparing Variant A (manual), Variant B (compact adapter), and Variant C (`codex-driver.mjs`) with explicit promotion and kill thresholds.
- `scripts/lib/codex-driver.mjs` is already built and unit-tested (`15/15`), but has not yet been exercised end-to-end across all 8 scenarios.
- No new `scripts/lib/` files or CLI commands are added (keeps `shownFiles: 51` unchanged and respects the `Strategic Challenge` freeze on new surface area).

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/tests/era12-pilot.test.mjs` runs all 8 deterministic scenario fixtures against `runSinglePlanDriver()` (plus companion `buildCodexExecArgs`/Node `stdin` and `formatDriverReceipt` checks), verifying `<= 2,048` byte valid JSON receipts, `driverCalls` recorded (`medianDriverCalls=1`; live Antigravity turns remain `PENDING` per AC3), and 100% gate compliance (zero unauthorized merges, zero stale-head merges, zero self-reviews). verified: era12-pilot.test.mjs 9/9 passed across 8 scenarios; maxReceiptBytes=1985 <= 2048; medianDriverCalls=1; 100% gate compliance
- [x] AC2: `scripts/tests/era12-pilot.test.mjs` is registered in `scripts/workflow-manifest.json` and `sync.mjs . --check --bundle-only` reports up to date. verified: era12-pilot.test.mjs registered in workflow-manifest.json; bundle up to date
- [x] AC3: `docs/architecture/ADW-Era-12-Orchestration-Pilot-2026-12.md` records the measured deterministic harness outcomes and keeps live account-level Antigravity token telemetry explicitly marked `PENDING` (maintaining `HOLD FLEET ROLLOUT` until real account telemetry is collected). verified: Pilot report records deterministic harness outcomes, marks live account telemetry PENDING, and keeps HOLD FLEET ROLLOUT

## Steps

- [x] Create `scripts/tests/era12-pilot.test.mjs` covering all 8 matched scenarios against `codex-driver.mjs`. (AC1)
- [x] Register `scripts/tests/era12-pilot.test.mjs` in `scripts/workflow-manifest.json`. (AC2)
- [x] Run `era12-pilot.test.mjs` and record measured outcomes in `docs/architecture/ADW-Era-12-Orchestration-Pilot-2026-12.md`. (AC1, AC3)

## Risks

Mistaking deterministic fixture results for real Antigravity account token savings. Mitigated by labeling fixture metrics explicitly as `deterministic harness` and keeping account-level telemetry `PENDING`.

## Out of scope

No downstream repo writes (`v12.3.0` pin rollout requires explicit per-repo approval), no new CLI commands or schemas, no changes to `## Backlog (Unassigned)`.

## Notes

> User approval (2026-12-30): "2" (Seed & `/adw-loop` all with Codex — scoped strictly to the Strategic Challenge's #1 bottleneck: exercising and measuring the 8-scenario pilot harness without adding speculative expansion features)
> Clarification: Deterministic fixtures in `era12-pilot.test.mjs` record `driverCalls` (`medianDriverCalls=1`) plus companion `buildCodexExecArgs`/Node `stdin` and `formatDriverReceipt` checks; live account-level Antigravity orchestration turns and token telemetry remain `PENDING` per AC3.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 21:00 UTC, Codex (review: pass): The implementation satisfies AC1–AC3 within the approved deterministic scope and preserves HOLD FLEET ROLLOUT pending live telemetry. [reviewer: 01a2c8c1-1893-7c30-b0dd-b11e358a3a30] (model: gpt-6.3-astra)
