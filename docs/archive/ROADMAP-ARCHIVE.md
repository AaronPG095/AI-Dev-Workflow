# ADW Roadmap Archive

Shipped milestones moved out of the main roadmap. For current work and the newest shipped releases, see [ROADMAP.md](../ROADMAP.md).

---

## Shipped Milestones (9.1.0 to 10.2.0)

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

---

## Shipped Milestones (0.8.0 to 4.7.0)

### 0.8.0
- **Status:** Shipped
- [x] Cross-client mechanical enforcement (`PreToolUse`, `SessionStart`, `UserPromptSubmit`, `Stop`, git `pre-commit` / `pre-push`, `~/.codex/hooks.json`) - `docs/plans/ADW-Plan-Cross-Client-Mechanical-Enforcement-2026-12.plan.md`
- [x] Milestone checklist roadmap template and 4-tier horizon rule - `docs/plans/ADW-Plan-Roadmap-Milestone-Template-2026-12.plan.md`

### 0.9.0
- **Status:** Shipped
- **Goal:** Eliminate handoff/execution friction, standardize templates and visual steering, and harden prompt compliance across all clients.
- [x] Slice A: Execution UX (step-commits, auto-open plan/roadmap, post-merge debrief) - `docs/plans/ADW-Plan-Workflow-V5-Execution-UX-2026-12.plan.md`
- [x] Slice B: Handoff, Templates and Telemetry (`adw takeover`, `_BLUEPRINT.template.md`, `_ADR.template.md`, Bug plan shape, client telemetry) - `docs/plans/ADW-Plan-Workflow-V5-Takeover-And-Templates-2026-12.plan.md`
- [x] Slice C: Skills and Prompt Hardening (approval shorthand, Visual Decision Cards, `fleet-rollout` and `milestone-planner`, `HARD STOPS`, Cursor/Copilot bridges) - `docs/plans/ADW-Plan-Workflow-V5-Skills-And-Prompt-Hardening-2026-12.plan.md`
- [x] Milestone verification and release closeout (`node scripts/ticket.mjs release closeout 0.9.0`) - `docs/plans/ADW-Plan-Release-Closeout-0-9-0-2026-12.plan.md`

### 1.0.0
- **Status:** Shipped
- **Goal:** Zero-sync distribution across all repositories via Universal Mode and a thin `adw-mcp` server.
- [x] Slice D1: Universal Mode fleet migration (`sync.mjs --universal`) - all 10 GitHub PRs merged (FT#18, CGK#24, LLRP#39, MCPA#12, FO#55, TH#23, FSA#12, DWE#5, FSW#58, PW#21) + AIC `master` and FSAUTO `main` fast-forwarded
- [x] Slice D2: Thin `adw-mcp` server (6 coarse tools + live `adw://` resources) - `docs/plans/ADW-Plan-Thin-ADW-MCP-Server-2026-12.plan.md`

### 1.1.0
- **Status:** Shipped
- **Goal:** Auto-bootstrap every new repository/project with `AI-Dev-Workflow` + adjacent tooling picker, and standardize recursive project-improvement audits.
- [x] Auto-bootstrap new repos and projects (`adw init` + global `SessionStart` / `new-project` guard) - `docs/plans/ADW-Plan-Auto-Bootstrap-And-Tool-Picker-2026-12.plan.md` (#87)
- [x] Recursive project improvement skill (`recursive-improve`) - `docs/plans/ADW-Plan-Recursive-Improve-Skill-2026-12.plan.md` (#88)

### 1.2.0
- **Status:** Shipped
- **Goal:** Codex Efficiency V2 - High-Leverage Token and Orchestration Overhaul targeting >=40-60% total token reduction per task.
- [x] Cut Codex's ~25k Turn-1 base prompt floor (audit `~/.codex/config.toml` MCP schemas, `~/.codex/AGENTS.md`, and `~/.codex/skills/` lazy-loading) - `adw codex-audit --apply --profile lean` pruned 28 to 4 plugins, cutting Turn-1 probe from ~25,350 to 13,983 tokens (~45% reduction) (`docs/plans/archive/2026-12/ADW-Plan-Codex-Efficiency-V2-Turn1-Floor-2026-12.plan.md`)
- [x] Enforce cheaper model defaults (`gpt-6-luna` / fast tier) for scoped builder/fixer `codex exec` and sub-worker dispatch instead of defaulting to `gpt-6.2-sol` - `route --client codex` now emits `cliModelFlag` (`-m <model>`) / `--text` (`docs/plans/archive/2026-12/ADW-Plan-Codex-Efficiency-V2-Turn1-Floor-2026-12.plan.md`)
- [x] Eliminate turn-multiplication and polling loops (stop redundant `SKILL.md` re-reads, cap nested sub-worker fan-out on S/M tasks, enforce single fast-verify command) - `codex-audit --dedupe-skills` + `adw-hook.mjs` multi-skill `SKILL.md` read guard (`docs/plans/ADW-Plan-Codex-Efficiency-V2-Loops-And-Telemetry-2026-12.plan.md`)
- [x] Add end-to-end parent+worker token and turn telemetry + matched A/B benchmark targeting >=40-60% total token reduction per task - `stats --codex` + live `gpt-6-luna` 1-turn probe at 10,313 tokens (~59% below ~25,350 baseline) (`docs/plans/ADW-Plan-Codex-Efficiency-V2-Loops-And-Telemetry-2026-12.plan.md`)

### 1.3.0
- **Status:** Shipped
- **Goal:** Mechanical roadmap enforcement, modular CLI architecture, and autonomous improvement loops.

#### Phase 1: Roadmap Sync and CLI Modularization
- [x] Roadmap Phases (`#### Phase N`) and Multi-Scope/Loop `recursive-improve` - `docs/plans/ADW-Plan-Roadmap-Phases-And-Recursive-Improve-Modes-2026-12.plan.md` (#96)
- [x] Modularize `scripts/ticket.mjs` into `scripts/lib/commands/*.mjs` - `docs/plans/ADW-Plan-Modularize-Ticket-CLI-2026-12.plan.md` (#95)
- [x] Mechanical Roadmap Enforcement (`adw roadmap sync`, `start` auto-in-progress, `check`/`merge` `[x]` sync) - `docs/plans/ADW-Plan-Mechanical-Roadmap-Enforcement-2026-12.plan.md`
- [x] Roadmap Phase State - `docs/plans/ADW-Plan-Roadmap-Phase-State-2026-12.plan.md`
- [x] Roadmap Loop Preview - `docs/plans/ADW-Plan-Roadmap-Loop-Preview-2026-12.plan.md`
- [x] Bounded Loop Queue Selector - `docs/plans/ADW-Plan-Bounded-Loop-Queue-Selector-2026-12.plan.md`
- [x] Bounded Loop Worktree Exec - `docs/plans/ADW-Plan-Bounded-Loop-Worktree-Exec-2026-12.plan.md`
- [x] Bounded Loop Ledger And Max - `docs/plans/ADW-Plan-Bounded-Loop-Ledger-And-Max-2026-12.plan.md`
- [x] Release closeout 1.3.0 - `docs/plans/ADW-Plan-Release-Closeout-1-3-0-2026-12.plan.md`
- [x] Era Architect And Succinct CLI - `docs/plans/ADW-Plan-Era-Architect-And-Succinct-CLI-2026-12.plan.md`

### 1.4.0
- **Status:** Shipped
- **Goal:** Era 1 - Ergonomics, Next-Era Architecture Planning, Ratchet Gates, and JIT Memory.

#### Phase 1: Succinct CLI and Era Architect
- [x] `era-architect` skill and succinct CLI aliases (`adw loop [N|quota]`, `adw audit`, `adw improve`) - `docs/plans/ADW-Plan-Era-Architect-And-Succinct-CLI-2026-12.plan.md` (#104)

#### Phase 2: Ratchet Gates
- [x] Ratchet Gate in `roadmap-loop.mjs` (auto-revert/reject if test count, runtime, or bundle size regresses) - `docs/plans/ADW-Plan-Ratchet-Gate-2026-12.plan.md` (#106)

#### Phase 3: JIT Memory Verification
- [x] Just-in-Time Memory Verification (`adw recall` verifies `docs/lessons.md` and ADRs against current `main` symbols before injecting) - `docs/plans/ADW-Plan-JIT-Memory-Verification-2026-12.plan.md` (#107)
- [x] Release Closeout 1.3.0 - `docs/plans/ADW-Plan-Release-Closeout-1-3-0-2026-12.plan.md`
- [x] Release Closeout 1.4.0 - `docs/plans/ADW-Plan-Release-Closeout-1-4-0-2026-12.plan.md`

### 1.5.0
- **Status:** Shipped
- **Goal:** Era 2 - Agent Evals, Cross-Client Parity, and Full CLI Modularization.

#### Phase 4: Skill and Prompt Eval Harness
- [x] `adw eval` harness testing `SKILL.md` changes against fixture repos

#### Phase 5: MCP Parity
- [x] Expose `roadmap_status`, `loop`, and `codex_audit` in `adw-mcp`

#### Phase 6: Hook Parity
- [x] Branch-scoped plan resolution across `PreToolUse`, `SessionStart`, and `Stop` in `scripts/hooks/adw-hook.mjs`

#### Phase 7: Full CLI Modularization
- [x] Extract remaining lifecycle commands from `scripts/ticket.mjs` (`287 KB to <120 KB`)

### 2.1.0
- **Status:** Shipped
- **Goal:** Integrity, Review Provenance, and Wiring Unconnected Features.

#### Phase 1: Truth Audit and Stale Plan Cleanup
- [x] Audit and close out 6 stale active plans and re-review PRs #110-#118 via real `codex exec` - `docs/plans/ADW-Plan-Truth-Audit-And-Stale-Plan-Cleanup-2026-12.plan.md`

#### Phase 2: Wire Unconnected Code
- [x] Wire `loop --fleet`, `stats --ui` local HTTP server, and `offload-router` in `route`/`run` - `docs/plans/ADW-Plan-Wire-Unconnected-Code-2026-12.plan.md`

#### Phase 3: Review Provenance Gate
- [x] Enforce independent Codex/subagent review provenance via `adw review --codex` and placeholder ID blocklist - `docs/plans/ADW-Plan-Review-Provenance-And-Next-Era-Roadmap-2026-12.plan.md`

#### Phase 4: True CLI Modularization
- [x] Split `scripts/lib/commands/lifecycle.mjs` (178 KB) into per-domain modules (<40 KB each) - `docs/plans/ADW-Plan-True-CLI-Modularization-2026-12.plan.md`
- [x] ADW Slash Commands And Help - `docs/plans/ADW-Plan-ADW-Slash-Commands-And-Help-2026-12.plan.md`
- [x] Release Closeout 2.1.0 - `docs/plans/ADW-Plan-Release-Closeout-2-1-0-2026-12.plan.md`

### 2.2.0
- **Status:** Shipped
- **Goal:** Unified Command Surface and Golden-Task Evals.

#### Phase 5: Unified Command Registry
- [x] Single command registry driving CLI dispatch, `adw help`, README sync, MCP, and slash skills - `docs/plans/ADW-Plan-Unified-Command-Registry-2026-12.plan.md`

#### Phase 6: Generated `/adw-*` Plugin Package
- [x] Package generated `/adw-*` slash skills with `$ARGUMENTS` pass-through for cross-client install - `docs/plans/ADW-Plan-Generated-Slash-Plugin-Package-2026-12.plan.md`

#### Phase 7: Golden-Task Evals
- [x] Split `adw eval --lint` and `adw eval --tasks` replaying historical merged PRs - `docs/plans/ADW-Plan-Golden-Task-Evals-2026-12.plan.md`

### 3.0.0
- **Status:** Shipped
- **Goal:** Autonomy with Deterministic Guardrails.

#### Phase 8: Loop v2
- [x] Require green CI, independent `review --codex`, and `Stop`-hook gate; no `--admin` or `-X ours` - `docs/plans/ADW-Plan-Loop-v2-2026-12.plan.md`

#### Phase 9: Executable Acceptance Criteria
- [x] Bind plan acceptance criteria to executable `tick --verify-cmd` checks - `docs/plans/ADW-Plan-Executable-Acceptance-Criteria-2026-12.plan.md`

#### Phase 10: Meaningful Telemetry
- [x] Track rework rate, escaped defects, reviewer disagreement rate, and token cost per merged PR - `docs/plans/ADW-Plan-Meaningful-Telemetry-2026-12.plan.md`

### Phase 0: Codex routing and response style (Shipped)

#### Phase 1: Canonical Codex Resolver
- [x] Use one bundled Codex policy and diagnose downstream drift. - `docs/plans/ADW-Plan-Canonical-Codex-Resolver-2026-12.plan.md`

#### Phase 2: Codex Dispatch Evidence
- [x] Apply approved role assignments to native, CLI, review and MCP dispatch. - `docs/plans/ADW-Plan-Codex-Dispatch-Evidence-2026-12.plan.md`

#### Phase 3: Response Style Enforcement
- [x] Carry mandatory response style through execution and evaluate observable messages. - `docs/plans/ADW-Plan-Response-Style-Enforcement-2026-12.plan.md`

#### Phase 4: Codex Installation Parity
- [x] Verify installation and sync of canonical routing without changing downstream repositories. - `docs/plans/ADW-Plan-Codex-Installation-Parity-2026-12.plan.md`

### Phase 0: Ecosystem architecture audit (2026-12-12 baseline)

ADW owns which approved plan can advance, what evidence it needs and when to stop. No sibling installation, live pilot or policy change is required to read a roadmap or resume a local plan.

| Owner and evidence | What ADW should exchange | Missing or conflicting evidence |
|---|---|---|
| Local LLM Router - `Local-LLM-Router-Proxy/ROADMAP.md` M14-16 and `docs/WORKFLOW_INTEGRATION.md` | Send allowlisted support tasks via `offload_llm` with explicit local privacy. The Router owns provider eligibility, ranking, caching, fallback, reservations and adaptive rollout. M16 is planned. | Skip optional offload or block required work. Never upgrade to cloud on failure. |
| ContextPlane - `Context-Gatekeeper-MCP/docs/ROADMAP.md` v2.3-3.0 | Read federated impact, symbol and ADR evidence plus session ledger totals where available. ADW converts confirmed edges into plan dependencies. | Use declared contracts and Git. Mark coverage gaps and require confirmation before removing a contract. |
| TokenHUD - `TokenHUD/docs/plans/TH-Plan-Session-Handoff-And-Fluent-Styling-2026-11.plan.md` | TokenHUD owns chat summaries and live token display. Accept a user-supplied state packet as a hint. ADW owns the verified plan checkpoint. | No transcript scanning. Ignore stale hints and resolve against Git, PR state and the plan. |
| MCP-Audit - `MCP-Audit/docs/architecture/MCPA-Blueprint-v0-4-Local-Audit-Roadmap.md` | Consume redacted coverage and offline snapshot differences when an MCP surface changes. ADW decides whether the change needs review. | Report missing coverage. Never use an audit to modify configuration or invoke audited tools. |
| AI-Cortex and Fluent Studio Atlas - respective READMEs | Keep general skills and company architecture with their owners. Reference approved material only when needed. | Keep private sources optional and out of shared workflow artifacts. |

### 3.1.0
- **Status:** Shipped
- **Goal:** Switch from Antigravity to Codex without reconstructing the session or restarting merged work.
- [x] **Phase 1. Reconcile plans.** Match stable ticket keys and branches to PRs and Git history, including squash merges. Exclude confirmed merges from candidates. Report missing evidence as unknown and leave files intact. - `docs/plans/ADW-Plan-Reconcile-Plans-2026-12.plan.md`
- [x] **Phase 2. Explain takeover.** Keep `$adw-takeover` read-only. Report rebase state, dirty files and worktrees. Prefer a verified handoff or matching branch over timestamps. Show competing candidates when ambiguous. - `docs/plans/ADW-Plan-Explain-Takeover-2026-12.plan.md`
- [x] **Phase 3. Continue approved work.** Add `$adw-continue`. Pass the unique plan explicitly to `prime` or `resume` and pick its first open step. If no work remains, resume the next approved plan or propose the next dependency-ready item. Stop on conflicts or missing approval. - `docs/plans/ADW-Plan-Continue-Approved-Work-2026-12.plan.md`
- [x] **Phase 4. Standardize handoffs.** Treat an optional TokenHUD summary as context only. Share a versioned ADW record across Antigravity, Codex, Claude and Cursor with plan key, branch, HEAD, last verified step, next action and blockers. Recheck stale records against Git. - `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`
- [x] **Phase 5. Replay client switches.** Test Antigravity to Codex and reverse with one unfinished plan, multiple candidates, merged work, offline PR lookup and an interrupted rebase. Assert the exact next action and no writes on ambiguity. - `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`
- [x] **Phase 6. Detect exhaustion.** Distinguish blocked, held and completed work. Offer `$adw-era` only when the approved queue is exhausted. Never promote proposals automatically. - `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`

### 3.2.0
- **Status:** Shipped
- **Proposed goal.** After the switch tests pass, prevent two clients from changing the same plan or repeating a completed operation.
- [x] **Phase 7. Coordinate worktrees.** Extend `ready --claim` with one writer per plan key per clone. Race two clients and test interrupted transfers. Other plans must remain available. Adapt [Git worktree records](https://git-scm.com/docs/git-worktree) and [GitHub concurrency groups](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency). - `docs/plans/ADW-Plan-Milestone-3-2-2026-12.plan.md`
- [x] **Phase 8. Recover interrupted closeout.** Simulate a crash after GitHub merges but before the tracker updates. Verify the PR and commit, retry only the missing update and stop if remote state is unknown. Follow [AWS guidance on safe retries](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/). - `docs/plans/ADW-Plan-Milestone-3-2-2026-12.plan.md`

### 3.3.0
- **Status:** Shipped
- **Proposed goal.** Measure whether handoffs work across real clients before considering wider adoption.
- [x] **Phase 9. Measure continuation.** Extend local `stats` with completed, blocked and recovered attempts by reason. Replay restarts to verify each attempt counts once. Exclude prompts and handoff text from exports. - `docs/plans/ADW-Plan-Milestone-3-3-2026-12.plan.md`
- [x] **Phase 10. Run a separately approved pilot.** Compare manual and assisted handoffs in two opt-in repositories using Antigravity and Codex. Publish sample sizes, time to first verified step and failures. Require zero wrong-plan writes, zero duplicate remote actions and tested opt-out before considering rollout. Use [Google SRE canary guidance](https://sre.google/workbook/canarying-releases/). - `docs/plans/ADW-Plan-Milestone-3-3-2026-12.plan.md`

### 3.4.0 - From a product request to a delivery plan
- **Status:** Shipped
- **Proposed goal.** Give ADW one request such as "add a new API field, migrate both clients and retire the old field." Get a reviewable proposal before any repository changes.
- [x] **Phase 11. Capture the outcome.** Draft a specification with user scenarios, exclusions, constraints and unresolved decisions. Surface incompatible requirements before splitting work. Adapt [Spec Kit's clarification process](https://github.com/github/spec-kit). - `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`
- [x] **Phase 12. Map the impact.** Combine declared dependencies with ContextPlane's federated impact results when available. Record source revisions and test incomplete coverage. Show why each repository is affected, distinguish guesses from confirmed edges and flag missing coverage. Test a transitive consumer using [Nx's affected-project approach](https://nx.dev/docs/features/ci-features/affected). - `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`
- [x] **Phase 13. Compare delivery strategies.** Simulate a coordinated release and a backward-compatible migration. Show the critical path, parallel work, approval points and rollback limits. Reject cycles and unsafe removal order. - `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`
- [x] **Phase 14. Draft the work breakdown.** Map each scenario to a proposed PR, dependency and executable check. Report orphan requirements. Changing a requirement must identify precisely which drafts need reconsideration without creating tickets. - `docs/plans/ADW-Plan-Milestone-3-4-2026-12.plan.md`

### 3.5.0 - Work that survives a lost session
- **Status:** Shipped
- **Proposed goal.** Make the same execution history useful to a human, the CLI and any supported AI client. Build on phases 4, 7 and 8.
- [x] **Phase 15. Record durable progress.** Keep recovery local to one checkout and its linked worktrees. Extend the existing loop ledger with versioned events for decisions, attempts and external results. Rebuild the same state after restart without repeating effects. Use [Temporal's event history model](https://docs.temporal.io/workflow-execution/event). - `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`
- [x] **Phase 16. Make permissions explicit.** Bind each approval to its scope, revision and permitted actions. A changed scope, expired grant or revoked approval must pause the affected action across CLI, hooks and MCP. - `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`
- [x] **Phase 17. Replace a worker.** Transfer a local plan checkpoint between clients in the same clone after verifying ownership and current Git state. Simulate the original worker reconnecting and prove it cannot write under an obsolete claim. - `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`
- [x] **Phase 18. Build a local operations view.** Extend the stats UI with plan dependencies, current owner, last verified step and pending decisions. Link to available usage reports. Leave live token monitoring to TokenHUD. Demonstrate pause and resume through the same checks as the CLI. - `docs/plans/ADW-Plan-Milestone-3-5-2026-12.plan.md`

### 3.6.0 - Evidence another machine can verify
- **Status:** Shipped
- **Proposed goal.** Let a clean checkout answer what changed, who independently reviewed it and which user scenarios passed, without trusting a local session transcript.
- [x] **Phase 19. Bind results to inputs.** Produce a CI-issued record of source revision, acceptance criteria, test environment and result digests. Verify it independently and reject altered inputs. Borrow [SLSA provenance concepts](https://slsa.dev/spec/v1.1/provenance). - `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`
- [x] **Phase 20. Verify review provenance.** Distinguish self-reported reviewer fields from independently authenticated review evidence. Test spoofed identities, self-review and stale approvals after a new commit. - `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`
- [x] **Phase 21. Check contracts across versions.** Test old and new consumers against the proposed provider. Catch an incompatible field removal before merge and show the failing consumer and scenario. - `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`
- [x] **Phase 22. Rehearse a release.** For MCP changes include MCP-Audit coverage and redacted snapshot differences. Assemble a read-only release report from verified results, open risks and recovery steps. In a disposable environment, demonstrate both a successful rollback and a migration that requires a forward fix. - `docs/plans/ADW-Plan-Milestone-3-6-2026-12.plan.md`

### 3.7.0 - Coordinated delivery across repositories
- **Status:** Shipped
- **Proposed goal.** Extend the per-repository fleet loop to execute the approved graph from phase 14 with the recovery and evidence checks from phases 15-22.
- [x] **Phase 23. Schedule shared work.** Run independent consumers concurrently after their provider passes. Enforce campaign time and worker limits across restarts. Check reported spend against an approved ceiling while leaving inference reservations to the Router. Pause when required usage data is unavailable. - `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`
- [x] **Phase 24. Integrate parallel changes.** Test proposed revisions together in isolated worktrees before promotion. Change one upstream revision and invalidate only affected downstream results. - `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`
- [x] **Phase 25. Contain partial failures.** Interrupt one consumer after the provider merges. Keep the compatible provider available, block old-field removal and let unrelated work finish. Require separate approval for recovery writes. - `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`
- [x] **Phase 26. Prove the full path.** Rehearse the phase 11 request in three fixture repositories. Switch clients mid-run, recover a failed consumer, then show all scenarios passing with no duplicate PRs and every repository's review gates intact. - `docs/plans/ADW-Plan-Milestone-3-7-2026-12.plan.md`

### 4.0.0 - Evaluate and improve ADW itself
- **Status:** Shipped
- **Proposed goal.** Measure whether a new ADW skill or workflow improves delivery with a fixed, approved client and routing configuration. Keep the existing efficiency rollout on hold pending its own decision.
- [x] **Phase 27. Trace work end to end.** Correlate planning, delegation, retries, tests and review using [OpenTelemetry trace identifiers](https://opentelemetry.io/docs/concepts/signals/traces/). Test ContextPlane ledger and Router session correlation separately for CLI and MCP. Mark unlinked usage unknown. Exclude prompt text and count retries once. - `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`
- [x] **Phase 28. Benchmark real tasks.** Supplement registry assertions with pinned bug fixes, migrations and interrupted sessions. Compare two workflow variants on identical inputs with independent scoring. Repeat per client. Report failures, elapsed time, cost and human interventions. - `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`
- [x] **Phase 29. Test improvements offline.** Turn recurring failures into regression cases and candidate changes. Compare against a held-out task set under a fixed budget. Reject a faster workflow that skips required checks. - `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`
- [x] **Phase 30. Stage an opt-in ADW upgrade.** Predeclare quality and cost thresholds, minimum sample and stop rules. Demonstrate detection and rollback of a degraded candidate in a sandbox. Require a separate decision for each live pilot or wider rollout. - `docs/plans/ADW-Plan-Milestone-4-0-2026-12.plan.md`

### 4.1.0 - Low-Tier Orchestrator and Codex Dispatch Hardening
- **Status:** Shipped
- **Goal:** Make low-tier orchestrators (e.g., Gemini 4 Hydrogen Low / Neon Low) reliable, deterministic dispatchers to Codex (`codex_exec`) with zero dropped instructions, zero `workdir` drift, and zero wasted retries.
- [x] **Phase 1. Explicit `workdir` and skill-context forwarding.** Require `codex_exec` calls to pass explicit `workdir` (active repo root) and explicit skill paths (e.g., `.agents/skills/era-architect/SKILL.md`) so Codex has local workspace access and follows the intended skill without falling back to GitHub. - `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`
- [x] **Phase 2. Prompt serialization and truncation guard.** Harden `codex_exec` prompt passing against multi-line / Windows-path truncation so dispatches never silently cut off and waste retry turns. - `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`
- [x] **Phase 3. Thin-Orchestrator Contract (Low-Tier Safe).** Codify a deterministic rulebook in managed instructions and mirrored skills for low-tier orchestrators: always pass `model`, `reasoning_effort`, `sandbox`, `workdir`, and skill paths explicitly; forward Astra's plans/acceptance criteria verbatim or by `.plan.md` path to `gpt-6-luna` without paraphrasing; never self-improvise on ambiguity or review `warn`/`block` verdicts - route back to `gpt-6.3-astra` or ask the user. - `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`
- [x] **Phase 4. Orchestrator dispatch regression tests.** Add `adw eval` / unit test cases asserting valid `codex_exec` payloads (`workdir`, `model`, `reasoning_effort`, skill paths, intact multi-line prompts) and verbatim spec handoff. - `docs/plans/ADW-Plan-Milestone-4-1-2026-12.plan.md`

### 4.2.0 - Automatic Downstream Sync and Drift Gate
- **Status:** Shipped
- **Goal:** Emit post-merge sync reminders in `adw merge`, run `sync --remote --dry-run` drift checks across registered repos, and auto-open sync PRs when `workflow-manifest.json` changes.
- [x] **Phase 1.** Add `checkDownstreamDrift()` and post-merge sync reminder in `scripts/lib/commands/review-ship.mjs`. - `docs/plans/ADW-Plan-Milestone-4-2-2026-12.plan.md`

### 4.3.0 - Live Fleet Campaign Runner
- **Status:** Shipped
- **Goal:** Execute multi-repo delivery graphs (`3.7.0`) via `adw loop --fleet --run` with per-repo worktree isolation, spend caps, and resumable campaign state.
- [x] **Phase 1.** Add `runFleetCampaign()` in `scripts/lib/coordinated-delivery.mjs`. - `docs/plans/ADW-Plan-Milestone-4-3-2026-12.plan.md`

### 4.4.0 - Real-Time Ops and Telemetry Dashboard
- **Status:** Shipped
- **Goal:** Upgrade `adw stats --ui` with live SSE/polling updates, continuation metrics (`3.3.0`), and durable session history (`3.5.0`) inspection.
- [x] **Phase 1.** Add `buildDashboardPayload()` in `scripts/lib/commands/stats.mjs`. - `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`

### 4.5.0 - Cross-Client Skill and Hook Parity CI
- **Status:** Shipped
- **Goal:** Enforce byte-identical `.agents/skills/`, `.claude/skills/`, Cursor/Copilot bridges, and `adw-hook.mjs` behavior across Windows and Linux in CI.
- [x] **Phase 1.** Add `verifyCrossClientParity()` in `scripts/lib/eval-harness.mjs`. - `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`

### 4.6.0 - Autonomous Self-Improvement Loop
- **Status:** Shipped
- **Goal:** Wire `4.0.0` offline evals (`evaluateOfflineCandidate()`) into `adw improve --loop` so recurring failures generate regression fixtures and staged, opt-in skill upgrades.
- [x] **Phase 1.** Add `runSelfImprovementCycle()` in `scripts/lib/adw-self-eval.mjs`. - `docs/plans/ADW-Plan-Milestone-4-4-to-4-6-2026-12.plan.md`

### 4.7.0 - Portfolio Compass and Dec 2026 Baseline
- **Status:** Shipped
- **Goal:** Periodic 8-12 week fleet audit (`scripts/fleet-snapshot.mjs`), `portfolio-compass` skill + `/adw-compass`, and Dec 2026 portfolio baseline ([ADR-005](decisions/ADR-005-december-2026-portfolio-compass-baseline.md)).
- [x] **Phase 1.** Add `scripts/fleet-snapshot.mjs`, mirrored `portfolio-compass` skill (`SKILL.md` < 100 lines + `REFERENCE.md`), `/adw-compass`, and record Dec 2026 baseline (`Close Out`: `TokenHUD`, `ContextPlane`, `Fluent-Studio-Website`; `Q1 2027`: `Local-LLM-Router-Proxy` v1.0; `Q2 2027`: `Durable-Workflow-Engine`; `Maintain`: `FluentOverlay`, `FluentTimer`, `MCP-Audit`, `AI-Dev-Workflow`, `kollektiv-spinnen-website`; `Freeze`: `Open-Study-System` + net-new until `Doing` WIP <= 2). - `docs/plans/ADW-Plan-Portfolio-Compass-2026-12.plan.md`

## Completed Backlog Items

- [x] Merge `fluent-study-system#1` and fast-forward `AI-Cortex` `master`
- [x] Finish `my-minimalist-portfolio` (`PW`) Universal V5 PR and merge `Fluent-Studio-Automations` local branch

## Plan Index

- Reconcile Plans: `docs/plans/ADW-Plan-Reconcile-Plans-2026-12.plan.md`
- Explain Takeover: `docs/plans/ADW-Plan-Explain-Takeover-2026-12.plan.md`
- Continue Approved Work: `docs/plans/ADW-Plan-Continue-Approved-Work-2026-12.plan.md`
- Standardize Handoffs: `docs/plans/ADW-Plan-Standardize-Handoffs-2026-12.plan.md`
- Auto Update README on Ship: `docs/plans/ADW-Plan-Auto-Update-README-on-Ship-2026-12.plan.md`
- Adw Refresh: `docs/plans/ADW-Plan-Adw-Refresh-2026-12.plan.md`

### 5.0.0 — Roadmap Compact
- **Status:** Shipped
- Added `compactRoadmap()` and `adw roadmap compact` ([PR #154](https://github.com/AaronPG095/AI-Dev-Workflow/pull/154)); `docs/plans/ADW-Plan-Roadmap-Compact-5-0-2026-12.plan.md`.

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

