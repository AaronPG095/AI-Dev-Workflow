---
title: Plan - Feature: Stabilization Slice 3 Fix Ticket Done Trigger and Roadmap Archive Links
ticket: local://ADW:ADW-Plan-Stabilization-Slice-3-Fix-Ticket-Done-Trigger-and-Roadmap-Archive-Links-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Stabilization-Slice-3-Fix-Ticket-Done-Trigger-and-Roadmap-Archive-Links-2026-12
agent: Gemini
---
# Stabilization Slice 3 Fix Ticket Done Trigger and Roadmap Archive Links

## Summary

Switch `.github/workflows/ticket-done.yml` from `pull_request_target` (which fails with `startup_failure` in `0s`) back to `pull_request` (`types: [closed]`), archive Slice 2's shipped plan, and update the archived plan paths in `docs/ROADMAP.md` so all links resolve cleanly and `/adw-health` reaches `GREEN`.

## Context

- `workflow_dispatch` on `.github/workflows/ticket-done.yml` (run `50629980628`) succeeded in `8s`, proving the job body and `github.event.inputs.pr` work.
- `pull_request_target` on PR #164's merge (run `50629876259`) still returned `startup_failure (0s)`.
- `docs/ROADMAP.md` retains checked-off links pointing to `docs/plans/ADW-Plan-...` after Slice 2 archived 41 plans to `docs/plans/archive/2026-12/`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `.github/workflows/ticket-done.yml` uses `pull_request:` (`branches: [main, develop]`, `types: [closed]`) alongside `workflow_dispatch:` (no `pull_request_target:` and no bare `inputs.`), verified by regression test in `scripts/tests/commands.test.mjs`.
- [ ] AC2: Shipped Slice 2 plan is archived and all archived plan links in `docs/ROADMAP.md` point to `docs/plans/archive/2026-12/...` with `node scripts/ticket.mjs roadmap lint --strict` passing with 0 warnings.
- [ ] AC3: Full test suite (198/198), `lint`, `hygiene`, `review --codex`, `check`, `ci-check`, PR CI, and live `Close ticket on merge` on PR merge all succeed.

## Steps

- [ ] Switch `.github/workflows/ticket-done.yml` trigger from `pull_request_target:` to `pull_request:` and update regression test in `scripts/tests/commands.test.mjs` (AC1)
- [ ] Archive shipped Slice 2 plan and update archived plan links in `docs/ROADMAP.md` (AC2)
- [ ] Verify with targeted tests, full test suite, `lint`, `hygiene`, `roadmap lint --strict`, and `roadmap sync --done` (AC1, AC2, AC3)
- [ ] Run independent `review --codex`, pass `check` and `ci-check`, open PR, pass CI, merge, and verify live `Close ticket on merge` succeeds (AC3)

## Risks

- `pull_request` on `types: [closed]` does not have access to repository secrets on fork PRs; acceptable here because `AI-Dev-Workflow` is a single-author repo and `local` tracker mode derives completion from the protected branch.
- `ticket-done.yml` runs from the base branch on PR merge only after this PR lands; verify via `workflow_dispatch` or the next merge if needed.

## Out of scope

- Downstream fleet rollout (separate step after `main` reaches `GREEN`).
- Decomposing `scripts/ticket.mjs` monolith.

## Notes

> User approval (2026-12-20): "Yes, finish any remaining work."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
