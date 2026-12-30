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
| 1 | Small docs change | Baseline | `PENDING` | `PENDING` |
| 2 | CLI feature | Baseline | `PENDING` | `PENDING` |
| 3 | Cross-module refactor | Baseline | `PENDING` | `PENDING` |
| 4 | Windows-sensitive prompt (`${var}`) | Baseline | `PENDING` | `PENDING` |
| 5 | Large diff (>24 KB) | Baseline | `PENDING` | `PENDING` |
| 6 | Review `block` requiring repair | Baseline | `PENDING` | `PENDING` |
| 7 | CI failure or pending checks | Baseline | `PENDING` | `PENDING` |
| 8 | Interrupted close-out / restart | Baseline | `PENDING` | `PENDING` |

## 3. Promotion Thresholds & Kill Criteria

| Metric | Current State | Promotion Threshold |
| --- | --- | --- |
| Parent-facing receipt size (success) | **Measured:** `<= 2,048` bytes (`codex-driver.test.mjs`) | `<= 2 KB` |
| Independent review coverage | **Measured:** `100%` (strict session ID + verdict) | `100%` |
| Mandatory gate compliance | **Measured:** `100%` (PRs `#205`–`#207`) | `100%` |
| Median Antigravity turn reduction | **Pending** live matched runs (observed manual: ~10–15+ turns/milestone) | `>= 70%` (median `<= 3` turns) |
| Median Antigravity input-token reduction | **Pending** comparable account telemetry | `>= 60%` |
| Codex uncached input increase | **Pending** comparable telemetry | `<= 15%` |
| Median completion-time regression | **Pending** matched runs | `<= 15%` |

**Kill criteria:** Do not promote to fleet/global rollout if any mandatory gate is lost, any seeded critical defect is missed, median turns improve `< 50%`, Variant B captures nearly all of Variant C's benefit, or comparable Antigravity telemetry remains unavailable.

## 4. Non-Blocking Follow-Ups (from `12.2.0` Review)

- Track all prior build/fix session IDs in a `Set` inside `runSinglePlanDriver` (rather than only the latest ID).
- Reject non-string `ci.status` values when `ci.ok === true`.
- Escape/validate quotes in `reasoning` before formatting `model_reasoning_effort="${reasoning}"`.

## 5. Rollout Decision

- **`HOLD FLEET ROLLOUT`** for `codex-driver.mjs`. All Era 12 safety fixes (`12.0.0`, `12.1.0`) are already merged on `main` (and `era-architect`, `repo-health`, and `adw-era` are synced globally). Revisit fleet rollout only after collecting the 8 matched Variant B vs. C runs and verifying comparable Antigravity token telemetry.
