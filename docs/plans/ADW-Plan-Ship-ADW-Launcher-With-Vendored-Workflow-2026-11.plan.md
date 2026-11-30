---
title: Plan - Bug: Ship ADW Launcher With Vendored Workflow
ticket: local://ADW:ADW-Plan-Ship-ADW-Launcher-With-Vendored-Workflow-2026-11
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: none
dependsOn: 
devTicketKey: ADW:ADW-Plan-Ship-ADW-Launcher-With-Vendored-Workflow-2026-11
agent: Codex
branch: codex/fix-vendored-adw-launcher
worktree: AI-Dev-Workflow
startedAt: 2026-11-30
reviewedBy: Codex
reviewVerdict: warn
reviewSession: 01a22bfd-9bbb-7e53-b1d4-cf025948d78a
reviewModel: gpt-6.2-sol
baseBranch: main
reviewFingerprint: b4131f4536215fc16fa7c812e1cccfbd3cf3ea01b1da96586ab130e5a045cad4
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/68
---

# Ship ADW Launcher With Vendored Workflow

## Summary

Distribute the launcher used by the vendored CLI test suite and remove the vendored copy during Universal migration.

## Context

FluentOverlay's workflow suite failed M1 because the pinned sync distributes scripts/ticket.test.mjs without scripts/adw.mjs. A new vendored install reproduced the failure. The test passed with the canonical launcher added.

## Open questions

None.

## Acceptance criteria

- [x] AC1: A clean vendored install includes scripts/adw.mjs and passes the bundled workflow suite. verified(test): All 105 tests passed both upstream and in a clean vendored install. Installed launcher matched the canonical source.
- [x] AC2: Migration to Universal removes the vendored launcher and preserves repository-owned files. verified(test): Focused M1 passed. Universal migration removed the canonical copy and preserved custom launcher and skill files. Legacy remote pin smoke passed.

## Steps

- [x] Update the bundle and migration list and extend the relevant existing coverage (AC1, AC2).
- [x] Verify the upstream suite and the workflow suite from a clean vendored install (AC1, AC2).

## Risks

The global command remains the entry point in Universal mode. Confirm that migration removes only the vendored launcher and preserves custom files.

## Out of scope

Repository-specific rollout changes and launcher behavior changes.

## Notes

Aaron approved the following plan with “Approved” on 2026-11-30.

> I’ll add the launcher to the vendored manifest and Universal migration cleanup, verify a clean install, then re-pin the fleet and resume the pilot.

## Progress log
- 2026-11-30 10:30 UTC, Codex (review: warn): Safe to ship. Universal migration preserves unmatched launcher contents, including any older launcher that differs. Both full suites passed after review. [reviewer: 01a22bfd-9bbb-7e53-b1d4-cf025948d78a] (model: gpt-6.2-sol)
- 2026-11-30 10:30 UTC, Codex (handoff): Done: Packaged the vendored launcher and verified Universal migration plus both full suites.; Next: Publish and merge the upstream fix, then re-pin the FluentOverlay pilot.; Open: none; Tree: 4 dirty file(s)
