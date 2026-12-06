---
title: Plan - Feature: Auto Bootstrap And Tool Picker
ticket: local://ADW:ADW-Plan-Auto-Bootstrap-And-Tool-Picker-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Auto-Bootstrap-And-Tool-Picker-2026-12
agent: Codex
---
# Auto Bootstrap And Tool Picker

## Summary

Add `adw init [--prefix <PREFIX>] [--tools <csv|all|none>] [--non-interactive]` to bootstrap any new repository in Universal Mode (`AGENTS.md`, `CLAUDE.md`, Cursor/Copilot bridges, `docs/ROADMAP.md`, git hooks) and prompt/wire adjacent tools (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`, `MCP-Audit`, `Durable-Workflow-Engine`, `adw-mcp`), plus a non-blocking `SessionStart` unbootstrapped-repo guard in `scripts/hooks/adw-hook.mjs`.

## Context

Milestone `1.1.0` Slice E1. Currently new repos require manual `sync.mjs --universal` + `hook install` + `release init`. `scripts/hooks/adw-hook.mjs` already runs on `SessionStart` globally via `~/.codex/hooks.json`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `node scripts/ticket.mjs init` bootstraps a fresh git repo in Universal Mode, creates `docs/ROADMAP.md`, installs git hooks, and records `adjacentTools` when `--tools` is passed (or prints the picker card when omitted).
- [ ] AC2: `scripts/hooks/adw-hook.mjs session-start` emits a non-blocking `ADW Bootstrap Notice` when run in an unbootstrapped git repo.
- [ ] AC3: `README.md` documents `init` (`T1.5` `readmeCliSync` passes), `node --test scripts/ticket.test.mjs` passes 100%, and `node scripts/sync.mjs --check --bundle-only .` exits 0.

## Steps

- [ ] Delegate `adw init`, `adw-hook.mjs` `session-start` guard, `README.md`, and tests to `codex exec --sandbox workspace-write -` (AC1, AC2, AC3)
- [ ] Verify `node --test scripts/ticket.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` (AC3)
- [ ] Run independent read-only Codex review, stamp `review`, and `check` (AC1, AC2, AC3)

## Risks

`SessionStart` guard firing noisily on non-git folders or already-bootstrapped repos. Mitigated by checking for `.git` and returning early if `scripts/ticket.config.json` or `## Development process` in `AGENTS.md` exists.

## Out of scope

Modifying global `~/.gemini` or `~/.codex` MCP config files automatically during `adw init`.

## Notes

Aaron's approval: "All right, as per your recommendation as far as structure is concerned, finish implementing everything"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
