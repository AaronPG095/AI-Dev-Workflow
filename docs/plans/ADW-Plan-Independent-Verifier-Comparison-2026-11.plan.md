---
title: Plan - Spike: Independent Verifier Comparison
ticket: local://ADW:ADW-Plan-Independent-Verifier-Comparison-2026-11
status: planned
appetite: S
timebox: 2h
devTicketKey: ADW:ADW-Plan-Independent-Verifier-Comparison-2026-11
agent: Codex
---
# Independent Verifier Comparison

## Summary

Compare packet-first review, reviewer-led targeted execution, and review supported by a separate verifier. Record whether the extra role finds a material defect after an existing reviewer gets access to the same targeted scenario.

## Context

PR #65 shipped independent re-review and focused reviewer inspection. PR #44 documented the downstream compatibility regression introduced by #43 when the optional example config was absent. Use that historical case alongside a clean control and a known behavior regression missed by routine coverage.

## Open questions

None.

## Hypothesis

A separate verifier may change a correct review decision when verification requires observing behavior. An opt-in pilot requires a material defect missed by reviewer-led execution, confirmation in a fresh repeat, and no false block on the clean control.

## Acceptance criteria

- [ ] AC1: Three pinned cases have a documented source, independently established expected outcome, and replayable scenario. The reviewer inputs omit the expected findings.
- [ ] AC2: Each case has three fresh reviewer outcomes with controlled inputs, a recorded verdict and findings, elapsed time, and usage if available. Report evidence and limits.
- [ ] AC3: Record the go/no-go decision and justify it against the agreed threshold.

## Steps

- [ ] Prepare and pin the cases and scorecard before dispatch. (AC1)
- [ ] Run the three review approaches within the two-hour budget. Repeat a decisive gain in fresh contexts if observed. (AC2)
- [ ] Record the result table, limitations, and recommendation. (AC3)

## Findings & Recommendation

Record time-boxed experiment findings here after scoring the blinded reviews.

## Risks

Answers can leak through fixture names, test output, or previous sessions. Use neutral names and a common reviewer packet per case, keep expected findings with the scorer, and keep targeted evidence limited to the two execution approaches. Three cases provide directional evidence.

## Out of scope

Production role or routing changes, new workflow gates, CI base-drift preflight, and downstream rollout.

## Notes

Aaron approved the verifier spike with “Approved.”

> Next, run a two-hour verifier experiment.
>
> Use three pinned cases: a clean change, the historical downstream failure when `ticket.config.example.json` was absent, and a behavior regression the routine suite misses. Give each case to three fresh sessions with the same model, reasoning effort, diff, and review packet. Keep the expected findings out of the prompts.
>
> Pilot a verifier only if a fresh repeat confirms that it catches a material issue the reviewer with targeted execution misses, without blocking the clean case.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
