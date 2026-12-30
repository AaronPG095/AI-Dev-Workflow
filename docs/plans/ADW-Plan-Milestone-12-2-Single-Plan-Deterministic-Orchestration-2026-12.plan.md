---
title: Plan - Feature: Milestone 12.2 Single Plan Deterministic Orchestration
ticket: local://ADW:ADW-Plan-Milestone-12-2-Single-Plan-Deterministic-Orchestration-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-12-2-Single-Plan-Deterministic-Orchestration-2026-12
agent: Codex
branch: feat/m12-2-single-plan-codex-driver
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: a65d162616bcaa0b9b84015892ced1e68ea3729a
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 21e20670-121f-4c0c-9433-070d60cab422
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 3a1ca00acc2ac7d7e165b1e79db13f9dc41a18fd8af0e33ccc3517654f9c5271
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/207
---
# Milestone 12.2 Single Plan Deterministic Orchestration

## Summary

Add `scripts/lib/codex-driver.mjs`, an opt-in, zero-dependency single-plan deterministic orchestrator that wraps native `codex exec` argv construction (`-o`, `--output-schema`), bounded build → host tests → independent review → repair (max 2) → exact-head CI → PR/merge transitions, and compact ≤2 KB JSON receipts, with fault-injection tests in `scripts/tests/codex-driver.test.mjs`.

## Context

- Today, Antigravity orchestrates build → review → fix → re-review → PR → CI watch → merge turn-by-turn (burning 10–15+ turns per milestone and risking PowerShell quoting bugs and 50–120 KB log bloat).
- The `gpt-6.3-astra` high-reasoning report (`01a2c769-8c2e-7501-9c80-fae6794e9698`) recommends keeping the automation unit to **one approved plan and PR**, never auto-accepting warnings, enforcing exact-head CI and explicit merge authorization, and returning a **≤2 KB** receipt.
- Register new `scripts/lib/codex-driver.mjs` and `scripts/tests/codex-driver.test.mjs` in `scripts/workflow-manifest.json` and update `shownFiles` in `scripts/tests/distribution-sync.test.mjs` (`50 → 51`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `buildCodexExecArgs()` produces clean argv arrays supporting `read-only`/`workspace-write`, `-m`, `model_reasoning_effort`, `-o`, and `--output-schema` without shell interpolation. verified: buildCodexExecArgs supports read-only/workspace-write, -m, reasoning, -o, --output-schema; tested in codex-driver.test.mjs
- [x] AC2: `formatDriverReceipt()` returns compact JSON strictly ≤2,048 UTF-8 bytes even with oversized warnings/findings. verified: formatDriverReceipt strictly <= 2048 UTF-8 bytes even with oversized warnings
- [x] AC3: `runSinglePlanDriver()` enforces build → host tests → independent review (requiring non-empty `sessionId` and valid verdict), bounded repair (`maxRepairs = 2`), `needs_decision` pause on `warn` unless `acceptWarn: true`, explicit `allowMerge: true`, exact `headSha` match before merge, and green CI. verified: runSinglePlanDriver enforces review provenance, bounded repair (max 2), warn pause, allowMerge, headSha, and green CI
- [x] AC4: Both new files are registered in `scripts/workflow-manifest.json`, `shownFiles` is updated (`50 → 51`), `README.md` documents the module, and `codex-driver.test.mjs` + `distribution-sync.test.mjs` pass. verified: Both files registered in workflow-manifest.json, shownFiles=51, README documented, 31/31 tests passed, bundle up to date

## Steps

- [x] Implement `scripts/lib/codex-driver.mjs` with `buildCodexExecArgs`, `formatDriverReceipt`, and `runSinglePlanDriver`. (AC1, AC2, AC3)
- [x] Add unit and fault-injection tests in `scripts/tests/codex-driver.test.mjs`. (AC1, AC2, AC3, AC4)
- [x] Register both files in `scripts/workflow-manifest.json`, update `shownFiles` in `scripts/tests/distribution-sync.test.mjs`, and document in `README.md`. (AC4)
- [x] Run `codex-driver.test.mjs`, `distribution-sync.test.mjs`, and `sync.mjs . --check --bundle-only`. (AC4)

## Risks

Adding a file under `scripts/lib/` shifts `shownFiles` in `distribution-sync.test.mjs` (`50 → 51`) and requires manifest registration. Mitigated by updating both and running `distribution-sync.test.mjs` + `sync.mjs . --check --bundle-only`.

## Out of scope

Daemon/background scheduler, fleet-wide rollout, auto-accepting warnings, or replacing `gpt-6.3-astra` independent review.

## Notes

> User approval (2026-12-30): "1" (Seed `12.1.0`–`12.3.0` and execute `12.0.0` → `12.3.0` with Codex)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 15:34 UTC, Codex (review: block): AC3 remains incomplete because malformed CI and merge responses can produce unsafe or incorrect outcomes, and the repair ceiling is unenforced. Add fail-closed validation and corresponding fault-injection tests. (model: gpt-6.3-astra)
- 2026-12-30 15:37 UTC, Codex (review: block): AC3 still permits invalid host-test results and misleading merge outcomes. Require strict validation and regression coverage before approval. (model: gpt-6.3-astra)
- 2026-12-30 15:40 UTC, Codex (review: block): AC3 remains incomplete because contradictory CI results can permit merging, review independence is unverified, and malformed test results can bypass structured failure handling. Add regression coverage and require evidence before reporting ticket completion. (model: gpt-6.3-astra)
- 2026-12-30 15:44 UTC, Gemini (review: pass): AC1-AC4 and all prior Codex fail-closed fixes pass review: argv builder, <=2048B receipt formatter, strict test/CI/SHA/session/merge/ticket checks, manifest/shownFiles=51/docs updates, 32/32 tests passing, and bundle up to date. [reviewer: 21e20670-121f-4c0c-9433-070d60cab422]
