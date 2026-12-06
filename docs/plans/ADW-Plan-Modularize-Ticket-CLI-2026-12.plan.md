---
title: Plan - Refactor: Modularize Ticket CLI
ticket: local://ADW:ADW-Plan-Modularize-Ticket-CLI-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Modularize-Ticket-CLI-2026-12
agent: Codex
---
# Modularize Ticket CLI

## Summary

Extract cohesive, self-contained command modules from `scripts/ticket.mjs` (currently ~334 KB) into `scripts/lib/commands/` (`codex-audit.mjs`, `init.mjs`, `takeover.mjs`, `stats.mjs`, `release.mjs`) with zero behavior change, and update `scripts/workflow-manifest.json` so `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass.

## Context

`scripts/ticket.mjs` has grown to ~334 KB (~8,900 lines), inflating context cost and merge conflicts on every workflow PR.

## Open questions

None

## Acceptance criteria

- [ ] AC1: Cohesive command modules are extracted into `scripts/lib/commands/*.mjs` and `scripts/ticket.mjs` delegates to them cleanly with zero behavior change.
- [ ] AC2: `scripts/workflow-manifest.json` includes `scripts/lib/commands/*.mjs` and `node scripts/sync.mjs --check --bundle-only .` exits 0.
- [ ] AC3: `node --test scripts/tests/*.test.mjs` passes 100% (119/119).

## Steps

- [ ] Delegate extraction of `scripts/lib/commands/*.mjs` and manifest updates to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2)
- [ ] Verify `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC2, AC3)
- [ ] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), stamp `review`, and `check` (AC1, AC2, AC3)

## Risks

Missing a file in `scripts/workflow-manifest.json` breaking `sync.mjs --check --bundle-only .`. Mitigated by running `node scripts/sync.mjs --check --bundle-only .` and `node --test scripts/tests/*.test.mjs`.

## Out of scope

Changing CLI flags, output formats, or command semantics.

## Notes

Aaron's approval: "Do all."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
