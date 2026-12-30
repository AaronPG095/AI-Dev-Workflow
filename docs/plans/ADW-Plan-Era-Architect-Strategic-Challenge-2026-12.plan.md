---
title: Plan - Feature: Era Architect Strategic Challenge
ticket: local://ADW:ADW-Plan-Era-Architect-Strategic-Challenge-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Era-Architect-Strategic-Challenge-2026-12
agent: Codex
branch: feat/m12-0-era-architect-strategic-challenge
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
reviewedBy: Codex
reviewVerdict: warn
reviewSession: 01a2c77d-fca4-7c60-936e-111d73b81f4d
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 6701c57fe62313c35e7cf1d8215d401f68015807df1822c6b53972558d341c79
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/205
---
# Era Architect Strategic Challenge

## Summary

Upgrade upstream `era-architect` with a mandatory 3-step `Strategic Challenge` protocol (no separate standalone skill), remove structural expansion bias from its `GREEN` branch, add explicit live CI matrix verification (`PASS`/`FAIL`/`UNKNOWN`/`N/A`) to `repo-health` (and always refresh CI when reusing cached audits), broaden decision card option `7` to `Maintain / defer / housekeeping`, and document `--challenge-only` in `command-registry.mjs`.

## Context

- During ContextPlane's `/adw-era` review at `v10.9.0`, `era-architect`'s `GREEN` branch leaned toward expansion (`5–10+ phases`, `3–5 external patterns`, `Era 3: Scale & Autonomy`), and a local `GREEN` audit missed 3/4 failing GitHub Actions CI matrix jobs.
- Codex (`gpt-6.3-astra`, session `01a2c764-f23f-7e92-b8b7-33a0978e9698`) reviewed the handoff and recommended **Ship with revisions**: single-file `era-architect/SKILL.md` (~65–85 lines), live CI rules in `repo-health`, explicit `UNKNOWN` fail-closed state on inaccessible CI, `7` = Maintain/defer/housekeeping, remove static `Recommended` labels from `1`/`2`, and update `command-registry.mjs` for `--challenge-only`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `.agents/skills/repo-health/SKILL.md` and `.claude/skills/repo-health/SKILL.md` are byte-identical and define explicit CI matrix classification (`PASS`, `FAIL` supported-platform `P0`/`RED`, `FAIL` infra/flaky `P1`, `UNKNOWN` withhold expansion, `N/A`). verified: Mirrored repo-health/SKILL.md defines PASS/FAIL(P0/P1)/UNKNOWN/N/A CI matrix table; contract test passes
- [x] AC2: `.agents/skills/era-architect/SKILL.md` and `.claude/skills/era-architect/SKILL.md` are byte-identical, single-file (~65–85 lines), remove expansion-bias phrasing (`5–10+ phases`, mandatory external patterns, prescribed `Era 3`), require refreshing live CI even on cached audits, add the health-scoped 3-step `Strategic Challenge` protocol and 4 rules, and broaden decision option `7` to Maintain/defer/housekeeping without static `Recommended` labels on `1`/`2`. verified: Mirrored era-architect/SKILL.md is 52 lines, removes expansion bias, adds live CI refresh + Strategic Challenge + option 7 Maintain/defer
- [x] AC3: `scripts/lib/command-registry.mjs` (`adw-era`) and generated `.agents/skills/adw-era/SKILL.md` / `.claude/skills/adw-era/SKILL.md` document `--challenge-only` (diagnostic only: no execution card, seeding, or writes), and `README.md` is updated. verified: command-registry.mjs, regenerated adw-era wrappers, and README.md updated for --challenge-only
- [x] AC4: Contract tests in `scripts/tests/commands-codex-routing.test.mjs` verify the new `repo-health`, `era-architect`, and `adw-era` requirements; `eval --strict`, `eval --tasks`, `roadmap lint --strict`, `sync.mjs . --check --bundle-only`, and `install-global.mjs --check` pass. verified: commands-codex-routing.test.mjs passed, eval --strict 24/24, eval --tasks 8/8, bundle up to date, install-global --check [OK]

## Steps

- [x] Update mirrored `repo-health/SKILL.md` with explicit CI matrix classification. (AC1)
- [x] Update mirrored `era-architect/SKILL.md` with Strategic Challenge, revised `GREEN` branch, CI refresh rule, and updated `1`–`7` card. (AC2)
- [x] Update `scripts/lib/command-registry.mjs`, regenerate `adw-era` skill wrappers, and update `README.md`. (AC3)
- [x] Extend `scripts/tests/commands-codex-routing.test.mjs`, verify tests/evals/lint/sync, and run `install-global.mjs`. (AC4)

## Risks

Breaking existing `era-architect` literal assertions in `commands-codex-routing.test.mjs` or leaving `.agents/skills/` vs `.claude/skills/` / global copies drifted. Mitigated by running `commands-codex-routing.test.mjs`, `eval --strict`, `eval --tasks`, `sync.mjs . --check --bundle-only`, and `install-global.mjs --check`.

## Out of scope

No separate standalone skill, no companion `references/` file (defer until >100 lines), no new CLI flags or config schema, no changes to `portfolio-compass` ownership.

## Notes

> User approval (2026-12-30): "The above plan is approved. Add to roadmap and then..."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 15:08 UTC, Codex (review: warn): Strategic Challenge and live CI gates are implemented, with non-blocking follow-ups for GREEN verdict consistency and semantic contract coverage. [reviewer: 01a2c77d-fca4-7c60-936e-111d73b81f4d]
