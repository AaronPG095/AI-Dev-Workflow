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

---

## Active Milestone

### 1.0.0
- **Status:** In Progress
- **Goal:** Zero-sync distribution across all repositories via Universal Mode and a thin `adw-mcp` server.
- [ ] Slice D1: Universal Mode fleet migration (`sync.mjs --universal`) — 9 PRs opened (FT#18, CGK#24, LLRP#39, MCPA#12, FO#55, TH#23, FSA#12, DWE#5, FSW#58) + AIC `master` fast-forwarded + FSAUTO local branch; PW pending
- [x] Slice D2: Thin `adw-mcp` server (6 coarse tools + live `adw://` resources) — `docs/plans/ADW-Plan-Thin-ADW-MCP-Server-2026-12.plan.md`

---

## Upcoming Milestones

### 1.1.0
- **Status:** Planned
- **Goal:** Auto-bootstrap every new repository/project with `AI-Dev-Workflow` + adjacent tooling picker, and standardize recursive project-improvement audits.
- [ ] Auto-bootstrap new repos & projects (`adw init` + global `SessionStart` / `new-project` guard) — automatically install Universal `AI-Dev-Workflow`, `docs/ROADMAP.md`, git hooks, and editor bridges whenever a new repo/project starts, then prompt which adjacent tools to wire in (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`, `MCP-Audit`, `Durable-Workflow-Engine`, `adw-mcp`)
- [ ] Recursive project improvement skill (`recursive-improve`) — portable skill/prompt for any repo that brainstorms, researches, audits, and assesses the single most meaningful next step or improvement and presents it as a Visual Decision Card

---

## Approved Initiative · Codex Token Efficiency and Orchestration

- **Status:** Milestones 1 and 2 merged; pilot reported; global and fleet rollout remain on hold.
- **Goal:** Match the efficiency of Aaron’s Antigravity workflow while preserving completion quality and independent review. GPT‑6.2 Sol medium plans and reviews, GPT‑6 Luna handles scoped implementation, and the Local LLM Router handles as much eligible, verifiable support work as possible.
- **Blueprint:** [Codex Token Efficiency and Orchestration](architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md)
- [x] **First milestone · Context and polling enforcement.** Compact Gatekeeper reads and scoped enforcement merged in [PR #81](https://github.com/AaronPG095/AI-Dev-Workflow/pull/81). Native direct polling remains unenforced. [First plan](plans/ADW-Plan-Codex-Context-and-Polling-Enforcement-2026-12.plan.md).
- [x] **Second milestone · Orchestration and support routing.** Sol/Luna role dispatch merged in [PR #82](https://github.com/AaronPG095/AI-Dev-Workflow/pull/82); local-first support routing merged in [PR #83](https://github.com/AaronPG095/AI-Dev-Workflow/pull/83). Wider remote routing remains out of scope.
- [ ] **Third milestone · Pilot and rollout.** The [December 2026 pilot report](architecture/ADW-Codex-Efficiency-Pilot-2026-12.md) records the paired role-audit results and hold decision. The sample does not establish lower account usage; further paired runs and comparable Antigravity telemetry remain open before global or fleet rollout. The [failure diagnosis pilot](architecture/ADW-Codex-Lean-Diagnosis-Pilot-2026-12.md) records the worker and parent comparison.

---

## Backlog (Unassigned)

- [x] Merge `fluent-study-system#1` and fast-forward `AI-Cortex` `master`
- [ ] Finish `my-minimalist-portfolio` (`PW`) Universal V5 PR and merge `Fluent-Studio-Automations` local branch
