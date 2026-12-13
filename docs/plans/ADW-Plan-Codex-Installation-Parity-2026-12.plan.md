---
title: Plan - Feature: Codex Installation Parity
ticket: local://ADW:ADW-Plan-Codex-Installation-Parity-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Codex-Installation-Parity-2026-12
agent: Codex
---
# Codex Installation Parity

## Summary

Verify installation and sync of canonical Codex routing (`scripts/lib/codex-routing.mjs`, `scripts/ticket.config.json`, `scripts/workflow-manifest.json`, and `.agents/skills` / `.claude/skills` parity) without changing downstream repositories.

## Context

`scripts/sync.mjs --check --bundle-only .` and `scripts/tests/distribution-sync.test.mjs` verify bundle/mirror parity. We will add a `codex-installation-parity` golden task in `scripts/lib/eval-harness.mjs` and a unit test in `scripts/tests/commands.test.mjs` verifying `scripts/workflow-manifest.json` includes `scripts/lib/codex-routing.mjs` and `.agents` / `.claude` skill parity.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `GOLDEN_TASKS` includes `codex-installation-parity` verifying `scripts/workflow-manifest.json` includes `scripts/lib/codex-routing.mjs` and `scripts/ticket.config.json` has canonical `codex` routing.
- [ ] AC2: `node scripts/sync.mjs --check --bundle-only .` and `node scripts/ticket.mjs eval --tasks` pass without modifying downstream repositories.
- [ ] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit test coverage for `codex-installation-parity`.

## Steps

- [ ] Add `codex-installation-parity` golden task to `scripts/lib/eval-harness.mjs` (AC1)
- [ ] Update `scripts/tests/commands.test.mjs` task counts and run `eval --tasks` + `sync.mjs --check --bundle-only .` (AC2, AC3)

## Risks

Sync checks could touch downstream repos if `--remote` is used; mitigate by using `--bundle-only .` and read-only checks.

## Out of scope

Modifying downstream repositories.

## Notes

Approved by user ("loop through the next milestone using Codex usage").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
