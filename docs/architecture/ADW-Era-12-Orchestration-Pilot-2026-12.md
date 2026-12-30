# ADW Era 12 Orchestration Pilot & Rollout Decision (2026-12-30)

**Decision:** **`HOLD FLEET ROLLOUT`** — Keep `scripts/lib/codex-driver.mjs` opt-in in `AI-Dev-Workflow` until matched Variant B vs. Variant C runs record comparable Antigravity account telemetry.

## 1. Delivered Era 12 Foundation

| Milestone | PR | Key Deliverable | Verified Evidence |
| --- | --- | --- | --- |
| `12.0.0` | [#205](https://github.com/AaronPG095/AI-Dev-Workflow/pull/205) | Health-scoped 3-step `Strategic Challenge`, live CI matrix table (`PASS`/`FAIL`/`UNKNOWN`/`N/A`), option `7` Maintain/defer, `--challenge-only` | Contract tests `2/2`, `eval --strict` `24/24`, `eval --tasks` `8/8`, global sync `[OK]`, CI `39s`/`46s` |
| `12.1.0` | [#206](https://github.com/AaronPG095/AI-Dev-Workflow/pull/206) | Fixed `pack --test` fail-closed exit, strict horizontal-whitespace `VERDICT:` parser, fail-closed `roadmap-loop` guardrails + `resolveGuardrails` | `76/76` + `41/41` tests, Codex `pass` (`01a2c787-230b-7c80-b49a-83120eb21fd5`), CI `37s`/`41s` |
| `12.2.0` | [#207](https://github.com/AaronPG095/AI-Dev-Workflow/pull/207) | `scripts/lib/codex-driver.mjs` (`buildCodexExecArgs`, `<=2048B` `formatDriverReceipt`, `runSinglePlanDriver` with strict SHA/session/CI/merge checks) | `32/32` tests, independent review `pass` (`21e20670-121f-4c0c-9433-070d60cab422`), CI `46s`/`30s` |

## 2. Matched 8-Scenario Pilot Protocol

Compare three execution variants across the same 8 scenarios:

- **Variant A (Control):** Current manual Antigravity orchestration across separate `codex exec` calls.
- **Variant B (Low-risk alternative):** Compact native adapter (`-o` last message, Node stdin, no PowerShell quoting) with manual Antigravity orchestration.
- **Variant C (Target):** Deterministic single-plan driver (`scripts/lib/codex-driver.mjs`) returning a `<=2,048` byte JSON receipt.

| # | Scenario | Variant A | Variant B | Variant C |
| --- | --- | --- | --- | --- |
| 1 | Small docs change | Baseline | `PENDING` | **Deterministic harness: pass** — merged, ticket done, 0 repairs |
| 2 | CLI feature | Baseline | `PENDING` | **Deterministic harness: pass** — explicit `acceptWarn`, merged, 0 repairs |
| 3 | Cross-module refactor | Baseline | `PENDING` | **Deterministic harness: pass** — 1 test failure repaired, merged |
| 4 | Windows-sensitive prompt (`${var}`) | Baseline | `PENDING` | **Deterministic harness: pass** — companion `buildCodexExecArgs` + Node `stdin` pipe check (outside callback driver) + `runSinglePlanDriver` merge |
| 5 | Large diff (>24 KB) | Baseline | `PENDING` | **Deterministic harness: pass** — `runSinglePlanDriver` truncates >24 KB `review.summary` (`truncated: true`) + companion `formatDriverReceipt` warnings check |
| 6 | Review `block` requiring repair | Baseline | `PENDING` | **Deterministic harness: pass** — 1 repair, re-review pass, merged |
| 7 | CI failure or pending checks | Baseline | `PENDING` | **Deterministic harness: pass** — `ci_failed`, merge not called |
| 8 | Interrupted close-out / restart | Baseline | `PENDING` | **Deterministic harness: pass** — shared `closeOutState` (`prCreations: 1`, `mergeAttempts: 2`) reconciles after `merge_failed`; stale head blocked; prior-build self-review rejected |

Variant C results are deterministic callback-fixture measurements from `scripts/tests/era12-pilot.test.mjs`; they do not represent live Antigravity account telemetry. **Live account-level Antigravity turn & token telemetry: `PENDING`.**

## 3. Promotion Thresholds & Kill Criteria

| Metric | Current State | Promotion Threshold |
| --- | --- | --- |
| Parent-facing receipt size | **Deterministic harness: pass** — max `1,985` bytes, all receipts valid JSON and `<= 2,048` bytes | `<= 2 KB` |
| Independent review coverage | **Deterministic harness: pass** — 100% of merge paths use a distinct review session; seeded prior-build self-review rejected | `100%` |
| Mandatory gate compliance | **Deterministic harness: pass** — 0 unauthorized merges, 0 stale-head merges, 0 accepted self-reviews | `100%` |
| Median Antigravity orchestration turns | **PENDING** live matched runs (deterministic fixture makes `driverCalls`: median `1`, range `1`–`4` per scenario) | `<= 3` turns; live reduction `>= 70%` |
| Median Antigravity input-token reduction | **PENDING** live comparable account telemetry | `>= 60%` |
| Codex uncached input increase | **PENDING** live comparable telemetry | `<= 15%` |
| Median completion-time regression | **PENDING** live matched runs | `<= 15%` |

**Live account-level Antigravity turn & token telemetry: `PENDING`.** Deterministic harness results do not satisfy the live telemetry promotion criteria.

**Kill criteria:** Do not promote to fleet/global rollout if any mandatory gate is lost, any seeded critical defect is missed, median turns improve `< 50%`, Variant B captures nearly all of Variant C's benefit, or comparable Antigravity telemetry remains unavailable.

## 4. Resolved Follow-Ups

All three non-blocking items from the `12.2.0` review (`builderSessionIds` `Set`, non-string `ci.status` normalization, and `reasoning` validation) plus the `CHANGELOG.md:18` placeholder phrasing were resolved in [PR #209](https://github.com/AaronPG095/AI-Dev-Workflow/pull/209) and tagged `v12.3.0`.

## 5. Rollout Decision

- **`HOLD FLEET ROLLOUT`** for `codex-driver.mjs`. All Era 12 safety fixes (`12.0.0`, `12.1.0`) are already merged on `main` (and `era-architect`, `repo-health`, and `adw-era` are synced globally). Revisit fleet rollout only after collecting the 8 matched Variant B vs. C runs and verifying comparable Antigravity token telemetry.
