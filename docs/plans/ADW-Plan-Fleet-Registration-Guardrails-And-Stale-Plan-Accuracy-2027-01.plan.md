---
title: Plan - Feature: Fleet Registration Guardrails And Stale Plan Accuracy
ticket: local://ADW:ADW-Plan-Fleet-Registration-Guardrails-And-Stale-Plan-Accuracy-2027-01
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Fleet-Registration-Guardrails-And-Stale-Plan-Accuracy-2027-01
agent: Gemini
branch: feat/fleet-registration-and-stale-stats
worktree: AI-Dev-Workflow
startedAt: 2027-01-02
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 4ad6a085-47e8-4605-9a12-899c56c86b93
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: ca70a00930132b8c3ee9b7fafb1c140b9810218f5892d051595251e735745f6e
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/212
---
# Fleet Registration Guardrails And Stale Plan Accuracy

## Summary

Close the three drift/hygiene findings surfaced by the first live `/adw-system-radar` run: auto-register newly initialized sibling repos in `ticket.config.local.json`, warn in `doctor --fleet` about unregistered sibling ADW repos, fix the `staleInProgressPlans` false positive caused by counting archived `in-progress` plans (`50 → 0`), and switch `system-radar` to default `known-plus-siblings` discovery.

## Context

- `scripts/lib/commands/init.mjs:1-103`: initializes a repo's config, roadmap, and pre-push hook, but does not append new sibling repos to `workflowRoot/scripts/ticket.config.local.json` `knownRepos`.
- `scripts/lib/commands/workspace-eval.mjs:46-210`: `doctor --fleet` only inspects `getKnownRepoDirs()`, missing unregistered sibling repos that already have ADW config (`Open-Study-System` was missed until added manually).
- `scripts/lib/repo-stats.mjs:23-47,160-170` + `scripts/lib/commands/stats.mjs:71`: `staleInProgressPlans` reads `s.byStatus?.['in-progress']`, which counts all **50 archived** `in-progress` plans under `docs/plans/archive/` even though active `docs/plans/` has **0** `in-progress` plans.
- `.agents/skills/system-radar/REFERENCE.md:17`: currently runs `fleet-snapshot.mjs --known-only`, which suppresses auto-discovery of unregistered siblings.

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/commands/init.mjs` idempotently appends newly initialized sibling repos (`dirname(root) === dirname(workflowRoot)`, excluding self) to `workflowRoot/scripts/ticket.config.local.json` `knownRepos` when that local config exists, and never modifies it for non-sibling directories. verified: init.mjs auto-registers sibling repos into ticket.config.local.json and skips non-siblings; covered by AC1/AC2/AC3 test in commands.test.mjs
- [x] AC2: `node scripts/ticket.mjs doctor --fleet` scans `dirname(workflowRoot)` for sibling git repos not in `knownRepos` that have `scripts/ticket.config.json` or an `AGENTS.md` containing `## Development process`, and prints an `Unregistered ADW repo(s): ...` warning naming them. verified: workspace-eval.mjs doctor --fleet warns on unregistered sibling ADW repos; covered by AC1/AC2/AC3 test in commands.test.mjs
- [x] AC3: `collectRepoStats()` returns `activeInProgressPlans` counting only non-archived `in-progress` plans (`!/(?:^|\/)archive\//i.test(relNormalized)`), and `computeWasteTelemetry()` uses `s.activeInProgressPlans ?? (s.byStatus?.['in-progress'] || 0)` so archived plans no longer inflate `staleInProgressPlans`. verified: repo-stats.mjs + stats.mjs exclude archived in-progress plans; live ticket.mjs stats dropped staleInProgress 50 -> 1 (this active plan)
- [x] AC4: `.agents/skills/system-radar/REFERENCE.md` (and `.claude/skills/system-radar/REFERENCE.md` byte-identical mirror) uses `node scripts/fleet-snapshot.mjs` (default `known-plus-siblings` mode), unit tests cover AC1–AC3, and full suite (`node --test scripts/tests/*.test.mjs`), `sync.mjs . --check --bundle-only`, and `eval --strict` pass. verified: system-radar/REFERENCE.md mirrored byte-for-byte without --known-only; commands.test.mjs 34/34, adw-mcp 1/1, codex-routing passed, bundle up to date, eval 26/26, roadmap lint 0 warnings

## Steps

- [x] Implement sibling auto-registration in `scripts/lib/commands/init.mjs`. (AC1) verified: All implementation steps and verification passed
- [x] Add unregistered sibling ADW repo warning in `scripts/lib/commands/workspace-eval.mjs` (`doctor --fleet`). (AC2) verified: All implementation steps and verification passed
- [x] Exclude archived `in-progress` plans from `activeInProgressPlans` / `staleInProgressPlans` in `scripts/lib/repo-stats.mjs` and `scripts/lib/commands/stats.mjs`. (AC3) verified: All implementation steps and verification passed
- [x] Update and mirror `system-radar/REFERENCE.md` to use `fleet-snapshot.mjs` without `--known-only`. (AC4) verified: All implementation steps and verification passed
- [x] Add unit tests and run full verification (`tests`, `bundle-only`, `eval --strict`, `stats`). (AC4) verified: All implementation steps and verification passed

## Risks

- **Test isolation risk in `init.mjs`:** An `init` test running in `os.tmpdir()` could accidentally modify the real `ticket.config.local.json`. Mitigated by gating auto-registration strictly on `dirname(root)` matching `dirname(workflowRoot)` (case-insensitive on Windows).
- **Backward compatibility for `computeWasteTelemetry` callers:** Mitigated by keeping the `?? (s.byStatus?.['in-progress'] || 0)` fallback when `activeInProgressPlans` is absent (preserves existing unit test at `scripts/tests/commands.test.mjs:635`).

## Out of scope

No fabrication of live Antigravity account telemetry (Option 2 remains `HOLD FLEET ROLLOUT` pending 3–5 real matched Variant B vs. C runs), no downstream repo writes, no new npm dependencies.

## Notes

> User approval (2027-01-02): "1 & 2 / Do all remaining work for this run ADW loop." (Executed in Antigravity native mode; Option 2 remains honestly `HOLD FLEET ROLLOUT` until real matched Antigravity telemetry is collected.)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2027-01-02 10:05 UTC, Gemini (review: pass): All four acceptance criteria are cleanly implemented, minimal, mirrored byte-for-byte, and covered by passing tests (only minor nit: case-sensitive known.includes(repoName) dedup in init.mjs). [reviewer: 4ad6a085-47e8-4605-9a12-899c56c86b93]
