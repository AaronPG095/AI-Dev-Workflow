---
title: Plan - Feature: Repo Health Audit and Era Stabilization Gate
ticket: local://ADW:ADW-Plan-Repo-Health-Audit-and-Era-Stabilization-Gate-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Repo-Health-Audit-and-Era-Stabilization-Gate-2026-12
agent: Gemini
branch: feat/repo-health-and-era-gate
worktree: AI-Dev-Workflow
startedAt: 2026-12-20
reviewedBy: Codex
reviewVerdict: warn
reviewSession: 01a29336-c02b-7350-972e-4013be33c6b2
reviewProvenance: codex-exec
reviewModel: gpt-6.3-astra
baseBranch: main
reviewFingerprint: 1936583d58fbf97e3d975f2b471c7420a8159329ad611ba561a92af0b68be765
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: d4a055cd42d197564bb42495abf92b8416f6e855
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/162
---
# Repo Health Audit and Era Stabilization Gate

## Summary

Add a standalone, read-only `repo-health` skill and `/adw-health` slash command for periodic bug, bottleneck, and existing-capability verification audits, wire it as a mandatory health-first stabilization gate in `era-architect` (`/adw-era`), and add a stabilize-first priority rule to `recursive-improve` (`/adw-improve`). This ensures existing capabilities are verified healthy before planning or expanding new surface area.

## Context

- `era-architect` (`.agents/skills/era-architect/SKILL.md`) currently moves straight from shallow orientation to external pattern research and 5–10+ phase expansion without verifying that existing capabilities work properly.
- `recursive-improve` (`.agents/skills/recursive-improve/SKILL.md`) ranks candidates by alignment with the active milestone, allowing feature work to outrank `P0`/`P1` bugs or bottlenecks.
- `/adw-audit` is already used for Codex config/token auditing, so the new codebase auditor uses `repo-health` / `/adw-health`.
- Distribution parity requires byte-identical copies in `.agents/skills/` and `.claude/skills/`, plus registration in `scripts/lib/command-registry.mjs`, `scripts/workflow-manifest.json`, `scripts/install-global.mjs`, `scripts/sync.mjs`, `README.md`, and tests (`scripts/tests/distribution-sync.test.mjs`, `scripts/tests/commands.test.mjs`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `repo-health` and `/adw-health` exist byte-identically in `.agents/skills/` and `.claude/skills/`, with strict no-new-surface-area rules, two-tier verification (empirical checks + 5-axis sweep), optional `--adversarial` pass, `RED`/`YELLOW`/`GREEN` verdict rubric, and optional `--save` to `docs/audits/health-<YYYY-MM-DD>.md`. verified: test: commands.test.mjs#82 and distribution-sync.test.mjs#98 pass (100/100)
- [x] AC2: `era-architect` (`/adw-era`) enforces a mandatory `repo-health` Step 1 gate (freshness: same `HEAD` or ≤7 days with no code changes), hard-stops external research on `RED`, locks Era 2+ expansion behind a `GREEN` re-audit gate on `YELLOW`, and proceeds to expansion only on `GREEN`. verified: test: commands.test.mjs#82 verifies repo-health, RED/YELLOW/GREEN, Hard-stop, Scope: full-repo, clean
- [x] AC3: `recursive-improve` (`/adw-improve`) prioritizes observed `P0`/`P1` health findings as Option A (and auto-selects them in `loop` mode) ahead of milestone feature slices. verified: test: commands.test.mjs#82 verifies Stabilize-First Priority Rule and repo-health in recursive-improve
- [x] AC4: `adw-health` is registered in `SLASH_COMMANDS` (`scripts/lib/command-registry.mjs`), `repo-health`/`adw-health` are registered in `scripts/workflow-manifest.json`, `scripts/install-global.mjs`, and `scripts/sync.mjs`, `README.md` is updated, and tests/lint/hygiene pass. verified: test: full suite 190/190 pass, commands+distribution 100/100 pass, lint 0 errors, hygiene clean

## Steps

- [x] Create mirrored `repo-health` skill and `/adw-health` slash skill, and register `adw-health` in `scripts/lib/command-registry.mjs` (AC1, AC4)
- [x] Update mirrored `era-architect` and `recursive-improve` skills with health-first gating and stabilize-first priority (AC2, AC3)
- [x] Wire `scripts/workflow-manifest.json`, `scripts/install-global.mjs`, `scripts/sync.mjs`, `README.md`, and tests (AC4)
- [x] Verify with `node --test scripts/tests/*.test.mjs`, `node scripts/ticket.mjs lint`, and `node scripts/ticket.mjs hygiene` (AC1, AC2, AC3, AC4)
- [x] Run `pack --test`, obtain independent review (`allowSelfReview: false`), and pass `node scripts/ticket.mjs check` (AC4)

## Risks

- Skill drift between `.agents/skills/` and `.claude/skills/` or missing registration in `workflow-manifest.json`, `install-global.mjs`, or `sync.mjs`: mitigated by `invariants-lint` and `scripts/tests/distribution-sync.test.mjs`.
- Overly vague `RED`/`YELLOW`/`GREEN` thresholds causing endless `YELLOW` loops or rubber-stamped `GREEN`: mitigated by crisp `P0`/`P1`/`P2` criteria documented in `repo-health`.

## Out of scope

- Adding a new `adw health` CLI subcommand to `scripts/ticket.mjs` (skill-only for v1).
- Rolling out changes to downstream fleet repos (ship in `AI-Dev-Workflow` first; `fleet-rollout` is separate).

## Notes

> User approval (2026-12-20): "All as per recommendation."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-20 11:16 UTC, Codex (review: warn): Implementation satisfies AC1-AC4 statically, with a non-blocking regression coverage gap in the health gate and stabilization priority tests. [reviewer: 01a2932a-3c0e-7f13-a030-551bdf4a55e6] (model: gpt-6.3-astra)
- 2026-12-20 11:20 UTC, Codex (review: warn): Implementation satisfies AC1–AC4 statically. Regression coverage for health-gate enforcement and stabilization priority remains incomplete. [reviewer: 01a2932d-e525-73d3-bf0f-815a377104d0] (model: gpt-6.3-astra)
- 2026-12-20 11:25 UTC, Codex (review: warn): The implementation satisfies all four acceptance criteria statically. Regression coverage for health-gate enforcement and stabilization priority remains incomplete. [reviewer: 01a29332-f62e-7eb3-a842-de08552e3034] (model: gpt-6.3-astra)
- 2026-12-20 11:30 UTC, Codex (review: warn): All four acceptance criteria are satisfied statically. Regression coverage for health-gate enforcement and stabilization priority remains incomplete. [reviewer: 01a29336-c02b-7350-972e-4013be33c6b2] (model: gpt-6.3-astra)
