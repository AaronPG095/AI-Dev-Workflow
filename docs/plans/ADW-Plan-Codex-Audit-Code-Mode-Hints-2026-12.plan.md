---
title: Plan - Feature: Codex Audit Code Mode Hints
ticket: local://ADW:ADW-Plan-Codex-Audit-Code-Mode-Hints-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Codex-Audit-Code-Mode-Hints-2026-12
agent: Gemini
branch: feat/codex-audit-code-mode
worktree: AI-Dev-Workflow
startedAt: 2026-12-15
reviewRole: reviewer
reviewAdapter: codex-exec
reviewRevision: 261d4387c61bbc0652565f2772c3e7b5b090966b
reviewRequestedModel: gpt-6.3-astra
reviewRequestedReasoning: medium
reviewObservedModel: null
reviewObservedReasoning: null
reviewObservedStatus: unavailable
reviewObservedSource: codex-exec
reviewedBy: Codex
reviewVerdict: block
reviewModel: gpt-6.3-astra
---
# Codex Audit Code Mode Hints

## Summary

`adw codex-audit` flags enabled MCP servers that are known to expose large tool schemas and are not yet wrapped with `contextplane proxy --code-mode`. It reports them as `report.codeModeCandidates`, a warning line, and a terminal line. This is PR 4 of 4 of the Code Mode rollout (MCP-Audit #13, ContextPlane #102 and #103).

## Context

- `scripts/lib/commands/codex-audit.mjs`: `inspectCodexToml()` parses `~/.codex/config.toml` into `plugins` and `mcpServers` maps; `codexAudit()` builds the report and warnings.
- Existing tests: `scripts/tests/commands.test.mjs` (codex-audit section, exact JSON assertion near line 1881).
- Detection is advisory only; the config file is never rewritten for this feature. Command and argument values are never printed.
- Plan authored by Codex (`gpt-6.3-astra`, read-only) and approved by Aaron ("Continue approved"; Codex Exec for planning, building and review).

## Open questions

None

## Acceptance criteria

- [x] AC1: `inspectCodexToml()` captures `command` and `args` for each MCP server (section, dotted, single-line and multiline array forms) without breaking header detection, comments, multiline strings, or nested tables. verified: node --test scripts/tests/*.test.mjs 182/182 pass (rerun)
- [x] AC2: `report.codeModeCandidates` (always an array, insertion order) lists enabled servers whose name matches nine known large-schema names (notion, netlify, github, linear, jira, atlassian, cloudflare, stripe, supabase; case-insensitive, separator-delimited so `notion_notion` matches and `notional` does not) and whose command and args lack `--code-mode`. verified: node --test scripts/tests/*.test.mjs 182/182 pass (rerun)
- [x] AC3: `codexAudit` appends the exact warning `Code Mode candidate: MCP server <name> has a large tool schema; consider wrapping it with contextplane proxy --code-mode.` per candidate and prints `Code Mode candidates: <list>` only when non-empty. verified: node --test scripts/tests/*.test.mjs 182/182 pass (rerun)
- [x] AC4: Tests cover candidates, wrapped servers, disabled servers, unrelated names, comments and multiline-string traps, and `README.md` documents the feature; `node --test scripts/tests/*.test.mjs` passes. verified: node --test scripts/tests/*.test.mjs 182/182 pass (rerun)

## Steps

- [x] Extend `inspectCodexToml()` to capture MCP `command` and `args` (AC1) verified: codex-audit.mjs parser captures command and args
- [x] Add `LARGE_SCHEMA_MCP_SERVERS`, `isLargeSchemaServer()` and `report.codeModeCandidates` (AC2) verified: codeModeCandidates implemented and tested
- [x] Add warnings and terminal output in `codexAudit()` (AC3) verified: warning and terminal line added
- [x] Add tests in `scripts/tests/commands.test.mjs` and document in `README.md` (AC4) verified: commands.test.mjs and README.md updated

## Risks

- Name matching is heuristic and could false-positive; mitigated by token-delimited matching, advisory-only output, and tests for `notional`.
- The lightweight TOML scanner could mis-attribute values inside comments, nested tables or multiline strings; mitigated by reusing the existing token scanner and trap-case tests.
- `--profile lean` and `restore` behavior must not change; covered by keeping existing tests green.

## Out of scope

- Automatically rewriting `config.toml` to wrap servers.
- Non-Codex clients (Claude, Cursor) config detection.

## Notes

Approved: orchestration by Claude Sonnet 5.5; planning, building, implementation and review via Codex Exec.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-15 13:24 UTC, Codex (review: block): Valid TOML inputs produce both false positives and false negatives. Correct multiline parsing and add regression coverage before merging. (model: gpt-6.3-astra)
- 2026-12-15 13:28 UTC, Codex (review: block): Valid multiline TOML values still produce false positives and false negatives. Decode multiline commands and arguments correctly and add regression coverage before merging. (model: gpt-6.3-astra)
- 2026-12-15 13:30 UTC, Codex (review: block): Valid multiline TOML line continuations still produce false-positive Code Mode candidates. Fix decoding and add regression coverage before merging. (model: gpt-6.3-astra)
- 2026-12-15 13:33 UTC, Codex (review: block): Valid TOML configurations still produce incorrect Code Mode candidates. Fix both parsing cases and add regression coverage before merging. (model: gpt-6.3-astra)
