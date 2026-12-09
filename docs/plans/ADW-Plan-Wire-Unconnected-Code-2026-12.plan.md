---
title: Plan - Feature: Wire Unconnected Code
ticket: local://ADW:ADW-Plan-Wire-Unconnected-Code-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 2.1.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Wire-Unconnected-Code-2026-12
agent: Gemini
branch: feat/wire-unconnected-code
worktree: AI-Dev-Workflow
startedAt: 2026-12-09
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: bf967188-560c-4e09-80af-05a1a45ba550
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: a1fea3eddde62629cbe3f29694a9e4626bf56427225fe8085b63eecf915a7cd6
---
# Wire Unconnected Code

## Summary

Wire `runFleetRoadmapLoop` into `adw loop --fleet`, `startStatsDashboardServer` into `adw stats --ui`, and `resolveOffloadTier` into `adw route --task` so all three 2.0.0/2.1.0 library modules have real CLI callers.

## Context

- `runFleetRoadmapLoop`, `renderStatsDashboardHtml`, and `resolveOffloadTier` currently exist in `scripts/lib/` with unit tests but no CLI callers.

## Open questions

None

## Acceptance criteria

- [x] AC1: `adw loop --fleet` invokes `runFleetRoadmapLoop` across `getKnownRepoDirs()`. verified: 48/48 commands.test.mjs and bundle check pass
- [x] AC2: `adw stats --ui` (and `--ui --once`) renders/serves the telemetry dashboard via `startStatsDashboardServer` (`node:http`). verified: 48/48 commands.test.mjs and bundle check pass
- [x] AC3: `adw route --task <name>` invokes `resolveOffloadTier` and prints JSON or text. verified: 48/48 commands.test.mjs and bundle check pass
- [x] AC4: Unit tests in `scripts/tests/commands.test.mjs`, `README.md`, `node --test scripts/tests/*.test.mjs`, and `sync.mjs --check --bundle-only .` pass. verified: 48/48 commands.test.mjs and bundle check pass

## Steps

- [x] Step 1: Wire `loop --fleet` and `route --task` in `scripts/lib/commands/lifecycle.mjs` (satisfies AC1, AC3). verified: loop --fleet, stats --ui, route --task wired
- [x] Step 2: Wire `stats --ui` and `startStatsDashboardServer` in `scripts/lib/commands/stats.mjs` and `scripts/ticket.mjs` (satisfies AC2). verified: loop --fleet, stats --ui, route --task wired
- [x] Step 3: Document flags in `README.md`, add unit tests in `scripts/tests/commands.test.mjs`, and run full test suite + bundle check (satisfies AC4). verified: loop --fleet, stats --ui, route --task wired

## Risks

- None; additive CLI flags.

## Out of scope

- Splitting `lifecycle.mjs` (tracked in Phase 4).

## Progress log

- 2026-12-09 10:58 UTC, Codex (review: block): AC3 is wired for JSON and text output. Fleet execution and dashboard escaping need fixes, and AC4 needs full-suite evidence. (model: gpt-6.2-sol)
- 2026-12-09 11:01 UTC, Gemini (review: warn): 153/153 tests and bundle check pass; fixed HTML escaping, fleet runRoadmapLoop, and ROADMAP Phase 2 sync. [reviewer: bf967188-560c-4e09-80af-05a1a45ba550]
