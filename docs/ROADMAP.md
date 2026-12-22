# AI-Dev-Workflow Product and Release Roadmap

## Current Status

- **Latest shipped:** 5.8.0 (Phase-adaptive policies).
- **Active milestone:** 6.0.0 (Stabilization, Runtime Wiring & Hygiene).

## Active Milestone

### 6.0.0 — Stabilization, Runtime Wiring & Hygiene
- **Status:** In Progress
- **Goal:** Clear all YELLOW repo-health P1 findings: harden roadmap sync and adaptive policy fail-closed checks, wire 5.4.0–5.8.0 libraries into live CLI/runtime, and resolve metadata/plan hygiene drift.
- **Depends on:** 5.8.0
- **Done when:** All 3 phases merge with green CI and a fresh /adw-health full-repo audit returns GREEN (0 P0, 0 P1).

#### Phase 1: Roadmap Sync & Fail-Closed Policy Hardening
- [x] Harden syncRoadmapPlan() empty-active guard and fail-closed evaluatePolicyCandidate() metrics — `docs/plans/ADW-Plan-Milestone-6-0-Phase-1-Roadmap-Seed-and-Hardening-2026-12.plan.md`

#### Phase 2: Wire 5.4.0–5.8.0 Modules into Live CLI/Runtime
- [x] Wire context-plane-adapter, inference-adapter, event-ledger, pilot-eval, and adaptive-policy into live ADW CLI commands — `docs/plans/ADW-Plan-Milestone-6-0-Phase-2-Wire-Runtime-Modules-2026-12.plan.md`

#### Phase 3: Repo Hygiene, Version Sync & Test Speed
- Planned: archive merged PR #174 plan, sync `ticket.config.json`/`CHANGELOG.md` versions, and trim slow `ci-check`/`pr` test runtime.
- [x] Milestone 6.0 Phase 2 Wire Runtime Modules — `docs/plans/ADW-Plan-Milestone-6-0-Phase-2-Wire-Runtime-Modules-2026-12.plan.md`

#### Exit Gate: Green Repo-Health Re-Audit
- Gate: verify fresh `/adw-health` full-repo audit returns `GREEN` (`0 P0`, `0 P1`) before starting Era 2.

## Upcoming Milestones

### 6.1.0 — Live Cross-Repo Pilot & Codex Efficiency Milestone 3
- **Status:** Planned
- **Goal:** Run paired Codex vs. Antigravity telemetry benchmarks using the wired event-ledger and pilot-eval pipeline.
- **Depends on:** 6.0.0 (GREEN re-audit gate)
- **Done when:** Paired pilot runs and comparable Antigravity telemetry report deterministic adopt/hold/reject evidence before global or fleet rollout.

### 6.2.0 — Ticket CLI Final Decomposition & Opt-In Fleet Sync
- **Status:** Planned
- **Goal:** Decompose remaining `scripts/ticket.mjs` entrypoint and prepare verified v6 fleet sync.
- **Depends on:** 6.1.0
- **Done when:** Core CLI responsibilities live cleanly under `scripts/lib/` with green CI and opt-in fleet check passes.

## Recently Shipped

### 5.8.0 — Phase-adaptive policies
- **Status:** Shipped
- Added opt-in phase-adaptive policy evaluator with thresholds and automatic rollback (`scripts/lib/adaptive-policy.mjs`, [PR #178](https://github.com/AaronPG095/AI-Dev-Workflow/pull/178)).
- Added `promoteCompletedMilestone()` auto-promotion on merge (`docs/plans/ADW-Plan-Roadmap-Auto-Promote-Completed-Milestones-2026-12.plan.md`, [PR #179](https://github.com/AaronPG095/AI-Dev-Workflow/pull/179)).

### 5.7.0 — Integrated pilot and evaluation
- **Status:** Shipped
- Added `scripts/lib/pilot-eval.mjs` matched benchmark evaluator comparing cost, latency, correctness, and zero privacy violations with deterministic `adopt`/`hold`/`reject` gating ([PR #177](https://github.com/AaronPG095/AI-Dev-Workflow/pull/177)).

### 5.6.0 — Cross-system ledger and observability
- **Status:** Shipped
- Added `scripts/lib/event-ledger.mjs` append-only local JSONL ledger joining ADW, ContextPlane, and Router events with end-to-end cost, cache-hit, re-fetch, and correction rates ([PR #176](https://github.com/AaronPG095/AI-Dev-Workflow/pull/176)).

### 5.5.0 — Inference integration
- **Status:** Shipped
- Added `scripts/lib/inference-adapter.mjs` for Router context forwarding, revision-aware SHA-256 cache keys, fail-closed local privacy invariants, and plan-level usage attribution ([PR #175](https://github.com/AaronPG095/AI-Dev-Workflow/pull/175)).

### 5.4.0 — Context integration
- **Status:** Shipped
- Added `scripts/lib/context-plane-adapter.mjs` for bounded ContextPlane requests, ledger recording, gap tracking, and graceful degradation ([PR #173](https://github.com/AaronPG095/AI-Dev-Workflow/pull/173)).
- Shipped Antigravity Skill Copy (`docs/plans/ADW-Plan-Antigravity-Skill-Copy-2026-12.plan.md`, [PR #174](https://github.com/AaronPG095/AI-Dev-Workflow/pull/174)).

### 5.3.0 — Shared execution context and toolchain doctor
- **Status:** Shipped
- Shipped Phase 1 (`10/10`: PRs #159, #161–#165, #170–#172) and Phase 2 Skill Quality & Loop Hardening (`4/4`: PRs #166–#169).

### 5.2.0 — Ticket CLI Final Decomposition
- **Status:** Shipped
- Extracted `hygiene.mjs` from `scripts/ticket.mjs` ([PR #156](https://github.com/AaronPG095/AI-Dev-Workflow/pull/156)); `docs/plans/archive/2026-12/ADW-Plan-Milestone-5-2-2026-12.plan.md`.

### 5.1.0 — Pre-Review Gate & Waste Telemetry
- **Status:** Shipped
- Added the pre-review gate, `adw stats` waste telemetry, and merge compaction ([PR #155](https://github.com/AaronPG095/AI-Dev-Workflow/pull/155)); `docs/plans/archive/2026-12/ADW-Plan-Milestone-5-1-2026-12.plan.md`.

## Backlog (Unassigned)

- [ ] Codex efficiency third milestone: paired pilot runs and comparable Antigravity telemetry remain open before global or fleet rollout. Blueprint: `docs/architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md`; milestones 1 and 2 merged in [PR #81](https://github.com/AaronPG095/AI-Dev-Workflow/pull/81), [PR #82](https://github.com/AaronPG095/AI-Dev-Workflow/pull/82), and [PR #83](https://github.com/AaronPG095/AI-Dev-Workflow/pull/83). Pilot report: `docs/architecture/ADW-Codex-Efficiency-Pilot-2026-12.md`.

## Standing Principles

- Ecosystem ownership: Router owns provider eligibility, routing, caching, and fallback; ContextPlane owns repo maps, symbols, impact, and context ledger; TokenHUD owns summaries and token display; MCP-Audit owns redacted MCP coverage and drift; ADW owns plans, gates, and verification.
- Codex roles: Planner and independent reviewer use `gpt-6.3-astra`; builder and fixer use `gpt-6-luna`; all use medium reasoning.
- Cross-repository work uses repo-local plans, tickets, branches, and PRs. Provider PRs precede ADW consumer PRs; no fleet or global rollout without explicit approval.
- Research basis: [W3C Trace Context](https://www.w3.org/TR/trace-context/), [Pact](https://docs.pact.io/), [MCP Specification](https://modelcontextprotocol.io/specification), and [OpenTelemetry Context Propagation](https://opentelemetry.io/docs/concepts/context-propagation/).