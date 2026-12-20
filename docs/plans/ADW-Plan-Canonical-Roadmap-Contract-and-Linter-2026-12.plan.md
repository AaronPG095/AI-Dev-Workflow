---
title: Plan - feature: Canonical Roadmap Contract and Linter
ticket: local://ADW:ADW-Plan-Canonical-Roadmap-Contract-and-Linter-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: L
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Canonical-Roadmap-Contract-and-Linter-2026-12
agent: Gemini
branch: feat/canonical-roadmap-contract
worktree: canonical-roadmap-contract
startedAt: 2026-12-20
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a29310-8c08-7ab1-9a00-132ce4fde971
reviewProvenance: session-id
reviewModel: gpt-6.3-astra
baseBranch: main
reviewFingerprint: 89471d81505a9a880d495369b1998d774b974c357bb6df881e1d1d69bd1118fb
---
# Canonical Roadmap Contract and Linter

## Summary

Establish the canonical v2 `docs/ROADMAP.md` contract, add a zero-token `lintRoadmap()` validator and `adw roadmap lint [--strict] [--fleet] [--json]` CLI command, fix `compactRoadmap()` and `checkRoadmapPlanSynced()` so enforcement cannot silently drift or fail open, fix universal-mode repo root resolution in `ticket.mjs`, update roadmap skills and `docs/_ROADMAP.template.md`, and clean up `AI-Dev-Workflow`'s own `docs/ROADMAP.md` (deduplicating `5.3.0`).

## Context

- `docs/_ROADMAP.template.md` defines the canonical structure, but none of the 6 active roadmap repos adhere to it (`AI-Dev-Workflow`, `Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`, `FluentOverlay`, `FluentTimer`, `Open-Study-System`).
- `scripts/lib/roadmap-sync.mjs:4` hardcodes `docs/ROADMAP.md` (ignoring `config.versioning.roadmapPath`), and `checkRoadmapPlanSynced()` (`lines 167-180`) silently returns `{ ok: true }` when `docs/ROADMAP.md` is missing or lacks `## Active Milestone`.
- `compactRoadmap()` (`lines 201-250`) only matches `### X.Y.Z` blocks with `- **Status:** Shipped`, missing `## Recently shipped` bullets and `M<N>` / `v<X>` milestone headings.
- `scripts/lib/eval-harness.mjs:223-236` only checks substring `## Active Milestone` or `## Completed Milestones`.
- `scripts/ticket.mjs:106-129` falls back to `workflowRoot` unless `ADW_REPO_ROOT` or `ADW_GLOBAL=1` is set, causing universal-mode runs from sibling repos to read ADW's own roadmap.
- `.agents/skills/era-architect/SKILL.md` and `milestone-planner/SKILL.md` do not enforce `_ROADMAP.template.md` or `adw roadmap lint`.
- On `origin/main`, PR #159 is merged and PR #160 (`feat/m5-3-context-wiring`) is still open, so `5.3.0` stays `## Active Milestone` on `origin/main` with the duplicate `5.3.0` block under `## Next era` removed.

## Open questions

None

## Acceptance criteria

- [x] AC1: `docs/_ROADMAP.template.md` and `scripts/lib/commands/release.mjs` inline fallback define the canonical v2 schema (`## Current Status`, `## Active Milestone`, `## Upcoming Milestones`, `## Recently Shipped`, `## Backlog (Unassigned)`, optional `## Standing Principles`). verified(test): 44/44 targeted roadmap/lint/eval/sync tests pass, roadmap lint --strict passes (73 lines, 0 warnings), bundle sync clean
- [x] AC2: `scripts/lib/roadmap-sync.mjs` exports `lintRoadmap()` checking path (no competing root `ROADMAP.md`), required H2 order, single active milestone (or `- None currently active.`), unique milestone IDs, status enum (`Planned`, `In Progress`, `Shipped`, `Deferred`, `Baseline`), active plan links, line budget (`maxLines = 150`, warn by default / error under `strict`), and `versioning` config alignment when `versioning.enabled === true`; `compactRoadmap()` accepts `### X.Y.Z`, `### vX.Y`, and `### M<N>` shipped blocks; `checkRoadmapPlanSynced()` respects `config.versioning.roadmapPath` and fails closed on competing root `ROADMAP.md` or missing `## Active Milestone` under strict mode. verified(test): 44/44 targeted roadmap/lint/eval/sync tests pass, roadmap lint --strict passes (73 lines, 0 warnings), bundle sync clean
- [x] AC3: `adw roadmap lint [--strict] [--fleet] [--json]` works, `check` / `ci-check` run `lintRoadmap()` (warn by default, fail on hard errors / `roadmap.lint === "strict"`), `eval-harness.mjs` delegates `roadmap-structure-valid` to `lintRoadmap()`, and `scripts/ticket.mjs` resolves `process.cwd()`'s git root cleanly when run in another configured repo without `ADW_REPO_ROOT` (preserving existing test/vendored behavior). verified(test): 44/44 targeted roadmap/lint/eval/sync tests pass, roadmap lint --strict passes (73 lines, 0 warnings), bundle sync clean
- [x] AC4: `.agents/skills/era-architect/SKILL.md` and `milestone-planner/SKILL.md` (mirrored identically in `.claude/skills/`) mandate `_ROADMAP.template.md` and `adw roadmap lint`; `README.md` documents `roadmap lint`. verified(test): 44/44 targeted roadmap/lint/eval/sync tests pass, roadmap lint --strict passes (73 lines, 0 warnings), bundle sync clean
- [x] AC5: `AI-Dev-Workflow`'s `docs/ROADMAP.md` passes `adw roadmap lint --strict` with zero duplicate milestone IDs (`5.3.0` only in `## Active Milestone`), `scripts/ticket.config.json` sets `roadmap.lint: "strict"` and synced `versioning` values (`currentVersion: "5.2.0"`, `activeTrain: "5.3.0"`, `enabled: false`), and all unit tests (`node --test scripts/tests/*.test.mjs`) + `node scripts/sync.mjs --check --bundle-only .` pass. verified(test): 44/44 targeted roadmap/lint/eval/sync tests pass, roadmap lint --strict passes (73 lines, 0 warnings), bundle sync clean

## Steps

- [x] Update `docs/_ROADMAP.template.md`, `scripts/lib/commands/release.mjs`, and `scripts/lib/roadmap-sync.mjs` (`lintRoadmap`, `compactRoadmap`, config-aware `roadmapPath`, fail-closed checks) (AC1, AC2) verified(test): Verified: 44/44 targeted tests, roadmap lint --strict (73L, 0 warnings), bundle sync clean, independent gpt-6.3-astra re-review PASS (01a29310-8c08-7ab1-9a00-132ce4fde971)
- [x] Wire `adw roadmap lint` in `scripts/lib/commands/fleet-roadmap.mjs`, `lintRoadmap` in `scripts/lib/commands/review-ship.mjs` and `scripts/lib/eval-harness.mjs`, and fix cwd repo-root detection in `scripts/ticket.mjs` (AC3) verified(test): Verified: 44/44 targeted tests, roadmap lint --strict (73L, 0 warnings), bundle sync clean, independent gpt-6.3-astra re-review PASS (01a29310-8c08-7ab1-9a00-132ce4fde971)
- [x] Update `.agents/skills/` + `.claude/skills/` (`era-architect`, `milestone-planner`) and `README.md` (AC4) verified(test): Verified: 44/44 targeted tests, roadmap lint --strict (73L, 0 warnings), bundle sync clean, independent gpt-6.3-astra re-review PASS (01a29310-8c08-7ab1-9a00-132ce4fde971)
- [x] Migrate `docs/ROADMAP.md` to canonical v2, update `scripts/ticket.config.json`, add comprehensive unit tests in `scripts/tests/commands.test.mjs`, and verify `node --test scripts/tests/*.test.mjs`, `sync.mjs --check --bundle-only .`, and `roadmap lint --strict` (AC5) verified(test): Verified: 44/44 targeted tests, roadmap lint --strict (73L, 0 warnings), bundle sync clean, independent gpt-6.3-astra re-review PASS (01a29310-8c08-7ab1-9a00-132ce4fde971)
- [x] Run independent review via Codex (`gpt-6.3-astra`, read-only), record review, run `ticket.mjs check`, and open PR 1 (AC1, AC2, AC3, AC4, AC5) verified(test): Verified: 44/44 targeted tests, roadmap lint --strict (73L, 0 warnings), bundle sync clean, independent gpt-6.3-astra re-review PASS (01a29310-8c08-7ab1-9a00-132ce4fde971)

## Risks

- Enabling strict heading lint immediately on `reusable-plan-check.yml@main` would break unrelated in-flight PRs in consumer repos before PRs 2–6 land. Mitigated by defaulting legacy heading drift to `warn` unless `roadmap.lint === "strict"` is configured, while failing closed on duplicate IDs / competing root `ROADMAP.md` / explicit `strict`.
- Changing `resolveRepoRoot()` in `scripts/ticket.mjs` could break tests that run `ticket.mjs` from a temp directory. Mitigated by only auto-switching to `cwd`'s git root when `cwd` is a different git repo that actually contains `scripts/ticket.config.json` AND is not inside `workflowRoot` (or a subdirectory of `workflowRoot`).
- `compactRoadmap()` could lose history if it misparses `###` headings. Mitigated by keeping archive-first writes, `^#{1,3}\s` block boundaries, and existing preservation tests.

## Out of scope

- Migrating consumer repos (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`, `FluentOverlay`, `FluentTimer`, `Open-Study-System`) — covered in PRs 2–6.
- Closing out `5.3.0` (depends on open PR #160).

## Notes

Aaron approved the full 6-PR plan and all 5 recommended defaults in chat: "Go."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-20 10:48 UTC, Codex (review: pass): Independent re-review PASS: all 6 prior BLOCK findings fixed (review-ship config/strict, roadmap-sync strict & descending compactRoadmap, eval-harness config, BEL chars removed, README roadmap.lint documented). [reviewer: 01a29310-8c08-7ab1-9a00-132ce4fde971] (model: gpt-6.3-astra)
- 2026-12-20 10:48 UTC, Codex (review: pass): Independent re-review PASS: all 6 prior BLOCK findings fixed (review-ship config/strict, roadmap-sync strict & descending compactRoadmap, eval-harness config, BEL chars removed, README roadmap.lint documented). [reviewer: 01a29310-8c08-7ab1-9a00-132ce4fde971] (model: gpt-6.3-astra)
