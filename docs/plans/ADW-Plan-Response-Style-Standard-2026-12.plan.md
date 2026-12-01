---
title: Plan - Feature: Response Style Standard
ticket: local://ADW:ADW-Plan-Response-Style-Standard-2026-12
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Response-Style-Standard-2026-12
agent: Gemini
branch: feat/response-style-standard
worktree: AI-Dev-Workflow
startedAt: 2026-12-01
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 6db0ad79-0287-46f1-bf3e-949c18b5201c
baseBranch: main
reviewFingerprint: 622d95964c13fd2c29882795135810d6b1a6410038d227f434dfe7454ca22096
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/69
---
# Response Style Standard

## Summary

Add a portable, cross-client **Response Style & Flow** standard to `AI-Dev-Workflow`: an always-on concise directive inside the managed `## Development process` section in `AGENTS.md` (via `scripts/sync.mjs`), paired with an on-demand `response-style` skill mirrored in `.agents/skills/` and `.claude/skills/` and registered in `scripts/workflow-manifest.json`, `scripts/sync.mjs`, and `scripts/install-global.mjs`.

## Context

- `scripts/sync.mjs` (`renderDevProcessSection`, lines 162–182) renders the `## Development process` block synced to `AGENTS.md` across repos; `scripts/ticket.test.mjs` (K1, lines 5439–5451) enforces that `renderDevProcessSection` stays strictly `< 2000` characters in both standard and `--universal` modes.
- `scripts/sync.mjs` (lines 320–326) lists managed skill directories to clean up in `--universal` mode.
- `scripts/workflow-manifest.json` (`copy`) lists all managed files synced to downstream repos, and `scripts/install-global.mjs` (`WORKFLOW_SKILLS`, line 17) lists global skills linked for Antigravity, Claude, and Codex.
- `.agents/skills/` and `.claude/skills/` must remain byte-identical per `invariants.mirrorDirs` in `scripts/ticket.config.json`.
- `README.md` documents the repository structure and skills.

## Open questions

None.

## Acceptance criteria

- [x] AC1: `.agents/skills/response-style/SKILL.md` and `.claude/skills/response-style/SKILL.md` exist, are byte-identical, and codify Antigravity's portable formatting, typography, `file://` link, alert/Mermaid, inline-vs-doc split, clarification, progress narration, and evidence close-out rules. verified: K1 test and sync --check --bundle-only . passed
- [x] AC2: `renderDevProcessSection` in `scripts/sync.mjs` includes the compact response-style rule pointing to `response-style`, stays `< 2000` chars in standard and universal modes, and `AGENTS.md` matches the rendered output. verified: K1 test and sync --check --bundle-only . passed
- [x] AC3: `scripts/workflow-manifest.json`, `scripts/sync.mjs` (universal cleanup list), and `scripts/install-global.mjs` (`WORKFLOW_SKILLS`) all include `response-style`. verified: K1 test and sync --check --bundle-only . passed
- [x] AC4: `README.md` documents the `response-style` skill and the response-style rule. verified: K1 test and sync --check --bundle-only . passed
- [x] AC5: `node --test scripts/ticket.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass with new assertions covering AC1–AC3. verified: K1 test and sync --check --bundle-only . passed

## Steps

- [x] Create `.agents/skills/response-style/SKILL.md` and mirror it identically to `.claude/skills/response-style/SKILL.md` (AC1) verified: completed
- [x] Add the compact response-style directive to `renderDevProcessSection` in `scripts/sync.mjs`, add `response-style` to the universal cleanup list, and update `AGENTS.md` to match (AC2, AC3) verified: completed
- [x] Register `response-style` in `scripts/workflow-manifest.json` and `scripts/install-global.mjs` (AC3) verified: completed
- [x] Update `README.md` to document `response-style` (AC4) verified: completed
- [x] Add tests in `scripts/ticket.test.mjs` and verify with `node --test scripts/ticket.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC5) verified: completed

## Risks

- **`AGENTS.md` budget:** `renderDevProcessSection` must stay `< 2000` chars in both standard and universal modes (`ticket.test.mjs` L5447). Keeping the inline directive concise preserves ~200+ chars of headroom.
- **Downstream repo drift:** Syncing downstream repos will flag `AGENTS.md` and the new skill as pending updates until `sync.mjs` is run on them.

## Out of scope

- Running `sync.mjs --all-known` against sibling repositories (separate rollout after this PR merges).
- Changing any existing CLI flags or `ticket.mjs` command behavior.

## Notes

> Approved.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-01 18:11 UTC, Gemini (review: pass): All 5 plan ACs verified: 105/105 tests pass, sync --check --bundle-only . passes, working tree clean. [reviewer: 6db0ad79-0287-46f1-bf3e-949c18b5201c]
