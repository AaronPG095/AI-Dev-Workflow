---
title: Plan - Feature: System Radar Skill
ticket: local://ADW:ADW-Plan-System-Radar-Skill-2027-01
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-System-Radar-Skill-2027-01
agent: Gemini
branch: feat/adw-system-radar-skill
worktree: AI-Dev-Workflow
startedAt: 2027-01-02
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 544afd95-5d2d-4332-9c0f-1cb9915af31e
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 233b3ea0204c026f26403107dc0b2cff35df32f47511e6a04a37a896d44bcf17
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/211
---
# System Radar Skill

## Summary

Add a read-only, cross-system strategy skill (`system-radar`) and thin slash wrapper (`/adw-system-radar`) that audits Aaron's entire AI engineering workflow end-to-end (5 core workflow repos, global skills/hooks, and `knownRepos` summary), performs disciplined external GitHub/web research against an anti-hype rubric, applies dual operational-health + evidence-maturity gates, preserves non-selected insights in a Watchlist/Deferred Pool + Rejected log, and outputs a numbered `1`–`7` Visual Decision Card routed to owning repos. Zero new runtime scripts or npm dependencies.

## Context

- Existing strategy skills cover single-repo health (`repo-health` / `/adw-health`), single-repo architecture (`era-architect` / `/adw-era`), single-repo slice loops (`recursive-improve` / `/adw-improve`), and 8–12 week product/career portfolio triage (`portfolio-compass` / `/adw-compass`).
- None owns the **cross-system AI engineering lifecycle** (ADW ↔ ContextPlane ↔ Local-LLM-Router-Proxy ↔ TokenHUD ↔ MCP-Audit ↔ client surfaces) paired with external research.
- Wiring discovered:
  - `scripts/lib/command-registry.mjs:11-115` auto-generates mirrored `/adw-*` slash wrappers in `.agents/skills/` and `.claude/skills/`.
  - `scripts/install-global.mjs:21-34` installs `WORKFLOW_SKILLS` + `SLASH_COMMANDS` globally across Antigravity, Claude, and Codex.
  - `scripts/workflow-manifest.json:106-138` tracks managed skill/wrapper files.
  - `scripts/tests/distribution-sync.test.mjs:533-546,633` verifies mirror parity and install lists.
  - `README.md:43` documents the mirrored workflow skill list.

## Open questions

None

## Acceptance criteria

- [x] AC1: `.agents/skills/system-radar/SKILL.md` (<100 lines) and `REFERENCE.md` define strict boundaries vs. Health/Era/Compass/Improve/Fleet, the 5-core-repo + global config + `knownRepos` (≤3 deep dives) read-only gather, hard privacy veto, dual gates (`RED`/`YELLOW`/`GREEN`/`UNKNOWN` + `E0`–`E4`), primary metric (verified completion time + quality gates first), external research protocol (60/25/15 allocation, anti-hype rubric, `--local-only`, `--challenge-only`, opt-in `--codex`, optional `--save` to `docs/audits/system-radar-YYYY-MM-DD.md`), capped active output (≤3 recommendations, ≤1 pilot) + **Watchlist / Deferred Pool (≤5 entries with re-entry triggers) + Rejected log**, and the `1`–`7` Visual Decision Card. verified: system-radar SKILL.md (67 lines) and REFERENCE.md define boundaries, 5-core-repo gather, privacy veto, dual gates, research rubric, Watchlist/Deferred Pool + Rejected Log, and 1-7 Visual Decision Card
- [x] AC2: `scripts/lib/command-registry.mjs` registers `adw-system-radar`, mirrored `.agents/skills/adw-system-radar/SKILL.md` and `.claude/skills/adw-system-radar/SKILL.md` are generated, `.claude/skills/system-radar/{SKILL.md,REFERENCE.md}` match `.agents/skills/system-radar/` byte-for-byte, and `scripts/install-global.mjs`, `scripts/workflow-manifest.json`, and `README.md` are updated. verified: command-registry.mjs registers adw-system-radar; mirrored .agents/.claude skills and wrappers generated; install-global.mjs, workflow-manifest.json, sync.mjs, and README.md updated
- [x] AC3: `scripts/tests/distribution-sync.test.mjs` covers `system-radar` parity/install, `node --test scripts/tests/distribution-sync.test.mjs` passes, `node scripts/sync.mjs . --check --bundle-only` reports up to date, and `node scripts/ticket.mjs eval --strict` passes. verified: command-registry.mjs registers adw-system-radar; mirrored .agents/.claude skills and wrappers generated; install-global.mjs, workflow-manifest.json, sync.mjs, and README.md updated

## Steps

- [x] Author `.agents/skills/system-radar/SKILL.md` and `REFERENCE.md`, mirror byte-for-byte to `.claude/skills/system-radar/`. (AC1, AC2) verified: All steps implemented and verified (17/17 tests, bundle up to date, eval 26/26)
- [x] Register `adw-system-radar` in `scripts/lib/command-registry.mjs` and generate mirrored slash wrappers. (AC2) verified: distribution-sync.test.mjs 17/17 passed; sync.mjs . --check --bundle-only up to date; ticket.mjs eval --strict 26/26 passed
- [x] Update `scripts/install-global.mjs`, `scripts/workflow-manifest.json`, `scripts/tests/distribution-sync.test.mjs`, and `README.md`. (AC2, AC3) verified: All steps implemented and verified (17/17 tests, bundle up to date, eval 26/26)
- [x] Verify with `distribution-sync.test.mjs`, `sync.mjs . --check --bundle-only`, and `ticket.mjs eval --strict`. (AC3) verified: All steps implemented and verified (17/17 tests, bundle up to date, eval 26/26)

## Risks

- **Instruction bloat / overlap with `era-architect` or `portfolio-compass`:** Mitigated by keeping `SKILL.md` <100 lines, pushing rubrics/templates into `REFERENCE.md`, and defining an explicit routing table.
- **Losing deferred insights under the ≤3 cap:** Mitigated by requiring a `Watchlist / Deferred Pool` (≤5 items with owner, evidence level, deferral reason, and re-entry trigger) plus a compact `Rejected` log.
- **Unintended writes or private data leakage:** Mitigated by read-only default (writes only with `--save` or explicit approval) and hard privacy veto on raw transcripts, credentials, full MCP configs, and personal Life OS pages.

## Out of scope

No new runtime collector scripts (`workflow-snapshot.mjs` deferred until after 3 real runs), no new npm dependencies, no downstream app repo writes, and no automatic scheduling.

## Notes

> User alignment (2027-01-02): `lets go with adw-system-radar` + `All as recommended.` across all 11 `grill-me-list` decisions (canonical `system-radar` + `/adw-system-radar`, instructions-only MVP, 5-repo core + global config + `knownRepos` summary, strictly read-only default with optional `--save` to `docs/audits/system-radar-YYYY-MM-DD.md`, full GitHub/web research by default + `--challenge-only`/`--local-only`, opt-in `--codex`, verified completion time + quality gates primary metric, `1`–`7` Visual Decision Card, hard privacy veto, global sync post-merge with zero downstream writes, run first live Radar right after merge).
> Additional user requirement (2027-01-02): Do not lose promising suggestions capped out of the top 3 — capture them in a structured Watchlist / Deferred Pool (with re-entry triggers) and a compact Rejected log so insights resurface later without re-researching hype.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2027-01-02 09:35 UTC, Gemini (review: pass): All three acceptance criteria, byte-identical skill mirrors, distribution wiring, and read-only checks (17/17 tests, bundle up to date, eval 26/26) pass with only minor non-blocking documentation nits. [reviewer: 544afd95-5d2d-4332-9c0f-1cb9915af31e]
- 2027-01-02 09:38 UTC, Gemini (review: pass): The 1-line assertion update from 13 to 14 prompts in scripts/tests/adw-mcp.test.mjs matches the added adw-system-radar command and passes. [reviewer: 544afd95-5d2d-4332-9c0f-1cb9915af31e]
