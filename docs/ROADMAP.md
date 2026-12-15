# ADW Product & Release Roadmap

Canonical milestone roadmap. Each subversion (`0.8`, `0.9`, `1.0`, …) is a milestone with a checklist linked to `docs/plans/*.plan.md` or `docs/architecture/*.md`.

> **When to use this file:** New products, work spanning ≥ 2 milestones/subversions, or release prioritization. Single-PR work uses a `Plan` only; multi-PR work within one milestone uses a `Blueprint`.

---

## Shipped Milestones

### 0.8.0
- **Status:** Shipped
- [x] Cross-client mechanical enforcement (`PreToolUse`, `SessionStart`, `UserPromptSubmit`, `Stop`, git `pre-commit` / `pre-push`, `~/.codex/hooks.json`) — `docs/plans/ADW-Plan-Cross-Client-Mechanical-Enforcement-2026-12.plan.md`
- [x] Milestone checklist roadmap template & 4-tier horizon rule — `docs/plans/ADW-Plan-Roadmap-Milestone-Template-2026-12.plan.md`

### 0.9.0
- **Status:** Shipped
- **Goal:** Eliminate handoff/execution friction, standardize templates & visual steering, and harden prompt compliance across all clients.
- [x] Slice A: Execution UX (step-commits, auto-open plan/roadmap, post-merge debrief) — `docs/plans/ADW-Plan-Workflow-V5-Execution-UX-2026-12.plan.md`
- [x] Slice B: Handoff, Templates & Telemetry (`adw takeover`, `_BLUEPRINT.template.md`, `_ADR.template.md`, Bug plan shape, client telemetry) — `docs/plans/ADW-Plan-Workflow-V5-Takeover-And-Templates-2026-12.plan.md`
- [x] Slice C: Skills & Prompt Hardening (approval shorthand, Visual Decision Cards, `fleet-rollout` & `milestone-planner`, `HARD STOPS`, Cursor/Copilot bridges) — `docs/plans/ADW-Plan-Workflow-V5-Skills-And-Prompt-Hardening-2026-12.plan.md`
- [x] Milestone verification & release closeout (`node scripts/ticket.mjs release closeout 0.9.0`) — `docs/plans/ADW-Plan-Release-Closeout-0-9-0-2026-12.plan.md`

### 1.0.0
- **Status:** Shipped
- **Goal:** Zero-sync distribution across all repositories via Universal Mode and a thin `adw-mcp` server.
- [x] Slice D1: Universal Mode fleet migration (`sync.mjs --universal`) — all 10 GitHub PRs merged (FT#18, CGK#24, LLRP#39, MCPA#12, FO#55, TH#23, FSA#12, DWE#5, FSW#58, PW#21) + AIC `master` & FSAUTO `main` fast-forwarded
- [x] Slice D2: Thin `adw-mcp` server (6 coarse tools + live `adw://` resources) — `docs/plans/ADW-Plan-Thin-ADW-MCP-Server-2026-12.plan.md`

---

### 1.1.0
- **Status:** Shipped
- **Goal:** Auto-bootstrap every new repository/project with `AI-Dev-Workflow` + adjacent tooling picker, and standardize recursive project-improvement audits.
- [x] Auto-bootstrap new repos & projects (`adw init` + global `SessionStart` / `new-project` guard) — `docs/plans/ADW-Plan-Auto-Bootstrap-And-Tool-Picker-2026-12.plan.md` (#87)
- [x] Recursive project improvement skill (`recursive-improve`) — `docs/plans/ADW-Plan-Recursive-Improve-Skill-2026-12.plan.md` (#88)

---

### 1.2.0
- **Status:** Shipped
- **Goal:** Codex Efficiency V2 — High-Leverage Token & Orchestration Overhaul targeting ≥40–60% total token reduction per task.
- [x] Cut Codex's ~25k Turn-1 base prompt floor (audit `~/.codex/config.toml` MCP schemas, `~/.codex/AGENTS.md`, and `~/.codex/skills/` lazy-loading) — `adw codex-audit --apply --profile lean` pruned 28 → 4 plugins, cutting Turn-1 probe from ~25,350 to 13,983 tokens (~45% reduction) (`docs/plans/archive/2026-12/ADW-Plan-Codex-Efficiency-V2-Turn1-Floor-2026-12.plan.md`)
- [x] Enforce cheaper model defaults (`gpt-6-luna` / fast tier) for scoped builder/fixer `codex exec` and sub-worker dispatch instead of defaulting to `gpt-6.2-sol` — `route --client codex` now emits `cliModelFlag` (`-m <model>`) / `--text` (`docs/plans/archive/2026-12/ADW-Plan-Codex-Efficiency-V2-Turn1-Floor-2026-12.plan.md`)
- [x] Eliminate turn-multiplication & polling loops (stop redundant `SKILL.md` re-reads, cap nested sub-worker fan-out on S/M tasks, enforce single fast-verify command) — `codex-audit --dedupe-skills` + `adw-hook.mjs` multi-skill `SKILL.md` read guard (`docs/plans/ADW-Plan-Codex-Efficiency-V2-Loops-And-Telemetry-2026-12.plan.md`)
- [x] Add end-to-end parent+worker token & turn telemetry + matched A/B benchmark targeting ≥40–60% total token reduction per task — `stats --codex` + live `gpt-6-luna` 1-turn probe at 10,313 tokens (~59% below ~25,350 baseline) (`docs/plans/ADW-Plan-Codex-Efficiency-V2-Loops-And-Telemetry-2026-12.plan.md`)

---

### 1.3.0
- **Status:** Shipped
- **Goal:** Mechanical roadmap enforcement, modular CLI architecture, and autonomous improvement loops.

#### Phase 1: Roadmap Sync & CLI Modularization
- [x] Roadmap Phases (`#### Phase N`) & Multi-Scope/Loop `recursive-improve` — `docs/plans/ADW-Plan-Roadmap-Phases-And-Recursive-Improve-Modes-2026-12.plan.md` (#96)
- [x] Modularize `scripts/ticket.mjs` into `scripts/lib/commands/*.mjs` — `docs/plans/ADW-Plan-Modularize-Ticket-CLI-2026-12.plan.md` (#95)
- [x] Mechanical Roadmap Enforcement (`adw roadmap sync`, `start` auto-in-progress, `check`/`merge` `[x]` sync) — `docs/plans/ADW-Plan-Mechanical-Roadmap-Enforcement-2026-12.plan.md`
- [x] Roadmap Phase State — `docs/plans/ADW-Plan-Roadmap-Phase-State-2026-12.plan.md`
- [x] Roadmap Loop Preview — `docs/plans/ADW-Plan-Roadmap-Loop-Preview-2026-12.plan.md`
- [x] Bounded Loop Queue Selector — `docs/plans/ADW-Plan-Bounded-Loop-Queue-Selector-2026-12.plan.md`
- [x] Bounded Loop Worktree Exec — `docs/plans/ADW-Plan-Bounded-Loop-Worktree-Exec-2026-12.plan.md`
- [x] Bounded Loop Ledger And Max — `docs/plans/ADW-Plan-Bounded-Loop-Ledger-And-Max-2026-12.plan.md`
- [x] Release closeout 1.3.0 — `docs/plans/ADW-Plan-Release-Closeout-1-3-0-2026-12.plan.md`
- [x] Era Architect And Succinct CLI — `docs/plans/ADW-Plan-Era-Architect-And-Succinct-CLI-2026-12.plan.md`

---

### 1.4.0
- **Status:** Shipped
- **Goal:** Era 1 — Ergonomics, Next-Era Architecture Planning, Ratchet Gates, and JIT Memory.

#### Phase 1: Succinct CLI & Era Architect
- [x] `era-architect` skill & succinct CLI aliases (`adw loop [N|quota]`, `adw audit`, `adw improve`) — `docs/plans/ADW-Plan-Era-Architect-And-Succinct-CLI-2026-12.plan.md` (#104)

#### Phase 2: Ratchet Gates
- [x] Ratchet Gate in `roadmap-loop.mjs` (auto-revert/reject if test count, runtime, or bundle size regresses) — `docs/plans/ADW-Plan-Ratchet-Gate-2026-12.plan.md` (#106)

#### Phase 3: JIT Memory Verification
- [x] Just-in-Time Memory Verification (`adw recall` verifies `docs/lessons.md` & ADRs against current `main` symbols before injecting) — `docs/plans/ADW-Plan-JIT-Memory-Verification-2026-12.plan.md` (#107)
- [x] Release Closeout 1.3.0 — `docs/plans/ADW-Plan-Release-Closeout-1-3-0-2026-12.plan.md`
- [x] Release Closeout 1.4.0 — `docs/plans/ADW-Plan-Release-Closeout-1-4-0-2026-12.plan.md`

---

## Shipped Milestones

### 1.5.0
- **Status:** Shipped
- **Goal:** Era 2 — Agent Evals, Cross-Client Parity, and Full CLI Modularization.

#### Phase 4: Skill & Prompt Eval Harness
- [x] `adw eval` harness testing `SKILL.md` changes against fixture repos

#### Phase 5: MCP Parity
- [x] Expose `roadmap_status`, `loop`, and `codex_audit` in `adw-mcp`

#### Phase 6: Hook Parity
- [x] Branch-scoped plan resolution across `PreToolUse`, `SessionStart`, and `Stop` in `scripts/hooks/adw-hook.mjs`

#### Phase 7: Full CLI Modularization
- [x] Extract remaining lifecycle commands from `scripts/ticket.mjs` (`287 KB → <120 KB`)

## Shipped Milestones

### 2.1.0
- **Status:** Shipped
- **Goal:** Integrity, Review Provenance, and Wiring Unconnected Features.

#### Phase 1: Truth Audit & Stale Plan Cleanup
- [x] Audit & close out 6 stale active plans and re-review PRs #110–#118 via real `codex exec` — `docs/plans/ADW-Plan-Truth-Audit-And-Stale-Plan-Cleanup-2026-12.plan.md`

#### Phase 2: Wire Unconnected Code
- [x] Wire `loop --fleet`, `stats --ui` local HTTP server, and `offload-router` in `route`/`run` — `docs/plans/ADW-Plan-Wire-Unconnected-Code-2026-12.plan.md`

#### Phase 3: Review Provenance Gate
- [x] Enforce independent Codex/subagent review provenance via `adw review --codex` and placeholder ID blocklist — `docs/plans/ADW-Plan-Review-Provenance-And-Next-Era-Roadmap-2026-12.plan.md`

#### Phase 4: True CLI Modularization
- [x] Split `scripts/lib/commands/lifecycle.mjs` (178 KB) into per-domain modules (<40 KB each) — `docs/plans/ADW-Plan-True-CLI-Modularization-2026-12.plan.md`
- [x] ADW Slash Commands And Help — `docs/plans/ADW-Plan-ADW-Slash-Commands-And-Help-2026-12.plan.md`
- [x] Release Closeout 2.1.0 — `docs/plans/ADW-Plan-Release-Closeout-2-1-0-2026-12.plan.md`

### 2.2.0
- **Status:** Shipped
- **Goal:** Unified Command Surface & Golden-Task Evals.

#### Phase 5: Unified Command Registry
- [x] Single command registry driving CLI dispatch, `adw help`, README sync, MCP, and slash skills — `docs/plans/ADW-Plan-Unified-Command-Registry-2026-12.plan.md`

#### Phase 6: Generated `/adw-*` Plugin Package
- [x] Package generated `/adw-*` slash skills with `$ARGUMENTS` pass-through for cross-client install — `docs/plans/ADW-Plan-Generated-Slash-Plugin-Package-2026-12.plan.md`

#### Phase 7: Golden-Task Evals
- [x] Split `adw eval --lint` and `adw eval --tasks` replaying historical merged PRs — `docs/plans/ADW-Plan-Golden-Task-Evals-2026-12.plan.md`

### 3.0.0
- **Status:** Shipped
- **Goal:** Autonomy with Deterministic Guardrails.

#### Phase 8: Loop v2
- [x] Require green CI, independent `review --codex`, and `Stop`-hook gate; no `--admin` or `-X ours` — `docs/plans/ADW-Plan-Loop-v2-2026-12.plan.md`

#### Phase 9: Executable Acceptance Criteria
- [x] Bind plan acceptance criteria to executable `tick --verify-cmd` checks — `docs/plans/ADW-Plan-Executable-Acceptance-Criteria-2026-12.plan.md`

#### Phase 10: Meaningful Telemetry
- [x] Track rework rate, escaped defects, reviewer disagreement rate, and token cost per merged PR — `docs/plans/ADW-Plan-Meaningful-Telemetry-2026-12.plan.md`

---

## Active Milestone

### Phase 0 — Codex routing and response style

#### Phase 1: Canonical Codex Resolver
- [x] Use one bundled Codex policy and diagnose downstream drift. — `docs/plans/ADW-Plan-Canonical-Codex-Resolver-2026-12.plan.md`

#### Phase 2: Codex Dispatch Evidence
- [x] Apply approved role assignments to native, CLI, review and MCP dispatch. — `docs/plans/ADW-Plan-Codex-Dispatch-Evidence-2026-12.plan.md`

#### Phase 3: Response Style Enforcement
- [x] Carry mandatory response style through execution and evaluate observable messages. — `docs/plans/ADW-Plan-Response-Style-Enforcement-2026-12.plan.md`

#### Phase 4: Codex Installation Parity
- [x] Verify installation and sync of canonical routing without changing downstream repositories. — `docs/plans/ADW-Plan-Codex-Installation-Parity-2026-12.plan.md`
- [x] Reconcile Plans — `docs/plans/ADW-Plan-Reconcile-Plans-2026-12.plan.md`
- [x] Explain Takeover — `docs/plans/ADW-Plan-Explain-Takeover-2026-12.plan.md`
- [x] Continue Approved Work — `docs/plans/ADW-Plan-Continue-Approved-Work-2026-12.plan.md`
- [x] Standardize Handoffs — `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`
- [x] Auto Update README on Ship — `docs/plans/ADW-Plan-Auto-Update-README-on-Ship-2026-12.plan.md`
- [x] Milestone 3.2 — `docs/plans/ADW-Plan-Milestone-3-2-2026-12.plan.md`
- [x] Milestone 3.3 — `docs/plans/ADW-Plan-Milestone-3-3-2026-12.plan.md`
- [x] Milestone 3.4 — `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`
- [x] Milestone 3.5 — `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`
- [x] Milestone 3.6 — `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`
- [x] Milestone 3.7 — `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`
- [x] Milestone 4.0 — `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`
- [x] Milestone 4.1 — `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`
- [x] Adw Refresh — `docs/plans/ADW-Plan-Adw-Refresh-2026-12.plan.md`
- [x] Milestone 4.2 — `docs/plans/ADW-Plan-Milestone-4-2-2026-12.plan.md`
- [x] Milestone 4.3 — `docs/plans/ADW-Plan-Milestone-4-3-2026-12.plan.md`
- [x] Milestone 4.4 to 4.6 — `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`
- [x] Portfolio Compass — `docs/plans/ADW-Plan-Portfolio-Compass-2026-12.plan.md`
- [x] Codex Audit Code Mode Hints — `docs/plans/ADW-Plan-Codex-Audit-Code-Mode-Hints-2026-12.plan.md`

## Upcoming Milestones

**Proposed outcome for 4.0.** Take one product request through several repositories, survive a client switch and show independent evidence for every release decision. Phases 1–10 cover continuity. Specification work (11–14) can proceed independently of the live pilot. Recovery and verification (15–22) converge in the three-repository rehearsal (23–26), which supplies the benchmark for 27–30.

### Phase 0. Ecosystem architecture audit

**Planning baseline, 2026-12-12.** ADW owns which approved plan can advance, what evidence it needs and when to stop. No sibling installation, live pilot or policy change is required to read a roadmap or resume a local plan.

| Owner and evidence | What ADW should exchange | Missing or conflicting evidence |
|---|---|---|
| Local LLM Router · `Local-LLM-Router-Proxy/ROADMAP.md` M14–16 and `docs/WORKFLOW_INTEGRATION.md` | Send allowlisted support tasks via `offload_llm` with explicit local privacy. The Router owns provider eligibility, ranking, caching, fallback, reservations and adaptive rollout. M16 is planned. | Skip optional offload or block required work. Never upgrade to cloud on failure. |
| ContextPlane · `Context-Gatekeeper-MCP/docs/ROADMAP.md` v2.3–3.0 | Read federated impact, symbol and ADR evidence plus session ledger totals where available. ADW converts confirmed edges into plan dependencies. | Use declared contracts and Git. Mark coverage gaps and require confirmation before removing a contract. |
| TokenHUD · `TokenHUD/docs/plans/TH-Plan-Session-Handoff-And-Fluent-Styling-2026-11.plan.md` | TokenHUD owns chat summaries and live token display. Accept a user-supplied state packet as a hint. ADW owns the verified plan checkpoint. | No transcript scanning. Ignore stale hints and resolve against Git, PR state and the plan. |
| MCP-Audit · `MCP-Audit/docs/architecture/MCPA-Blueprint-v0-4-Local-Audit-Roadmap.md` | Consume redacted coverage and offline snapshot differences when an MCP surface changes. ADW decides whether the change needs review. | Report missing coverage. Never use an audit to modify configuration or invoke audited tools. |
| AI-Cortex and Fluent Studio Atlas · respective READMEs | Keep general skills and company architecture with their owners. Reference approved material only when needed. | Keep private sources optional and out of shared workflow artifacts. |

**Proposed change to `$adw-era`.** Before proposing features, consult the user-scoped project inventory, current code and roadmaps. For each capability record its owner, source, shipped or planned status, integration gap, fallback and test. Flag conflicts for a decision. A fixture with an existing router and a missing optional tool must yield a reuse plan and a degraded path. Update the command generator and mirrored skills together only under an approved plan.

#### Codex routing and response style · agreed policy, implementation pending

This is the first work under Phase 0 and the existing Codex efficiency initiative. It supersedes older routing examples for new work. Historical pilot results remain tied to their original profiles. The policy is settled. Each implementation PR still needs its own approved plan.

| Codex role | Model | Reasoning effort |
|---|---|---|
| Planner | `gpt-6.3-astra` | `medium` |
| Builder | `gpt-6-luna` | `medium` |
| Fixer | `gpt-6-luna` | `medium` |
| Independent reviewer | `gpt-6.3-astra` | `medium` |

**Read-only fleet baseline.** The Desktop configuration already selects Astra 6.3 medium. All four repository route probes returned the former Sol medium or Luna high assignments. Both discovered global CLI paths link to the same main checkout. All 11 in-scope registered downstream repositories lack a Codex profile, including ContextPlane. A separate sibling, Open-Study-System, carries a local CLI with the former profile. Distinguish missing profiles from conflicts and check effective resolution after installation. No downstream writes are authorized. Router PR 45 and the two successful MCP smoke tests are user-reported evidence of transport support. Repeat them during verification.

1. **PR 1 · Canonical resolver and inheritance.** Use ADW’s bundled `scripts/ticket.config.json` → `agentic.modelProfiles.codex` as the sole maintained role table. Generate or validate examples and manifest defaults against it. Load the installed policy independently of target repository configuration. A missing downstream profile inherits globally. Report conflicting, malformed or partial profiles with field, source and expected value. Stop affected dispatch on unresolved conflicts or a missing canonical source. Test exact model and effort for all four `route --client codex --role <role>` commands, matching profiles, missing profiles, conflicting overrides and unchanged Claude, Gemini and Antigravity behavior.
2. **PR 2 · Dispatch and evidence.** Use that resolver for Codex Desktop delegation, CLI, native subagents, `codex_exec`, ADW MCP and independent review. Pass both model and reasoning explicitly. Preserve `allowSelfReview: false` and a distinct reviewer identity. Remove implicit alternatives in `complexExecution`, `escalation` and `optIn`. Reject unauthorized flags, stale overrides, unsupported effort and unavailable models before dispatch. Require explicit user approval scoped to the role, model, effort and task for any exception. Test denial and approved expiry. Record requested and observed model and effort separately with role, adapter, revision and evidence source. Mark unavailable observations unknown and surface mismatches. Document where a host cannot switch an existing session or attest actual execution.
3. **PR 3 · Mandatory response style.** Apply the existing `response-style` skill at start, resume, delegation, intermediate progress, review and closeout. The active-plan prompt currently shortens the reminder and the stop hook runs a plan check. Neither validates prior commentary. Provide a compact checklist at each transition and validate available output before sending on controlled paths. Require concise answer-first GFM, ordered progress, explicit step transitions, clickable `file://` basename links for referenced files, evidence-backed verification, decision cards for consequential choices, blockers and outstanding work. Replay the ContextPlane failure with a compliant final answer but missing links and progress in the middle. Require detection plus a passing corrected sequence. Test resumed and delegated turns. Where native commentary is invisible to hooks, document the gap, use instruction reminders and independent sampled checks, and never claim automated coverage for unseen messages.
4. **PR 4 · Install and verify.** Update global installation, managed instructions, both mirrored skill trees, hooks, templates, README and sync behavior. Derive global shortcut install, update, check and uninstall from the command registry. Detect missing, stale and broken entries. Test all nine shortcuts and a future entry in universal and local CLI modes. Verify Codex discovery and invocation outside the source checkout. Test clean installs, upgrades with missing shortcuts, idempotent repair, user-owned skill conflicts, pinned local CLIs and dry-run drift reports. Verify model and effort on every role and surface, including explicit Router overrides and native dispatch, before and after a fresh session. Reaudit effective fleet results read-only, separating inherited, conflicting and unverifiable repositories. Keep the existing rollout hold. Any downstream edits require a separate decision.

**Support boundary.** Keep deterministic transforms local. Route eligible mechanical model work through the Local LLM Router with `privacy: local`. The current `route --task` suggestion defaults to `non_sensitive` and duplicates provider ranking in `scripts/lib/offload-router.mjs`. Replace that Codex recommendation with local-only eligibility without changing other clients. Test omitted privacy, unavailable Ollama and denied tasks with zero cloud requests.

**Per-PR gates.** Record approval under Notes, create the plan and ticket, branch and start, then track verified steps. Run `node --test scripts/tests/*.test.mjs`, verify skill parity and package checks, and collect a review packet. Require a fresh independent review and recorded verdict, passing `check`, linked PR and merge gates. Close the ticket only after merge.

### 3.1.0
- **Status:** Shipped
- **Goal:** Switch from Antigravity to Codex without reconstructing the session or restarting merged work.
- [x] **Phase 1. Reconcile plans.** Match stable ticket keys and branches to PRs and Git history, including squash merges. Exclude confirmed merges from candidates. Report missing evidence as unknown and leave files intact. — `docs/plans/ADW-Plan-Reconcile-Plans-2026-12.plan.md`
- [x] **Phase 2. Explain takeover.** Keep `$adw-takeover` read-only. Report rebase state, dirty files and worktrees. Prefer a verified handoff or matching branch over timestamps. Show competing candidates when ambiguous. — `docs/plans/ADW-Plan-Explain-Takeover-2026-12.plan.md`
- [x] **Phase 3. Continue approved work.** Add `$adw-continue`. Pass the unique plan explicitly to `prime` or `resume` and pick its first open step. If no work remains, resume the next approved plan or propose the next dependency-ready item. Stop on conflicts or missing approval. — `docs/plans/ADW-Plan-Continue-Approved-Work-2026-12.plan.md`
- [x] **Phase 4. Standardize handoffs.** Treat an optional TokenHUD summary as context only. Share a versioned ADW record across Antigravity, Codex, Claude and Cursor with plan key, branch, HEAD, last verified step, next action and blockers. Recheck stale records against Git. — `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`
- [x] **Phase 5. Replay client switches.** Test Antigravity → Codex and reverse with one unfinished plan, multiple candidates, merged work, offline PR lookup and an interrupted rebase. Assert the exact next action and no writes on ambiguity. — `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`
- [x] **Phase 6. Detect exhaustion.** Distinguish blocked, held and completed work. Offer `$adw-era` only when the approved queue is exhausted. Never promote proposals automatically. — `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`

### 3.2.0
- **Status:** Shipped
- **Proposed goal.** After the switch tests pass, prevent two clients from changing the same plan or repeating a completed operation.
- [x] **Phase 7. Coordinate worktrees.** Extend `ready --claim` with one writer per plan key per clone. Race two clients and test interrupted transfers. Other plans must remain available. Adapt [Git worktree records](https://git-scm.com/docs/git-worktree) and [GitHub concurrency groups](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency). — `docs/plans/ADW-Plan-Milestone-3-2-2026-12.plan.md`
- [x] **Phase 8. Recover interrupted closeout.** Simulate a crash after GitHub merges but before the tracker updates. Verify the PR and commit, retry only the missing update and stop if remote state is unknown. Follow [AWS guidance on safe retries](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/). — `docs/plans/ADW-Plan-Milestone-3-2-2026-12.plan.md`

### 3.3.0
- **Status:** Shipped
- **Proposed goal.** Measure whether handoffs work across real clients before considering wider adoption.
- [x] **Phase 9. Measure continuation.** Extend local `stats` with completed, blocked and recovered attempts by reason. Replay restarts to verify each attempt counts once. Exclude prompts and handoff text from exports. — `docs/plans/ADW-Plan-Milestone-3-3-2026-12.plan.md`
- [x] **Phase 10. Run a separately approved pilot.** Compare manual and assisted handoffs in two opt-in repositories using Antigravity and Codex. Publish sample sizes, time to first verified step and failures. Require zero wrong-plan writes, zero duplicate remote actions and tested opt-out before considering rollout. Use [Google SRE canary guidance](https://sre.google/workbook/canarying-releases/). — `docs/plans/ADW-Plan-Milestone-3-3-2026-12.plan.md`

### 3.4.0 — From a product request to a delivery plan
- **Status:** Shipped
- **Proposed goal.** Give ADW one request such as “add a new API field, migrate both clients and retire the old field.” Get a reviewable proposal before any repository changes.
- [x] **Phase 11. Capture the outcome.** Draft a specification with user scenarios, exclusions, constraints and unresolved decisions. Surface incompatible requirements before splitting work. Adapt [Spec Kit’s clarification process](https://github.com/github/spec-kit). — `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`
- [x] **Phase 12. Map the impact.** Combine declared dependencies with ContextPlane's federated impact results when available. Record source revisions and test incomplete coverage. Show why each repository is affected, distinguish guesses from confirmed edges and flag missing coverage. Test a transitive consumer using [Nx’s affected-project approach](https://nx.dev/docs/features/ci-features/affected). — `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`
- [x] **Phase 13. Compare delivery strategies.** Simulate a coordinated release and a backward-compatible migration. Show the critical path, parallel work, approval points and rollback limits. Reject cycles and unsafe removal order. — `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`
- [x] **Phase 14. Draft the work breakdown.** Map each scenario to a proposed PR, dependency and executable check. Report orphan requirements. Changing a requirement must identify precisely which drafts need reconsideration without creating tickets. — `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`

### 3.5.0 — Work that survives a lost session
- **Status:** Shipped
- **Proposed goal.** Make the same execution history useful to a human, the CLI and any supported AI client. Build on phases 4, 7 and 8.
- [x] **Phase 15. Record durable progress.** Keep recovery local to one checkout and its linked worktrees. Extend the existing loop ledger with versioned events for decisions, attempts and external results. Rebuild the same state after restart without repeating effects. Use [Temporal’s event history model](https://docs.temporal.io/workflow-execution/event). — `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`
- [x] **Phase 16. Make permissions explicit.** Bind each approval to its scope, revision and permitted actions. A changed scope, expired grant or revoked approval must pause the affected action across CLI, hooks and MCP. — `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`
- [x] **Phase 17. Replace a worker.** Transfer a local plan checkpoint between clients in the same clone after verifying ownership and current Git state. Simulate the original worker reconnecting and prove it cannot write under an obsolete claim. — `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`
- [x] **Phase 18. Build a local operations view.** Extend the stats UI with plan dependencies, current owner, last verified step and pending decisions. Link to available usage reports. Leave live token monitoring to TokenHUD. Demonstrate pause and resume through the same checks as the CLI. — `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`

### 3.6.0 — Evidence another machine can verify
- **Status:** Shipped
- **Proposed goal.** Let a clean checkout answer what changed, who independently reviewed it and which user scenarios passed, without trusting a local session transcript.
- [x] **Phase 19. Bind results to inputs.** Produce a CI-issued record of source revision, acceptance criteria, test environment and result digests. Verify it independently and reject altered inputs. Borrow [SLSA provenance concepts](https://slsa.dev/spec/v1.1/provenance). — `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`
- [x] **Phase 20. Verify review provenance.** Distinguish self-reported reviewer fields from independently authenticated review evidence. Test spoofed identities, self-review and stale approvals after a new commit. — `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`
- [x] **Phase 21. Check contracts across versions.** Test old and new consumers against the proposed provider. Catch an incompatible field removal before merge and show the failing consumer and scenario. — `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`
- [x] **Phase 22. Rehearse a release.** For MCP changes include MCP-Audit coverage and redacted snapshot differences. Assemble a read-only release report from verified results, open risks and recovery steps. In a disposable environment, demonstrate both a successful rollback and a migration that requires a forward fix. — `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`

### 3.7.0 — Coordinated delivery across repositories
- **Status:** Shipped
- **Proposed goal.** Extend the per-repository fleet loop to execute the approved graph from phase 14 with the recovery and evidence checks from phases 15–22.
- [x] **Phase 23. Schedule shared work.** Run independent consumers concurrently after their provider passes. Enforce campaign time and worker limits across restarts. Check reported spend against an approved ceiling while leaving inference reservations to the Router. Pause when required usage data is unavailable. — `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`
- [x] **Phase 24. Integrate parallel changes.** Test proposed revisions together in isolated worktrees before promotion. Change one upstream revision and invalidate only affected downstream results. — `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`
- [x] **Phase 25. Contain partial failures.** Interrupt one consumer after the provider merges. Keep the compatible provider available, block old-field removal and let unrelated work finish. Require separate approval for recovery writes. — `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`
- [x] **Phase 26. Prove the full path.** Rehearse the phase 11 request in three fixture repositories. Switch clients mid-run, recover a failed consumer, then show all scenarios passing with no duplicate PRs and every repository’s review gates intact. — `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`

### 4.0.0 — Evaluate and improve ADW itself
- **Status:** Shipped
- **Proposed goal.** Measure whether a new ADW skill or workflow improves delivery with a fixed, approved client and routing configuration. Keep the existing efficiency rollout on hold pending its own decision.
- [x] **Phase 27. Trace work end to end.** Correlate planning, delegation, retries, tests and review using [OpenTelemetry trace identifiers](https://opentelemetry.io/docs/concepts/signals/traces/). Test ContextPlane ledger and Router session correlation separately for CLI and MCP. Mark unlinked usage unknown. Exclude prompt text and count retries once. — `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`
- [x] **Phase 28. Benchmark real tasks.** Supplement registry assertions with pinned bug fixes, migrations and interrupted sessions. Compare two workflow variants on identical inputs with independent scoring. Repeat per client. Report failures, elapsed time, cost and human interventions. — `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`
- [x] **Phase 29. Test improvements offline.** Turn recurring failures into regression cases and candidate changes. Compare against a held-out task set under a fixed budget. Reject a faster workflow that skips required checks. — `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`
- [x] **Phase 30. Stage an opt-in ADW upgrade.** Predeclare quality and cost thresholds, minimum sample and stop rules. Demonstrate detection and rollback of a degraded candidate in a sandbox. Require a separate decision for each live pilot or wider rollout. — `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`

### 4.1.0 — Low-Tier Orchestrator & Codex Dispatch Hardening
- **Status:** Shipped
- **Goal:** Make low-tier orchestrators (e.g., Gemini 4 Hydrogen Low / Neon Low) reliable, deterministic dispatchers to Codex (`codex_exec`) with zero dropped instructions, zero `workdir` drift, and zero wasted retries.
- [x] **Phase 1. Explicit `workdir` & skill-context forwarding.** Require `codex_exec` calls to pass explicit `workdir` (active repo root) and explicit skill paths (e.g., `.agents/skills/era-architect/SKILL.md`) so Codex has local workspace access and follows the intended skill without falling back to GitHub. — `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`
- [x] **Phase 2. Prompt serialization & truncation guard.** Harden `codex_exec` prompt passing against multi-line / Windows-path truncation so dispatches never silently cut off and waste retry turns. — `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`
- [x] **Phase 3. Thin-Orchestrator Contract (Low-Tier Safe).** Codify a deterministic rulebook in managed instructions and mirrored skills for low-tier orchestrators: always pass `model`, `reasoning_effort`, `sandbox`, `workdir`, and skill paths explicitly; forward Astra's plans/acceptance criteria verbatim or by `.plan.md` path to `gpt-6-luna` without paraphrasing; never self-improvise on ambiguity or review `warn`/`block` verdicts—route back to `gpt-6.3-astra` or ask the user. — `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`
- [x] **Phase 4. Orchestrator dispatch regression tests.** Add `adw eval` / unit test cases asserting valid `codex_exec` payloads (`workdir`, `model`, `reasoning_effort`, skill paths, intact multi-line prompts) and verbatim spec handoff. — `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`

### 4.2.0 — Automatic Downstream Sync & Drift Gate
- **Status:** Shipped
- **Goal:** Emit post-merge sync reminders in `adw merge`, run `sync --remote --dry-run` drift checks across registered repos, and auto-open sync PRs when `workflow-manifest.json` changes.
- [x] **Phase 1.** Add `checkDownstreamDrift()` and post-merge sync reminder in `scripts/lib/commands/review-ship.mjs`. — `docs/plans/ADW-Plan-Milestone-4-2-2026-12.plan.md`

### 4.3.0 — Live Fleet Campaign Runner
- **Status:** Shipped
- **Goal:** Execute multi-repo delivery graphs (`3.7.0`) via `adw loop --fleet --run` with per-repo worktree isolation, spend caps, and resumable campaign state.
- [x] **Phase 1.** Add `runFleetCampaign()` in `scripts/lib/coordinated-delivery.mjs`. — `docs/plans/ADW-Plan-Milestone-4-3-2026-12.plan.md`

### 4.4.0 — Real-Time Ops & Telemetry Dashboard
- **Status:** Shipped
- **Goal:** Upgrade `adw stats --ui` with live SSE/polling updates, continuation metrics (`3.3.0`), and durable session history (`3.5.0`) inspection.
- [x] **Phase 1.** Add `buildDashboardPayload()` in `scripts/lib/commands/stats.mjs`. — `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`

### 4.5.0 — Cross-Client Skill & Hook Parity CI
- **Status:** Shipped
- **Goal:** Enforce byte-identical `.agents/skills/`, `.claude/skills/`, Cursor/Copilot bridges, and `adw-hook.mjs` behavior across Windows and Linux in CI.
- [x] **Phase 1.** Add `verifyCrossClientParity()` in `scripts/lib/eval-harness.mjs`. — `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`

### 4.6.0 — Autonomous Self-Improvement Loop
- **Status:** Shipped
- **Goal:** Wire `4.0.0` offline evals (`evaluateOfflineCandidate()`) into `adw improve --loop` so recurring failures generate regression fixtures and staged, opt-in skill upgrades.
- [x] **Phase 1.** Add `runSelfImprovementCycle()` in `scripts/lib/adw-self-eval.mjs`. — `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`

### 4.7.0 — Portfolio Compass & Dec 2026 Baseline
- **Status:** Shipped
- **Goal:** Periodic 8–12 week fleet audit (`scripts/fleet-snapshot.mjs`), `portfolio-compass` skill + `/adw-compass`, and Dec 2026 portfolio baseline ([ADR-005](decisions/ADR-005-december-2026-portfolio-compass-baseline.md)).
- [x] **Phase 1.** Add `scripts/fleet-snapshot.mjs`, mirrored `portfolio-compass` skill (`SKILL.md` < 100 lines + `REFERENCE.md`), `/adw-compass`, and record Dec 2026 baseline (`Close Out`: `TokenHUD`, `ContextPlane`, `Fluent-Studio-Website`; `Q1 2027`: `Local-LLM-Router-Proxy` v1.0; `Q2 2027`: `Durable-Workflow-Engine`; `Maintain`: `FluentOverlay`, `FluentTimer`, `MCP-Audit`, `AI-Dev-Workflow`, `kollektiv-spinnen-website`; `Freeze`: `Open-Study-System` + net-new until `Doing` WIP ≤ 2). — `docs/plans/ADW-Plan-Portfolio-Compass-2026-12.plan.md`

## Approved Initiative · Codex Token Efficiency and Orchestration

- **Status:** Milestones 1 and 2 merged; pilot reported; global and fleet rollout remain on hold.
- **Goal:** Match the efficiency of Aaron’s Antigravity workflow while preserving completion quality and independent review. Follow the agreed Phase 0 Codex role table and local-only support policy.
- **Blueprint:** [Codex Token Efficiency and Orchestration](architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md)
- [x] **First milestone · Context and polling enforcement.** Compact Gatekeeper reads and scoped enforcement merged in [PR #81](https://github.com/AaronPG095/AI-Dev-Workflow/pull/81). Native direct polling remains unenforced. [First plan](plans/ADW-Plan-Codex-Context-and-Polling-Enforcement-2026-12.plan.md).
- [x] **Second milestone · Orchestration and support routing.** Sol/Luna role dispatch merged in [PR #82](https://github.com/AaronPG095/AI-Dev-Workflow/pull/82); local-first support routing merged in [PR #83](https://github.com/AaronPG095/AI-Dev-Workflow/pull/83). Wider remote routing remains out of scope.
- [ ] **Third milestone · Pilot and rollout.** The [December 2026 pilot report](architecture/ADW-Codex-Efficiency-Pilot-2026-12.md) records the paired role-audit results and hold decision. The sample does not establish lower account usage; further paired runs and comparable Antigravity telemetry remain open before global or fleet rollout.

---

## Backlog (Unassigned)

- [x] Merge `fluent-study-system#1` and fast-forward `AI-Cortex` `master`
- [x] Finish `my-minimalist-portfolio` (`PW`) Universal V5 PR and merge `Fluent-Studio-Automations` local branch
