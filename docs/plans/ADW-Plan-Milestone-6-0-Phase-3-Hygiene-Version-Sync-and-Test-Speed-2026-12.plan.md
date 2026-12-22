---
title: Plan - Feature: Milestone 6.0 Phase 3 Hygiene Version Sync and Test Speed
ticket: local://ADW:ADW-Plan-Milestone-6-0-Phase-3-Hygiene-Version-Sync-and-Test-Speed-2026-12
status: planned
priority: medium
state: flow
due: 
appetite: S
version: 6.0.0
impact: patch
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-6-0-Phase-3-Hygiene-Version-Sync-and-Test-Speed-2026-12
agent: Codex
---
# Milestone 6.0 Phase 3 Hygiene Version Sync and Test Speed

## Summary

Archive the merged PR #174 plan (`ADW-Plan-Antigravity-Skill-Copy-2026-12.plan.md`), update its `docs/ROADMAP.md` reference, sync version metadata in `scripts/ticket.config.json` (`5.8.0` / `6.0.0`) and `CHANGELOG.md` (`5.0.0`–`5.8.0` entries), and assess the two slowest tests (`ci-check` and `pr`).

## Context

- PR #174 (`ADW-Plan-Antigravity-Skill-Copy-2026-12.plan.md`) merged on `2026-12-22T11:46:58Z` but remained under `docs/plans/`, misleading `adw takeover`.
- `scripts/ticket.config.json:71-72` is stuck at `currentVersion: "5.2.0"` and `activeTrain: "5.3.0"`.
- `CHANGELOG.md` stops at `1.4.0`.
- `quality-gates.test.mjs` (`ci-check`, ~45.5s) and `ticket-lifecycle.test.mjs` (`pr`, ~28.3s) are the two slowest tests.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `docs/plans/ADW-Plan-Antigravity-Skill-Copy-2026-12.plan.md` is moved to `docs/plans/archive/2026-12/` and `docs/ROADMAP.md` points to the archived path.
- [ ] AC2: `scripts/ticket.config.json` reports `currentVersion: "5.8.0"` and `activeTrain: "6.0.0"`, and `CHANGELOG.md` records `5.1.0`–`5.8.0`.
- [ ] AC3: Full test suite (`node --test scripts/tests/*.test.mjs`), `doctor`, `hygiene`, `eval --strict`, and `roadmap lint --strict` pass; slow `ci-check`/`pr` test findings are documented (optimized only if safe without dropping assertions).

## Steps

- [ ] Archive merged PR #174 plan and update `docs/ROADMAP.md` link (AC1)
- [ ] Sync `scripts/ticket.config.json` version metadata and add `5.1.0`–`5.8.0` entries to `CHANGELOG.md` (AC2)
- [ ] Inspect slow `ci-check`/`pr` tests and run full verification suite (AC3)

## Risks

- Changing `currentVersion` in `scripts/ticket.config.json` could affect a test asserting literal `"5.2.0"`; mitigated by running the full test suite.
- Moving the merged plan could leave a stale path in `docs/ROADMAP.md`; mitigated by updating the reference and running `roadmap lint --strict`.

## Out of scope

- Closing Aaron's 4 stale open PRs (`#85`, `#109`, `#157`, `#160`) or pruning external Codex worktrees (requires explicit approval).
- Starting Era 2 (`6.1.0`).

## Notes

- Approval: Aaron replied `"Seed all into roadmap. /adw-loop with codex"`.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
