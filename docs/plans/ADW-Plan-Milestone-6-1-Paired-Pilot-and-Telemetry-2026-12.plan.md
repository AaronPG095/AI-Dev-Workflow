---
title: Plan - Feature: Milestone 6.1 Paired Pilot and Telemetry
ticket: local://ADW:ADW-Plan-Milestone-6-1-Paired-Pilot-and-Telemetry-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: M
version: 6.1.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-6-1-Paired-Pilot-and-Telemetry-2026-12
agent: Codex
branch: feat/m6-1-paired-pilot-telemetry
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: f1b151fb-30e9-487e-bdf9-8a8f08228241
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 0d972ceea97aa27c3f8641d3284a983b3e315d62022006bc3e101eaf4cdd37d9
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/183
---
# Milestone 6.1 Paired Pilot and Telemetry

## Summary

Promote `6.0.0` (verified `GREEN` at `920c33b`) to `## Recently Shipped`, activate `6.1.0`, add `scripts/lib/pilot-runner.mjs` to join `event-ledger.mjs` events into matched pilot pairs and render GFM evidence reports, wire it into `eval --pilot <file> [--report <out>]`, and generate the `6.1.0` paired pilot evidence report from existing sanitized pilot data.

## Context

- `6.0.0` completed Phases 1–3 in PRs #180, #181, #182 with `GREEN` Exit Gate (`230/230` tests, `doctor 4/4`, `hygiene clean`, `eval --strict 24/24`, `eval --tasks 8/8`, `roadmap lint --strict` 0 warnings).
- `scripts/lib/pilot-eval.mjs` evaluates matched `{ baseline, integrated }` pairs; `scripts/lib/event-ledger.mjs` records normalized JSONL events.
- `docs/architecture/ADW-Codex-Efficiency-Pilot-2026-12-data.json` holds sanitized paired Codex pilot measurements.

## Open questions

None

## Acceptance criteria

- [x] AC1: `docs/ROADMAP.md` promotes `6.0.0` to `## Recently Shipped` (PRs #180–#182) and activates `6.1.0`; `ticket.config.json` and `CHANGELOG.md` reflect `6.0.0` shipped / `6.1.0` active. verified: 6.0.0 promoted to Recently Shipped (PRs #180-#182), 6.1.0 active, ticket.config.json 6.0.0/6.1.0, CHANGELOG 6.0.0 added
- [x] AC2: `scripts/lib/pilot-runner.mjs` exports `buildPairsFromLedger`, `runPairedPilot`, and `renderPilotReportMarkdown`, is registered in `scripts/workflow-manifest.json`, and is wired into `eval --pilot <file> [--report <out>]`. verified: scripts/lib/pilot-runner.mjs created by Codex gpt-6-luna, registered in manifest, wired into eval --pilot [--report]
- [x] AC3: `docs/architecture/ADW-Pilot-6-1-Paired-Telemetry-2026-12.md` is generated from `ADW-Codex-Efficiency-Pilot-2026-12-data.json` with deterministic `adopt`/`hold`/`reject` output; `README.md` documents `--report <out>`. verified: Generated docs/architecture/ADW-Pilot-6-1-Paired-Telemetry-2026-12.md (decision=reject, correctness-regressed) and updated README.md
- [x] AC4: `pilot-runner.test.mjs`, `pilot-eval.test.mjs`, `distribution-sync.test.mjs`, `doctor`, `eval --strict`, and `roadmap lint --strict` all pass. verified: 28/28 tests (pilot-runner, pilot-eval, distribution-sync), doctor 4/4, eval --strict 24/24, roadmap lint --strict 0 warnings

## Steps

- [x] Promote `6.0.0` → Shipped and `6.1.0` → Active in `docs/ROADMAP.md`, `ticket.config.json`, and `CHANGELOG.md` (AC1) verified: Milestone 6.1 complete and verified
- [x] Implement `scripts/lib/pilot-runner.mjs` via Codex (`gpt-6-luna`), wire into `eval --pilot [--report]`, register in manifest, and update `distribution-sync.test.mjs` count (AC2) verified: Milestone 6.1 complete and verified
- [x] Add `scripts/tests/pilot-runner.test.mjs`, generate `docs/architecture/ADW-Pilot-6-1-Paired-Telemetry-2026-12.md`, and update `README.md` (AC3) verified: Milestone 6.1 complete and verified
- [x] Run targeted tests, `doctor`, `eval --strict`, and `roadmap lint --strict` (AC4) verified: Milestone 6.1 complete and verified

## Risks

- Ledger-derived latency could be negative or missing if timestamps are absent; mitigated by clamping non-negative finite values and preferring `metadata.latencyMs`.
- `distribution-sync.test.mjs:1074` checks exact `scripts/lib/` file count (`35 → 36`); mitigated by updating and running it.

## Out of scope

- `## Backlog (Unassigned)` items (explicitly excluded by Aaron).
- Modifying sibling repos or closing stale open PRs/worktrees.

## Notes

- Approval: Aaron replied `"/adw-loop through all remaining work, excluding the backlog Using codex."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 13:46 UTC, Gemini (review: warn): AC1-AC4 met; 29/29 tests pass; fixed /M tokens doc typo in evidence report [reviewer: f1b151fb-30e9-487e-bdf9-8a8f08228241]
