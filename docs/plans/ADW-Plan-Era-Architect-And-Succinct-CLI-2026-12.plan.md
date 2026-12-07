---
title: Plan - Feature: Era Architect And Succinct CLI
ticket: local://ADW:ADW-Plan-Era-Architect-And-Succinct-CLI-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Era-Architect-And-Succinct-CLI-2026-12
agent: Codex
branch: feat/era-architect-and-succinct-cli
worktree: AI-Dev-Workflow
startedAt: 2026-12-07
reviewedBy: Codex
reviewVerdict: pass
reviewSession: codex-sol-era-cli
baseBranch: main
reviewFingerprint: 06d080b3877b67574996226c41de2af03b2d783295fc6c6204c77ecb02ba507b
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/104
---
# Era Architect And Succinct CLI

## Summary

Add the portable `era-architect` skill (for theorizing 10-phase / multi-era architectures grounded in GitHub research) and succinct CLI aliases in `scripts/ticket.mjs` (`adw loop [N|quota]`, `adw audit`, `adw improve`).

## Context

`1.4.0` Phase 1. Long commands like `adw roadmap loop --run --max 3` are hard to remember; `adw loop 3`, `adw loop quota`, `adw audit`, and `adw improve` provide memorable verb-first ergonomics.

## Open questions

None

## Acceptance criteria

- [x] AC1: `.agents/skills/era-architect/SKILL.md` and `.claude/skills/era-architect/SKILL.md` exist and are byte-identical, registered in `workflow-manifest.json`, `install-global.mjs`, `sync.mjs`, and `distribution-sync.test.mjs`. verified: Registration and byte-identical skill confirmed by distribution-sync.test.mjs.
- [x] AC2: `scripts/ticket.mjs` supports `loop [N|quota]` (preview when no args, `--run --max N` on `N`, `--run --until codex-quota` on `quota`), `audit` (alias for `codex-audit`), and `improve` (prints/runs `recursive-improve` orient+status brief); `README.md` and `T1.5` (`readmeCliSync`) are updated. verified: Alias unit tests and T1.5 quality gate passed.
- [x] AC3: `node --test scripts/tests/commands.test.mjs scripts/tests/distribution-sync.test.mjs scripts/tests/quality-gates.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass. verified: Requested test set passed 81/81 and bundle check reports up to date.

## Steps

- [x] Create `era-architect/SKILL.md` in `.agents/skills/` and `.claude/skills/` and register in manifest/sync/install-global (AC1)
- [x] Add `loop`, `audit`, `improve` succinct CLI aliases in `scripts/ticket.mjs`, `README.md`, and `T1.5` + unit tests (AC2)
- [x] Verify tests/sync, run independent Sol review, stamp `review`, and `check` (AC3)

## Risks

Adding new top-level commands without updating `README.md` or `T1.5` (`readmeCliSync`) breaks CI. Mitigated by updating both and running `quality-gates.test.mjs`.

## Out of scope

Ratchet gates (Phase 2) and JIT memory verification (Phase 3).

## Notes

Aaron's approval: "Agreed. Update the roadmap"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-07 08:07 UTC, Codex (review: pass): era-architect skill (9th portable skill) and loop/audit/improve aliases verified; 81/81 tests and sync check pass [reviewer: codex-sol-era-cli]
