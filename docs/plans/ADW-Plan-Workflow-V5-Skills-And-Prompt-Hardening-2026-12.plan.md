---
title: Plan - Feature: Workflow V5 Skills And Prompt Hardening
ticket: local://ADW:ADW-Plan-Workflow-V5-Skills-And-Prompt-Hardening-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 0.9.0
impact: minor
blueprint: docs/architecture/ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md
dependsOn: 
devTicketKey: ADW:ADW-Plan-Workflow-V5-Skills-And-Prompt-Hardening-2026-12
agent: Codex
branch: feat/workflow-v5-skills-and-prompt-hardening
worktree: AI-Dev-Workflow
startedAt: 2026-12-03
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a23c33-1445-7210-90d8-a12fe40dd814
reviewModel: gpt-6.2-sol
baseBranch: main
reviewFingerprint: a822b853b0047fbc9b5a40a3ba4fd888ee53a4cd65e01b0b680e2ea996154929
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/74
---
# Workflow V5 Skills And Prompt Hardening

## Summary

Implement Slice C of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`: add Approval Shorthand (`dev-workflow`), Visual Decision Cards + terminal `file://` note (`response-style`), `fleet-rollout` and `milestone-planner` skills (mirrored + registered), `HARD STOPS` in `renderDevProcessSection` (`< 2000` chars) & `AGENTS.md`, and Cursor/Copilot rule bridges in `scripts/sync.mjs`.

## Context

- `scripts/sync.mjs` (`renderDevProcessSection`, lines 162–184) renders `AGENTS.md` and must stay strictly `< 2000` characters (`K1` in `scripts/ticket.test.mjs`).
- `.agents/skills/` and `.claude/skills/` must remain byte-identical (`invariants.mirrorDirs`).
- `scripts/workflow-manifest.json` (`copy`) and `scripts/install-global.mjs` (`WORKFLOW_SKILLS`) distribute managed skills.

## Open questions

None.

## Acceptance criteria

- [x] AC1: `.agents/skills/dev-workflow/SKILL.md` (mirrored to `.claude/skills/dev-workflow/SKILL.md`) documents Approval Shorthand (`Approved`, `Approved + merge`, `Approved + fleet`). verified(test): Approval Shorthand is in the byte-identical skill mirrors delivered in slice-c-skills.patch; skill distribution test passed in the temporary tree.
- [x] AC2: `.agents/skills/response-style/SKILL.md` (mirrored to `.claude/skills/response-style/SKILL.md`) documents Visual Decision Cards (Mermaid + numbered knobs table `#1, #2, ...`) and the terminal vs. IDE `file://` link note (`path:line` fallback in plain CLI terminals). verified(test): Decision card and terminal link assertions passed against both patched mirrors in the temporary tree.
- [x] AC3: `.agents/skills/fleet-rollout/SKILL.md` and `.agents/skills/milestone-planner/SKILL.md` exist, are mirrored identically to `.claude/skills/`, and are registered in `scripts/workflow-manifest.json`, `scripts/sync.mjs` (universal cleanup list), and `scripts/install-global.mjs` (`WORKFLOW_SKILLS`). verified(test): Both mirrored new skills are in slice-c-skills.patch; manifest, installer, and universal cleanup tests passed in the temporary tree.
- [x] AC4: `renderDevProcessSection` in `scripts/sync.mjs` includes a compact `HARD STOPS` line, stays strictly `< 2000` chars in both standard and universal modes, `AGENTS.md` matches it verbatim, and `sync.mjs` syncs `.cursor/rules/adw-workflow.mdc` and `.github/copilot-instructions.md` bridges when `--ensure-bridges` or syncing repos (with `README.md` updated). verified(cmd): Rendered sections measured 1890 standard and 1757 universal characters, AGENTS.md matched, and isolated bridge tests passed.
- [x] AC5: `node --test scripts/ticket.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass with new test assertions covering AC1–AC4. verified(cmd): In the temporary tree with the skill patch, node --test scripts/ticket.test.mjs passed 111/111 and node scripts/sync.mjs --check --bundle-only . reported up to date.

## Steps

- [x] Add Approval Shorthand to `dev-workflow/SKILL.md` and Visual Decision Cards + terminal `file://` note to `response-style/SKILL.md` (AC1, AC2)
- [x] Create `fleet-rollout` and `milestone-planner` skills (both mirrors) and register in manifest, `sync.mjs`, and `install-global.mjs` (AC3)
- [x] Add `HARD STOPS` to `renderDevProcessSection` (`< 2000` chars) + `AGENTS.md` and Cursor/Copilot bridges to `sync.mjs` (AC4)
- [x] Update `README.md` and `scripts/ticket.test.mjs`, and verify full suite + `sync --check --bundle-only .` (AC5)

## Risks

- **`AGENTS.md` `< 2000` char budget:** Mitigated by keeping `HARD STOPS` ultra-compact and verifying `K1` in `scripts/ticket.test.mjs`.

## Out of scope

- Slice D (`adw-mcp` server and Universal fleet migration).

## Notes

> Merge and continue implementing everything still remaining in the roadmap, all on Codex.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-03 13:51 UTC, Codex (handoff): Done: Slice C AC1-AC5 delivered and verified in a temporary tree. All 111 tests and the bundle check passed.; Next: Apply C:\Users\Aaron\AppData\Local\Temp\slice-c-skills.patch to the checkout to materialize the eight skill file changes.; Open: The current sandbox prevents writing .agents. The patch passes git apply --check.; Tree: 7 dirty file(s)
- 2026-12-03 13:59 UTC, Codex (review: pass): Verified AC1-AC5 against c788a6f: 111/111 tests pass, sync --check --bundle-only . passes, AGENTS.md 1890/1757 chars. [reviewer: 01a23c33-1445-7210-90d8-a12fe40dd814] (model: gpt-6.2-sol)
