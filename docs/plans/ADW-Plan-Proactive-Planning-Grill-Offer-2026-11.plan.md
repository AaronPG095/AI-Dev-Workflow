---
title: Plan - Feature: Proactive Planning Grill Offer
ticket: local://ADW:ADW-Plan-Proactive-Planning-Grill-Offer-2026-11
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: none
dependsOn: 
devTicketKey: ADW:ADW-Plan-Proactive-Planning-Grill-Offer-2026-11
agent: Codex
branch: codex/proactive-planning-grill-offer
worktree: AI-Dev-Workflow
startedAt: 2026-11-29
reviewedBy: Codex
reviewVerdict: pass
reviewSession: /root/reviewer
reviewModel: gpt-6.2-sol
baseBranch: main
reviewFingerprint: ae832030e8035bd6b16182678e3c0c1fe32df9c29e222a0a018c31c216f7d179
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/67
---
# Proactive Planning Grill Offer

## Summary

Make the workflow proactively offer a planning stress test and let the user choose the format or continue. Carry the prompt into downstream repositories through the existing sync template.

## Context

AGENTS.md defines the planning gate. Both dev-workflow skill copies expand the process. scripts/sync.mjs renders the downstream AGENTS.md section in both distribution modes, and scripts/ticket.test.mjs checks the generated section and its length.

## Open questions

None.

## Acceptance criteria

- [x] AC1: The core instructions and mirrored skills offer both grilling formats and continuing before approval on every new project and again at consequential later decisions. verified(inspect): Compared the core instructions and both byte-identical skills for both offer triggers and all three choices.
- [x] AC2: The skill uses the selected format only after the user chooses it and describes equivalent behavior when the named skill is unavailable. verified(inspect): Read the skill consent, skip, and equivalent unavailable-skill behavior in both copies.
- [x] AC3: Both sync modes produce the offer in downstream AGENTS.md within the existing size budget, and the README documents the workflow. verified(test): K1 passes in both modes under 2000 characters, fresh sync smoke tests pass in both modes, and README matches the offer.

## Steps

- [x] Update the canonical instructions and the mirrored dev-workflow skill copies (AC1, AC2).
- [x] Update the shared sync renderer and README, extend the sync regression check, and run verification (AC3).

## Risks

The prompt could reach only one distribution mode or exceed the generated section budget. The sync test and existing budget check cover those regressions. The skill explains when a later decision merits a fresh offer.

## Out of scope

New CLI controls, skill installation, and fleet-wide rollout.

## Notes

Aaron approved the following plan on 2026-11-29 with “Agreed.”

> 1. **Offer it automatically.** Whenever we start or plan a new project, ask before plan approval whether you want `grill-me` one question at a time, `grill-me-list` as a batch, or to continue. Offer it again if a consequential decision comes up later, and name the decision worth stress-testing.
> 2. **Follow your choice.** Start after you choose a format. If the client lacks the selected skill, use the same question format directly. If you skip, continue with the workflow.
> 3. **Publish and verify it.** Update `AGENTS.md`, both mirrored `dev-workflow` skills, the downstream sync template, and the README. Verify that the generated guidance includes the offer and run the workflow’s test suite.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-11-29 18:46 UTC, Codex (review: pass): Independent review confirmed both triggers, user choice and fallback, and both sync modes. No actionable findings. Parent verification passed the full suite. [reviewer: /root/reviewer] (model: gpt-6.2-sol)
- 2026-11-29 18:46 UTC, Codex (handoff): Done: Implemented and independently reviewed the planning offer. Full ticket suite and both downstream sync smoke checks passed.; Next: Publish the dedicated PR and merge after GitHub checks pass.; Open: none; Tree: 1 dirty file(s)
