---
title: Plan - Feature: Workflow V5 Takeover And Templates
ticket: local://ADW:ADW-Plan-Workflow-V5-Takeover-And-Templates-2026-12
status: planned
priority: 
state: 
due: 
appetite: M
version: 0.9.0
impact: minor
dependsOn: 
blueprint: docs/architecture/ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md
devTicketKey: ADW:ADW-Plan-Workflow-V5-Takeover-And-Templates-2026-12
agent: Codex
---
# Workflow V5 Takeover And Templates

## Summary

Implement Slice B of Workflow V5. Give incoming agents a CLI handoff brief, standardize document and Bug scaffolds, and show hook block counts by client.

## Context

See architecture blueprint: `docs/architecture/ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`

## Open questions

None.

## Acceptance criteria

- [ ] AC1: `ticket.mjs takeover` prints a zero-token handoff brief. Byte-identical takeover skills are registered in the workflow manifest, universal cleanup, and global installer.
- [ ] AC2: Blueprint and ADR commands load their respective Markdown templates, which sync copies via the workflow manifest.
- [ ] AC3: `new --type Bug` includes Reproduction (Red Command), Root Cause, and Regression Test sections.
- [ ] AC4: Runtime hook exit-2 blocks append JSONL to `.git/adw-telemetry.jsonl`, and `stats` reports Hook blocks by client.
- [ ] AC5: README and T1.5 fixture describe takeover. Unit tests cover takeover, Bug plans, templates, and skill parity. The ticket suite and bundle-only sync check pass.

## Steps

- [ ] Implement the takeover brief and distribute the takeover skill (AC1)
- [ ] Scaffold blueprints and ADRs from managed templates (AC2)
- [ ] Add Bug-specific plan sections (AC3)
- [ ] Log hook blocks and aggregate them in stats (AC4)
- [ ] Document changes, add regression coverage, and run both verification commands (AC5)

## Risks

Missing templates or skill registration could break downstream installs. Exercise the scaffold commands and verify the bundled files. Keep telemetry failures from changing hook enforcement.

## Out of scope

Slices C and D, remote rollout, and PR publication.

## Notes

> Good, then plan approved.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-03 10:20 UTC, Codex (handoff): Done: Scaffolded the approved Slice B plan, passed lint, and created the local ticket; Next: Commit the plan on the current feature branch, then start the ticket; Open: Git metadata is read-only in this session. Git add failed to create .git/index.lock.; Tree: 1 dirty file(s)
