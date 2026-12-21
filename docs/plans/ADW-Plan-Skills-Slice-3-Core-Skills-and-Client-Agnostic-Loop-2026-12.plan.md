---
title: Plan - Feature: Skills Slice 3 Core Skills and Client Agnostic Loop
ticket: local://ADW:ADW-Plan-Skills-Slice-3-Core-Skills-and-Client-Agnostic-Loop-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 5.3.0
impact: minor
dependsOn: docs/plans/ADW-Plan-Skills-Slice-2-Thin-Wrappers-and-Takeover-2026-12.plan.md
blueprint: docs/architecture/ADW-Blueprint-Skill-Quality-and-Autonomous-Loop-Hardening.md
devTicketKey: ADW:ADW-Plan-Skills-Slice-3-Core-Skills-and-Client-Agnostic-Loop-2026-12
agent: Gemini
branch: feat/skills-slice-3-core-skills-and-client-agnostic-loop
worktree: AI-Dev-Workflow
startedAt: 2026-12-21
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 82bb2a59-1071-4cd5-88ab-a9ce8f2e12a4
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: f50473192bb043a45baedd72f30e0a21f87a303d27fb06d7aa1cfbe44ac75305
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/168
---
# Skills Slice 3 Core Skills and Client Agnostic Loop

## Summary

Make `/adw-loop` and CLI loop stop conditions genuinely client-agnostic (Orchestrator/In-Session default for Antigravity/Claude/Codex, Headless CLI with `runnerCmd`, Audit-First `recursive-improve`, plus generic `--until quota` alongside `codex-quota`). De-densify `dev-workflow/SKILL.md` Step 5, add `review --codex` alongside native subagent review in `dev-workflow` and `quick-review`, replace hardcoded `gpt-6.3-astra` in `repo-health` / `portfolio-compass` with `ticket.mjs route`, and add Windows runner syntax in `level-a.md`.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Skill-Quality-and-Autonomous-Loop-Hardening.md`

- `scripts/lib/command-registry.mjs:11`: `/adw-loop` summary still says `Run roadmap/Codex loop`, making it sound Codex-exclusive.
- `scripts/ticket.mjs:97-100`: `adw loop quota` rejects any provider other than `codex`.
- `scripts/lib/commands/fleet-roadmap.mjs:619`: `allowedUntil` only accepts `['phase-done', 'milestone-done', 'codex-quota']`.
- `.agents/skills/dev-workflow/SKILL.md:23`: Step 5 packs 15+ CLI commands into one dense paragraph and Step 7 mentions `swarm` without clarifying `invoke_subagent` vs `/swarm`.
- `.agents/skills/quick-review/SKILL.md:38`: Missing `review --codex` option and repeats `swarm`-only Antigravity hint.
- `.agents/skills/repo-health/SKILL.md:15,33` and `.agents/skills/portfolio-compass/SKILL.md:24` / `REFERENCE.md:22,24`: Hardcode `gpt-6.3-astra` / `medium` instead of resolving via `ticket.mjs route --client codex --role reviewer`.
- `.agents/skills/agentic-workflow/references/level-a.md:26,32`: Shows POSIX-only `$ADW_MODEL` / `$ADW_PROMPT_FILE` syntax; Windows `cmd.exe` uses `%ADW_MODEL%` and `runExternalPrompt` already pipes the brief via stdin.
- `README.md:331`: Pre-existing wording tension stating roadmap loop never creates a PR vs. `roadmap-loop.mjs:146`.

## Open questions

None

## Acceptance criteria

- [x] AC1: WHEN `/adw-loop` is generated or listed in `adw help` THE SYSTEM SHALL frame it as client-agnostic (`Run autonomous roadmap/improvement loop (\`adw loop\`)`) with 3-mode routing (Orchestrator/In-Session default, Headless CLI with `runnerCmd`, Audit-First `recursive-improve`) and native-host default execution/review (Codex opt-in). verified(test): adw-loop client-agnostic 3-mode routing tested and mirrored
- [x] AC2: WHEN `adw loop` runs with `--until quota` or `adw loop quota` THE SYSTEM SHALL accept generic `quota` alongside backward-compatible `codex-quota` / `quota codex` across `scripts/ticket.mjs` and `scripts/lib/commands/fleet-roadmap.mjs`. verified(test): roadmap loop --until quota tested and backward-compatible with codex-quota
- [x] AC3: WHEN an agent reads `dev-workflow/SKILL.md` Step 5 THE SYSTEM SHALL present scannable sub-bullets/categories (Session & Context, Ticking & Evidence, Knowledge & Metrics, Releases, Worktrees & Health) instead of a single mega-paragraph, AND `dev-workflow/SKILL.md` + `quick-review/SKILL.md` SHALL document both native independent subagent review (`invoke_subagent` / `swarm` only when `/swarm` active) and `review --codex`. verified(inspect): dev-workflow Step 5 de-densified; review --codex and invoke_subagent documented
- [x] AC4: WHEN an agent reads `repo-health/SKILL.md`, `portfolio-compass/SKILL.md`, or `portfolio-compass/REFERENCE.md` THE SYSTEM SHALL resolve the Codex reviewer model via `node scripts/ticket.mjs route --client codex --role reviewer` instead of hardcoding `gpt-6.3-astra`. verified(test): repo-health and portfolio-compass resolve via ticket.mjs route (no hardcoded gpt-6.3-astra)
- [x] AC5: WHEN an agent reads `agentic-workflow/references/level-a.md` THE SYSTEM SHALL document both POSIX and Windows (`%ADW_MODEL%` / stdin) runner syntax and note native orchestrator execution when `runnerCmd` is unset. verified(test): level-a.md documents POSIX and Windows %ADW_MODEL% syntax
- [x] AC6: WHEN `.agents/skills/` and `.claude/skills/` are checked and `node --test scripts/tests/*.test.mjs` + `node scripts/ticket.mjs eval` run THE SYSTEM SHALL pass with zero mirror drift and new regression test coverage for `--until quota` and client-agnostic `/adw-loop`. verified(test): 203/203 tests pass, eval 24/24 pass, MIRROR_PARITY_OK 28/28

## Steps

- [x] Update `scripts/ticket.mjs`, `scripts/lib/commands/fleet-roadmap.mjs`, and `README.md` to support generic `quota` / `--until quota` alongside `codex-quota` and clarify `README.md:331` (AC2) verified(test): 203/203 tests pass, eval 24/24 pass, mirror parity 28/28
- [x] Update `adw-loop` summary and 3-mode client-agnostic instruction in `scripts/lib/command-registry.mjs`, regenerate mirrored `/adw-*` skills, and update mirrored `recursive-improve/SKILL.md` + `agentic-workflow/references/level-a.md` (AC1, AC5) verified(test): 203/203 tests pass, eval 24/24 pass, mirror parity 28/28
- [x] De-densify `dev-workflow/SKILL.md` Step 5, add `review --codex` & `invoke_subagent` guidance to `dev-workflow` and `quick-review`, replace hardcoded `gpt-6.3-astra` in `repo-health` / `portfolio-compass` / `REFERENCE.md`, and mirror all to `.claude/skills/` (AC3, AC4) verified(test): 203/203 tests pass, eval 24/24 pass, mirror parity 28/28
- [x] Add regression tests in `scripts/tests/commands.test.mjs` for `--until quota`, client-agnostic `adw-loop` 3-mode routing, and dynamic model routing in `repo-health` / `portfolio-compass` (AC1, AC2, AC4, AC6) verified(test): 203/203 tests pass, eval 24/24 pass, mirror parity 28/28
- [x] Run `node --test scripts/tests/*.test.mjs`, `node scripts/ticket.mjs eval`, `node scripts/ticket.mjs doctor --compact`, `node scripts/ticket.mjs roadmap lint --strict`, and mirror parity check (AC6) verified(test): 203/203 tests pass, eval 24/24 pass, mirror parity 28/28

## Risks

- Changing `adw-loop` summary must remain compatible with `adw help` and `install-global.mjs` tests.
- Keeping `codex-quota` as a backward-compatible alias preserves existing `commands.test.mjs:1296` tests.

## Out of scope

- Slice 4: Tightening `scripts/lib/eval-harness.mjs` rules.
- Remaining Phase 1 items (`adw-context/v1` emit on `start`/`resume`/`route`, capability discovery, consumer contract fixtures).

## Notes

> Approved by Aaron: "Execute all work remaining in Phase 1 and Phase 2 of the active milestone." / "All as recommended."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-21 09:56 UTC, Gemini (review: pass): AC1-AC6 satisfied within scope, codex-quota backward compatibility preserved, 28/28 mirror parity, 203/203 tests and 24/24 evals pass. [reviewer: 82bb2a59-1071-4cd5-88ab-a9ce8f2e12a4]
