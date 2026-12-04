---
title: Plan - Bug: Codex Context and Polling Enforcement
ticket: local://ADW:ADW-Plan-Codex-Context-and-Polling-Enforcement-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
blueprint: docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md
devTicketKey: ADW:ADW-Plan-Codex-Context-and-Polling-Enforcement-2026-12
agent: Codex
---
# Codex Context and Polling Enforcement

## Summary

Intercept recognized bulky Codex inspection commands and short empty execution polls at the supported hook boundary. Add a compact path, guard useful exceptions, and document what the desktop host actually exposes.

## Context

The installed hook previously accepted direct broad reads and one-second empty polls. The December 3 incident showed 319 model requests, 70 wait calls, one repository-map call, and no compact-command calls across two chats. See the [orchestration blueprint](../architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md).

## Open questions

None. Live desktop hook coverage is a verification result. A wrapper-only pilot must be labeled with the direct paths it leaves unenforced.

## Reproduction (Red Command)

Replay six PreToolUse payloads against unmodified revision `05e930058509edfb944d6aa0a5615ee9b82ef614` (hook blob `a0b98380ee6093bd0886f3a19a4439461eec12eb`, Node 22.23.1). Broad diff, uncapped source read, bounded status, one-second empty poll, interactive stdin, and Gatekeeper all returned exit 0 with no policy response. The expected denials failed for the broad read and short poll. Keep these cases for regression tests. The replay has no model or cache dependency. Matched model-usage baselines and targets are required before the later pilot.

## Root Cause

The PreToolUse handler extracts tool input for edit and plan gates but does not apply Codex output and wait budgets.

## Regression Test

Exercise allow and deny paths using the real hook entry point, including defaults, exceptions, and unchanged workflow gates. Report live desktop observations separately from synthetic replay.

## Acceptance criteria

- [ ] AC1: Recognized bulky Codex reads receive a compact-path redirect unless an enforceable output cap bounds them to 2,000 tokens or less by default. Ordinary bounded commands and Gatekeeper still work.
- [ ] AC2: Recognized active empty polls below the default 15-second floor receive a longer-wait directive. Interactive input, completed-job queries, and supported waits stay usable. Verify the supported desktop boundary and disclose any bypasses.
- [ ] AC3: A regression fixture preserves the pre-change baseline and proves the changed allow and deny decisions, configuration behavior, and continued ADW verification. Document how to disable the new policy and report desktop coverage and measured results without inferring allowance savings.

## Steps

- [ ] Freeze the pre-change revision and reproduce all six cases (AC1, AC2, AC3).
- [ ] Implement the Codex hook policy, compact guidance, and focused regression tests (AC1, AC2).
- [ ] Verify and document exceptions, desktop coverage, configuration, and rollback (AC2, AC3).

## Risks

Hook tool names and payloads vary by Codex host. Use observed names and proven caps; keep filters narrow and record uncovered paths. Preserve existing approval checks, interactive input, and fixture portability. Avoid adding per-poll work that rivals the usage being saved.

## Out of scope

Global hook installation, multi-repo rollout, free-provider enablement, worker orchestration changes, and claiming a Codex-vs-Antigravity allowance improvement before the matched pilot.

## Notes

Aaron approved the recommended defaults and first PR on 2026-12-04.

> Approved. Use your recommendations.

## Progress log

