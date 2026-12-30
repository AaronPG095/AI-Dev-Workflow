---
title: Plan - Feature: Milestone 11.2 Pinned Workflow Rendering And Validation Hardening
ticket: local://ADW:ADW-Plan-Milestone-11-2-Pinned-Workflow-Rendering-And-Validation-Hardening-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-11-2-Pinned-Workflow-Rendering-And-Validation-Hardening-2026-12
agent: Codex
branch: fix/m11-2-pinned-workflow-validation
worktree: AI-Dev-Workflow
startedAt: 2026-12-30
reviewedBy: Codex
reviewVerdict: warn
reviewSession: 01a2c743-4cc5-74a0-a81d-7b197485408f
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: b6e4f1d1013b8cfe3a49372974f5fd4ab9c8c3c6bda5557496a844af1044f2e0
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/203
---
# Milestone 11.2 Pinned Workflow Rendering And Validation Hardening

## Summary

Harden `--pin <ref>` in `scripts/sync.mjs` by quoting emitted `workflow-ref` YAML scalars and tightening Git ref validation, resolving the P1 correctness finding from the Codex adversarial `repo-health` audit (`01a2c725-2454-7741-bd22-d7e7b3acd059`), plus the 1-line `##\s+Recently Shipped` heading regex cleanup from the `11.1.0` review warn.

## Context

- `scripts/sync.mjs:68,214,245` emits unquoted `workflow-ref: ${ref}`, which parses as non-string YAML values for refs like `null`, `true`, or `00123`, and accepts malformed Git refs such as `release//bad`, `/leading`, `trailing/`, and `foo.lock`.
- `scripts/lib/roadmap-sync.mjs:395` matches `^## Recently Shipped\s*$` with a single space while `syncRoadmapPlan` and `lintRoadmap` allow `^##\s+`.

## Open questions

None

## Acceptance criteria

- [x] AC1: `renderReusablePlanCheckWorkflow` and `renderReusableTicketDoneWorkflow` emit single-quoted `workflow-ref: '${ref}'` when `ref !== 'main'`. verified: Both renderers emit single-quoted workflow-ref: '<ref>' when ref !== main
- [x] AC2: `--pin <ref>` validation rejects malformed Git refs (`//`, leading/trailing `/`, `.lock`, leading/trailing `.`, `..`, leading `-`, non-allowed characters) via `isValidPinRef(ref)`. verified: isValidPinRef rejects invalid Git refs (//, leading/trailing /, .lock, leading/trailing ., .., leading -, non-allowed chars)
- [x] AC3: `scripts/lib/roadmap-sync.mjs:395` uses `/^##\s+Recently Shipped\s*$/` consistently with `syncRoadmapPlan` and `lintRoadmap`. verified: roadmap-sync.mjs uses /^##\s+Recently Shipped\s*$/ consistently
- [x] AC4: `scripts/tests/distribution-sync.test.mjs` covers quoted scalar refs (`null`, `true`, `00123`) and invalid refs (`release//bad`, `/leading`, `trailing/`, `foo.lock`), and passes along with `commands-roadmap-loop.test.mjs`. verified: distribution-sync.test.mjs + commands-roadmap-loop.test.mjs 58/58 passed

## Steps

- [x] Add `isValidPinRef(ref)` and single-quote emitted `workflow-ref` in `scripts/sync.mjs`. (AC1, AC2)
- [x] Fix `^##\s+Recently Shipped\s*$` in `scripts/lib/roadmap-sync.mjs`. (AC3)
- [x] Add scalar and malformed-ref tests in `scripts/tests/distribution-sync.test.mjs` and verify tests pass. (AC4)

## Risks

Single-quoted YAML strings in GitHub Actions could break if `'` were allowed, which `isValidPinRef` explicitly rejects via `/^[A-Za-z0-9._/-]+$/`.

## Out of scope

`distribution-sync.test.mjs` runtime optimization, `ticket.mjs` dead imports, and `README.md:49` (`11.3.0`).

## Notes

> User approval (2026-12-30): "2" (Seed & `/adw-loop` all Era 11 stabilization milestones with Codex)

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-30 14:04 UTC, Codex (review: warn): AC1-AC4 are satisfied, with a non-blocking compatibility regression rejecting valid Git refs containing intermediate path components ending in a dot (e.g. release./v1). [reviewer: 01a2c743-4cc5-74a0-a81d-7b197485408f]
