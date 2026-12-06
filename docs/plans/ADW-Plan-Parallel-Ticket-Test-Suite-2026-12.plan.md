---
title: Plan - Refactor: Parallel Ticket Test Suite
ticket: local://ADW:ADW-Plan-Parallel-Ticket-Test-Suite-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Parallel-Ticket-Test-Suite-2026-12
agent: Codex
---
# Parallel Ticket Test Suite

## Summary

Split the monolithic 260 KB `scripts/ticket.test.mjs` (115 tests, ~279s sequential) into parallelizable test files under `scripts/tests/*.test.mjs` with shared helpers in `scripts/tests/helpers.mjs`, and update CI, `package.json`, `scripts/ticket.config.json`, `scripts/workflow-manifest.json`, and `README.md` so `node --test scripts/tests/*.test.mjs` runs across Node worker processes.

## Context

`scripts/ticket.test.mjs` spawns `node` / `git` subprocesses synchronously (`spawnSync`), blocking a single test worker for ~279s locally. Splitting into 5-6 `.test.mjs` files lets `node --test` parallelize across CPU cores.

## Open questions

None

## Acceptance criteria

- [ ] AC1: Shared test helpers live in `scripts/tests/helpers.mjs` and all 115 existing tests are split across `scripts/tests/*.test.mjs` with zero dropped or skipped assertions.
- [ ] AC2: `node --test scripts/tests/*.test.mjs` passes 100% (115/115) in significantly less wall-clock time than 279s.
- [ ] AC3: `.github/workflows/ci.yml`, `package.json`, `scripts/ticket.config.json`, `scripts/workflow-manifest.json`, and `README.md` are updated and `node scripts/sync.mjs --check --bundle-only .` exits 0.

## Steps

- [ ] Delegate splitting `scripts/ticket.test.mjs` into `scripts/tests/*.test.mjs` + config/CI/manifest updates to `codex exec --sandbox workspace-write -` (AC1, AC3)
- [ ] Verify `node --test scripts/tests/*.test.mjs` (115/115 pass + timing) and `node scripts/sync.mjs --check --bundle-only .` (AC2, AC3)
- [ ] Run independent read-only Codex review, stamp `review`, and `check` (AC1, AC2, AC3)

## Risks

`scripts/workflow-manifest.json` or `sync.mjs` expecting `scripts/ticket.test.mjs`. Mitigated by updating `scripts/workflow-manifest.json` (or keeping a thin `scripts/ticket.test.mjs` shim if needed) and verifying `node scripts/sync.mjs --check --bundle-only .`.

## Out of scope

Changing `scripts/ticket.mjs` production behavior.

## Notes

Aaron's approval: "Do all. Feel free to use Codex usage."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
