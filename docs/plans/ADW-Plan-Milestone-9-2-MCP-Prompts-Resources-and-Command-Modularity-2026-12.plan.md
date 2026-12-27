---
title: Plan - feature: Milestone 9.2 MCP Prompts Resources and Command Modularity
ticket: local://ADW:ADW-Plan-Milestone-9-2-MCP-Prompts-Resources-and-Command-Modularity-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-9-2-MCP-Prompts-Resources-and-Command-Modularity-2026-12
agent: Codex
branch: feat/m9-2-mcp-prompts-resources-and-modularity
worktree: AI-Dev-Workflow
startedAt: 2026-12-27
reviewedBy: Gemini
reviewVerdict: warn
reviewSession: bdedceb8-39de-4164-b23f-8d2b70f8df70
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: d6fa85658abc3a621b0d19cc51846310b27d6984f61164257f61705306e3fd6b
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/194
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

- [x] AC1: `scripts/mcp/adw-mcp.mjs` advertises `prompts: {}` in `initialize` capabilities and implements `prompts/list` (returning all 13 `SLASH_COMMANDS` prompts) and `prompts/get` (returning the corresponding `.agents/skills/<name>/SKILL.md` content with optional `arguments` substitution/note). verified: cmd:node --test scripts/tests/adw-mcp.test.mjs
- [x] AC2: `scripts/mcp/adw-mcp.mjs` exposes live resources `adw://state/roadmap` (reading `docs/ROADMAP.md` from `process.cwd()`) and `adw://state/active-plan` (returning the active plan in `docs/plans/*.plan.md` or a clean no-active-plan message) via `resources/list` and `resources/read`. verified: cmd:node --test scripts/tests/adw-mcp.test.mjs
- [x] AC3: `scripts/lib/commands/workspace-ops.mjs` and `scripts/lib/commands/plan-ops.mjs` are decomposed into cohesive submodules under `scripts/lib/commands/` so both drop cleanly under 1,000 lines with zero circular imports or behavioral regressions; all new files are registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` `shownFiles` count is updated. verified: cmd:node --test scripts/tests/distribution-sync.test.mjs (workspace-ops=662, plan-ops=930)
- [x] AC4: Tests in `scripts/tests/adw-mcp.test.mjs` cover `prompts/list` (13), `prompts/get`, and live `adw://state/roadmap`; `README.md`, `CHANGELOG.md`, and `scripts/ticket.config.json` (`9.2.0`) are updated with zero external deps. verified: cmd:node --test scripts/tests/adw-mcp.test.mjs scripts/tests/distribution-sync.test.mjs

## Steps

- [x] Implement MCP `prompts/list`, `prompts/get`, and live `adw://state/roadmap` + `adw://state/active-plan` resources in `scripts/mcp/adw-mcp.mjs` (AC1, AC2)
- [x] Split `workspace-ops.mjs` and `plan-ops.mjs` cleanly under 1,000 lines and register new modules in `workflow-manifest.json` and `distribution-sync.test.mjs` (AC3)
- [x] Add MCP tests and update `README.md`, `CHANGELOG.md`, and `scripts/ticket.config.json` (`9.2.0`) (AC4)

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
- 2026-12-27 11:14 UTC, Gemini (review: warn): AC1-AC4 satisfied; addressed review findings by resolving prompt skills from workflowRoot (-32602 if missing), scoping active-plan detection to frontmatter, and isolating adw-mcp.test.mjs in a temp fixture. [reviewer: bdedceb8-39de-4164-b23f-8d2b70f8df70]
- 2026-12-27 16:28 UTC, Gemini (review: warn): AC1-AC4 satisfied; updated command-registry test to include extracted plan-lifecycle.mjs and workspace-advanced.mjs modules. [reviewer: bdedceb8-39de-4164-b23f-8d2b70f8df70]
