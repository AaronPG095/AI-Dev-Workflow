---
title: Plan - Feature: Milestone 8.0 SARIF Gate Diagnostics and Fixtures
ticket: local://ADW:ADW-Plan-Milestone-8-0-SARIF-Gate-Diagnostics-and-Fixtures-2026-12
status: planned
priority: high
state: flow
due: 
appetite: M
version: 8.0.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-8-0-SARIF-Gate-Diagnostics-and-Fixtures-2026-12
agent: Gemini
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

- [ ] AC1: `scripts/lib/sarif-report.mjs` exports `SARIF_SCHEMA`, `SARIF_VERSION`, `buildSarifLog`, `hygieneToSarifFindings`, and `invariantsToSarifFindings` producing valid SARIF 2.1.0 JSON.
- [ ] AC2: `node scripts/ticket.mjs hygiene --sarif` and `node scripts/ticket.mjs doctor --sarif` emit valid SARIF 2.1.0 JSON to stdout (with `--sarif` registered in `BOOLEAN_FLAGS`).
- [ ] AC3: `scripts/workflow-manifest.json`, `distribution-sync.test.mjs:1074` (`41 → 42`), `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `8.0.0` shipped / `8.1.0` active (`8.2.0` upcoming).
- [ ] AC4: `sarif-report.test.mjs`, `distribution-sync.test.mjs`, `doctor`, `hygiene`, `eval --strict`, `eval --tasks`, and `roadmap lint --strict` all pass.

## Steps

- [ ] Seed `8.0.0`–`8.2.0` into `docs/ROADMAP.md` (AC3)
- [ ] Create `scripts/lib/sarif-report.mjs` and wire `--sarif` into `hygiene` and `doctor` (AC1, AC2)
- [ ] Update manifest, `distribution-sync.test.mjs`, `README.md`, `CHANGELOG.md`, and `ticket.config.json` (AC3)
- [ ] Add `scripts/tests/sarif-report.test.mjs` and run verification checks (AC4)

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
