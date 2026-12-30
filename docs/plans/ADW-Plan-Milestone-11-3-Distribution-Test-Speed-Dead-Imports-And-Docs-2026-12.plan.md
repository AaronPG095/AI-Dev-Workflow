---
title: Plan - Feature: Milestone 11.3 Distribution Test Speed Dead Imports And Docs
ticket: local://ADW:ADW-Plan-Milestone-11-3-Distribution-Test-Speed-Dead-Imports-And-Docs-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-11-3-Distribution-Test-Speed-Dead-Imports-And-Docs-2026-12
agent: Codex
---
# Milestone 11.3 Distribution Test Speed Dead Imports And Docs

## Summary

Close out Era 11 stabilization by reducing runtime of the slowest tests in `scripts/tests/distribution-sync.test.mjs`, removing unused imports in `scripts/ticket.mjs`, updating stale `1.0.0` release wording in `README.md:49`, fixing the intermediate-dot segment check in `scripts/sync.mjs:41`, and bumping `ticket.config.json` / `CHANGELOG.md` to `11.3.0`.

## Context

- `scripts/tests/distribution-sync.test.mjs:422-994` (`T2.3` ~35s and `T3.5` ~33s) dominate the file's runtime via repeated synchronous subprocess and fixture work.
- `scripts/ticket.mjs:85-89` retains unused imports after command extraction.
- `README.md:49` still references `the active 1.0.0 release train`.
- `scripts/sync.mjs:41` rejects valid Git refs like `release./v1` due to per-segment `endsWith('.')`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: Unused imports in `scripts/ticket.mjs:85-89` are removed with CLI tests passing.
- [ ] AC2: `README.md:49` no longer references the stale `1.0.0` release train; `CHANGELOG.md` and `scripts/ticket.config.json` reflect `11.3.0`.
- [ ] AC3: `scripts/sync.mjs:41` allows intermediate dot segments like `release./v1` while still rejecting whole-ref trailing `.`.
- [ ] AC4: `scripts/tests/distribution-sync.test.mjs` retains full assertion coverage while removing redundant subprocess overhead and passes faster (verified with timed run), and `doctor` / `eval --strict` / `eval --tasks` pass.

## Steps

- [ ] Remove unused imports in `scripts/ticket.mjs:85-89`. (AC1)
- [ ] Update `README.md:49`, `CHANGELOG.md`, and `scripts/ticket.config.json` (`11.3.0`). (AC2)
- [ ] Fix per-segment `endsWith('.')` in `scripts/sync.mjs:41` and add `release./v1` check. (AC3)
- [ ] Reduce redundant subprocess overhead in `scripts/tests/distribution-sync.test.mjs` and measure runtime. (AC4)

## Risks

Removing an import still referenced dynamically or inside a nested scope in `scripts/ticket.mjs` would cause a `ReferenceError`. Mitigated by searching `ticket.mjs` before removal and running `distribution-sync.test.mjs` + `doctor` + `eval`.

## Out of scope

No new CLI commands, abstractions, or dependencies; Era 12+ expansion stays gated behind the `GREEN` re-audit.

## Notes

> User approval (2026-12-30): "2" (Seed & `/adw-loop` all Era 11 stabilization milestones with Codex)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
