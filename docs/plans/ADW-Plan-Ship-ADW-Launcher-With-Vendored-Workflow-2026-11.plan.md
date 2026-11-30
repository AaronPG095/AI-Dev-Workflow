---
title: Plan - Bug: Ship ADW Launcher With Vendored Workflow
ticket: local://ADW:ADW-Plan-Ship-ADW-Launcher-With-Vendored-Workflow-2026-11
status: planned
priority: 
state: 
due: 
appetite: S
version: 
impact: none
dependsOn: 
devTicketKey: ADW:ADW-Plan-Ship-ADW-Launcher-With-Vendored-Workflow-2026-11
agent: Codex
---

# Ship ADW Launcher With Vendored Workflow

## Summary

Distribute the launcher used by the vendored CLI test suite and remove the vendored copy during Universal migration.

## Context

FluentOverlay's workflow suite failed M1 because the pinned sync distributes scripts/ticket.test.mjs without scripts/adw.mjs. A new vendored install reproduced the failure. The test passed with the canonical launcher added.

## Open questions

None.

## Acceptance criteria

- [ ] AC1: A clean vendored install includes scripts/adw.mjs and passes the bundled workflow suite.
- [ ] AC2: Migration to Universal removes the vendored launcher and preserves repository-owned files.

## Steps

- [ ] Update the bundle and migration list and extend the relevant existing coverage (AC1, AC2).
- [ ] Verify the upstream suite and the workflow suite from a clean vendored install (AC1, AC2).

## Risks

The global command remains the entry point in Universal mode. Confirm that migration removes only the vendored launcher and preserves custom files.

## Out of scope

Repository-specific rollout changes and launcher behavior changes.

## Notes

Aaron approved the following plan with “Approved” on 2026-11-30.

> I’ll add the launcher to the vendored manifest and Universal migration cleanup, verify a clean install, then re-pin the fleet and resume the pilot.

## Progress log
