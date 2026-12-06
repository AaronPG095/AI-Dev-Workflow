---
title: Plan - Feature: Roadmap Milestone Template
ticket: local://ADW:ADW-Plan-Roadmap-Milestone-Template-2026-12
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Milestone-Template-2026-12
agent: Gemini
branch: feat/roadmap-milestone-template
worktree: AI-Dev-Workflow
startedAt: 2026-12-03
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 68383524-cd40-4f42-b5b1-a30a1de380d1
baseBranch: main
reviewFingerprint: 909527e7c5c347cd934c6eb0ea242b0b5576dc3b9710c624f433cf38e6d5cc03
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/71
---
# Roadmap Milestone Template

## Summary

Add a canonical `docs/_ROADMAP.template.md` with subversion milestone checklists (`Shipped Milestones`, `Active Milestone`, `Upcoming Milestones`, `Backlog`), update `ticket.mjs release init` to render it with `<NEXT_MINOR>` and `<FUTURE_MINOR>`, and codify the 4-tier horizon routing rule in `dev-workflow/SKILL.md` and `README.md`.

## Context

- `scripts/ticket.mjs` (`release init`, lines 7418–7452) currently hardcodes a 4-section roadmap string without checklist items or a standalone template file.
- `scripts/workflow-manifest.json` (`copy`) syncs `docs/plans/_template.plan.md` to downstream repos; `docs/_ROADMAP.template.md` should be synced alongside it.
- `.agents/skills/dev-workflow/SKILL.md` (and `.claude/skills/dev-workflow/SKILL.md`) defines Step 1 (`Plan`) where agents decide between `no-plan`, `Plan`, `Blueprint`, and `ROADMAP.md`.

## Open questions

None.

## Acceptance criteria

- [x] AC1: `docs/_ROADMAP.template.md` exists with the 4-tier horizon header and subversion milestone checklist sections (`Shipped Milestones`, `Active Milestone`, `Upcoming Milestones`, `Backlog`) and is listed in `scripts/workflow-manifest.json` (`copy`). verified: T3.3 and sync --check --bundle-only . passed
- [x] AC2: `node scripts/ticket.mjs release init` loads `docs/_ROADMAP.template.md` (falling back to the same milestone-checklist template) and substitutes `<PREFIX>`, `<CURRENT_VERSION>`, `<ACTIVE_TRAIN>`, `<NEXT_MINOR>`, and `<FUTURE_MINOR>`. verified: T3.3 and sync --check --bundle-only . passed
- [x] AC3: `.agents/skills/dev-workflow/SKILL.md` and `.claude/skills/dev-workflow/SKILL.md` are byte-identical and document the 4-tier horizon routing rule (Trivial → `no-plan`, Single PR → `Plan`, 2+ PRs in one milestone → `Blueprint`, new product or ≥ 2 milestones → `docs/ROADMAP.md` via `release init`). verified: T3.3 and sync --check --bundle-only . passed
- [x] AC4: `README.md` documents `docs/_ROADMAP.template.md` and the 4-tier horizon rule. verified: T3.3 and sync --check --bundle-only . passed
- [x] AC5: `node --test scripts/ticket.test.mjs` (with updated `T3.3` assertions for milestone checklists & `<NEXT_MINOR>`) and `node scripts/sync.mjs --check --bundle-only .` pass. verified: T3.3 and sync --check --bundle-only . passed

## Steps

- [x] Create `docs/_ROADMAP.template.md` and register it in `scripts/workflow-manifest.json` (AC1) verified: completed
- [x] Update `scripts/ticket.mjs` (`release init`) to render `docs/_ROADMAP.template.md` with `bumpMinor` (AC2) verified: completed
- [x] Add the 4-tier horizon routing rule to `.agents/skills/dev-workflow/SKILL.md` and mirror to `.claude/skills/dev-workflow/SKILL.md` (AC3) verified: completed
- [x] Update `README.md` and `scripts/ticket.test.mjs` (`T3.3`) and verify full suite + bundle check (AC4, AC5) verified: completed

## Risks

- **`T3.3` compatibility:** `T3.3` checks `### 1.1.0` and `### 1.2.0` in `docs/ROADMAP.md`; our template preserves those exact `### <VERSION>` headings so `release status` and `T3.3` continue to pass.

## Out of scope

- Modifying `release status`, `release notes`, or `release closeout` parsing logic.

## Notes

> Approved.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-03 09:07 UTC, Gemini (review: pass): All 5 plan ACs verified: 105/105 tests pass, sync --check --bundle-only . passes, working tree clean. [reviewer: 68383524-cd40-4f42-b5b1-a30a1de380d1]
