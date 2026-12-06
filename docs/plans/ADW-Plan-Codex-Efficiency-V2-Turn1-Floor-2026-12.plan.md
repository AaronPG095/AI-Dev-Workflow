---
title: Plan - Feature: Codex Efficiency V2 Turn1 Floor
ticket: local://ADW:ADW-Plan-Codex-Efficiency-V2-Turn1-Floor-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Codex-Efficiency-V2-Turn1-Floor-2026-12
agent: Codex
branch: feat/codex-efficiency-v2-turn1-floor
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a24c68-cd07-7b12-8247-79177953bc31
baseBranch: main
reviewFingerprint: 26c7cdff1e474a859b3bf8417e7b09e8feb9b37179ba72b4ddf457f9c0f5cf33
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/91
---
# Codex Efficiency V2 Turn1 Floor

## Summary

Implement Milestone `1.2.0` Slice 1: add `adw codex-audit [--apply --profile <lean|restore>] [--json]` to audit and safely prune non-essential Codex plugins/bloat in `~/.codex/config.toml` (with `.bak` backup/restore), surface explicit `-m <model>` CLI flags in `route --client codex`, document `codex-audit` in `README.md`, and measure live Turn-1 token savings on Aaron's machine.

## Context

`C:\Users\Aaron\.codex\config.toml` currently enables 28 plugins alongside 6 MCP servers and 57 global skills, inflating every fresh Codex turn to ~25,350 input tokens on `gpt-6.2-sol`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `node scripts/ticket.mjs codex-audit [--json]` reports enabled plugins, MCP servers, global skills, `AGENTS.md` bytes, and default model; `--apply --profile lean` backs up `config.toml` to `config.toml.bak` and disables non-essential plugins while preserving core workflow/MCP entries; `--apply --profile restore` restores from backup. verified: codex-audit unit tests pass; live lean profile pruned 28 -> 4 plugins with .bak backup
- [x] AC2: `route --client codex` outputs explicit `-m <model>` CLI guidance and unit tests in `scripts/tests/commands.test.mjs` + `T1.5` (`readmeCliSync`) + `sync.mjs --check --bundle-only .` pass 100%. verified: 117/117 parallel tests pass; sync.mjs --check --bundle-only . exits 0
- [x] AC3: Live `codex-audit --apply --profile lean` + 1-turn `codex exec` probe is measured and recorded in `docs/ROADMAP.md`. verified: Live 1-turn probe dropped to 13,983 tokens (~45% reduction); recorded in docs/ROADMAP.md

## Steps

- [x] Delegate `codex-audit`, `route --client codex` `-m` flag, `README.md`, and unit tests to `codex exec --sandbox workspace-write -` (AC1, AC2) verified: completed
- [x] Verify `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC2) verified: completed
- [x] Apply `codex-audit --apply --profile lean`, run live 1-turn `codex exec` probe, update `docs/ROADMAP.md`, run independent read-only review, stamp `review`, and `check` (AC3) verified: completed

## Risks

Disabling a plugin the user actively needs. Mitigated by preserving `github@openai-curated`, `notion@openai-curated`, `vercel@openai-curated`, `codex-app-tools@openai-bundled`, and all `[mcp_servers.*]`, plus automatic `.bak` backup and `--profile restore`.

## Out of scope

Modifying `~/.codex/hooks.json` event schemas or deleting global skills.

## Notes

Aaron's approval: "Do all. Feel free to use Codex usage."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 17:32 UTC, Codex (review: pass): Fixed disabled mcp_servers filtering and TOML \U escape handling; commands.test.mjs and 117/117 parallel suite pass; live probe 13,983 tokens (~45% reduction) [reviewer: 01a24c68-cd07-7b12-8247-79177953bc31]
- 2026-12-06 17:34 UTC, Codex (review: pass): Fixed disabled mcp_servers filtering, TOML \U escapes, and updated codex-audit test expectation; codex-audit test and 117/117 suite pass; live probe 13,983 tokens [reviewer: 01a24c68-cd07-7b12-8247-79177953bc31]
