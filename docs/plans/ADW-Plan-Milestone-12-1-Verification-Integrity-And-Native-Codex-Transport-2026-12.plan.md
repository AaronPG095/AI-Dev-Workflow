---
title: Plan - Feature: Milestone 12.1 Verification Integrity And Native Codex Transport
ticket: local://ADW:ADW-Plan-Milestone-12-1-Verification-Integrity-And-Native-Codex-Transport-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-12-1-Verification-Integrity-And-Native-Codex-Transport-2026-12
agent: Codex
branch: fix/m12-1-verification-integrity
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a2c787-230b-7c80-b49a-83120eb21fd5
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 144d9ff44a785228ffb099db016c5adfdeb20cc475248251489c85077043f9ab
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/206
---
# Milestone 12.1 Verification Integrity And Native Codex Transport

## Summary

Fix the three core fail-open `P0` defects surfaced by the `gpt-6.3-astra` high-reasoning orchestration audit (`01a2c769-8c2e-7501-9c80-fae6794e9698`) plus the `repo-health` `GREEN` row qualification from Milestone `12.0.0`'s review: fail closed when `pack --test` fails, reject placeholder `VERDICT: pass|warn|block` output, default `roadmap-loop.mjs` guardrails to `false`, and qualify `GREEN` with `PASS`/`N/A` CI state.

## Context

- `scripts/lib/codex-review.mjs:91` — `/^VERDICT:\s*(pass|warn|block)\b/gim` matches the literal prompt placeholder `VERDICT: pass|warn|block` as `pass`.
- `scripts/lib/commands/review-ship.mjs:90-180` — `pack --test` catches failing verification, prints `Result: FAIL`, and exits `0`, so `review --codex` proceeds on failing tests.
- `scripts/lib/roadmap-loop.mjs:151-156` — defaults `hasIndependentReview`, `hasGreenCi`, and `stopHookPassed` to `true` when `opts.guardrails` is omitted.
- `.agents/skills/repo-health/SKILL.md:49` — `GREEN` table row still says `expansion permitted` without qualifying `PASS` or `N/A` CI state.

## Open questions

None

## Acceptance criteria

- [x] AC1: `parseCodexReviewOutput()` rejects `VERDICT: pass|warn|block` and trailing non-whitespace tokens, returning `verdict: null` unless a line is exactly `VERDICT: pass`, `VERDICT: warn`, or `VERDICT: block`. verified: codex-review.mjs:91 requires exact standalone verdict line; placeholder and trailing-token tests return null
- [x] AC2: `pack --test` exits non-zero (`process.exitCode = 1`) when verification fails so callers like `review --codex` fail closed instead of dispatching on failing tests. verified: review-ship.mjs:180 sets process.exitCode = 1 when opts.test && !testPassed; CLI test asserts non-zero exit
- [x] AC3: `executeRoadmapPlan()` in `scripts/lib/roadmap-loop.mjs` defaults `hasIndependentReview`, `hasGreenCi`, and `stopHookPassed` to `false` (fail closed without explicit verified evidence). verified: roadmap-loop.mjs:153 defaults all 3 guardrails to false; omitted-evidence test fails closed at guardrails stage
- [x] AC4: Mirrored `repo-health/SKILL.md` qualifies `GREEN` expansion eligibility with `PASS` or `N/A` CI state, and regression tests cover AC1–AC3 with `commands-codex-routing.test.mjs` and `commands-roadmap-loop.test.mjs` passing. verified: Mirrored repo-health/SKILL.md qualifies GREEN with PASS or N/A; commands-codex-routing + commands-roadmap-loop 76/76 passed

## Steps

- [x] Tighten verdict regex in `scripts/lib/codex-review.mjs:91` to require exact standalone token. (AC1)
- [x] Set `process.exitCode = 1` on failing verification in `pack --test` (`scripts/lib/commands/review-ship.mjs`). (AC2)
- [x] Change `roadmap-loop.mjs:151-156` default guardrails from `true` to `false` (updating unit test callers that omit explicit `guardrails` to pass verified values explicitly). (AC3)
- [x] Qualify `GREEN` row in mirrored `repo-health/SKILL.md` and add regression tests for AC1–AC3. (AC4)

## Risks

Existing `roadmap-loop` tests may have relied on the hardcoded `true` guardrail defaults. Mitigated by running `commands-roadmap-loop.test.mjs` and passing explicit `guardrails` in tests that assert the happy path.

## Out of scope

Single-plan driver (`12.2.0`) and 8-scenario matched pilot (`12.3.0`).

## Notes

> User approval (2026-12-30): "1" (Seed `12.1.0`–`12.3.0` and execute `12.0.0` → `12.3.0` with Codex)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 15:18 UTC, Codex (review: pass): All three fail-open P0 defects fixed (strict horizontal-whitespace VERDICT parser, fail-closed pack --test exit, fail-closed roadmap-loop guardrails with frontmatter-only review verdict and real ticket.mjs check exit), plus repo-health GREEN row qualified with PASS/N/A CI state. [reviewer: 01a2c787-230b-7c80-b49a-83120eb21fd5]
