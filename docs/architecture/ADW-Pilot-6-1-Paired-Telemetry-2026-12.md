# Milestone 6.1 Paired Pilot Telemetry Evidence (Codex Efficiency)

Date: 2026-12-22

**Decision: reject**

## Reasons
- correctness-regressed

## Results

| Metric | Baseline | Integrated |
| --- | ---: | ---: |
| Cost USD | 0.104824 | 0.133116 |
| Latency ms | 43942 | 68466 |
| Correctness Rate | 1 | 0.5 |

## Deltas

- costSavingsPct: -26.99%
- latencyDeltaPct: 55.81%
- correctnessDelta: -0.5
- Privacy violations: 0
- Pair count: 2

## Notes

- Source: `docs/architecture/ADW-Codex-Efficiency-Pilot-2026-12-data.json` (normalized token-proportional cost proxy at $1/M tokens; first candidate failed correctness, corrected retry passed).
- Comparable Antigravity telemetry remains unavailable, so the deterministic decision is **reject**.
