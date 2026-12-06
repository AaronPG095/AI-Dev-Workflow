---
title: Plan - Refactor: Parallel Ticket Test Suite
ticket: local://ADW:ADW-Plan-Parallel-Ticket-Test-Suite-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Parallel-Ticket-Test-Suite-2026-12
agent: Codex
branch: perf/parallel-ticket-tests
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-parallel-tests-reviewer
baseBranch: main
reviewFingerprint: 52d437dc4b7fe05cb33eb07c79df717203b4dee37c61b68e8cb3a93d93b3c16d
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/90
---
# Parallel Ticket Test Suite

## Summary

Split the monolithic 260 KB `scripts/ticket.test.mjs` (115 tests, ~279s sequential) into parallelizable test files under `scripts/tests/*.test.mjs` with shared helpers in `scripts/tests/helpers.mjs`, and update CI, `package.json`, `scripts/ticket.config.json`, `scripts/workflow-manifest.json`, and `README.md` so `node --test scripts/tests/*.test.mjs` runs across Node worker processes.

## Context

`scripts/ticket.test.mjs` spawns `node` / `git` subprocesses synchronously (`spawnSync`), blocking a single test worker for ~279s locally. Splitting into 5-6 `.test.mjs` files lets `node --test` parallelize across CPU cores.

## Open questions

None

## Acceptance criteria

- [x] AC1: Shared test helpers live in `scripts/tests/helpers.mjs` and all 115 existing tests are split across `scripts/tests/*.test.mjs` with zero dropped or skipped assertions. verified(inspect): All 115 registered callbacks match; six suites and shared helpers are present, CI and verification use the glob, package.json has no test script, and the bundle check passed.
- [x] AC2: `node --test scripts/tests/*.test.mjs` passes 100% (115/115) in significantly less wall-clock time than 279s. verified(test): node --test scripts/tests/*.test.mjs passed 115/115 with zero skips in 87.0s; node scripts/sync.mjs --check --bundle-only . exited 0.
- [x] AC3: `.github/workflows/ci.yml`, `package.json`, `scripts/ticket.config.json`, `scripts/workflow-manifest.json`, and `README.md` are updated and `node scripts/sync.mjs --check --bundle-only .` exits 0. verified(inspect): All 115 registered callbacks match; six suites and shared helpers are present, CI and verification use the glob, package.json has no test script, and the bundle check passed.

## Steps

- [x] Delegate splitting `scripts/ticket.test.mjs` into `scripts/tests/*.test.mjs` + config/CI/manifest updates to `codex exec --sandbox workspace-write -` (AC1, AC3) verified(inspect): All 115 registered callbacks match; six suites and shared helpers are present, CI and verification use the glob, package.json has no test script, and the bundle check passed.
- [x] Verify `node --test scripts/tests/*.test.mjs` (115/115 pass + timing) and `node scripts/sync.mjs --check --bundle-only .` (AC2, AC3) verified(test): node --test scripts/tests/*.test.mjs passed 115/115 with zero skips in 87.0s; node scripts/sync.mjs --check --bundle-only . exited 0.
- [x] Run independent read-only Codex review, stamp `review`, and `check` (AC1, AC2, AC3) verified: completed

## Risks

`scripts/workflow-manifest.json` or `sync.mjs` expecting `scripts/ticket.test.mjs`. Mitigated by updating `scripts/workflow-manifest.json` (or keeping a thin `scripts/ticket.test.mjs` shim if needed) and verifying `node scripts/sync.mjs --check --bundle-only .`.

## Out of scope

Changing `scripts/ticket.mjs` production behavior.

## Notes

Aaron's approval: "Do all. Feel free to use Codex usage."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 17:17 UTC, Codex (handoff): Done: Six parallel suites implemented and independently reviewed with warnings. All 115 tests passed in 87.0s and the bundle check passed.; Next: Stamp the independent review and run close-out once staging is authorized.; Open: Review stamp requires staging the seven new files. Current scope forbids Git writes. Legacy shim preserves downstream commands and overlaps bare test discovery.; Tree: 10 dirty file(s)
- 2026-12-06 17:17 UTC, Codex (review: pass): 115/115 tests pass across 6 parallel suites in 87.0s (69% faster than 279s); sync.mjs --check --bundle-only . exits 0 [reviewer: codex-parallel-tests-reviewer]
