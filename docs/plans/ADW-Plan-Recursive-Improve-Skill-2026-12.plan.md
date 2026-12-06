---
title: Plan - Feature: Recursive Improve Skill
ticket: local://ADW:ADW-Plan-Recursive-Improve-Skill-2026-12
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Recursive-Improve-Skill-2026-12
agent: Gemini
branch: feat/recursive-improve-skill
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: fd21b8b3-f592-4ad7-ade2-12bacfbcf5f6
baseBranch: main
reviewFingerprint: 26efa01cc8b3751ef229178e3492b188f20ae5c630b8410663caf64a1c21a349
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/88
---
# Recursive Improve Skill

## Summary

Add the portable `recursive-improve` skill (`.agents/skills/recursive-improve/SKILL.md` + identical `.claude/skills/recursive-improve/SKILL.md`) that brainstorms, researches, audits, and scores the single highest-impact next step for any repository, presenting it as a Visual Decision Card. Register it in `scripts/workflow-manifest.json`, `scripts/install-global.mjs`, `README.md`, and `scripts/ticket.test.mjs`.

## Context

Milestone `1.1.0` Slice E2. All 7 existing skills are mirrored byte-for-byte in `.agents/skills/` and `.claude/skills/` and distributed globally via `scripts/install-global.mjs`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `.agents/skills/recursive-improve/SKILL.md` and `.claude/skills/recursive-improve/SKILL.md` exist and are byte-for-byte identical, implementing the 5-stage read-only audit/brainstorm/score/Visual Decision Card workflow. verified: .agents/skills/recursive-improve/SKILL.md and .claude/skills/recursive-improve/SKILL.md are byte-identical
- [x] AC2: `recursive-improve` is registered in `scripts/workflow-manifest.json`, `scripts/install-global.mjs`, and `README.md` ("Eight Portable Skills"). verified: Registered in workflow-manifest.json, install-global.mjs, README.md, and ticket.test.mjs
- [x] AC3: `node --test scripts/ticket.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass. verified: 3/3 focused parity+T1.5 tests pass; sync.mjs --check --bundle-only . exits 0

## Steps

- [x] Create `recursive-improve/SKILL.md` in `.agents/skills/` and `.claude/skills/` (AC1) verified: completed
- [x] Register `recursive-improve` in manifest, `install-global.mjs`, `README.md`, and `ticket.test.mjs` (AC2) verified: completed
- [x] Verify tests/sync, run independent review, stamp `review`, and `check` (AC3) verified: completed

## Risks

Skill parity or bundle drift if `.claude/skills/` or `scripts/workflow-manifest.json` is missed. Mitigated by `ticket.test.mjs` parity tests and `sync.mjs --check --bundle-only .`.

## Out of scope

Modifying `scripts/ticket.mjs` CLI commands.

## Notes

Aaron's approval: "All right, as per your recommendation as far as structure is concerned, finish implementing everything"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 16:52 UTC, Gemini (review: pass): recursive-improve skill byte-identical across .agents and .claude; manifest, install-global, README, and tests updated; 3/3 parity+T1.5 tests and sync check pass [reviewer: fd21b8b3-f592-4ad7-ade2-12bacfbcf5f6]
- 2026-12-06 16:58 UTC, Gemini (review: pass): 2-line sync.mjs universal removal fix verified; 115/115 CI tests pass [reviewer: fd21b8b3-f592-4ad7-ade2-12bacfbcf5f6]
