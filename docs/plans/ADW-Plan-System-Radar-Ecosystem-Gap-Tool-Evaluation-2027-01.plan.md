---
title: Plan - Feature: System Radar Ecosystem Gap Tool Evaluation
ticket: local://ADW:ADW-Plan-System-Radar-Ecosystem-Gap-Tool-Evaluation-2027-01
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-System-Radar-Ecosystem-Gap-Tool-Evaluation-2027-01
agent: Gemini
branch: feat/system-radar-ecosystem-tools
worktree: AI-Dev-Workflow
startedAt: 2027-01-02
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 5dea9f79-3e96-42d5-ab53-2b42ce597d2e
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: c2c63a7f83bfea4eabda927528b30a07e897d4990ed57d3c399d46946c822577
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/214
---
# System Radar Ecosystem Gap Tool Evaluation

## Summary

Extend the `system-radar` skill (`SKILL.md` and `REFERENCE.md`, mirrored byte-for-byte in `.claude/skills/system-radar/`) to evaluate **1–2 candidate new ecosystem tools** that could fill genuine cross-system gaps across ADW, ContextPlane, Local-LLM-Router-Proxy, TokenHUD, MCP-Audit, and client surfaces — forcing every proposal to compete explicitly against extending an existing repo and building nothing.

## Context

- `.agents/skills/system-radar/SKILL.md` (`67` lines) and `REFERENCE.md` (`102` lines) currently cap output into Active Recommendations (≤3), Watchlist/Deferred Pool (≤5), and Rejected Log.
- Aaron requested that `system-radar` also evaluate and suggest 1–2 candidate new tools to fill gaps in the ecosystem before running `/adw-system-radar --codex` with `gpt-6.3-astra`.
- To avoid sprawl, every candidate new tool must carry observed gap evidence, compete against extending an existing repo and building nothing, and record an explicit verdict (`pilot-new` / `extend-existing` / `defer`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `.agents/skills/system-radar/SKILL.md` (<100 lines) adds the **Ecosystem Gap & Candidate New Tools (1–2 max)** bucket and references it in Section 5; `REFERENCE.md` adds the corresponding table in the Output Template and a critique check in the `--codex` Adversarial Critique Prompt. verified: system-radar SKILL.md (68 lines) and REFERENCE.md add Ecosystem Gap & Candidate New Tools (1-2 max) with pilot-new/extend-existing/defer verdict and Codex critique item 5
- [x] AC2: `.claude/skills/system-radar/SKILL.md` and `.claude/skills/system-radar/REFERENCE.md` match `.agents/skills/system-radar/` byte-for-byte. verified: Copied .agents/skills/system-radar/* byte-for-byte to .claude/skills/system-radar/
- [x] AC3: `node --test scripts/tests/distribution-sync.test.mjs`, `node scripts/sync.mjs . --check --bundle-only`, `node scripts/ticket.mjs eval --strict`, and `node scripts/ticket.mjs roadmap lint --strict` all pass. verified: distribution-sync.test.mjs 17/17, bundle up to date, eval --strict 26/26, roadmap lint 0 warnings

## Steps

- [x] Update `.agents/skills/system-radar/SKILL.md` and `REFERENCE.md` with Ecosystem Gap & Candidate New Tools (1–2 max). (AC1) verified: All implementation steps and verification checks passed
- [x] Mirror byte-for-byte to `.claude/skills/system-radar/`. (AC2) verified: All implementation steps and verification checks passed
- [x] Verify with `distribution-sync.test.mjs`, `sync.mjs . --check --bundle-only`, `eval --strict`, and `roadmap lint --strict`. (AC3) verified: All implementation steps and verification checks passed

## Risks

- **Sprawl bias toward building new repos:** Mitigated by requiring every candidate to compete against extending an existing repo and building nothing, plus an explicit `pilot-new` / `extend-existing` / `defer` verdict and Codex adversarial critique item.
- **`SKILL.md` exceeding 100-line gate:** Currently 67 lines; adding ~4 lines keeps it well under 100 lines.

## Out of scope

No new runtime scripts, no npm dependencies, no downstream repo writes, and no auto-scaffolding of suggested tools.

## Notes

> User approval (2027-01-02): "run /adw-system-radar again, This time with Astro 6.3. I also want to add into the system-radar skill that it suggests, based on its understanding of the full ecosystem, it evaluates and suggests one or two new tools that could be built to extend/improve/fill out the existing ecosystem/look for gaps."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2027-01-02 11:41 UTC, Gemini (review: pass): Clean, tightly scoped change satisfying AC1-AC3 with byte-identical .agents/.claude mirrors, passing sync/eval/roadmap gates, and no unintended files or violations. [reviewer: 5dea9f79-3e96-42d5-ab53-2b42ce597d2e]
