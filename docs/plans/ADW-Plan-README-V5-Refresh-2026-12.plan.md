---
title: Plan - Feature: README V5 Refresh
ticket: local://ADW:ADW-Plan-README-V5-Refresh-2026-12
status: planned
priority: 
state: 
due: 
appetite: S
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-README-V5-Refresh-2026-12
agent: Codex
---
# README V5 Refresh

## Summary

Refresh `README.md` to prominently and cohesively showcase V5 capabilities (4-Layer Mechanical Enforcement, Universal Mode + `adw-mcp`, 7 Portable Skills, 4-Tier Planning Horizon & Templates, Execution UX, and accurate Repository Structure) while preserving full CLI command coverage (`T1.5` `readmeCliSync`).

## Context

`README.md` (470 lines) received incremental additions across PRs #69–#75, leaving the top showcase, Quickstart, and Repository Structure outdated relative to V5. Scope is `README.md` only. Implementation and independent review are delegated to Codex (`codex exec`).

## Open questions

None

## Acceptance criteria

- [ ] AC1: `README.md` showcases V5 enforcement, Universal Mode + `adw-mcp`, 7 portable skills, 4-tier horizon & templates, and execution UX.
- [ ] AC2: `node --test scripts/ticket.test.mjs` (including `T1.5: readmeCliSync`) passes 100%.
- [ ] AC3: `node scripts/sync.mjs --check --bundle-only .` passes.

## Steps

- [ ] Delegate `README.md` V5 overhaul to `codex exec --sandbox workspace-write -` (AC1)
- [ ] Verify `T1.5` (`readmeCliSync`), full `node --test scripts/ticket.test.mjs`, and `node scripts/sync.mjs --check --bundle-only .` (AC2, AC3)
- [ ] Run independent read-only Codex review and stamp `review` + `check` (AC1, AC2, AC3)

## Risks

Dropping a CLI command name from `README.md` breaks `T1.5` (`readmeCliSync`). Mitigated by instructing Codex to preserve every command name and running `node --test scripts/ticket.test.mjs` before committing.

## Out of scope

Modifying `scripts/ticket.mjs`, `scripts/sync.mjs`, skills, or any file other than `README.md`.

## Notes

Aaron's approval: "Also, has the AI dev workflow readme been updated at any point? Let's update that. I'm sure there's some very meaningful updates that can be displayed. Delegate as much of the implementation as possible to Codex"

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
