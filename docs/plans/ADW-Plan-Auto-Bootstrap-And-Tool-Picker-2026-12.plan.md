---
title: Plan - Feature: Auto Bootstrap And Tool Picker
ticket: local://ADW:ADW-Plan-Auto-Bootstrap-And-Tool-Picker-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Auto-Bootstrap-And-Tool-Picker-2026-12
agent: Codex
branch: feat/adw-init-auto-bootstrap
worktree: AI-Dev-Workflow
startedAt: 2026-12-06
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 0f6fc149-5ace-4ff8-b088-66a25f808515
baseBranch: main
reviewFingerprint: 035ada2a2f4d023d7528d046df9082ea17c96fa26fb6b4d6b0cc5adc6e186949
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/87
---
# Auto Bootstrap And Tool Picker

## Summary

Add `adw init [--prefix <PREFIX>] [--tools <csv|all|none>] [--non-interactive]` to bootstrap any new repository in Universal Mode (`AGENTS.md`, `CLAUDE.md`, Cursor/Copilot bridges, `docs/ROADMAP.md`, git hooks) and prompt/wire adjacent tools (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`, `MCP-Audit`, `Durable-Workflow-Engine`, `adw-mcp`), plus a non-blocking `SessionStart` unbootstrapped-repo guard in `scripts/hooks/adw-hook.mjs`.

## Context

Milestone `1.1.0` Slice E1. Currently new repos require manual `sync.mjs --universal` + `hook install` + `release init`. `scripts/hooks/adw-hook.mjs` already runs on `SessionStart` globally via `~/.codex/hooks.json`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `node scripts/ticket.mjs init` bootstraps a fresh git repo in Universal Mode, creates `docs/ROADMAP.md`, installs git hooks, and records `adjacentTools` when `--tools` is passed (or prints the picker card when omitted). verified(test): Focused Node test selection passed all 5 tests including bootstrap and session-start
- [x] AC2: `scripts/hooks/adw-hook.mjs session-start` emits a non-blocking `ADW Bootstrap Notice` when run in an unbootstrapped git repo. verified(test): Focused Node test selection passed all 5 tests including bootstrap and session-start
- [x] AC3: `README.md` documents `init` (`T1.5` `readmeCliSync` passes), `node --test scripts/ticket.test.mjs` passes 100%, and `node scripts/sync.mjs --check --bundle-only .` exits 0. verified: 115/115 tests pass; sync.mjs --check --bundle-only . exits 0

## Steps

- [x] Delegate `adw init`, `adw-hook.mjs` `session-start` guard, `README.md`, and tests to `codex exec --sandbox workspace-write -` (AC1, AC2, AC3) verified(inspect): Implemented with a routed native Codex builder and fixer
- [x] Verify `node --test scripts/ticket.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC3) verified: completed
- [x] Run independent read-only Codex review, stamp `review`, and `check` (AC1, AC2, AC3) verified(inspect): Independent Codex GPT-6.2 Sol re-review passed after bootstrap preservation fixes

## Risks

`SessionStart` guard firing noisily on non-git folders or already-bootstrapped repos. Mitigated by checking for `.git` and returning early if `scripts/ticket.config.json` or `## Development process` in `AGENTS.md` exists.

## Out of scope

Modifying global `~/.gemini` or `~/.codex` MCP config files automatically during `adw init`.

## Notes

Aaron's approval: "All right, as per your recommendation as far as structure is concerned, finish implementing everything"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-06 16:51 UTC, Gemini (review: pass): adw init, adjacent tool picker, SessionStart bootstrap guard, and README.md verified; 115/115 tests and sync check pass [reviewer: 0f6fc149-5ace-4ff8-b088-66a25f808515]
