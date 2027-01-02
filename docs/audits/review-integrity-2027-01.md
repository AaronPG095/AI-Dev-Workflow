# Review integrity and escaped defect reconciliation

`stats --days 90` reported `selfReviews=6, recentSelfReviews=6` because the total includes six entries in archived November 2026 plans under `docs/plans/archive/2026-11/`. Five were historical tagged self-reviews; the sixth was a stale metadata attribution. Zero occurred after `2026-11-16 14:48 UTC`, when `allowSelfReview: false` was enforced. For a 28-day window, ADW has `0` recent self-reviews.

| Plan | Timestamp (UTC) | Classification |
| --- | --- | --- |
| `ADW-Plan-Review-And-Evidence-Integrity-2026-11` | `2026-11-13 16:57` | Historical pre-enforcement `[self-review: ...]` |
| `ADW-Plan-Versioning-And-Release-Trains-2026-11` | `2026-11-14 12:20` | Historical pre-enforcement `[self-review: ...]` |
| `ADW-Plan-Versioning-And-Release-Trains-2026-11` | `2026-11-14 13:36` | Text says independent review pass; tagged `[self-review: ...]` before enforcement |
| `ADW-Plan-Streamline-GitHub-Actions-Workflows-2026-11` | `2026-11-16 11:36` | Historical pre-enforcement `[self-review: ...]` |
| `ADW-Plan-Fix-Plan-Check-Diff-And-Criteria-Split-2026-11` | `2026-11-16 13:30` | Historical pre-enforcement `[self-review: ...]` |
| `ADW-Plan-Enforce-Independent-Subagent-Reviews-2026-11` | `2026-11-16 14:48` | Attribution bug: final review has `[reviewer: faf669ac-52b3-4777-9fe0-c3ec42ccc138]`; stale `meta.reviewSelfReason` made `repo-stats.mjs` count it as self-review |

## Fleet escaped defects (28-day window)

These are classified by their follow-up relationship; this report does not assume they were caused by self-reviews.

| Source plan -> follow-up plan | Lag and files | Classification |
| --- | --- | --- |
| `[TokenHUD]` `TH-Plan-Core-Correctness-Hardening-2026-12` -> `TH-Plan-Context-Origin-Estimator-2026-12` | `+0.2d`; `ContextOriginEstimator.cs` | Same-day hardening follow-up |
| `[TokenHUD]` `TH-Plan-Harden-refiner-URL-validation-and-diagnose-ticket-done-2027-01` -> `TH-Plan-Add-HandoffRefiner-settings-UI-2027-01` | `+0d`; `MainWindow.xaml`, `MainWindow.xaml.cs` | Same-day follow-up hardening |
| `[Context-Gatekeeper-MCP]` `CGK-Plan-Fix-V1-1-To-V1-5-Review-Findings-2026-12` -> `CGK-Plan-Call-Graph-Blast-Radius-2026-12` | `+0.2d`; `typescript-bindings.ts`, `symbols.ts` | Same-day review-findings fix; post-mortem tracked in ContextPlane `v11.3` |

## Enforcement finding

There is no active post-enforcement self-review gap in ADW: `0` self-reviews occurred after `2026-11-16 14:48 UTC`. This PR fixes only the `repo-stats.mjs` fallback that attributed stale `reviewSelfReason` metadata as a self-review despite an independent progress-log review.
