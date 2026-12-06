---
title: Plan - Feature: Roadmap Phases And Recursive Improve Modes
ticket: local://ADW:ADW-Plan-Roadmap-Phases-And-Recursive-Improve-Modes-2026-12
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Roadmap-Phases-And-Recursive-Improve-Modes-2026-12
agent: Codex
branch: feat/phases-and-recursive-improve-modes
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a24c95-be3b-7922-8278-8175ef67ee9e
baseBranch: main
reviewFingerprint: d01c4acead5ca585cd4dbcd2158e0bf50f9f2961dbfda31f76a8e4dd5e698d8c
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/96
---
# Roadmap Phases And Recursive Improve Modes

## Summary

Add optional `#### Phase N: <Batch Name>` batch-execution groupings to `docs/_ROADMAP.template.md`, `dev-workflow`, `milestone-planner`, and `README.md`, and upgrade `recursive-improve` with 4 explicit scopes (`slice` < `phase` < `milestone` < `initiative`) plus autonomous `loop <N> [scope]` execution with circuit-breakers.

## Context

`docs/_ROADMAP.template.md` and `recursive-improve/SKILL.md` currently default to milestone/single-step recommendations without explicit multi-scale scopes or autonomous `loop <N>` execution.

## Open questions

None

## Acceptance criteria

- [x] AC1: `docs/_ROADMAP.template.md`, `dev-workflow/SKILL.md`, `milestone-planner/SKILL.md`, and `README.md` document optional `#### Phase N: <Name>` batch-execution groupings inside milestones (preserving 1 PR per Plan). verified: _ROADMAP.template.md, milestone-planner/SKILL.md, and README.md document optional #### Phase N batch groupings
- [x] AC2: `recursive-improve/SKILL.md` (identical in `.agents/skills/` and `.claude/skills/`) supports 4 explicit scopes (`slice` < `phase` < `milestone` < `initiative`) and autonomous `loop <N> [scope]` execution with circuit-breakers and a Loop Progress Ledger. verified: recursive-improve/SKILL.md identical in .agents and .claude with 4 scopes + 4 loop stop conditions
- [x] AC3: `node --test --test-name-pattern="T1\.5:|workflow skills|byte-identical|release" scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass. verified: focused parity+T1.5+release tests and sync.mjs --check --bundle-only . pass

## Steps

- [x] Update `docs/_ROADMAP.template.md`, `dev-workflow/SKILL.md`, `milestone-planner/SKILL.md`, `recursive-improve/SKILL.md` (both `.agents` and `.claude`), and `README.md` (AC1, AC2) verified: completed
- [x] Verify focused tests and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed
- [x] Run independent read-only Sol review (`codex exec -m gpt-6.2-sol --sandbox read-only -`), stamp `review`, and `check` (AC1, AC2, AC3) verified: completed

## Risks

Skill parity mismatch between `.agents/skills/` and `.claude/skills/`. Mitigated by writing identical content to both directories and running `workflow skills` parity tests + `sync.mjs --check --bundle-only .`.

## Out of scope

Modifying `scripts/ticket.mjs` CLI commands.

## Notes

Aaron's approval: "Please add phases to the dev workflow as you've recommended. and then recursive-improve. Also I thought I would potentially like to add different types of recursive improve to the workflow. The current recursive improve is basically plans out the next milestone. I would like milestone size but also phase. And then what would be larger than phase? I would also like to create a recursive improve loop where I then say how many loops should be run where you simply run recursive improve, implement your recommended plan, and then run it again and implement that plan again, etc., etc. You understand, right?"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 18:21 UTC, Codex (review: pass): Added optional #### Phase N note to dev-workflow/SKILL.md; AC1-AC3, parity tests, and sync check pass [reviewer: 01a24c95-be3b-7922-8278-8175ef67ee9e]
