# AI-Dev-Workflow Product and Release Roadmap

## Current Status

- **Latest shipped:** 9.2.0 (MCP Prompts Registry, Live State Resources & Command Modularity).
- **Active milestone:** None — Maintenance Mode (v9.2.0; Era 10 frozen per ADR-006).

## Active Milestone

- None currently active.

## Upcoming Milestones

- None currently scheduled.

## Recently Shipped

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

### 9.0.0 — Stabilization, Attestation Hardening & Fast Test Suite
- **Status:** Shipped
- **Goal:** Clear all four correctness `P1` findings from the `YELLOW` repo-health audit (8.2.0 review fixes and `roadmap-sync.mjs` deduplication) and split the serial `commands.test.mjs` monolith into 3 parallel test files (keeping `helpers.mjs` on `cpSync` for `scripts/sync.mjs` symlink security; remaining Windows `CreateProcess` overhead logged as `P2`).
- **Depends on:** 8.2.0
- **Done when:** All four correctness `P1` fixes have regression tests, `commands.test.mjs` is split into 3 balanced parallel files (`33`/`35`/`34`), and `258/258` tests + `doctor` (`4/4`) + `hygiene` + `eval` (`24/24`, `8/8`) pass.
- [x] Milestone 9.0 Stabilization Attestation and Fast Tests — `docs/plans/ADW-Plan-Milestone-9-0-Stabilization-Attestation-and-Fast-Tests-2026-12.plan.md`

### 8.2.0 — In-Loop Economic Circuit Breakers & Gate Attestations
- **Status:** Shipped
- **Goal:** Add in-loop economic/repetition circuit breakers to `roadmap-loop.mjs` and tamper-evident SHA-256 gate attestations via `check --attest`.
- **Depends on:** 8.1.0
- **Done when:** Loops trip cleanly on budget/repeat limits and `check --attest` outputs verifiable `adw-attestation/v1` JSON.
- [x] Milestone 8.2 Loop Circuit Breaker and Gate Attestations — `docs/plans/ADW-Plan-Milestone-8-2-Loop-Circuit-Breaker-and-Gate-Attestations-2026-12.plan.md`

### 8.1.0 — MCP Structured Outputs & Thin Core (< 2,000 Lines)
- **Status:** Shipped
- **Goal:** Upgrade `adw-mcp.mjs` with `outputSchema`, `structuredContent`, and `notifications/progress`, and extract `repo-stats`/`step-runner` to bring `scripts/ticket.mjs` under 2,000 lines.
- **Depends on:** 8.0.0
- **Done when:** `tools/list` exposes `outputSchema`, `tools/call` emits `structuredContent` + progress notifications, and `scripts/ticket.mjs` is under 2,000 lines.
- [x] Milestone 8.1 MCP Structured Outputs and Thin Core — `docs/plans/ADW-Plan-Milestone-8-1-MCP-Structured-Outputs-and-Thin-Core-2026-12.plan.md`

### 8.0.0 — SARIF 2.1.0 Gate Diagnostics & Fast Test Fixtures
- **Status:** Shipped
- **Goal:** Emit standard SARIF 2.1.0 JSON diagnostics from `hygiene` and `doctor` for native GitHub PR inline annotations.
- **Depends on:** 7.2.0
- **Done when:** `hygiene --sarif` and `doctor --sarif` output valid SARIF 2.1.0 JSON with zero external dependencies and green CI.
- [x] Milestone 8.0 SARIF Gate Diagnostics and Fixtures — `docs/plans/ADW-Plan-Milestone-8-0-SARIF-Gate-Diagnostics-and-Fixtures-2026-12.plan.md`

### 7.2.0 — Parallel Wave Merge Queue & Semantic Dry-Run
- **Status:** Shipped
- **Goal:** Prevent clean-merge semantic conflicts across parallel agent worktrees with hotspot contention detection and `wave --verify-integration`.
- **Depends on:** 7.1.0
- **Done when:** Conflicting hotspot plans serialize automatically and candidate wave branches pass integration verification before merging to `main`.
- [x] Milestone 7.2 Wave Merge Queue and Semantic Dry Run — `docs/plans/ADW-Plan-Milestone-7-2-Wave-Merge-Queue-and-Semantic-Dry-Run-2026-12.plan.md`

### 7.1.0 — Deterministic Trajectory Replay & Thin Core
- **Status:** Shipped
- **Goal:** Add offline trajectory recording/replay scoring (`eval --replay`) and extract Notion/worktree helpers to bring `scripts/ticket.mjs` under 2,000 lines.
- **Depends on:** 7.0.0
- **Done when:** Sanitized trajectories replay offline deterministically at zero token cost and `scripts/ticket.mjs` delegates Notion/worktree ops cleanly.
- [x] Milestone 7.1 Trajectory Replay and Thin Core — `docs/plans/ADW-Plan-Milestone-7-1-Trajectory-Replay-and-Thin-Core-2026-12.plan.md`

### 7.0.0 — OTel GenAI Ledger, Test Harness & CLI Polish
- **Status:** Shipped
- **Goal:** Standardize local ledger export on OpenTelemetry GenAI (`gen_ai.*`, `NO_CONTENT` default), cut full test-suite runtime with shared git fixtures, and clear remaining CLI ergonomics notes.
- **Depends on:** 6.2.0
- **Done when:** `stats --ledger --otel` exports `NO_CONTENT`-safe spans, test runtime drops without removing assertions, and CLI validation gaps close with green CI.
- [x] Milestone 7.0 OTel GenAI Ledger and CLI Polish — `docs/plans/ADW-Plan-Milestone-7-0-OTel-GenAI-Ledger-and-CLI-Polish-2026-12.plan.md`

### 6.2.0 — Ticket CLI Final Decomposition & Opt-In Fleet Sync
- **Status:** Shipped
- **Goal:** Decompose remaining `scripts/ticket.mjs` entrypoint and prepare verified v6 fleet sync.
- **Depends on:** 6.1.0
- **Done when:** Core CLI responsibilities live cleanly under `scripts/lib/` with green CI and opt-in fleet check passes.
- [x] Milestone 6.2 CLI Decomposition and Opt-In Fleet Sync — `docs/plans/ADW-Plan-Milestone-6-2-CLI-Decomposition-and-Opt-In-Fleet-Sync-2026-12.plan.md`

### 6.1.0 — Live Cross-Repo Pilot & Codex Efficiency Milestone 3
- **Status:** Shipped
- Added `scripts/lib/pilot-runner.mjs`, wired `eval --pilot [--report <out>]`, and generated `docs/architecture/ADW-Pilot-6-1-Paired-Telemetry-2026-12.md` ([PR #183](https://github.com/AaronPG095/AI-Dev-Workflow/pull/183)).

### 6.0.0 — Stabilization, Runtime Wiring & Hygiene
- **Status:** Shipped
- Phase 1: Seeded roadmap, hardened `roadmap-sync.mjs` and fail-closed `adaptive-policy.mjs` ([PR #180](https://github.com/AaronPG095/AI-Dev-Workflow/pull/180)).
- Phase 2: Wired `event-ledger`, `pilot-eval`, `adaptive-policy`, `context-plane-adapter`, and `inference-adapter` into `stats`, `eval`, and `route` ([PR #181](https://github.com/AaronPG095/AI-Dev-Workflow/pull/181)).
- Phase 3: Archived merged PR #174 plan, synced `ticket.config.json`/`CHANGELOG.md`, and verified `GREEN` Exit Gate (`230/230` tests, `920c33b`, [PR #182](https://github.com/AaronPG095/AI-Dev-Workflow/pull/182)).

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
- Shipped Antigravity Skill Copy (`docs/plans/archive/2026-12/ADW-Plan-Antigravity-Skill-Copy-2026-12.plan.md`, [PR #174](https://github.com/AaronPG095/AI-Dev-Workflow/pull/174)).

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