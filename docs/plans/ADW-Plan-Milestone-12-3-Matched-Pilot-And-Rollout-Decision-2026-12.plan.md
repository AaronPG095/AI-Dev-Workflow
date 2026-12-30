---
title: Plan - Feature: Milestone 12.3 Matched Pilot And Rollout Decision
ticket: local://ADW:ADW-Plan-Milestone-12-3-Matched-Pilot-And-Rollout-Decision-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-12-3-Matched-Pilot-And-Rollout-Decision-2026-12
agent: Gemini
branch: docs/m12-3-pilot-rollout-decision
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: a8b42f0f-340c-441b-8644-02a1b14e5d94
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 205c380d5cc310b7ba2d017705986c83a0b0f73277f4460219d990fdf31378ac
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/208
---
# Milestone 12.3 Matched Pilot And Rollout Decision

## Summary

Document the Era 12 matched 8-scenario pilot framework, live measured baselines vs pending Antigravity token telemetry, promotion/kill criteria, and explicit rollout decision (`HOLD FLEET ROLLOUT` — keep `codex-driver.mjs` opt-in on `AI-Dev-Workflow`) in `docs/architecture/ADW-Era-12-Orchestration-Pilot-2026-12.md`, and update `CHANGELOG.md` and `scripts/ticket.config.json` to `12.3.0`.

## Context

- Era 12 delivered `12.0.0` (PR #205: Strategic Challenge & live CI matrix gate), `12.1.0` (PR #206: fail-closed `pack --test`, strict horizontal-whitespace `VERDICT:` parser, fail-closed `roadmap-loop` guardrails), and `12.2.0` (PR #207: `scripts/lib/codex-driver.mjs` with ≤2 KB receipts and fault-injection tests).
- Per the `gpt-6.3-astra` `high` report (`01a2c769-8c2e-7501-9c80-fae6794e9698`), fleet rollout must wait for comparable Antigravity vs Codex telemetry across 8 matched scenarios comparing Variant A (manual), Variant B (compact adapter), and Variant C (`codex-driver.mjs`).
- Codex quota hit its window limit during `12.2.0` final review (resets 5:56 PM), so `12.3.0` uses Antigravity native mode + independent `research` subagent review.

## Open questions

None

## Acceptance criteria

- [x] AC1: `docs/architecture/ADW-Era-12-Orchestration-Pilot-2026-12.md` defines the 8 matched scenarios (Variants A/B/C), clearly separates measured live CI/test/receipt metrics from unmeasured Antigravity token telemetry, lists promotion/kill criteria, and records a clear `HOLD FLEET ROLLOUT` decision. verified: Pilot report documents 8 matched scenarios, measured vs pending telemetry, thresholds, kill criteria, and HOLD FLEET ROLLOUT
- [x] AC2: `CHANGELOG.md` records `12.0.0`–`12.3.0` and `scripts/ticket.config.json` sets `currentVersion` and `activeTrain` to `"12.3.0"`. verified: CHANGELOG.md records 12.0.0-12.3.0 and ticket.config.json sets 12.3.0
- [x] AC3: `docs/ROADMAP.md` promotes `12.3.0` to `## Recently Shipped` (`## Active Milestone` clean at `- None currently active.`, `## Backlog (Unassigned)` untouched), and `roadmap lint --strict`, `doctor`, `hygiene`, `eval --strict`, and `eval --tasks` pass. verified: 12.3.0 promoted to Recently Shipped; lint, doctor, hygiene, eval --strict, eval --tasks passed

## Steps

- [x] Write `docs/architecture/ADW-Era-12-Orchestration-Pilot-2026-12.md`. (AC1)
- [x] Update `CHANGELOG.md` (`12.0.0`–`12.3.0`) and `scripts/ticket.config.json` (`12.3.0`). (AC2)
- [x] Promote `12.3.0` in `docs/ROADMAP.md` and run final verification checks. (AC3)

## Risks

Conflating estimated token savings with measured telemetry. Mitigated by marking Antigravity input-token reductions explicitly as `PENDING` until matched runs capture comparable account telemetry.

## Out of scope

No fleet rollout, no global `codex-driver.mjs` wiring, no changes to `## Backlog (Unassigned)`.

## Notes

> User approval (2026-12-30): "1" (Seed `12.1.0`–`12.3.0` and execute `12.0.0` → `12.3.0` with Codex; switched to Antigravity native fallback for `12.2.0` final review and `12.3.0` after Codex quota limit)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 15:48 UTC, Gemini (review: pass): Milestone 12.3.0 passes AC1-AC3 with the 8-scenario pilot report, HOLD FLEET ROLLOUT decision, 12.0.0-12.3.0 changelog/config updates, and clean roadmap promotion. [reviewer: a8b42f0f-340c-441b-8644-02a1b14e5d94]
