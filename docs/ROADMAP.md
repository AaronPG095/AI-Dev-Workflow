# ADW Product & Release Roadmap

Canonical milestone roadmap. Each subversion (`0.8`, `0.9`, `1.0`, â€¦) is a milestone with a checklist linked to `docs/plans/*.plan.md` or `docs/architecture/*.md`.

> **When to use this file:** New products, work spanning â‰¥ 2 milestones/subversions, or release prioritization. Single-PR work uses a `Plan` only; multi-PR work within one milestone uses a `Blueprint`.

---

## Active Milestone
- [x] Milestone 5.3 Execution Context and Toolchain Doctor — `docs/plans/ADW-Plan-Milestone-5-3-Execution-Context-and-Toolchain-Doctor-2026-12.plan.md`
- [x] ADW-Plan-Milestone-5-2-2026-12 — `docs/plans/ADW-Plan-Milestone-5-2-2026-12.plan.md`
- [x] ADW-Plan-Milestone-5-1-2026-12 — `docs/plans/ADW-Plan-Milestone-5-1-2026-12.plan.md`
- [x] Roadmap Compact 5.0 — `docs/plans/ADW-Plan-Roadmap-Compact-5-0-2026-12.plan.md`

## Shipped Milestones

### Phase 0 â€” Codex routing and response style

#### Phase 1: Canonical Codex Resolver
- [x] Use one bundled Codex policy and diagnose downstream drift. â€” `docs/plans/ADW-Plan-Canonical-Codex-Resolver-2026-12.plan.md`

#### Phase 2: Codex Dispatch Evidence
- [x] Apply approved role assignments to native, CLI, review and MCP dispatch. â€” `docs/plans/ADW-Plan-Codex-Dispatch-Evidence-2026-12.plan.md`

#### Phase 3: Response Style Enforcement
- [x] Carry mandatory response style through execution and evaluate observable messages. â€” `docs/plans/ADW-Plan-Response-Style-Enforcement-2026-12.plan.md`

#### Phase 4: Codex Installation Parity
- [x] Verify installation and sync of canonical routing without changing downstream repositories. â€” `docs/plans/ADW-Plan-Codex-Installation-Parity-2026-12.plan.md`
- [x] Reconcile Plans â€” `docs/plans/ADW-Plan-Reconcile-Plans-2026-12.plan.md`
- [x] Explain Takeover â€” `docs/plans/ADW-Plan-Explain-Takeover-2026-12.plan.md`
- [x] Continue Approved Work â€” `docs/plans/ADW-Plan-Continue-Approved-Work-2026-12.plan.md`
- [x] Standardize Handoffs â€” `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`
- [x] Auto Update README on Ship â€” `docs/plans/ADW-Plan-Auto-Update-README-on-Ship-2026-12.plan.md`
- [x] Milestone 3.2 â€” `docs/plans/ADW-Plan-Milestone-3-2-2026-12.plan.md`
- [x] Milestone 3.3 â€” `docs/plans/ADW-Plan-Milestone-3-3-2026-12.plan.md`
- [x] Milestone 3.4 â€” `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`
- [x] Milestone 3.5 â€” `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`
- [x] Milestone 3.6 â€” `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`
- [x] Milestone 3.7 â€” `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`
- [x] Milestone 4.0 â€” `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`
- [x] Milestone 4.1 â€” `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`
- [x] Adw Refresh â€” `docs/plans/ADW-Plan-Adw-Refresh-2026-12.plan.md`
- [x] Milestone 4.2 â€” `docs/plans/ADW-Plan-Milestone-4-2-2026-12.plan.md`
- [x] Milestone 4.3 â€” `docs/plans/ADW-Plan-Milestone-4-3-2026-12.plan.md`
- [x] Milestone 4.4 to 4.6 â€” `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`
- [x] Portfolio Compass â€” `docs/plans/ADW-Plan-Portfolio-Compass-2026-12.plan.md`
- [x] Codex Audit Code Mode Hints â€” `docs/plans/ADW-Plan-Codex-Audit-Code-Mode-Hints-2026-12.plan.md`
- [ ] Roadmap Compact 5.0 *(in progress)* â€” `docs/plans/ADW-Plan-Roadmap-Compact-5-0-2026-12.plan.md`

## Upcoming Milestones

**Proposed outcome for 4.0.** Take one product request through several repositories, survive a client switch and show independent evidence for every release decision. Phases 1â€“10 cover continuity. Specification work (11â€“14) can proceed independently of the live pilot. Recovery and verification (15â€“22) converge in the three-repository rehearsal (23â€“26), which supplies the benchmark for 27â€“30.

### Phase 0. Ecosystem architecture audit

**Planning baseline, 2026-12-12.** ADW owns which approved plan can advance, what evidence it needs and when to stop. No sibling installation, live pilot or policy change is required to read a roadmap or resume a local plan.

| Owner and evidence | What ADW should exchange | Missing or conflicting evidence |
|---|---|---|
| Local LLM Router Â· `Local-LLM-Router-Proxy/ROADMAP.md` M14â€“16 and `docs/WORKFLOW_INTEGRATION.md` | Send allowlisted support tasks via `offload_llm` with explicit local privacy. The Router owns provider eligibility, ranking, caching, fallback, reservations and adaptive rollout. M16 is planned. | Skip optional offload or block required work. Never upgrade to cloud on failure. |
| ContextPlane Â· `Context-Gatekeeper-MCP/docs/ROADMAP.md` v2.3â€“3.0 | Read federated impact, symbol and ADR evidence plus session ledger totals where available. ADW converts confirmed edges into plan dependencies. | Use declared contracts and Git. Mark coverage gaps and require confirmation before removing a contract. |
| TokenHUD Â· `TokenHUD/docs/plans/TH-Plan-Session-Handoff-And-Fluent-Styling-2026-11.plan.md` | TokenHUD owns chat summaries and live token display. Accept a user-supplied state packet as a hint. ADW owns the verified plan checkpoint. | No transcript scanning. Ignore stale hints and resolve against Git, PR state and the plan. |
| MCP-Audit Â· `MCP-Audit/docs/architecture/MCPA-Blueprint-v0-4-Local-Audit-Roadmap.md` | Consume redacted coverage and offline snapshot differences when an MCP surface changes. ADW decides whether the change needs review. | Report missing coverage. Never use an audit to modify configuration or invoke audited tools. |
| AI-Cortex and Fluent Studio Atlas Â· respective READMEs | Keep general skills and company architecture with their owners. Reference approved material only when needed. | Keep private sources optional and out of shared workflow artifacts. |

**Proposed change to `$adw-era`.** Before proposing features, consult the user-scoped project inventory, current code and roadmaps. For each capability record its owner, source, shipped or planned status, integration gap, fallback and test. Flag conflicts for a decision. A fixture with an existing router and a missing optional tool must yield a reuse plan and a degraded path. Update the command generator and mirrored skills together only under an approved plan.

#### Codex routing and response style Â· agreed policy, implementation pending

This is the first work under Phase 0 and the existing Codex efficiency initiative. It supersedes older routing examples for new work. Historical pilot results remain tied to their original profiles. The policy is settled. Each implementation PR still needs its own approved plan.

| Codex role | Model | Reasoning effort |
|---|---|---|
| Planner | `gpt-6.3-astra` | `medium` |
| Builder | `gpt-6-luna` | `medium` |
| Fixer | `gpt-6-luna` | `medium` |
| Independent reviewer | `gpt-6.3-astra` | `medium` |

**Read-only fleet baseline.** The Desktop configuration already selects Astra 6.3 medium. All four repository route probes returned the former Sol medium or Luna high assignments. Both discovered global CLI paths link to the same main checkout. All 11 in-scope registered downstream repositories lack a Codex profile, including ContextPlane. A separate sibling, Open-Study-System, carries a local CLI with the former profile. Distinguish missing profiles from conflicts and check effective resolution after installation. No downstream writes are authorized. Router PR 45 and the two successful MCP smoke tests are user-reported evidence of transport support. Repeat them during verification.

1. **PR 1 Â· Canonical resolver and inheritance.** Use ADWâ€™s bundled `scripts/ticket.config.json` â†’ `agentic.modelProfiles.codex` as the sole maintained role table. Generate or validate examples and manifest defaults against it. Load the installed policy independently of target repository configuration. A missing downstream profile inherits globally. Report conflicting, malformed or partial profiles with field, source and expected value. Stop affected dispatch on unresolved conflicts or a missing canonical source. Test exact model and effort for all four `route --client codex --role <role>` commands, matching profiles, missing profiles, conflicting overrides and unchanged Claude, Gemini and Antigravity behavior.
2. **PR 2 Â· Dispatch and evidence.** Use that resolver for Codex Desktop delegation, CLI, native subagents, `codex_exec`, ADW MCP and independent review. Pass both model and reasoning explicitly. Preserve `allowSelfReview: false` and a distinct reviewer identity. Remove implicit alternatives in `complexExecution`, `escalation` and `optIn`. Reject unauthorized flags, stale overrides, unsupported effort and unavailable models before dispatch. Require explicit user approval scoped to the role, model, effort and task for any exception. Test denial and approved expiry. Record requested and observed model and effort separately with role, adapter, revision and evidence source. Mark unavailable observations unknown and surface mismatches. Document where a host cannot switch an existing session or attest actual execution.
3. **PR 3 Â· Mandatory response style.** Apply the existing `response-style` skill at start, resume, delegation, intermediate progress, review and closeout. The active-plan prompt currently shortens the reminder and the stop hook runs a plan check. Neither validates prior commentary. Provide a compact checklist at each transition and validate available output before sending on controlled paths. Require concise answer-first GFM, ordered progress, explicit step transitions, clickable `file://` basename links for referenced files, evidence-backed verification, decision cards for consequential choices, blockers and outstanding work. Replay the ContextPlane failure with a compliant final answer but missing links and progress in the middle. Require detection plus a passing corrected sequence. Test resumed and delegated turns. Where native commentary is invisible to hooks, document the gap, use instruction reminders and independent sampled checks, and never claim automated coverage for unseen messages.
4. **PR 4 Â· Install and verify.** Update global installation, managed instructions, both mirrored skill trees, hooks, templates, README and sync behavior. Derive global shortcut install, update, check and uninstall from the command registry. Detect missing, stale and broken entries. Test all nine shortcuts and a future entry in universal and local CLI modes. Verify Codex discovery and invocation outside the source checkout. Test clean installs, upgrades with missing shortcuts, idempotent repair, user-owned skill conflicts, pinned local CLIs and dry-run drift reports. Verify model and effort on every role and surface, including explicit Router overrides and native dispatch, before and after a fresh session. Reaudit effective fleet results read-only, separating inherited, conflicting and unverifiable repositories. Keep the existing rollout hold. Any downstream edits require a separate decision.

**Support boundary.** Keep deterministic transforms local. Route eligible mechanical model work through the Local LLM Router with `privacy: local`. The current `route --task` suggestion defaults to `non_sensitive` and duplicates provider ranking in `scripts/lib/offload-router.mjs`. Replace that Codex recommendation with local-only eligibility without changing other clients. Test omitted privacy, unavailable Ollama and denied tasks with zero cloud requests.

**Per-PR gates.** Record approval under Notes, create the plan and ticket, branch and start, then track verified steps. Run `node --test scripts/tests/*.test.mjs`, verify skill parity and package checks, and collect a review packet. Require a fresh independent review and recorded verdict, passing `check`, linked PR and merge gates. Close the ticket only after merge.

### 4.6.0 â€” Autonomous Self-Improvement Loop
- **Status:** Shipped
- **Goal:** Wire `4.0.0` offline evals (`evaluateOfflineCandidate()`) into `adw improve --loop` so recurring failures generate regression fixtures and staged, opt-in skill upgrades.
- [x] **Phase 1.** Add `runSelfImprovementCycle()` in `scripts/lib/adw-self-eval.mjs`. â€” `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`

### 4.7.0 â€” Portfolio Compass & Dec 2026 Baseline
- **Status:** Shipped
- **Goal:** Periodic 8â€“12 week fleet audit (`scripts/fleet-snapshot.mjs`), `portfolio-compass` skill + `/adw-compass`, and Dec 2026 portfolio baseline ([ADR-005](decisions/ADR-005-december-2026-portfolio-compass-baseline.md)).
- [x] **Phase 1.** Add `scripts/fleet-snapshot.mjs`, mirrored `portfolio-compass` skill (`SKILL.md` < 100 lines + `REFERENCE.md`), `/adw-compass`, and record Dec 2026 baseline (`Close Out`: `TokenHUD`, `ContextPlane`, `Fluent-Studio-Website`; `Q1 2027`: `Local-LLM-Router-Proxy` v1.0; `Q2 2027`: `Durable-Workflow-Engine`; `Maintain`: `FluentOverlay`, `FluentTimer`, `MCP-Audit`, `AI-Dev-Workflow`, `kollektiv-spinnen-website`; `Freeze`: `Open-Study-System` + net-new until `Doing` WIP â‰¤ 2). â€” `docs/plans/ADW-Plan-Portfolio-Compass-2026-12.plan.md`

## Approved Initiative Â· Codex Token Efficiency and Orchestration

- **Status:** Milestones 1 and 2 merged; pilot reported; global and fleet rollout remain on hold.
- **Goal:** Match the efficiency of Aaronâ€™s Antigravity workflow while preserving completion quality and independent review. Follow the agreed Phase 0 Codex role table and local-only support policy.
- **Blueprint:** [Codex Token Efficiency and Orchestration](architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md)
- [x] **First milestone Â· Context and polling enforcement.** Compact Gatekeeper reads and scoped enforcement merged in [PR #81](https://github.com/AaronPG095/AI-Dev-Workflow/pull/81). Native direct polling remains unenforced. [First plan](plans/ADW-Plan-Codex-Context-and-Polling-Enforcement-2026-12.plan.md).
- [x] **Second milestone Â· Orchestration and support routing.** Sol/Luna role dispatch merged in [PR #82](https://github.com/AaronPG095/AI-Dev-Workflow/pull/82); local-first support routing merged in [PR #83](https://github.com/AaronPG095/AI-Dev-Workflow/pull/83). Wider remote routing remains out of scope.
- [ ] **Third milestone Â· Pilot and rollout.** The [December 2026 pilot report](architecture/ADW-Codex-Efficiency-Pilot-2026-12.md) records the paired role-audit results and hold decision. The sample does not establish lower account usage; further paired runs and comparable Antigravity telemetry remain open before global or fleet rollout.

---

## Proposed Initiative Â· Cross-repo ecosystem integration

Connect AI-Dev-Workflow (ADW), Context-Gatekeeper-MCP (ContextPlane, CGK) and Local-LLM-Router-Proxy (LLRP) using the [Phase 0 ownership and fallback rules](#phase-0-ecosystem-architecture-audit).

- [ ] **M1 Â· Integration Contracts.** Define a shared execution context schema with `session_id`, `plan_id`, `phase`, `revision`, `privacy` and `budget`. Discover capabilities before use and test Phase 0 fallbacks for missing or incompatible tools. Fail closed for local requests if local execution cannot be guaranteed.
- [ ] **M2 Â· Context Integration.** Feed CGK repository maps and retrieved symbols into ADWâ€™s Phase 12 impact analysis. Attach context ledger usage and coverage gaps to the corresponding plan phase and revision.
- [ ] **M3 Â· Inference Integration.** Pass the shared context through the existing `offload_llm` path. Have LLRP route by phase, invalidate stale cache entries on revision changes and return cost and cache hit/miss metrics to ADW.
- [ ] **M4 Â· End-to-End Pilot & Cross-System Observability/Eval.** With separate pilot approval, use Phase 27 traces and Phase 28 benchmarks to compare matched runs with and without integration. Correlate CGK context usage, LLRP cost and cache hits, end-to-end latency and independently scored correctness by session, plan, phase and revision. Keep the Codex rollout hold in place.

---

## Backlog (Unassigned)

- [x] Merge `fluent-study-system#1` and fast-forward `AI-Cortex` `master`
- [x] Finish `my-minimalist-portfolio` (`PW`) Universal V5 PR and merge `Fluent-Studio-Automations` local branch

### 5.0.0 — Automated Roadmap & Plan Hygiene
- **Status:** Shipped
- **Goal:** Auto-compact docs/ROADMAP.md via dw roadmap compact into docs/archive/ROADMAP-ARCHIVE.md and archive stale merged plans.
- [x] **Phase 1.** Add compactRoadmap() and dw roadmap compact. — docs/plans/ADW-Plan-Roadmap-Compact-5-0-2026-12.plan.md`n
### 5.1.0 — Zero-Waste Pre-Review Gate & Token-Waste Telemetry
- **Status:** Planned
- **Goal:** Run dw pack --test + sync --check --bundle-only automatically before eview --codex to cut the 25.3% block rate, add a zero-token waste report to dw stats, and auto-compact docs/ROADMAP.md on dw merge.
- [ ] **Phase 1.** Add pre-review gate to eview --codex, add waste telemetry to dw stats, and hook compactRoadmap() into dw merge.

### 5.2.0 — ticket.mjs Final Decomposition
- **Status:** Planned
- **Goal:** Extract remaining inline helpers from scripts/ticket.mjs into scripts/lib/ to eliminate the 4-defect monolith hotspot.
- [ ] **Phase 1.** Extract remaining inline helpers from scripts/ticket.mjs.
