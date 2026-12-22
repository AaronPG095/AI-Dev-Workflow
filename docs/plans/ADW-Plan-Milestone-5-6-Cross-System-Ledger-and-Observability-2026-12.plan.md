---
title: Plan - Feature: Milestone 5.6 Cross System Ledger and Observability
ticket: local://ADW:ADW-Plan-Milestone-5-6-Cross-System-Ledger-and-Observability-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.6.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-5-6-Cross-System-Ledger-and-Observability-2026-12
agent: Gemini
branch: feat/m5-6-cross-system-ledger
worktree: AI-Dev-Workflow
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: a24bd514-4d8d-444b-802c-9c95b5bc68c9
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 14dc38f0758fa6a2df68d2c37329bbed772e941524c892e44aaf35a2c57ed86c
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/176
---
# Milestone 5.6 Cross System Ledger and Observability

## Summary

Promote Milestone 5.5.0 to `Recently Shipped`, activate Milestone 5.6.0, and add a pure Node.js 22+ append-only local event ledger (`scripts/lib/event-ledger.mjs`) that joins ADW, ContextPlane, and Router events by `session_id`/`plan_id` and computes end-to-end cost, cache-hit rate, correction rate, and re-fetch rate.

## Context

- Milestones 5.4.0 (`scripts/lib/context-plane-adapter.mjs`, PR #173) and 5.5.0 (`scripts/lib/inference-adapter.mjs`, PR #175) are shipped on `main`.
- `scripts/tests/distribution-sync.test.mjs:1074` currently asserts `32` `scripts/lib/*` ESM modules (will become `33`).

## Open questions

None

## Acceptance criteria

- [x] AC1: WHEN `docs/ROADMAP.md` is inspected THE SYSTEM SHALL list `5.5.0` under `Recently Shipped` and `5.6.0` under `Active Milestone` linked to this plan, passing `node scripts/ticket.mjs roadmap lint --strict`. verified(cmd): 5.5.0 in Recently Shipped, 5.6.0 active, roadmap lint 0 warnings
- [x] AC2: WHEN `appendEvent()` and `readEvents()` run against a local JSONL path THE SYSTEM SHALL append normalized `{ timestamp, source, type, session_id, plan_id, phase, costUsd, ... }` events without mutating prior lines and return `[]` for missing files. verified(test): appendEvent/readEvents JSONL append-only and missing file [] verified
- [x] AC3: WHEN `summarizeCrossSystemEvents()` joins ADW, ContextPlane, and Router events THE SYSTEM SHALL compute end-to-end `totalCostUsd`, `cacheHitRate`, `correctionRate`, `refetchRate`, `eventCountsBySource`, and `joinedSessions` (filtered optionally by `planId`). verified(test): summarizeCrossSystemEvents computes cost/cache/refetch/correction rates
- [x] AC4: WHEN `scripts/lib/event-ledger.mjs` and `scripts/tests/event-ledger.test.mjs` are added, registered in `scripts/workflow-manifest.json`, and `distribution-sync.test.mjs` lib count is updated to `33`, `node --test scripts/tests/event-ledger.test.mjs` and `eval --strict` pass. verified(test): event-ledger 1/1, manifest & lib count 33, eval 24/24

## Steps

- [x] Update `docs/ROADMAP.md` to promote `5.5.0` to `Recently Shipped` and activate `5.6.0` (AC1) verified(test): event-ledger pass, lib count 33, eval --strict 24/24, roadmap lint 0 warnings
- [x] Implement `scripts/lib/event-ledger.mjs` (pure Node.js 22+, zero deps) (AC2, AC3) verified(test): event-ledger pass, lib count 33, eval --strict 24/24, roadmap lint 0 warnings
- [x] Add `scripts/tests/event-ledger.test.mjs`, register in `scripts/workflow-manifest.json`, bump `distribution-sync.test.mjs` count to `33` (AC4) verified(test): event-ledger pass, lib count 33, eval --strict 24/24, roadmap lint 0 warnings
- [x] Run verification tests, `eval --strict`, and `roadmap lint --strict` (AC1, AC4) verified(test): event-ledger pass, lib count 33, eval --strict 24/24, roadmap lint 0 warnings

## Risks

- Zero external npm dependencies; JSONL lines are strictly append-only.

## Out of scope

- Milestone 5.7.0–5.8.0 features.
- Any edits to sibling repositories.

## Notes

> Approved by Aaron: "/adw-loop- with codex All remaining milestones in the roadmap."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 11:56 UTC, Gemini (review: pass): AC1-AC4 satisfied with zero external deps, append-only JSONL, accurate rate math, and lib count parity (33). [reviewer: a24bd514-4d8d-444b-802c-9c95b5bc68c9]
