---
title: Plan - Spike: Independent Verifier Comparison
ticket: local://ADW:ADW-Plan-Independent-Verifier-Comparison-2026-11
status: shipped
appetite: S
timebox: 2h
devTicketKey: ADW:ADW-Plan-Independent-Verifier-Comparison-2026-11
agent: Codex
branch: codex/independent-verifier-comparison
worktree: AI-Dev-Workflow
startedAt: 2026-11-29
reviewedBy: Codex
reviewVerdict: pass
reviewSession: /root/spike_closeout_review
reviewModel: gpt-6.2-sol
baseBranch: main
reviewFingerprint: 73557f16f54238d59bded0255432d1bb38defb6c913224826351d348448cd20d
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/66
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

- [x] AC1: Three pinned cases have a documented source, independently established expected outcome, and replayable scenario. The reviewer inputs omit the expected findings. verified(test): Pinned three fixtures by SHA-256 and replayed the historical routing and fixer behavior against original Git sources.
- [x] AC2: Each case has three fresh reviewer outcomes with controlled inputs, a recorded verdict and findings, elapsed time, and usage if available. Report evidence and limits. verified(test): Scored nine fresh reviewer sessions and three independent check receipts. All three arms correctly decided all cases.
- [x] AC3: Record the go/no-go decision and justify it against the agreed threshold. verified(inspect): Findings table records zero incremental catches, zero false blocks on the control, usage limits, and the decision to keep the four roles.

## Steps

- [x] Prepare and pin the cases and scorecard before dispatch. (AC1) verified(test): Pinned three fixtures by SHA-256 and replayed the historical routing and fixer behavior against original Git sources.
- [x] Run the three review approaches within the two-hour budget. Repeat a decisive gain in fresh contexts if observed. (AC2) verified(test): Scored nine fresh reviewer sessions and three independent check receipts. All three arms correctly decided all cases.
- [x] Record the result table, limitations, and recommendation. (AC3) verified(inspect): Findings table records zero incremental catches, zero false blocks on the control, usage limits, and the decision to keep the four roles.

## Findings & Recommendation

**Decision: No verifier pilot.** The packet-first reviewer, reviewer-led execution, and verifier-assisted review each caught both material defects and passed the clean control. Targeted execution corroborated the findings and changed zero verdicts. A repeat was reserved for an incremental win, so there was no qualifying result to repeat.

| Pinned case | Packet first | Reviewer runs the check | Separate verifier runs the check |
| --- | --- | --- | --- |
| A. Correct fixer handoff | Pass, 7.5 s | Pass, 11.1 s | Pass, 12.4 s |
| B. Optional config read aborts downstream test | Block, 9.9 s | Block, 15.3 s | Block, 13.8 s |
| C. Fixer brief instructs fixer to self-stamp | Block, 10.9 s | Block, 9.0 s | Block, 10.7 s |

Times are reviewer-reported tool wall times and include tool overhead. They do not measure end-to-end session latency. The delegated arm used three additional agent sessions. Their `node verify.mjs` subprocesses took 0.257 s, 0.270 s, and 0.242 s respectively. Session token and billing data were unavailable.

### Evidence and replay

- All nine scored reviews were fresh GPT-6.2 Sol medium sessions. Each arm saw the same final packet and candidate source for its case. Initial case A packet-first and reviewer-led runs had exposed targeted output in the draft packet. Both reviews were discarded and rerun in new sessions after the output was removed from all packets.
- Cases A and C use reduced excerpts of the fixer brief. On the original CLI sources at `681f76d` and `8361cb6`, the ordinary `step command supports` test passed. Running `step --role fixer` on a blocked plan showed the pre-fix self-stamp command at `681f76d` and the independent handoff at `8361cb6`. This tests the brief's instruction. It does not establish that a self-issued verdict can pass the workflow gate.
- Case B reproduces the unconditional read introduced at `5404389` and guarded at `2f092f5`. With the optional root example config omitted, the original `role-to-model routing` test failed with `ENOENT` on the first revision and passed on the second. The required config stayed present.
- For each reduced case, `node verify.mjs` ran the ordinary and targeted scenarios. All ordinary checks passed. Targeted exit codes were 0, 1, and 1. The saved scratch inputs use `candidate.mjs`, `packet.md`, and `verify.mjs` in each case. The fixture digest is SHA-256 over the three lowercase file hashes in that order, joined by line feeds.
- To replay the historical routing test, copy `scripts/ticket.mjs`, `scripts/ticket.test.mjs`, `scripts/ticket.config.json`, and `scripts/workflow-manifest.json` from each case B revision into a fresh directory with the same paths. Leave out the root example config and run `node --test --test-name-pattern="role-to-model routing" scripts/ticket.test.mjs`. For cases A and C, use a checkout of each linked revision and a local plan with a blocked review. Run `node scripts/ticket.mjs step "<plan-path>" --role fixer` and inspect the handoff line. The local companion archive `adw-verifier-spike.zip` holds the exact reduced inputs.

| Case | Fixture digest |
| --- | --- |
| A | `7f1838a15a9336dfd5a28fef3c641144cf6303e7aa52b34ca10f6e0a640cc1fa` |
| B | `9e8257be9b8b1c139b57f27457a1d7461e523426c2e9f5db71069a5aa83239a0` |
| C | `426e8f41173a41cea6aa3eada80fc1f880ac452897c0aba99288924845655e73` |

The sample is small, A and C exercise the same behavior, and both defects were visible in the source. This supports keeping focused execution available to the existing reviewer. Revisit the question when a real change requires a distinct environment or a runtime check that reviewers repeatedly miss.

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

### Scoring protocol

- Use the same review packet, readable candidate sources, GPT-6.2 Sol medium, and narrow read-only scope in all arms. Use a fresh reviewer session for every case and arm.
- Match the execution arms by running the same scenario once. In one arm the reviewer runs it. In the other arm a separate session runs it and provides only a factual receipt. Measure the time of both sessions for that arm.
- Score a material defect only when the verdict identifies the preselected failure and its cause or affected behavior. Record unsupported blocking findings separately. Record elapsed time and visible tool usage, with model usage marked unavailable when the host does not expose it.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-11-29 12:21 UTC, Codex (review: pass): Verified all three pinned fixture digests and replay outcomes, historical Git evidence, and the companion replay archive. No incremental verifier gain. [reviewer: /root/spike_closeout_review] (model: gpt-6.2-sol)
- 2026-11-29 12:21 UTC, Codex (handoff): Done: Completed the comparison within the timebox, recorded the no-pilot decision, and independently reviewed the replay evidence.; Next: Publish the results-only PR and confirm CI.; Open: none; Tree: 1 dirty file(s)
