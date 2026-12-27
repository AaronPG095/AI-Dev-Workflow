---
title: Plan - feature: Milestone 9.0 Stabilization Attestation and Fast Tests
ticket: local://ADW:ADW-Plan-Milestone-9-0-Stabilization-Attestation-and-Fast-Tests-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-9-0-Stabilization-Attestation-and-Fast-Tests-2026-12
agent: Codex
---
# Milestone 9.0 Stabilization Attestation and Fast Tests

## Summary

Stabilize Era 9's foundation by clearing all five `P1` findings from the `YELLOW` repo-health audit (`e7b91ce`): canonical key-sorting in `gate-attestation.mjs`, `reviewSession` propagation in `review-ship.mjs`, reachable `maxConsecutiveRepeats` circuit-breaker handling in `roadmap-loop.mjs`, checklist deduplication in `roadmap-sync.mjs`, and junction/symlink pooling for `scripts/lib` in `scripts/tests/helpers.mjs` to cut test-suite runtime ≥35% from 113.4s.

## Context

- `scripts/lib/gate-attestation.mjs:19` — `canonicalPayload()` serializes `attestation.tests ?? {}` without sorting nested object keys.
- `scripts/lib/commands/review-ship.mjs:566` — `reviewerId` reads `plan.meta.reviewedBy` (agent name) instead of `plan.meta.reviewSession` (`--reviewer-id`).
- `scripts/lib/roadmap-loop.mjs:271-276` — `runRoadmapLoop()` breaks on first failure before `maxConsecutiveRepeats` can trigger.
- `scripts/lib/roadmap-sync.mjs:121-225` — `syncRoadmapPlan()` and `promoteCompletedMilestone()` can emit duplicate `- [x]` plan-path bullets in `## Recently Shipped`.
- `scripts/tests/helpers.mjs` — repeated `cpSync` of `scripts/lib` slows full test suite to `113.4s` across 253 tests.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `canonicalPayload()` in `scripts/lib/gate-attestation.mjs` recursively sorts object keys at every nesting depth so reordered `tests` keys verify identically.
- [ ] AC2: `check --attest` in `scripts/lib/commands/review-ship.mjs` populates `reviewerId` from `plan.meta.reviewSession || plan.meta.reviewedBy || null`.
- [ ] AC3: `runRoadmapLoop()` supports opt-in retry/continue-on-failure (`continueOnError` / `maxRetriesPerPlan`) wired to `breaker.record({ signature })` so `maxConsecutiveRepeats` trips with `stoppedReason: 'circuit-breaker'` and exposes `breaker` snapshot.
- [ ] AC4: `syncRoadmapPlan()` and `promoteCompletedMilestone()` deduplicate checklist bullets by canonical plan path with regression tests.
- [ ] AC5: `scripts/tests/helpers.mjs` uses directory junction/symlink for `scripts/lib` by default (with `{ copyLib: true }` opt-in) cutting full test suite runtime ≥35% from 113.4s with 0 failures and passing `GREEN` re-audit gate.

## Steps

- [ ] Implement recursive `canonicalize()` in `gate-attestation.mjs` (AC1)
- [ ] Populate `reviewerId` from `plan.meta.reviewSession` in `review-ship.mjs` (AC2)
- [ ] Add opt-in retry/continue-on-failure and breaker snapshot in `roadmap-loop.mjs` (AC3)
- [ ] Deduplicate checklist lines by canonical plan path in `roadmap-sync.mjs` (AC4)
- [ ] Switch `helpers.mjs` `scripts/lib` provisioning to junction/symlink with `{ copyLib: true }` opt-in (AC5)
- [ ] Add regression tests, update `CHANGELOG.md` and `ticket.config.json`, verify full suite + `GREEN` gate (AC1–AC5)

## Risks

- A test mutating files inside `root/scripts/lib` could affect the live repo through a junction/symlink. Mitigate by searching `scripts/tests/` for writes into `scripts/lib` and passing `{ copyLib: true }` for any such test.
- Changing `runRoadmapLoop()` default fail-fast behavior could break existing tests. Mitigate by defaulting `continueOnError: false` and `maxRetriesPerPlan: 0`.

## Out of scope

- `in-toto/Statement/v1` provenance and `--verify-attestation` (deferred to 9.1.0).
- MCP prompts, live state resources, and command-module splits (deferred to 9.2.0).
- `## Backlog (Unassigned)` items.

## Notes

- Approved by user: `"adw-loop through all using codex"`.
- Codex routing: builder/fixer `gpt-6-luna` (`medium`), reviewer `gpt-6.3-astra` (`medium`).

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
