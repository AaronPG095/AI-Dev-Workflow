---
title: Plan - Feature: Stabilization Slice 2 Test Parallelism and Plan Hygiene
ticket: local://ADW:ADW-Plan-Stabilization-Slice-2-Test-Parallelism-and-Plan-Hygiene-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Stabilization-Slice-2-Test-Parallelism-and-Plan-Hygiene-2026-12
agent: Gemini
---
# Stabilization Slice 2 Test Parallelism and Plan Hygiene

## Summary

Stabilization Slice 2 addresses the P1 test-suite bottleneck by splitting `scripts/tests/quality-gates.test.mjs` for better parallel `node --test` execution, resolves Codex's Slice 1 non-blocking warning in `scripts/install-global.mjs` (nonzero exit on incomplete installs), and archives shipped plans in `docs/plans/`.

## Context

- `scripts/tests/quality-gates.test.mjs` is 1,995 lines (28 tests) and takes ~158.5s–164.8s total wall-clock across the full suite.
- `scripts/install-global.mjs:226` increments `issues` on unmanaged directory conflicts during install, but only exited nonzero under `--check`.
- 41 shipped plans currently sit in `docs/plans/` and can be cleanly archived via `node scripts/ticket.mjs archive --all`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/tests/quality-gates.test.mjs` is split cleanly into `quality-gates.test.mjs` and `quality-gates-metrics.test.mjs` (registered in `scripts/workflow-manifest.json`), preserving all 198+ test cases with 0 deletions and measurable wall-clock speedup on `node --test scripts/tests/*.test.mjs`.
- [ ] AC2: `scripts/install-global.mjs` exits nonzero when `issues > 0` during non-uninstall runs (not only `--check`), verified by asserting `firstInstall.status !== 0` in `scripts/tests/commands.test.mjs`.
- [ ] AC3: Shipped plans in `docs/plans/` are archived via `node scripts/ticket.mjs archive --all`, and full test suite, `lint`, `hygiene`, and `roadmap lint --strict` pass.

## Steps

- [ ] Split `scripts/tests/quality-gates.test.mjs` into `quality-gates.test.mjs` and `quality-gates-metrics.test.mjs` and register in `scripts/workflow-manifest.json` (AC1)
- [ ] Make `scripts/install-global.mjs` exit nonzero on incomplete non-uninstall installs and assert `firstInstall.status !== 0` (AC2)
- [ ] Archive shipped plans in `docs/plans/` via `node scripts/ticket.mjs archive --all` (AC3)
- [ ] Verify with full test suite (recording before/after timing), `lint`, `hygiene`, `roadmap lint --strict`, and `roadmap sync --done` (AC1, AC2, AC3)
- [ ] Run independent `review --codex`, pass `check` and `ci-check`, open PR, pass CI, and merge (AC1, AC2, AC3)

## Risks

- Splitting `quality-gates.test.mjs` could miss a shared helper import or omit registering the new test file in `workflow-manifest.json`; mitigated by running the full test suite and `distribution-sync.test.mjs`.
- Archiving shipped plans could trigger a `roadmap lint --strict` warning if any link is broken; mitigated by running `roadmap lint --strict` immediately after archiving.

## Out of scope

- Pruning `~/.codex/worktrees/` (belongs to Codex's own managed worktree directories).
- Decomposing `scripts/ticket.mjs` monolith (keep for dedicated refactor milestone).
- Downstream fleet rollout (separate after `/adw-health` returns `GREEN`).

## Notes

> User approval (2026-12-20): "A" (Option A — Loop Slice 1 → Slice 2 → /adw-health re-audit, auto-merge after CI).

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
