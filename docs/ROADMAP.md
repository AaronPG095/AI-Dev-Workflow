# AI-Dev-Workflow Product and Release Roadmap

## Current Status

- **Latest shipped:** 5.2.0 (Ticket CLI Final Decomposition).
- **Active milestone:** 5.3.0 (Shared execution context and toolchain doctor).

## Active Milestone

### 5.3.0 — Shared execution context and toolchain doctor
- **Status:** In Progress
- **Goal:** Establish shared execution context contracts, capability discovery, local privacy enforcement, working sibling-repository resolution, and hardened, eval-enforced ADW skills and autonomous loop playbooks.
- **Done when:** The shared contract fixtures pass, ADW resolves sibling changes accurately while local-only tasks remain local, and Phase 2 skill quality slices (1–4) are shipped and verified.
- **Repositories:** AI-Dev-Workflow, Context-Gatekeeper-MCP, Local-LLM-Router-Proxy

#### Phase 1: Stabilization & Shared Execution Context
- [x] Stabilization Slice 3 Fix Ticket Done Trigger and Roadmap Archive Links — `docs/plans/ADW-Plan-Stabilization-Slice-3-Fix-Ticket-Done-Trigger-and-Roadmap-Archive-Links-2026-12.plan.md`
- [x] Stabilization Slice 2 Test Parallelism and Plan Hygiene — `docs/plans/archive/2026-12/ADW-Plan-Stabilization-Slice-2-Test-Parallelism-and-Plan-Hygiene-2026-12.plan.md`
- [x] Stabilization Slice 1 Workflow and Parity Fixes — `docs/plans/archive/2026-12/ADW-Plan-Stabilization-Slice-1-Workflow-and-Parity-Fixes-2026-12.plan.md`
- [x] PR #159 — Milestone 5.3 Execution Context and Toolchain Doctor — `docs/plans/archive/2026-12/ADW-Plan-Milestone-5-3-Execution-Context-and-Toolchain-Doctor-2026-12.plan.md`
- [x] Roadmap restore and next era — `docs/plans/archive/2026-12/ADW-Plan-Roadmap-Restore-and-Next-Era-2026-12.plan.md`
- [x] Canonical Roadmap Contract and Linter — `docs/plans/archive/2026-12/ADW-Plan-Canonical-Roadmap-Contract-and-Linter-2026-12.plan.md`
- [x] Repo Health Audit and Era Stabilization Gate — `docs/plans/archive/2026-12/ADW-Plan-Repo-Health-Audit-and-Era-Stabilization-Gate-2026-12.plan.md`
- [x] Define the `adw-context/v1` schema and emit it on `start`, `resume`, and `route` — `docs/plans/ADW-Plan-Phase-1-Emit-ADW-Context-v1-on-Start-Resume-Route-2026-12.plan.md`
- [x] Add ContextPlane and Router capability discovery with fail-closed local privacy — `docs/plans/ADW-Plan-Phase-1-Capability-Discovery-and-Fail-Closed-Local-Privacy-2026-12.plan.md`
- [x] Add shared consumer contract fixtures and correct sibling path detection — `docs/plans/ADW-Plan-Phase-1-Shared-Consumer-Contract-Fixtures-and-Sibling-Paths-2026-12.plan.md`

#### Phase 2: Skill Quality & Autonomous Loop Hardening
Blueprint: `docs/architecture/ADW-Blueprint-Skill-Quality-and-Autonomous-Loop-Hardening.md`
- [x] Skills Slice 1: ADW Loop Playbook and CLI-vs-Agent Loop Contract — `docs/plans/archive/2026-12/ADW-Plan-Skills-Slice-1-ADW-Loop-Playbook-and-Contract-2026-12.plan.md`
- [x] Skills Slice 2: Upgrade Thin `/adw-*` Slash Wrappers and `takeover` Skill — `docs/plans/ADW-Plan-Skills-Slice-2-Thin-Wrappers-and-Takeover-2026-12.plan.md`
- [x] Skills Slice 3: De-Densify `dev-workflow` and Align Reviewer/Model Routing Across Core Skills — `docs/plans/ADW-Plan-Skills-Slice-3-Core-Skills-and-Client-Agnostic-Loop-2026-12.plan.md`
- [x] Skills Slice 4: Tighten `adw eval` Skill Quality Gates and Add Regression Tests — `docs/plans/ADW-Plan-Skills-Slice-4-Eval-Quality-Gates-and-Tests-2026-12.plan.md`

## Upcoming Milestones

### 5.4.0 — Context integration
- **Status:** Planned
- **Goal:** Feed ContextPlane maps, impact analysis, context ledger, and review packs into ADW.
- **Depends on:** 5.3.0 and ContextPlane Era 8 Milestone 2 (v7.4–v7.7)
- **Done when:** ADW retrieves bounded context, records usage and gaps, and degrades gracefully.

### 5.5.0 — Inference integration
- **Status:** Planned
- **Goal:** Pass execution context through the Router, use revision-aware caches, and attribute cost and cache metrics.
- **Depends on:** 5.3.0
- **Done when:** Local-only tasks stay local and plan-level usage is attributable.

### 5.6.0 — Cross-system ledger and observability
- **Status:** Planned
- **Goal:** Join ADW, ContextPlane, and Router events with an append-only local event log.
- **Depends on:** 5.4.0 and 5.5.0
- **Done when:** Stats report end-to-end cost and correction or re-fetch rates.

### 5.7.0 — Integrated pilot and evaluation
- **Status:** Planned
- **Goal:** Run independently scored matched benchmarks and record the decision.
- **Depends on:** 5.6.0
- **Done when:** Evidence compares cost, latency, and correctness with zero privacy violations.

### 5.8.0 — Phase-adaptive policies
- **Status:** Planned
- **Goal:** Tune opt-in context and routing policies with predeclared thresholds and rollback.
- **Depends on:** 5.7.0
- **Done when:** Sandbox candidates roll back on degradation and opt-in runs meet thresholds.

## Recently Shipped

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