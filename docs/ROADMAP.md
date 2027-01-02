# AI-Dev-Workflow Product and Release Roadmap

## Current Status

- **Latest shipped:** 13.1.0 (Workflow Outcome Evaluator).
- **Active milestone:** None currently active.

## Active Milestone

- None currently active.

## Upcoming Milestones

### 13.2.0 — MCP Failure Replay Harness *(Cross-repo: `MCP-Audit`, `defer`)*
- **Status:** Planned
- **Goal:** Add synthetic negative MCP replay fixtures (e.g., transport-success HTTP 200 carrying `isError: true`, malformed schemas, refresh failures) inside `MCP-Audit` rather than a new repo; no real tool payloads recorded.
- **Depends on:** 13.1.0
- **Done when:** Triggered by `>= 3` recurring MCP integration regressions (`>= 2h/mo` debugging) or explicit `MCP-Audit` approval; fixture suite runs deterministically in `MCP-Audit` CI.

## Recently Shipped

### 13.1.0 — Workflow Outcome Evaluator *(ADW, `extend-existing`)*
- **Status:** Shipped
- **Goal:** Correlate redacted task IDs, elapsed time to verified completion, parent+worker token usage, review attempts, and close-out outcomes inside `AI-Dev-Workflow` (no new repo, daemon, or DB) — starting from a manual 10-task validation sample before automating.
- **Depends on:** 13.0.0
- **Done when:** 10 completed tasks are reconciled end-to-end with verified correlation rules, `metaStartMs` is preserved for the 14-day escaped-defect window, and automated evaluation runs cleanly on zero external dependencies.
- [x] Milestone 13.1 Workflow Outcome Evaluator — `docs/plans/ADW-Plan-Milestone-13-1-Workflow-Outcome-Evaluator-2027-01.plan.md`

### 13.0.0 — Era 12 Matched Pilot Measurement
- **Status:** Shipped
- **Goal:** Exercise `scripts/lib/codex-driver.mjs` across all 8 matched scenarios from `ADW-Era-12-Orchestration-Pilot-2026-12.md` with zero new CLI surface area and record deterministic harness metrics vs. pending live account telemetry.
- **Depends on:** 12.3.0
- **Done when:** `scripts/tests/era12-pilot.test.mjs` passes all 8 scenarios (receipts `<= 2,048B`, 100% gate compliance), is registered in `scripts/workflow-manifest.json`, and the pilot report records the measured outcomes.
- [x] System Radar App Scope And Tool Roadmap — `docs/plans/ADW-Plan-System-Radar-App-Scope-And-Tool-Roadmap-2027-01.plan.md`
- [x] Outcome Attribution And Cycle Time Coverage — `docs/plans/ADW-Plan-Outcome-Attribution-And-Cycle-Time-Coverage-2027-01.plan.md`
- [x] System Radar Ecosystem Gap Tool Evaluation — `docs/plans/ADW-Plan-System-Radar-Ecosystem-Gap-Tool-Evaluation-2027-01.plan.md`
- [x] Watchlist Guardrails And Defect Noise Filter — `docs/plans/ADW-Plan-Watchlist-Guardrails-And-Defect-Noise-Filter-2027-01.plan.md`
- [x] Fleet Registration Guardrails And Stale Plan Accuracy — `docs/plans/ADW-Plan-Fleet-Registration-Guardrails-And-Stale-Plan-Accuracy-2027-01.plan.md`
- [x] System Radar Skill — `docs/plans/ADW-Plan-System-Radar-Skill-2027-01.plan.md`
- [x] Milestone 13.0 Era 12 Matched Pilot Measurement — `docs/plans/ADW-Plan-Milestone-13-0-Era-12-Matched-Pilot-Measurement-2026-12.plan.md`
- [x] Era 12 Follow-Up Cleanup — `docs/plans/ADW-Plan-Era-12-Follow-Up-Cleanup-2026-12.plan.md`

### 12.3.0 — Matched Pilot & Rollout Decision
- **Status:** Shipped
- **Goal:** Run and document the matched 8-scenario comparison (manual vs compact adapter vs deterministic driver) with explicit promotion and kill thresholds.
- **Depends on:** 12.2.0
- **Done when:** Pilot harness and report record reproducible turn/payload/quality metrics and a clear go/no-go recommendation.
- [x] Milestone 12.3 Matched Pilot And Rollout Decision — `docs/plans/ADW-Plan-Milestone-12-3-Matched-Pilot-And-Rollout-Decision-2026-12.plan.md`

### 12.2.0 — Single-Plan Deterministic Orchestration
- **Status:** Shipped
- **Goal:** Provide an opt-in single-plan driver running build (`gpt-6-luna`), host tests, independent review (`gpt-6.3-astra`), bounded repair (max 2), exact-head CI, and PR/merge while returning a compact ≤2 KB JSON receipt.
- **Depends on:** 12.1.0
- **Done when:** Routine pass completes in one invocation with ≤2 KB receipt, fault-injection tests block stale heads/unauthorized merges, and existing tests pass.
- [x] Milestone 12.2 Single Plan Deterministic Orchestration — `docs/plans/ADW-Plan-Milestone-12-2-Single-Plan-Deterministic-Orchestration-2026-12.plan.md`

### 12.1.0 — Verification Integrity & Native Codex Transport
- **Status:** Shipped
- **Goal:** Fix the 4 P0 defects from the `gpt-6.3-astra` high-reasoning audit (`pack --test` exit code, placeholder verdict parsing, hardcoded `roadmap-loop.mjs` guardrails, contradictory reviewer instructions) plus structured native `codex exec` dispatch and identity-based `tick`.
- **Depends on:** 12.0.0
- **Done when:** All 4 P0s have regression tests failing on old behavior and passing on new, `codex-review` rejects placeholders, and affected tests pass.
- [x] Milestone 12.1 Verification Integrity And Native Codex Transport — `docs/plans/ADW-Plan-Milestone-12-1-Verification-Integrity-And-Native-Codex-Transport-2026-12.plan.md`

### 12.0.0 — Era Architect Strategic Challenge & Live CI Matrix Gate
- **Status:** Shipped
- **Goal:** Add a health-scoped 3-step `Strategic Challenge` protocol, remove expansion bias from `era-architect`'s `GREEN` branch, add explicit live CI matrix classification to `repo-health` (refreshed even on cached audits), broaden decision option `7` to Maintain/defer/housekeeping, and document `--challenge-only` in `command-registry.mjs`.
- **Depends on:** 11.3.0
- **Done when:** Mirrored `era-architect`, `repo-health`, and `adw-era` skills, `README.md`, contract tests, evals, and global sync all pass.
- [x] Era Architect Strategic Challenge — `docs/plans/ADW-Plan-Era-Architect-Strategic-Challenge-2026-12.plan.md`

### 11.3.0 — Distribution-Test Speed, Dead-Import Cleanup & Docs
- **Status:** Shipped
- **Goal:** Reduce runtime of the two slowest `distribution-sync.test.mjs` tests, remove unused imports in `ticket.mjs`, and update `README.md:49` release wording.
- **Depends on:** 11.2.0
- **Done when:** Test runtime is measurably reduced, dead imports are removed, `README.md` matches `10.2.0+`, and a fresh `repo-health` re-audit returns `GREEN`.
- [x] Milestone 11.3 Distribution Test Speed Dead Imports And Docs — `docs/plans/ADW-Plan-Milestone-11-3-Distribution-Test-Speed-Dead-Imports-And-Docs-2026-12.plan.md`

### 11.2.0 — Pinned Workflow Rendering & Validation Hardening
- **Status:** Shipped
- **Goal:** Quote emitted `workflow-ref` YAML scalars and tighten `--pin` Git ref validation with scalar and malformed-ref edge-case tests.
- **Depends on:** 11.1.0
- **Done when:** Both renderers quote `workflow-ref`, `--pin` rejects invalid Git refs (`//`, leading/trailing `/`, `.lock`), and `distribution-sync.test.mjs` passes.
- [x] Milestone 11.2 Pinned Workflow Rendering And Validation Hardening — `docs/plans/ADW-Plan-Milestone-11-2-Pinned-Workflow-Rendering-And-Validation-Hardening-2026-12.plan.md`

### 11.1.0 — Roadmap Verification & Status Integrity
- **Status:** Shipped
- **Goal:** Fix exact-path/section roadmap verification, standalone close-out cleanup, and `roadmap status`/`lint` consistency.
- **Depends on:** 10.2.0
- **Done when:** `checkRoadmapPlanSynced()` rejects substring/wrong-section matches, `roadmap status` distinguishes inactive from missing sections, `lintRoadmap()` flags contradictory checklist lines, and tests pass.
- [x] Milestone 11.1 Roadmap Verification And Status Integrity — `docs/plans/ADW-Plan-Milestone-11-1-Roadmap-Verification-And-Status-Integrity-2026-12.plan.md`

### 10.2.0 — Sub-1,000-Line Command Modules & Pinned Reusable Workflows
- **Status:** Shipped
- **Goal:** Add `--pin <ref>` to `sync.mjs --universal` for immutable reusable workflow pinning and split `review-ship.mjs` and `workspace-advanced.mjs` under 1,000 lines each.
- **Depends on:** 10.1.0
- **Done when:** `--universal --pin <ref>` pins both workflows, every file in `scripts/lib/commands/*.mjs` is under 1,000 lines, and full tests pass.
- [x] Milestone 10.2 Command Modularity and Workflow Pinning — `docs/plans/ADW-Plan-Milestone-10-2-Command-Modularity-and-Workflow-Pinning-2026-12.plan.md`

### 10.1.0 — Anti-Gaming Fleet Telemetry & Diverged-Branch Detection
- **Status:** Shipped
- **Goal:** Close the `fleet-snapshot.mjs` blind spots from `ADR-006` with `aheadBehind` (diverged `main`), `unmergedBranches`, `untaggedHead`, and `--strict-wip <max>`.
- **Depends on:** 10.0.0
- **Done when:** `fleet-snapshot.mjs` reports diverged/unmerged/untagged repo counts and `--strict-wip <max>` exits non-zero when `doingCount > max`.
- [x] Milestone 10.1 Anti-Gaming Fleet Telemetry and WIP Gate — `docs/plans/ADW-Plan-Milestone-10-1-Anti-Gaming-Fleet-Telemetry-and-WIP-Gate-2026-12.plan.md`

### 10.0.0 — Universal Sync Completeness & Review Hygiene
- **Status:** Shipped
- **Goal:** Eliminate the two real downstream blockers hit across the fleet: auto-migrate `ticket-done.yml` / retire obsolete vendored scripts in `sync.mjs --universal`, and stop `review` auto-lesson capture from creating untracked `docs/lessons.md` files.
- **Depends on:** 9.2.0
- **Done when:** `sync.mjs --universal` migrates `ticket-done.yml`, removes `adw-hook.mjs`/`install.{ps1,sh}`, detects stale `ticket.mjs` callers on `--check`, and `autoCaptureBlockerResolutionLesson` skips creating untracked `docs/lessons.md` unless opted in.
- [x] Milestone 10.0 Universal Sync Completeness and Review Hygiene — `docs/plans/ADW-Plan-Milestone-10-0-Universal-Sync-Completeness-and-Review-Hygiene-2026-12.plan.md`

### 9.2.0 — MCP Prompts Registry, Live State Resources & Command Modularity
- **Status:** Shipped
- **Goal:** Add MCP `prompts/list` + `prompts/get` from the 13-command registry, live `adw://state/roadmap` and `adw://state/active-plan` resources in `adw-mcp.mjs`, and split `workspace-ops.mjs` and `plan-ops.mjs` below 1,000 lines each.
- **Depends on:** 9.1.0
- **Done when:** `adw-mcp.mjs` serves all 13 prompts and live roadmap/plan resources, both command modules are under 1,000 lines, and full tests pass.
- [x] Milestone 9.2 MCP Prompts Resources and Command Modularity — `docs/plans/ADW-Plan-Milestone-9-2-MCP-Prompts-Resources-and-Command-Modularity-2026-12.plan.md`

### 9.1.0 — Verifiable Attestations & in-toto/SLSA Provenance
- **Status:** Shipped
- **Goal:** Add `check --verify-attestation <file>` and optional `--format in-toto` (`https://in-toto.io/Statement/v1`) output with zero external deps.
- **Depends on:** 9.0.0 (GREEN re-audit exit gate)
- **Done when:** `check --attest --format in-toto` emits valid in-toto Statement v1 envelopes and `check --verify-attestation <file>` validates/rejects tampered manifests and plans.
- [x] Milestone 9.1 Verifiable Attestations and in-toto Provenance — `docs/plans/ADW-Plan-Milestone-9-1-Verifiable-Attestations-and-in-toto-Provenance-2026-12.plan.md`

## Backlog (Unassigned)

- [ ] Codex efficiency third milestone: paired pilot runs and comparable Antigravity telemetry remain open before global or fleet rollout. Blueprint: `docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md`; milestones 1 and 2 merged in [PR #81](https://github.com/AaronPG095/AI-Dev-Workflow/pull/81), [PR #82](https://github.com/AaronPG095/AI-Dev-Workflow/pull/82), and [PR #83](https://github.com/AaronPG095/AI-Dev-Workflow/pull/83). Pilot report: `docs/architecture/ADW-Codex-Efficiency-Pilot-2026-12.md`.

## Standing Principles

- Ecosystem ownership: Router owns provider eligibility, routing, caching, and fallback; ContextPlane owns repo maps, symbols, impact, and context ledger; TokenHUD owns summaries and token display; MCP-Audit owns redacted MCP coverage and drift; ADW owns plans, gates, and verification.
- Codex roles: Planner and independent reviewer use `gpt-6.3-astra`; builder and fixer use `gpt-6-luna`; all use medium reasoning.
- Cross-repository work uses repo-local plans, tickets, branches, and PRs. Provider PRs precede ADW consumer PRs; no fleet or global rollout without explicit approval.
- Research basis: [W3C Trace Context](https://www.w3.org/TR/trace-context/), [Pact](https://docs.pact.io/), [MCP Specification](https://modelcontextprotocol.io/specification), and [OpenTelemetry Context Propagation](https://opentelemetry.io/docs/concepts/context-propagation/).
