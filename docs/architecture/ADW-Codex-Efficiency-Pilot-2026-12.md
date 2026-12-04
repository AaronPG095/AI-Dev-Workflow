# Codex Efficiency Pilot · December 2026

**Decision: Keep wider rollout on hold.** The corrected Gatekeeper path reduced tool output on the matched audit, but the first candidate failed all five thresholds. The retry met four thresholds and missed the directional uncached-input target, consuming more uncached input than the control. This pilot does not establish lower account usage.

## Protocol

- Host: local Codex desktop. Worker: fresh GPT-6 Luna high for each run. Input revision: `05e930058509edfb944d6aa0a5615ee9b82ef614`.
- Workload: inspect the pinned Codex routing profile and return the planner, builder, reviewer, and local support settings. Expected facts were Sol medium for planner and reviewer, Luna high for builder, and local privacy with `commit_msg`, `log_trim`, and `classify`.
- Control: one bounded shell read of the Codex profile. Candidate: one Context Gatekeeper compact call with field projection. The first attempt selected the wrong config object. The retry specified the exact profile path and returned the same facts, with the three role entries nested under a roles key.
- Thresholds frozen after the control and before the first candidate: identical verified facts, at most two model requests, at most 710 tool-output characters, at most 44 seconds, and a directional uncached-input target of 1,378 tokens or less. Cache state was not controlled.

## Recorded outcomes

Run-level measurements and threshold results are available in the [sanitized aggregate evidence](ADW-Codex-Efficiency-Pilot-2026-12-data.json).

| Run | Facts | Model requests | Tool calls | Polls | Tool-output characters | First input tokens | Cached input tokens | Uncached input tokens | Output tokens | Seconds |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Control | Pass | 2 | 1 | 0 | 888 | 25,348 | 50,176 | 1,451 | 785 | 21.971 |
| Compact, first attempt | Fail | 3 | 2 | 0 | 1,797 | 25,352 | 62,848 | 15,949 | 2,156 | 49.266 |
| Compact, corrected retry | Pass | 2 | 1 | 0 | 428 | 25,433 | 37,888 | 13,624 | 651 | 19.200 |

The successful retry reduced tool-output characters by 51.8%. Its total input was 51,512 tokens versus 51,627 for the control. Uncached input rose by 12,173 tokens while cached input fell by 12,288. This natural-cache comparison cannot establish a metered usage improvement. The compact path completed one of its two attempts. With this sample, no reliability or tail-latency claim is warranted.

Codex recorded these runs under session prefixes `01a241fa` (control), `01a241fe` (first candidate), and `01a241ff` (retry). Counts come from cumulative host token records, with uncached input calculated as input minus cached input. The table covers workers only and does not include parent orchestration. Tool-output lengths use the logged envelope representation consistently for all runs. Account allowance deltas were excluded because the account and parent were not isolated.

## Local routing and remaining coverage

Separately, all three prepared support requests used explicit local privacy through the Local LLM Router and passed validation on Ollama `gemma4:e2b`. This was a category smoke test rather than a paired usage comparison; local smoke token and runtime counters were not collected. No verified-free remote request was sent. Native direct polling is still unenforced. Comparable Antigravity telemetry was unavailable, so parity remains open.

Keep the new workflows in scoped use. A rollout decision needs multiple pre-registered paired tasks, controlled or separately stratified cache states, equivalent independent verification, and parent and worker usage recorded separately. Include a downstream pilot under its own scoped approval before global installation or fleet writes.
