---
title: Plan - Feature: Era 12 Follow-Up Cleanup
ticket: local://ADW:ADW-Plan-Era-12-Follow-Up-Cleanup-2026-12
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Era-12-Follow-Up-Cleanup-2026-12
agent: Gemini
---
# Era 12 Follow-Up Cleanup

## Summary

Close the 4 minor non-blocking follow-ups from Era 12 reviews (`scripts/lib/codex-driver.mjs` and `CHANGELOG.md:18`) before tagging `v12.3.0`.

## Context

- `scripts/lib/codex-driver.mjs:130,140,159` tracks only the latest `builderSessionId` rather than a `Set` of all prior build/fix session IDs.
- `scripts/lib/codex-driver.mjs:180` ignores non-string `ci.status` values when `ci.ok === true`.
- `scripts/lib/codex-driver.mjs:19` interpolates `reasoning` into a TOML string without validating against quotes/newlines.
- `CHANGELOG.md:18` phrasing `(rejecting pass|warn|block and multiline verdicts)` should clarify `(rejecting the literal placeholder \`pass|warn|block\` and multiline verdicts)`.

## Open questions

None

## Acceptance criteria

- [ ] AC1: `runSinglePlanDriver()` tracks all prior build/fix session IDs in a `Set` and blocks self-review against any prior ID.
- [ ] AC2: `runSinglePlanDriver()` rejects non-string `ci.status` values (when `ci.status !== undefined`) as `ci_failed`.
- [ ] AC3: `buildCodexExecArgs()` validates `reasoning` matches `/^[A-Za-z0-9_-]+$/` (throws `TypeError` otherwise) to prevent malformed TOML.
- [ ] AC4: `CHANGELOG.md:18` clarifies literal placeholder phrasing, and regression tests in `scripts/tests/codex-driver.test.mjs` pass.

## Steps

- [ ] Update `scripts/lib/codex-driver.mjs` for AC1, AC2, and AC3. (AC1, AC2, AC3)
- [ ] Clarify `CHANGELOG.md:18` and add regression tests in `scripts/tests/codex-driver.test.mjs`. (AC4)
- [ ] Run `codex-driver.test.mjs` and `roadmap lint --strict`. (AC4)

## Risks

Restricting `reasoning` to `/^[A-Za-z0-9_-]+$/` could reject future effort names containing other characters; all valid Codex effort values (`low`, `medium`, `high`, `xhigh`) match.

## Out of scope

No fleet rollout, no changes to `docs/ROADMAP.md` backlog, no new features.

## Notes

> User approval (2026-12-30): "Finish all, clean up/follow-ups. Do 1, 2, and then 3."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
