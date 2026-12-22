---
title: Plan - Feature: Milestone 8.0 SARIF Gate Diagnostics and Fixtures
ticket: local://ADW:ADW-Plan-Milestone-8-0-SARIF-Gate-Diagnostics-and-Fixtures-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: M
version: 8.0.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-8-0-SARIF-Gate-Diagnostics-and-Fixtures-2026-12
agent: Gemini
branch: feat/m8-0-sarif-gate-diagnostics
worktree: AI-Dev-Workflow
startedAt: 2026-12-23
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 0c83143b-ef63-4842-bce6-3014fcc86582
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 01f9374c7d41dcd4a985ab7f78d2d4f3f45ad9d3103bcbde06ccad04fb09830e
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/189
---
# Milestone 8.0 SARIF Gate Diagnostics and Fixtures

## Summary

Seed the `8.0.0`–`8.2.0` Next-Era roadmap into `docs/ROADMAP.md`, add zero-dependency SARIF 2.1.0 diagnostics export (`scripts/lib/sarif-report.mjs`), and wire `--sarif` into `hygiene` and `doctor` so CI workflows can emit native GitHub PR inline annotations.

## Context

- `docs/ROADMAP.md` has no active milestone after `7.2.0` shipped (`da211cf`).
- `scripts/tests/distribution-sync.test.mjs:1074` characterizes the exact `scripts/lib/*` count (`41 → 42`, `maxFiles: 100`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/sarif-report.mjs` exports `SARIF_SCHEMA`, `SARIF_VERSION`, `buildSarifLog`, `hygieneToSarifFindings`, and `invariantsToSarifFindings` producing valid SARIF 2.1.0 JSON. verified: scripts/lib/sarif-report.mjs exports SARIF_SCHEMA, SARIF_VERSION, buildSarifLog, hygieneToSarifFindings, invariantsToSarifFindings
- [x] AC2: `node scripts/ticket.mjs hygiene --sarif` and `node scripts/ticket.mjs doctor --sarif` emit valid SARIF 2.1.0 JSON to stdout (with `--sarif` registered in `BOOLEAN_FLAGS`). verified: hygiene --sarif and doctor --sarif emit valid SARIF 2.1.0 JSON; sarif-report.test.mjs 3/3 passed
- [x] AC3: `scripts/workflow-manifest.json`, `distribution-sync.test.mjs:1074` (`41 → 42`), `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `8.0.0` shipped / `8.1.0` active (`8.2.0` upcoming). verified: manifest updated, distribution-sync 41->42 green, README/CHANGELOG/config/ROADMAP synced and 8.0.0 promoted
- [x] AC4: `sarif-report.test.mjs`, `distribution-sync.test.mjs`, `doctor`, `hygiene`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` all pass. verified: 21/21 tests, doctor 4/4, hygiene clean, eval --strict 24/24, eval --tasks 8/8, roadmap lint --strict 0 warnings

## Steps

- [x] Seed `8.0.0`–`8.2.0` into `docs/ROADMAP.md` (AC3) verified: Milestone 8.0 complete and verified
- [x] Create `scripts/lib/sarif-report.mjs` and wire `--sarif` into `hygiene` and `doctor` (AC1, AC2) verified: Milestone 8.0 complete and verified
- [x] Update manifest, `distribution-sync.test.mjs`, `README.md`, `CHANGELOG.md`, and `ticket.config.json` (AC3) verified: Milestone 8.0 complete and verified
- [x] Add `scripts/tests/sarif-report.test.mjs` and run verification checks (AC4) verified: Milestone 8.0 complete and verified

## Risks

- Adding `--sarif` changing default `hygiene`/`doctor` text output; mitigated by gating on `if (opts.sarif)`.
- Duplicate shipped lines on `promoteCompletedMilestone()`; mitigated by inspecting `docs/ROADMAP.md` before commit.

## Out of scope

- MCP structured output schemas and `< 2,000`-line core extraction (`8.1.0`).
- In-loop circuit breakers and gate attestations (`8.2.0`).

## Notes

- Approval: Aaron replied `"Option A and /adw-loop Through all three milestones."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 23:20 UTC, Gemini (review: pass): AC1-AC4 verified; valid SARIF 2.1.0 output, exit codes, manifest/count 42, clean 8.0.0->8.1.0 promotion [reviewer: 0c83143b-ef63-4842-bce6-3014fcc86582]
