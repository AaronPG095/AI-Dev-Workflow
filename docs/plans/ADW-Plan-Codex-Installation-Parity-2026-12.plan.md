---
title: Plan - Feature: Codex Installation Parity
ticket: local://ADW:ADW-Plan-Codex-Installation-Parity-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Codex-Installation-Parity-2026-12
agent: Codex
branch: feat/codex-installation-parity
worktree: AI-Dev-Workflow
startedAt: 2026-12-13
---
# Codex Installation Parity

## Summary

Verify installation and sync of canonical Codex routing (`scripts/lib/codex-routing.mjs`, `scripts/ticket.config.json`, `scripts/workflow-manifest.json`, and `.agents/skills` / `.claude/skills` parity) without changing downstream repositories.

## Context

`scripts/sync.mjs --check --bundle-only .` and `scripts/tests/distribution-sync.test.mjs` verify bundle/mirror parity. We will add a `codex-installation-parity` golden task in `scripts/lib/eval-harness.mjs` and a unit test in `scripts/tests/commands.test.mjs` verifying `scripts/workflow-manifest.json` includes `scripts/lib/codex-routing.mjs` and `.agents` / `.claude` skill parity.

## Open questions

None

## Acceptance criteria

- [x] AC1: `GOLDEN_TASKS` includes `codex-installation-parity` verifying `scripts/workflow-manifest.json` includes `scripts/lib/codex-routing.mjs` and `scripts/ticket.config.json` has canonical `codex` routing. verified: sync --check --bundle-only . and eval --tasks (7/7)
- [x] AC2: `node scripts/sync.mjs --check --bundle-only .` and `node scripts/ticket.mjs eval --tasks` pass without modifying downstream repositories. verified: sync --check --bundle-only . and eval --tasks (7/7)
- [x] AC3: `node --test scripts/tests/commands.test.mjs` passes with unit test coverage for `codex-installation-parity`. verified: sync --check --bundle-only . and eval --tasks (7/7)

## Steps

- [x] Add `codex-installation-parity` golden task to `scripts/lib/eval-harness.mjs` (AC1) verified: sync --check --bundle-only . and eval --tasks (7/7)
- [x] Update `scripts/tests/commands.test.mjs` task counts and run `eval --tasks` + `sync.mjs --check --bundle-only .` (AC2, AC3) verified: sync --check --bundle-only . and eval --tasks (7/7)

## Risks

Sync checks could touch downstream repos if `--remote` is used; mitigate by using `--bundle-only .` and read-only checks.

## Out of scope

Modifying downstream repositories.

## Notes

Approved by user ("loop through the next milestone using Codex usage").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
