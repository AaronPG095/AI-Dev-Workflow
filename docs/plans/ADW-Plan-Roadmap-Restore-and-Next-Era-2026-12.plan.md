---
title: Plan - Feature: Roadmap Restore and Next Era
ticket: local://ADW:ADW-Plan-Roadmap-Restore-and-Next-Era-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Restore-and-Next-Era-2026-12
agent: Gemini
branch: docs/roadmap-restore-next-era
worktree: AI-Dev-Workflow
startedAt: 2026-12-16
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: b70e285a-bc62-4b83-baa3-91b6a57183f8
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: ec4183b16ceeb296d6bc478b2960a52dc20249f69d4039ccde16ee53ae704a13
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/158
---
# Roadmap Restore and Next Era

## Summary

Fix `compactRoadmap()` in `scripts/lib/roadmap-sync.mjs` so it never swallows `##` sections into shipped `###` blocks and writes `docs/archive/ROADMAP-ARCHIVE.md` before `docs/ROADMAP.md`. Restore shipped history (0.8.0–4.7.0 and Phase 0) from `566a8f5` into `docs/archive/ROADMAP-ARCHIVE.md`, and rewrite `docs/ROADMAP.md` cleanly in plain readable English with the next-era connected toolchain milestones (5.3.0–5.8.0).

## Context

- PR #154 (`compactRoadmap`) cut `docs/ROADMAP.md` from 259 to 103 lines without writing `docs/archive/ROADMAP-ARCHIVE.md` on `main`, and introduced UTF-8 mojibake plus PowerShell backtick-escape control characters.
- `scripts/lib/roadmap-sync.mjs:201-249` splits blocks only on `^###\s+`, so a shipped `###` block absorbs following `##` sections; it also writes `docs/ROADMAP.md` before `docs/archive/ROADMAP-ARCHIVE.md`.
- `566a8f5:docs/ROADMAP.md` has the clean UTF-8 shipped history (0.8.0–4.7.0).

## Open questions

None

## Acceptance criteria

- [x] AC1: `compactRoadmap()` stops `###` blocks at any `^#{1,3}\s` heading, only archives `### X.Y.Z` blocks with `- **Status:** Shipped`, writes archive before roadmap, and passes new unit + hygiene tests in `scripts/tests/commands.test.mjs`. verified: commands.test.mjs 81/81 pass, byte-clean, 26/26 versions preserved, compact dry-run clean
- [x] AC2: `docs/archive/ROADMAP-ARCHIVE.md` exists and contains all shipped sections (0.8.0–4.7.0, Phase 0 Codex routing, Phase 0 ecosystem audit, plan index) with clean UTF-8 and no mojibake or control characters. verified: commands.test.mjs 81/81 pass, byte-clean, 26/26 versions preserved, compact dry-run clean
- [x] AC3: `docs/ROADMAP.md` is clean, readable, under ~150 lines, includes `## Active Milestone`, the 5.3.0–5.8.0 connected toolchain milestones, standing policies, open Codex efficiency initiative, recently shipped (5.2.0, 5.1.0, 5.0.0, 4.7.0), and open backlog. verified: commands.test.mjs 81/81 pass, byte-clean, 26/26 versions preserved, compact dry-run clean
- [x] AC4: `node --check scripts/ticket.mjs`, `node --test scripts/tests/*.test.mjs`, `node scripts/ticket.mjs roadmap compact --dry-run`, and byte-cleanliness checks all pass. verified: commands.test.mjs 81/81 pass, byte-clean, 26/26 versions preserved, compact dry-run clean

## Steps

- [x] Fix `compactRoadmap()` in `scripts/lib/roadmap-sync.mjs` and add regression + hygiene tests in `scripts/tests/commands.test.mjs` (AC1) verified: commands.test.mjs 81/81 pass, byte-clean, 26/26 versions preserved, compact dry-run clean
- [x] Create `docs/archive/ROADMAP-ARCHIVE.md` from `566a8f5:docs/ROADMAP.md` (AC2) verified: commands.test.mjs 81/81 pass, byte-clean, 26/26 versions preserved, compact dry-run clean
- [x] Rewrite `docs/ROADMAP.md` cleanly with next-era milestones 5.3.0–5.8.0 (AC3) verified: commands.test.mjs 81/81 pass, byte-clean, 26/26 versions preserved, compact dry-run clean
- [x] Run verification suite, `roadmap status` parity check, and `roadmap compact --dry-run` (AC4) verified: commands.test.mjs 81/81 pass, byte-clean, 26/26 versions preserved, compact dry-run clean

## Risks

- `compactRoadmap()` block-splitting change could affect callers; mitigated by running full `scripts/tests/*.test.mjs` and adding targeted tests for `##` boundary preservation.

## Out of scope

- Deleting `docs/roadmap-cleanup` (left for user decision).
- Implementing 5.3.0–5.8.0 features.

## Notes

Approved by Aaron in chat ("Fix it up, add the stuff that we talked about above, and then also run /adw-era here for the next six milestones of the roadmap. Use normal anti-gravity usage.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-16 08:46 UTC, Gemini (review: warn): Fixed minor double-bullet typo in docs/ROADMAP.md; compactRoadmap, tests, and archive are clean. [reviewer: b70e285a-bc62-4b83-baa3-91b6a57183f8]
