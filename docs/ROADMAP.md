# ADW Product & Release Roadmap

Canonical milestone roadmap. Each subversion (`0.8`, `0.9`, `1.0`, â€¦) is a milestone with a checklist linked to `docs/plans/*.plan.md` or `docs/architecture/*.md`.

> **When to use this file:** New products, work spanning â‰¥ 2 milestones/subversions, or release prioritization. Single-PR work uses a `Plan` only; multi-PR work within one milestone uses a `Blueprint`.

---

## Active Milestone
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

## Approved Initiative Â· Codex Token Efficiency and Orchestration

- **Status:** Milestones 1 and 2 merged; pilot reported; global and fleet rollout remain on hold.
- **Goal:** Match the efficiency of Aaronâ€™s Antigravity workflow while preserving completion quality and independent review. Follow the agreed Phase 0 Codex role table and local-only support policy.
- **Blueprint:** [Codex Token Efficiency and Orchestration](architecture/ADW-Blueprint-Codex-Token-Efficiency-and-Orchestration.md)
- [x] **First milestone Â· Context and polling enforcement.** Compact Gatekeeper reads and scoped enforcement merged in [PR #81](https://github.com/AaronPG095/AI-Dev-Workflow/pull/81). Native direct polling remains unenforced. [First plan](plans/ADW-Plan-Codex-Context-and-Polling-Enforcement-2026-12.plan.md).
- [x] **Second milestone Â· Orchestration and support routing.** Sol/Luna role dispatch merged in [PR #82](https://github.com/AaronPG095/AI-Dev-Workflow/pull/82); local-first support routing merged in [PR #83](https://github.com/AaronPG095/AI-Dev-Workflow/pull/83). Wider remote routing remains out of scope.
- [ ] **Third milestone Â· Pilot and rollout.** The [December 2026 pilot report](architecture/ADW-Codex-Efficiency-Pilot-2026-12.md) records the paired role-audit results and hold decision. The sample does not establish lower account usage; further paired runs and comparable Antigravity telemetry remain open before global or fleet rollout.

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
