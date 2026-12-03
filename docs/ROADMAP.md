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
- [ ] Slice D1: Universal Mode fleet migration (`sync.mjs --universal`) — 8 PRs opened (FT#18, CGK#24, LLRP#39, MCPA#12, FO#55, TH#23, FSA#12, DWE#5) + 2 local branches (AIC, FSAUTO); FSW & PW pending
- [x] Slice D2: Thin `adw-mcp` server (6 coarse tools + live `adw://` resources) — `docs/plans/ADW-Plan-Thin-ADW-MCP-Server-2026-12.plan.md`

---

## Backlog (Unassigned)

- [ ] Close Wave 4 loose ends (`fluent-study-system#1`, `AI-Cortex` & `Fluent-Studio-Automations` local branches)
