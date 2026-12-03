---
title: Plan - Feature: README V5 Refresh
ticket: local://ADW:ADW-Plan-README-V5-Refresh-2026-12
status: shipped
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-README-V5-Refresh-2026-12
agent: Codex
branch: docs/readme-v5-refresh
worktree: AI-Dev-Workflow
startedAt: 2026-12-03
reviewedBy: Codex
reviewVerdict: pass
reviewModel: gpt-6.2-sol
reviewSession: /root/readme_reviewer
baseBranch: main
reviewFingerprint: 59a1b450a7e1d4db591bf4e5afac9a3f74b08a424511ed77a70e98373158208b
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/80
---
# README V5 Refresh

## Summary

Refresh `README.md` to prominently and cohesively showcase V5 capabilities (4-Layer Mechanical Enforcement, Universal Mode + `adw-mcp`, 7 Portable Skills, 4-Tier Planning Horizon & Templates, Execution UX, and accurate Repository Structure) while preserving full CLI command coverage (`T1.5` `readmeCliSync`).

## Context

`README.md` (470 lines) received incremental additions across PRs #69–#75, leaving the top showcase, Quickstart, and Repository Structure outdated relative to V5. Scope is `README.md` only. Implementation and independent review are delegated to Codex (`codex exec`).

## Open questions

None

## Acceptance criteria

- [x] AC1: `README.md` showcases V5 enforcement, Universal Mode + `adw-mcp`, 7 portable skills, 4-tier horizon & templates, and execution UX. verified(inspect): README includes the four enforcement layers, Universal Mode and adw-mcp, all seven skills, planning tiers and execution commands; CLI Reference preserved
- [x] AC2: `node --test scripts/ticket.test.mjs` (including `T1.5: readmeCliSync`) passes 100%. verified(test): node --test scripts/ticket.test.mjs passed 112/112; focused T1.5 passed
- [x] AC3: `node scripts/sync.mjs --check --bundle-only .` passes. verified(cmd): node scripts/sync.mjs --check --bundle-only . exited 0; workflow bundle is up to date

## Steps

- [x] Delegate `README.md` V5 overhaul to `codex exec --sandbox workspace-write -` (AC1)
- [x] Verify `T1.5` (`readmeCliSync`), full `node --test scripts/ticket.test.mjs`, and `node scripts/sync.mjs --check --bundle-only .` (AC2, AC3)
- [x] Run independent read-only Codex review and stamp `review` + `check` (AC1, AC2, AC3)

## Risks

Dropping a CLI command name from `README.md` breaks `T1.5` (`readmeCliSync`). Mitigated by instructing Codex to preserve every command name and running `node --test scripts/ticket.test.mjs` before committing.

## Out of scope

Modifying `scripts/ticket.mjs`, `scripts/sync.mjs`, skills, or any file other than `README.md`.

## Notes

Aaron's approval: "Also, has the AI dev workflow readme been updated at any point? Let's update that. I'm sure there's some very meaningful updates that can be displayed. Delegate as much of the implementation as possible to Codex"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-03 21:59 UTC, Codex (review: block): README repeats the full quickstart, and the custom PowerShell installer example invokes downloaded text as a command. The packet exceeds appetite S. (model: gpt-6.2-sol)
- 2026-12-03 22:05 UTC, Codex (review: pass): One Quickstart remains, the PowerShell installer forwards its prefix via a script block, V5 coverage is intact, and no CLI commands were lost. Diff remains within appetite. [reviewer: /root/readme_reviewer] (model: gpt-6.2-sol)
