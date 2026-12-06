---
title: Plan - Feature: Recursive Improve Skill
ticket: local://ADW:ADW-Plan-Recursive-Improve-Skill-2026-12
status: planned
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Recursive-Improve-Skill-2026-12
agent: Gemini
---
# Recursive Improve Skill

## Summary

Add the portable `recursive-improve` skill (`.agents/skills/recursive-improve/SKILL.md` + identical `.claude/skills/recursive-improve/SKILL.md`) that brainstorms, researches, audits, and scores the single highest-impact next step for any repository, presenting it as a Visual Decision Card. Register it in `scripts/workflow-manifest.json`, `scripts/install-global.mjs`, `README.md`, and `scripts/ticket.test.mjs`.

## Context

Milestone `1.1.0` Slice E2. All 7 existing skills are mirrored byte-for-byte in `.agents/skills/` and `.claude/skills/` and distributed globally via `scripts/install-global.mjs`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `.agents/skills/recursive-improve/SKILL.md` and `.claude/skills/recursive-improve/SKILL.md` exist and are byte-for-byte identical, implementing the 5-stage read-only audit/brainstorm/score/Visual Decision Card workflow.
- [ ] AC2: `recursive-improve` is registered in `scripts/workflow-manifest.json`, `scripts/install-global.mjs`, and `README.md` ("Eight Portable Skills").
- [ ] AC3: `node --test scripts/ticket.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Create `recursive-improve/SKILL.md` in `.agents/skills/` and `.claude/skills/` (AC1)
- [ ] Register `recursive-improve` in manifest, `install-global.mjs`, `README.md`, and `ticket.test.mjs` (AC2)
- [ ] Verify tests/sync, run independent review, stamp `review`, and `check` (AC3)

## Risks

Skill parity or bundle drift if `.claude/skills/` or `scripts/workflow-manifest.json` is missed. Mitigated by `ticket.test.mjs` parity tests and `sync.mjs --check --bundle-only .`.

## Out of scope

Modifying `scripts/ticket.mjs` CLI commands.

## Notes

Aaron's approval: "All right, as per your recommendation as far as structure is concerned, finish implementing everything"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
