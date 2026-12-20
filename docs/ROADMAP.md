# ADW Product and Release Roadmap

How to read this: each milestone is a versioned release with a status (`Active`, `Planned`, or `Shipped`), a plain-English goal, and linked plans (`docs/plans/*.plan.md`). Single-PR work uses a plan only; multi-PR work uses a blueprint. Older shipped releases (0.8.0 to 4.6.0) live in [ROADMAP-ARCHIVE.md](archive/ROADMAP-ARCHIVE.md).

## Current status

- **Latest shipped:** 5.2.0 (`ticket.mjs` final decomposition).
- **Active milestone:** 5.3.0 (Shared execution context and toolchain doctor).
- **On hold:** Codex token efficiency global and fleet rollout (awaiting paired pilot telemetry).

## Active Milestone

### 5.3.0: Shared execution context and toolchain doctor
- [ ] Repo Health Audit and Era Stabilization Gate *(in progress)* — `docs/plans/ADW-Plan-Repo-Health-Audit-and-Era-Stabilization-Gate-2026-12.plan.md`
- [x] Milestone 5.3 Execution Context and Toolchain Doctor — `docs/plans/ADW-Plan-Milestone-5-3-Execution-Context-and-Toolchain-Doctor-2026-12.plan.md`
- [x] Roadmap restore and next era - `docs/plans/ADW-Plan-Roadmap-Restore-and-Next-Era-2026-12.plan.md`
- [ ] Define `adw-context/v1` schema (`session_id`, `plan_id`, `phase`, `revision`, `privacy`, `budget`) in `docs/architecture/ADW-Contract-Execution-Context.md` and emit it on `start`, `resume`, and `route`.
- [ ] Add capability discovery for ContextPlane and Local LLM Router with graceful degradation, plus fail-closed enforcement for `privacy: local` (zero cloud calls when local is unavailable).
- [ ] Add shared consumer-driven contract fixture suite and fix `adw refresh` / `toolchain doctor` to read sibling paths from config (`Local-LLM-Router-Proxy`, `Context-Gatekeeper-MCP`) and report HEAD changes needing an MCP restart.

## Next era: Connected toolchain (5.3.0 to 5.8.0)

Keep AI-Dev-Workflow (ADW), ContextPlane (`Context-Gatekeeper-MCP`), and Local LLM Router (`Local-LLM-Router-Proxy`) as separate repositories. Connect them through versioned contracts, shared telemetry, and policy boundaries rather than merging codebases.

**How we work across repositories:** Use one coordinator chat in AI-Dev-Workflow. Each change is a repo-local plan, ticket, branch, and PR under that repo's own process. Provider PRs (ContextPlane, Router) merge before the ADW consumer PR, and are skipped if the existing interface already suffices. No fleet or global rollout happens without explicit approval.

### 5.3.0: Shared execution context and toolchain doctor
- **Status:** Planned
- **Goal:** Establish the `adw-context/v1` contract, fail-closed local privacy, capability discovery, contract fixtures, and working `adw refresh` sibling path resolution.
- **Repositories:** AI-Dev-Workflow, Context-Gatekeeper-MCP, Local-LLM-Router-Proxy
- **Depends on:** None
- **Done when:** All three repos pass the shared contract fixture suite and `adw refresh` accurately detects sibling HEAD changes.

### 5.4.0: Context integration
- **Status:** Planned
- **Goal:** Feed ContextPlane repo maps, symbols, and federated impact into ADW planning and impact mapping (3.4.0 Phase 12), attach per-phase context ledger usage and coverage gaps to plan/revision, and build a review-phase context pack (changed symbols, callers, tests).
- **Repositories:** Context-Gatekeeper-MCP (provider), AI-Dev-Workflow (consumer)
- **Depends on:** 5.3.0 and ContextPlane Era 8 Milestone 2 (v7.4-v7.7)
- [ ] Connect ContextPlane repo maps, impact analysis, context ledger, and review-phase pack to ADW.
- **Done when:** ADW retrieves bounded context per phase, records ledger usage/gaps, and degrades gracefully if ContextPlane is unavailable.

### 5.5.0: Inference integration
- **Status:** Planned
- **Goal:** Pass `adw-context/v1` through `offload_llm`, enable phase-aware routing and revision-aware cache keys (Router Milestone 15), return cost and cache hit/miss metrics, and replace `route --task` `non_sensitive` default with local-only eligibility for Codex. The Router never decides whether its own output passes an ADW gate.
- **Repositories:** Local-LLM-Router-Proxy (provider), AI-Dev-Workflow (consumer)
- **Depends on:** 5.3.0
- [ ] Propagate `adw-context/v1` through `offload_llm`, enforce local-only Codex support routing, and collect cost/cache metrics.
- **Done when:** Local-only tasks stay local, stale caches invalidate on revision change, and token/cost usage is attributable to a plan.

### 5.6.0: Cross-system ledger and observability
- **Status:** Planned
- **Goal:** Add a local append-only JSONL event log (no new service) joining ADW traces (4.0.0 Phase 27), ContextPlane ledger, and Router metrics by session/plan/phase/revision. Extend `adw stats` (5.1.0 waste telemetry) to report cost per verified change, re-fetch rate after compressed context, and local-to-frontier correction rate (marking unlinked usage as unknown).
- **Repositories:** AI-Dev-Workflow, Context-Gatekeeper-MCP, Local-LLM-Router-Proxy
- **Depends on:** 5.4.0, 5.5.0
- [ ] Emit correlated JSONL events and add cross-system cost/quality metrics to `adw stats`.
- **Done when:** `adw stats` reports end-to-end cost per verified change and correction/re-fetch rates for any completed plan.

### 5.7.0: Integrated pilot and evaluation
- **Status:** Planned
- **Goal:** Run matched benchmarks (4.0.0 Phase 28) with vs. without integration under independent scoring, record the outcome in `docs/decisions/`, and supply the missing evidence for the Codex efficiency third milestone. Requires separate approval before running.
- **Repositories:** AI-Dev-Workflow, Context-Gatekeeper-MCP, Local-LLM-Router-Proxy
- **Depends on:** 5.6.0
- [ ] Execute matched pilot runs and publish an independently scored decision record.
- **Done when:** A decision record compares integrated vs. baseline cost, latency, and correctness with zero privacy violations.

### 5.8.0: Phase-adaptive policies
- **Status:** Planned
- **Goal:** Tune context and routing policies per workflow phase using 5.6/5.7 data, with predeclared quality/cost thresholds and automatic rollback (4.0.0 Phase 30 staging). Opt-in only; no fleet rollout without approval.
- **Repositories:** AI-Dev-Workflow, Context-Gatekeeper-MCP, Local-LLM-Router-Proxy
- **Depends on:** 5.7.0
- [ ] Add opt-in phase-adaptive policy tuning with threshold-based automatic rollback.
- **Done when:** Degraded policy candidates auto-rollback in sandbox and opt-in runs meet predeclared thresholds.

**Research basis:** [W3C Trace Context](https://www.w3.org/TR/trace-context/), [Pact Consumer-Driven Contracts](https://docs.pact.io/), [MCP Specification](https://modelcontextprotocol.io/specification), [OpenTelemetry Context Propagation](https://opentelemetry.io/docs/concepts/context-propagation/).

## Standing policies

- **Ecosystem ownership:** Local LLM Router owns provider eligibility, routing, caching, and fallback; ContextPlane owns repo maps, symbols, federated impact, and context ledger; TokenHUD owns chat summaries and live token display; MCP-Audit owns redacted MCP coverage/drift; ADW owns plans, gates, and verification.
- **Codex role table:** Planner `gpt-6.3-astra` (medium), Builder `gpt-6-luna` (medium), Fixer `gpt-6-luna` (medium), Independent Reviewer `gpt-6.3-astra` (medium).

## Open initiative: Codex token efficiency and orchestration

- **Status:** Milestones 1 and 2 merged; pilot reported; global and fleet rollout remain on hold.
- **Blueprint:** [Codex Token Efficiency and Orchestration](architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md)
- [x] **First milestone - Context and polling enforcement.** Merged in [PR #81](https://github.com/AaronPG095/AI-Dev-Workflow/pull/81).
- [x] **Second milestone - Orchestration and support routing.** Merged in [PR #82](https://github.com/AaronPG095/AI-Dev-Workflow/pull/82) and [PR #83](https://github.com/AaronPG095/AI-Dev-Workflow/pull/83).
- [ ] **Third milestone - Pilot and rollout.** [December 2026 pilot report](architecture/ADW-Codex-Efficiency-Pilot-2026-12.md); further paired runs and comparable Antigravity telemetry remain open before rollout.

## Recently shipped

- **5.2.0** (`Shipped`, [PR #156](https://github.com/AaronPG095/AI-Dev-Workflow/pull/156)): Extracted `hygiene.mjs` from `scripts/ticket.mjs` - `docs/plans/ADW-Plan-Milestone-5-2-2026-12.plan.md`
- **5.1.0** (`Shipped`, [PR #155](https://github.com/AaronPG095/AI-Dev-Workflow/pull/155)): Added pre-review gate to `review --codex`, `waste` telemetry to `adw stats`, and `compactRoadmap()` hook to `adw merge` - `docs/plans/ADW-Plan-Milestone-5-1-2026-12.plan.md`
- **5.0.0** (`Shipped`, [PR #154](https://github.com/AaronPG095/AI-Dev-Workflow/pull/154)): Added `compactRoadmap()` and `adw roadmap compact` - `docs/plans/ADW-Plan-Roadmap-Compact-5-0-2026-12.plan.md`
- **4.7.0** (`Shipped`): Portfolio Compass (`scripts/fleet-snapshot.mjs`, `/adw-compass`, Dec 2026 baseline) - `docs/plans/ADW-Plan-Portfolio-Compass-2026-12.plan.md`

For 0.8.0 to 4.6.0, Phase 0 Codex routing, and completed backlog items, see [ROADMAP-ARCHIVE.md](archive/ROADMAP-ARCHIVE.md).

## Backlog

- None currently unassigned.
