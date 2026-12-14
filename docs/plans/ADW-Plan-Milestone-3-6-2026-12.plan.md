---
title: Plan - Feature: Milestone 3.6
ticket: local://ADW:ADW-Plan-Milestone-3-6-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-3-6-2026-12
agent: Codex
---
# Milestone 3.6

## Summary

Implement Milestone 3.6.0 (Phases 19–22): `scripts/lib/verifiable-evidence.mjs` with `createProvenanceRecord()`, `verifyProvenanceRecord()`, `verifyReviewProvenance()`, `checkContractCompatibility()`, and `rehearseRelease()`, registered in `scripts/workflow-manifest.json`, plus unit tests, `docs/ROADMAP.md` closeout, and `README.md` update.

## Context

We will create `scripts/lib/verifiable-evidence.mjs` (registered in `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs`), add unit tests in `scripts/tests/commands.test.mjs`, and close out `3.6.0` in `docs/ROADMAP.md` and `README.md`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `scripts/lib/verifiable-evidence.mjs` exports `createProvenanceRecord()`, `verifyProvenanceRecord()`, `verifyReviewProvenance()`, `checkContractCompatibility()`, and `rehearseRelease()`.
- [ ] AC2: `scripts/workflow-manifest.json` and `scripts/tests/distribution-sync.test.mjs` include the new module (`26` ESM modules).
- [ ] AC3: `docs/ROADMAP.md` marks 3.6.0 Shipped, `README.md` updates to `3.6.0`, and `node --test scripts/tests/commands.test.mjs` passes.

## Steps

- [ ] Create `scripts/lib/verifiable-evidence.mjs` and register in `scripts/workflow-manifest.json` + `scripts/tests/distribution-sync.test.mjs` (AC1, AC2)
- [ ] Update `docs/ROADMAP.md`, `README.md`, and `scripts/tests/commands.test.mjs` (AC3)

## Risks

Altered inputs or stale review approvals could pass verification; mitigate by hashing inputs in `createProvenanceRecord()` and checking `review.revision === currentRevision` in `verifyReviewProvenance()`.

## Out of scope

Remote CI runner provisioning.

## Notes

Approved by user ("Loop through 3.5 and 3.6 using Codex.").

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
