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

## Active Milestone

### 3.0.0
- **Status:** Shipped
- **Goal:** Autonomy with Deterministic Guardrails.

### 2.2.0
- **Status:** Shipped
- **Goal:** Unified Command Surface & Golden-Task Evals.

#### Phase 5: Unified Command Registry
- [x] Single command registry driving CLI dispatch, `adw help`, README sync, MCP, and slash skills — `docs/plans/ADW-Plan-Unified-Command-Registry-2026-12.plan.md`

#### Phase 6: Generated `/adw-*` Plugin Package
- [x] Package generated `/adw-*` slash skills with `$ARGUMENTS` pass-through for cross-client install — `docs/plans/ADW-Plan-Generated-Slash-Plugin-Package-2026-12.plan.md`

#### Phase 7: Golden-Task Evals
- [x] Split `adw eval --lint` and `adw eval --tasks` replaying historical merged PRs — `docs/plans/ADW-Plan-Golden-Task-Evals-2026-12.plan.md`

#### Phase 8: Loop v2
- [x] Require green CI, independent `review --codex`, and `Stop`-hook gate; no `--admin` or `-X ours` — `docs/plans/ADW-Plan-Loop-v2-2026-12.plan.md`

#### Phase 9: Executable Acceptance Criteria
- [x] Bind plan acceptance criteria to executable `tick --verify-cmd` checks — `docs/plans/ADW-Plan-Executable-Acceptance-Criteria-2026-12.plan.md`

#### Phase 10: Meaningful Telemetry
- [x] Track rework rate, escaped defects, reviewer disagreement rate, and token cost per merged PR — `docs/plans/ADW-Plan-Meaningful-Telemetry-2026-12.plan.md`
- [x] Loop v2 — `docs/plans/ADW-Plan-Loop-v2-2026-12.plan.md`
- [x] Executable Acceptance Criteria — `docs/plans/ADW-Plan-Executable-Acceptance-Criteria-2026-12.plan.md`
- [x] Meaningful Telemetry — `docs/plans/ADW-Plan-Meaningful-Telemetry-2026-12.plan.md`

---

## Approved Initiative · Codex Token Efficiency and Orchestration

- **Status:** Milestones 1 and 2 merged; pilot reported; global and fleet rollout remain on hold.
- **Goal:** Match the efficiency of Aaron’s Antigravity workflow while preserving completion quality and independent review. GPT‑6.2 Sol medium plans and reviews, GPT‑6 Luna handles scoped implementation, and the Local LLM Router handles as much eligible, verifiable support work as possible.
- **Blueprint:** [Codex Token Efficiency and Orchestration](architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md)
- [x] **First milestone · Context and polling enforcement.** Compact Gatekeeper reads and scoped enforcement merged in [PR #81](https://github.com/AaronPG095/AI-Dev-Workflow/pull/81). Native direct polling remains unenforced. [First plan](plans/ADW-Plan-Codex-Context-and-Polling-Enforcement-2026-12.plan.md).
- [x] **Second milestone · Orchestration and support routing.** Sol/Luna role dispatch merged in [PR #82](https://github.com/AaronPG095/AI-Dev-Workflow/pull/82); local-first support routing merged in [PR #83](https://github.com/AaronPG095/AI-Dev-Workflow/pull/83). Wider remote routing remains out of scope.
- [ ] **Third milestone · Pilot and rollout.** The [December 2026 pilot report](architecture/ADW-Codex-Efficiency-Pilot-2026-12.md) records the paired role-audit results and hold decision. The sample does not establish lower account usage; further paired runs and comparable Antigravity telemetry remain open before global or fleet rollout.

---

## Backlog (Unassigned)

- [x] Merge `fluent-study-system#1` and fast-forward `AI-Cortex` `master`
- [x] Finish `my-minimalist-portfolio` (`PW`) Universal V5 PR and merge `Fluent-Studio-Automations` local branch
