---
title: Plan - Feature: Watchlist Guardrails And Defect Noise Filter
ticket: local://ADW:ADW-Plan-Watchlist-Guardrails-And-Defect-Noise-Filter-2027-01
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Watchlist-Guardrails-And-Defect-Noise-Filter-2027-01
agent: Gemini
branch: feat/watchlist-guardrails-and-defect-filter
worktree: AI-Dev-Workflow
startedAt: 2027-01-02
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: ef5a77a3-70b2-46a6-9c04-223595fa12c8
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 62eebec712a8ebbb2503993041adf35e00ea9c62ac2541f2bfdbe8803667b824
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/213
---
# Watchlist Guardrails And Defect Noise Filter

## Summary

Close out all 5 System Radar Watchlist items with one focused PR in `AI-Dev-Workflow`: fix downstream escaped-defect false positives from vendored ADW files (`FluentOverlay` `14 → 0`), add an automated global `AGENTS.md` bloat guardrail (`>60 lines / 6 KB`) to `codex-audit`, and surface top `reviewBlockReasons` in `repo-stats` / `stats` as trace-derived regression-eval seeds. Watchlist #2 (`MCP 2026-07-28` / `codex-cli 0.177.3` / `MCP-Audit v1.0.0 GA`) and #4 (`Local-LLM-Router-Proxy` already frozen at `v1.0.0` with `99.5%` zero-cost) are verified read-only and recorded with no unnecessary churn.

## Context

- Watchlist #1 (`AGENTS.md` verbosity): all 14/14 `knownRepos` are already lean (`19–44` lines, `1.8–4.7 KB`); `scripts/lib/commands/codex-audit.mjs:235-239` tracks `agentsMdBytes` without a line count or bloat warning.
- Watchlist #2 (`MCP 2026-07-28` cache hints): `codex-cli 0.177.3`, `Node v22.23.1`, `MCP-Audit` at `v1.0.0 GA` (`f2bc8ee`) — no churn warranted yet.
- Watchlist #3 (trace-derived eval seeds): `scripts/lib/repo-stats.mjs:180-200` already parses `(review: block` entries from plan `Progress log` sections, but discards their reasons.
- Watchlist #4 (`Local-LLM-Router-Proxy`): already frozen in maintenance mode at `v1.0.0` (`a7d4f4a`) with `99.5%` zero-cost utilization and `0` paid fallbacks — keep frozen.
- Watchlist #5 (`FluentOverlay` `14` escaped defects & `MCP-Audit` `49.4%` block rate): `MCP-Audit` has **`0` escaped defects** (reviews are catching bugs pre-merge); **all 14** `FluentOverlay` escaped defects are false positives caused by vendored ADW workflow/config files (`plan-check.yml`, `adw-workflow.mdc`, `scripts/ticket.mjs`, etc.) overlapping with `FO-Plan-MCP-Proposal-Review-UI-2026-11.plan.md` in `scripts/lib/stats-lessons.mjs:70-89`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `isNoiseFileForDefects()` in `scripts/lib/stats-lessons.mjs` treats ADW workflow/config metadata (`.cursor/rules/adw-workflow.mdc`, `.github/workflows/plan-check.yml`, `.github/workflows/ticket-done.yml`, `scripts/ticket.config.json`, `scripts/workflow-manifest.json`) as noise everywhere, and treats vendored ADW runtime scripts (`scripts/adw.mjs`, `scripts/ticket.mjs`, `scripts/sync.mjs`, `scripts/hooks/adw-hook.mjs`, and vendored `scripts/lib/{invariants-lint,markdown-plan,stats-lessons,symbols-map}.mjs`) as noise when `cfg.prefix && cfg.prefix !== 'ADW'` (preserving `ADW` self-defect detection). verified: stats-lessons.mjs excludes ADW metadata everywhere and vendored ADW runtime scripts when prefix !== ADW; FluentOverlay escapedDefects dropped 14 -> 0 while ADW kept 4
- [x] AC2: `scripts/lib/commands/codex-audit.mjs` records `agentsMdLines` alongside `agentsMdBytes` and emits `'Turn-1 bloat: global AGENTS.md exceeds 60 lines / 6 KB.'` when `agentsMdLines > 60 || agentsMdBytes > 6144`. verified: codex-audit.mjs records agentsMdLines and warns above 60 lines / 6 KB; commands-codex-routing.test.mjs updated and passing
- [x] AC3: `collectRepoStats()` in `scripts/lib/repo-stats.mjs` returns `reviewBlockReasons` (top 5 `{ reason, count }` sorted descending, stripping trailing `[reviewer: ...]` and `(model: ...)` metadata, truncated to 120 chars), and `printRepoStatsReport()` in `scripts/lib/commands/stats.mjs` prints top 3 as `Top blocks:      <count>x <reason> | ...` when non-empty. verified: repo-stats.mjs returns top 5 reviewBlockReasons stripped of reviewer/model tags and stats.mjs prints Top blocks: line
- [x] AC4: Unit tests in `scripts/tests/commands.test.mjs` cover AC1–AC3; `commands.test.mjs`, `commands-codex-routing.test.mjs`, `quality-gates-metrics.test.mjs`, `sync.mjs . --check --bundle-only`, and `eval --strict` pass; live `FluentOverlay` `stats` drops escaped defects from `14` → `0` while `AI-Dev-Workflow` preserves its real `4` escaped defects and prints `Top blocks:`. verified: 83/83 targeted tests passed, bundle up to date, eval --strict 26/26, roadmap lint 0 warnings, live ADW and FluentOverlay stats verified

## Steps

- [x] Update `isNoiseFileForDefects()` in `scripts/lib/stats-lessons.mjs`. (AC1) verified: All implementation steps and verification checks passed
- [x] Add `agentsMdLines` and bloat warning in `scripts/lib/commands/codex-audit.mjs`. (AC2) verified: All implementation steps and verification checks passed
- [x] Parse and surface `reviewBlockReasons` in `scripts/lib/repo-stats.mjs` and `scripts/lib/commands/stats.mjs`. (AC3) verified: All implementation steps and verification checks passed
- [x] Add unit tests in `scripts/tests/commands.test.mjs` and run full verification + live `FluentOverlay` / `ADW` stats checks. (AC4) verified: All implementation steps and verification checks passed

## Risks

- **Masking real ADW defects:** Mitigated by gating vendored ADW script exclusion strictly on `cfg?.prefix && cfg.prefix !== 'ADW'` and asserting `AI-Dev-Workflow` keeps its `4` real escaped defects.
- **Noisy block reasons:** Mitigated by stripping `[reviewer: ...]` / `(model: ...)` tags, normalizing whitespace, truncating to 120 chars, and capping display at top 3.

## Out of scope

No writes to downstream repos (`FluentOverlay`, `MCP-Audit`, `Local-LLM-Router-Proxy`), no new npm dependencies, no new runtime daemon or analytics DB.

## Notes

> User approval (2027-01-02): "Okay, then let's go through the deferred pool. Please ADW loop through all five suggestions." (Executed in Antigravity native mode.)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2027-01-02 10:46 UTC, Gemini (review: pass): All AC1-AC4 requirements match the plan cleanly with 83/83 targeted tests passing and only a minor non-blocking trailing-newline line-count note in codex-audit.mjs. [reviewer: ef5a77a3-70b2-46a6-9c04-223595fa12c8]
