---
title: Plan - Refactor: Modularize Ticket CLI
ticket: local://ADW:ADW-Plan-Modularize-Ticket-CLI-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Modularize-Ticket-CLI-2026-12
agent: Codex
branch: refactor/modularize-ticket-cli
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-modularize
baseBranch: main
reviewFingerprint: e85c4323b4a09aa4b3eb2f434e45c973715478591cfc2e4e8b58724050d9f996
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/95
---
# Modularize Ticket CLI

## Summary

Extract cohesive, self-contained command modules from `scripts/ticket.mjs` (currently ~334 KB) into `scripts/lib/commands/` (`codex-audit.mjs`, `init.mjs`, `takeover.mjs`, `stats.mjs`, `release.mjs`) with zero behavior change, and update `scripts/workflow-manifest.json` so `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass.

## Context

`scripts/ticket.mjs` has grown to ~334 KB (~8,900 lines), inflating context cost and merge conflicts on every workflow PR.

## Open questions

None

## Acceptance criteria

- [x] AC1: Cohesive command modules are extracted into `scripts/lib/commands/*.mjs` and `scripts/ticket.mjs` delegates to them cleanly with zero behavior change. verified: 5 command modules extracted into scripts/lib/commands/*.mjs
- [x] AC2: `scripts/workflow-manifest.json` includes `scripts/lib/commands/*.mjs` and `node scripts/sync.mjs --check --bundle-only .` exits 0. verified: scripts/workflow-manifest.json updated; sync.mjs --check --bundle-only . exits 0
- [x] AC3: `node --test scripts/tests/*.test.mjs` passes 100% (119/119). verified: 119/119 tests pass via node --test scripts/tests/*.test.mjs

## Steps

- [x] Delegate extraction of `scripts/lib/commands/*.mjs` and manifest updates to `codex exec -m gpt-6-luna --sandbox workspace-write -` (AC1, AC2) verified: completed; 119/119 tests, sync check, and Sol review passed
- [x] Verify `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC2, AC3) verified: completed; 119/119 tests, sync check, and Sol review passed
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), stamp `review`, and `check` (AC1, AC2, AC3) verified: completed; 119/119 tests, sync check, and Sol review passed

## Risks

Missing a file in `scripts/workflow-manifest.json` breaking `sync.mjs --check --bundle-only .`. Mitigated by running `node scripts/sync.mjs --check --bundle-only .` and `node --test scripts/tests/*.test.mjs`.

## Out of scope

Changing CLI flags, output formats, or command semantics.

## Notes

Aaron's approval: "Do all."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 18:14 UTC, Codex (review: pass): 5 command modules extracted cleanly; 119/119 tests, sync check, and Sol review passed [reviewer: codex-sol-modularize]
- 2026-12-06 18:28 UTC, Codex (review: pass): Fixed I1 lib module count (10) for Ubuntu CI; 119/119 pass [reviewer: codex-sol-modularize]
