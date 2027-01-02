# Workflow Outcome Reconciliation — 2027-01-02 (`13.1.0`)

Deterministic manual sample of **10 real completed `AI-Dev-Workflow` plans** validating end-to-end correlation before any further outcome-automation code is added.

> **Disclosure:** Per-plan live Antigravity account token counts remain **`UNKNOWN`** (`HOLD FLEET ROLLOUT` preserved on `scripts/lib/codex-driver.mjs`).

| # | Plan | `startedAt` | `completedAt` | Review Attempts | Verdict | Reviewer | Escaped (14d) | Antigravity Tokens |
| ---: | --- | --- | --- | ---: | --- | --- | ---: | --- |
| 1 | `ADW-Plan-System-Radar-App-Scope-And-Tool-Roadmap-2027-01` | `2027-01-02` | git fallback (`0d`) | 1 | `pass` | Gemini | 0 | `UNKNOWN` |
| 2 | `ADW-Plan-Outcome-Attribution-And-Cycle-Time-Coverage-2027-01` | `2027-01-02` | git fallback (`0d`) | 2 | `warn` | Codex | 0 | `UNKNOWN` |
| 3 | `ADW-Plan-System-Radar-Ecosystem-Gap-Tool-Evaluation-2027-01` | `2027-01-02` | git fallback (`0d`) | 1 | `pass` | Gemini | 0 | `UNKNOWN` |
| 4 | `ADW-Plan-Watchlist-Guardrails-And-Defect-Noise-Filter-2027-01` | `2027-01-02` | git fallback (`0d`) | 1 | `pass` | Gemini | 0 | `UNKNOWN` |
| 5 | `ADW-Plan-Fleet-Registration-Guardrails-And-Stale-Plan-Accuracy-2027-01` | `2027-01-02` | git fallback (`0d`) | 1 | `pass` | Gemini | 0 | `UNKNOWN` |
| 6 | `ADW-Plan-System-Radar-Skill-2027-01` | `2027-01-02` | git fallback (`0d`) | 2 | `pass` | Gemini | 0 | `UNKNOWN` |
| 7 | `ADW-Plan-Milestone-13-0-Era-12-Matched-Pilot-Measurement-2026-12` | `2026-12-30` | git fallback (`0d`) | 1 | `pass` | Codex | 0 | `UNKNOWN` |
| 8 | `ADW-Plan-Era-12-Follow-Up-Cleanup-2026-12` | `2026-12-30` | git fallback (`0d`) | 3 | `pass` | Codex | 0 | `UNKNOWN` |
| 9 | `ADW-Plan-Milestone-12-3-Matched-Pilot-And-Rollout-Decision-2026-12` | `2026-12-30` | git fallback (`0d`) | 1 | `pass` | Gemini | 0 | `UNKNOWN` |
| 10 | `ADW-Plan-Milestone-12-2-Single-Plan-Deterministic-Orchestration-2026-12` | `2026-12-30` | git fallback (`0d`) | 4 | `pass` | Gemini | 0 | `UNKNOWN` |

## Findings
- **Review correlation:** `10/10` plans have independent reviewer provenance (`3` Codex, `7` Gemini); `0/10` self-reviews.
- **Cycle-time correlation:** `10/10` plans correlate via `startedAt` + git close-out commit timestamp (`completedAt` frontmatter is consistently omitted in local tracker mode).
- **Escaped-defect isolation:** `metaStartMs` is now preserved in `enrichedPlans` so inferred `firstCommitDateByFile` fallbacks cannot shift the 14-day escaped-defect window.
- **Remaining gap:** Live per-plan Antigravity account token counts remain `UNKNOWN` (no new daemon/DB added; revisit only after real matched Variant B vs. C runs supply account readings).
