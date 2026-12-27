---
title: Plan - feature: Milestone 9.2 MCP Prompts Resources and Command Modularity
ticket: local://ADW:ADW-Plan-Milestone-9-2-MCP-Prompts-Resources-and-Command-Modularity-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-9-2-MCP-Prompts-Resources-and-Command-Modularity-2026-12
agent: Codex
---
# Milestone 9.2 MCP Prompts Resources and Command Modularity

## Summary

Expose ADW's 13-command registry natively through MCP `prompts/list` and `prompts/get` plus live `adw://state/roadmap` and `adw://state/active-plan` resources in `scripts/mcp/adw-mcp.mjs`, and split the two largest command modules (`workspace-ops.mjs` and `plan-ops.mjs`) cleanly under 1,000 lines each with zero external dependencies.

## Context

- `scripts/mcp/adw-mcp.mjs` exposes 6 tools with `outputSchema`/`structuredContent`/`notifications/progress` and 4 static `resources`.
- `scripts/lib/command-registry.mjs` exports `SLASH_COMMANDS` (13 commands matching `.agents/skills/<name>/SKILL.md`).
- `scripts/lib/commands/workspace-ops.mjs` (1,727 lines) and `scripts/lib/commands/plan-ops.mjs` (1,609 lines) are the two largest remaining runtime modules.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/mcp/adw-mcp.mjs` advertises `prompts: {}` in `initialize` capabilities and implements `prompts/list` (returning all 13 `SLASH_COMMANDS` prompts) and `prompts/get` (returning the corresponding `.agents/skills/<name>/SKILL.md` content with optional `arguments` substitution/note).
- [ ] AC2: `scripts/mcp/adw-mcp.mjs` exposes live resources `adw://state/roadmap` (reading `docs/ROADMAP.md` from `process.cwd()`) and `adw://state/active-plan` (returning the active plan in `docs/plans/*.plan.md` or a clean no-active-plan message) via `resources/list` and `resources/read`.
- [ ] AC3: `scripts/lib/commands/workspace-ops.mjs` and `scripts/lib/commands/plan-ops.mjs` are decomposed into cohesive submodules under `scripts/lib/commands/` so both drop cleanly under 1,000 lines with zero circular imports or behavioral regressions; all new files are registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` `shownFiles` count is updated.
- [ ] AC4: Tests in `scripts/tests/adw-mcp.test.mjs` cover `prompts/list` (13), `prompts/get`, and live `adw://state/roadmap`; `README.md`, `CHANGELOG.md`, and `scripts/ticket.config.json` (`9.2.0`) are updated with zero external deps.

## Steps

- [ ] Implement MCP `prompts/list`, `prompts/get`, and live `adw://state/roadmap` + `adw://state/active-plan` resources in `scripts/mcp/adw-mcp.mjs` (AC1, AC2)
- [ ] Split `workspace-ops.mjs` and `plan-ops.mjs` cleanly under 1,000 lines and register new modules in `workflow-manifest.json` and `distribution-sync.test.mjs` (AC3)
- [ ] Add MCP tests and update `README.md`, `CHANGELOG.md`, and `scripts/ticket.config.json` (`9.2.0`) (AC4)

## Risks

- Splitting command modules can introduce circular ESM imports or miss a manifest entry. Mitigate by keeping submodules pure leaf helpers/command factories and verifying `distribution-sync.test.mjs` and `sync --check --bundle-only`.
- Reading live workspace files in `adw-mcp.mjs` must not throw when files are absent. Mitigate by returning clean fallback text for missing `docs/ROADMAP.md` or active plan.

## Out of scope

- MCP `elicitation`, HTTP/SSE remote transport, or moving tasks into external MCP extensions.
- `## Backlog (Unassigned)` items.

## Notes

- Approved by user: `"adw-loop through all using codex"`.
- Codex routing: builder/fixer `gpt-6-luna` (`medium`), reviewer `gpt-6.3-astra` (`medium`).

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
