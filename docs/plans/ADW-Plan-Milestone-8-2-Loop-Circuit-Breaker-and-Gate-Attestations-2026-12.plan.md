---
title: Plan - Feature: Milestone 8.2 Loop Circuit Breaker and Gate Attestations
ticket: local://ADW:ADW-Plan-Milestone-8-2-Loop-Circuit-Breaker-and-Gate-Attestations-2026-12
status: shipped
priority: high
state: flow
due: 
appetite: M
version: 8.2.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-8-2-Loop-Circuit-Breaker-and-Gate-Attestations-2026-12
agent: Gemini
branch: feat/m8-2-circuit-breaker-and-attestations
worktree: AI-Dev-Workflow
startedAt: 2026-12-23
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: e80eacd3-6bdb-4ce0-8cbe-a70dee6918a5
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: c34dca063466d2fa41de52a9bfa610e4803e3a74af1b7985940e91883f646b6d
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/191
---
# Milestone 8.2 Loop Circuit Breaker and Gate Attestations

## Summary

Add `scripts/lib/loop-circuit-breaker.mjs` (enforcing iteration, token, cost, and consecutive-repeat ceilings inside `runRoadmapLoop`) and `scripts/lib/gate-attestation.mjs` (deterministic SHA-256 `adw-attestation/v1` manifests with tamper verification), wire `--attest` into `check`, register in `scripts/workflow-manifest.json`, and promote `8.2.0` to `## Recently Shipped`.

## Context

- `scripts/lib/roadmap-loop.mjs:203-275` stops on first failure or `max`, without a reusable economic/repetition circuit breaker.
- `scripts/lib/commands/review-ship.mjs:513-561` (`check()`) prints `closed out.` without an optional tamper-evident provenance manifest.
- `scripts/tests/distribution-sync.test.mjs:1074` characterizes the exact `scripts/lib/*` count (`44 → 46`, `maxFiles: 100`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/loop-circuit-breaker.mjs` exports `createLoopCircuitBreaker` tripping on `maxIterations`, `maxTokens`, `maxCostUsd`, and consecutive repeated `signature`/`error`, and is wired into `runRoadmapLoop()`. verified: loop-circuit-breaker.mjs created and wired into runRoadmapLoop()
- [x] AC2: `scripts/lib/gate-attestation.mjs` exports `buildGateAttestation` and `verifyGateAttestation` (`adw-attestation/v1`, SHA-256 `planSha256` + `attestationSha256`), and `check <plan> --attest` emits verifiable attestation JSON. verified: gate-attestation.mjs created and wired into check --attest; tamper + CLI tests passed
- [x] AC3: `scripts/workflow-manifest.json`, `distribution-sync.test.mjs:1074` (`44 → 46`), `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json`, and `docs/ROADMAP.md` reflect `8.2.0` shipped (`Active milestone: None currently active.`). verified: manifest updated, distribution-sync 44->46 green, README/CHANGELOG/config/ROADMAP synced and 8.2.0 promoted
- [x] AC4: Full test suite (`node --test scripts/tests/*.test.mjs`), `doctor`, `hygiene`, `eval --strict`, `eval --tasks`, `roadmap lint --strict`, and `sync.mjs . --check --bundle-only` all pass. verified: 253/253 tests green, doctor 4/4, hygiene clean, eval --strict 24/24, eval --tasks 8/8, roadmap lint --strict 0 warnings, bundle up to date

## Steps

- [x] Create `scripts/lib/loop-circuit-breaker.mjs` and wire into `scripts/lib/roadmap-loop.mjs` (AC1) verified: Milestone 8.2 complete and verified
- [x] Create `scripts/lib/gate-attestation.mjs` and wire `check --attest` in `review-ship.mjs` and `ticket.mjs` (AC2) verified: Milestone 8.2 complete and verified
- [x] Update manifest, `distribution-sync.test.mjs`, `README.md`, `CHANGELOG.md`, `ticket.config.json`, and `docs/ROADMAP.md` (AC3) verified: Milestone 8.2 complete and verified
- [x] Add `scripts/tests/circuit-breaker-attestation.test.mjs` and run full verification suite (AC4) verified: Milestone 8.2 complete and verified

## Risks

- Changing default `check` stdout when `--attest` is not passed; mitigated by gating strictly on `if (opts.attest)`.
- Non-deterministic key order affecting `attestationSha256`; mitigated by hashing a fixed canonical field object inside `buildGateAttestation`/`verifyGateAttestation`.

## Out of scope

- `## Backlog (Unassigned)` items.

## Notes

- Approval: Aaron replied `"Option A and /adw-loop Through all three milestones."`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 23:39 UTC, Gemini (review: pass): Milestone 8.2.0 cleanly implements createLoopCircuitBreaker and adw-attestation/v1 gate attestations with zero external deps, passing tests, and accurate roadmap/manifest/docs promotion, with three minor non-blocking follow-up notes. [reviewer: e80eacd3-6bdb-4ce0-8cbe-a70dee6918a5]
