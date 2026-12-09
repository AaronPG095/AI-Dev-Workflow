---
title: Plan - Refactor: True CLI Modularization
ticket: local://ADW:ADW-Plan-True-CLI-Modularization-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 2.1.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-True-CLI-Modularization-2026-12
agent: Gemini
branch: feat/true-cli-modularization
worktree: AI-Dev-Workflow
startedAt: 2026-12-09
---
# True CLI Modularization

## Summary

Split `scripts/lib/commands/lifecycle.mjs` (178 KB) into 4 cohesive domain modules (`plan-ops.mjs`, `review-ship.mjs`, `workspace-ops.mjs`, `fleet-roadmap.mjs`) under `scripts/lib/commands/`, keeping `lifecycle.mjs` as a thin composer (`<3 KB`).

## Context

- `scripts/lib/commands/lifecycle.mjs` is currently 178 KB (4,782 lines).

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/commands/` contains `plan-ops.mjs`, `review-ship.mjs`, `workspace-ops.mjs`, and `fleet-roadmap.mjs`, and `lifecycle.mjs` is `<3 KB`.
- [ ] AC2: All 4 new modules are registered in `scripts/ticket.mjs` (`WORKFLOW_FILES`) and `scripts/workflow-manifest.json`.
- [ ] AC3: `node --test scripts/tests/*.test.mjs` and `node scripts/sync.mjs --check --bundle-only .` pass.

## Steps

- [ ] Step 1: Split `lifecycle.mjs` into the 4 domain modules and a thin composer (satisfies AC1).
- [ ] Step 2: Register modules in `WORKFLOW_FILES`, `workflow-manifest.json`, and `distribution-sync.test.mjs` (satisfies AC2).
- [ ] Step 3: Run full test suite and bundle check (satisfies AC3).

## Risks

- Missing a shared import in one of the 4 modules; mitigate by running the full test suite.

## Out of scope

- Changing CLI behavior or flags.
