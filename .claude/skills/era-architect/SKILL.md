---
name: era-architect
description: Theorize and blueprint the next era (5–10+ phases across multiple milestones) for any repository, health-gated by repo-health so existing capabilities are stabilized and optimized before proposing further expansion. Use when asked to "theorize the architecture", "plan the next era", "10-phase roadmap", or "era architect".
---

# Era Architect

Design a multi-milestone, **health-gated** Next-Era Architecture grounded in live repository health first, then external research and roadmap strategy.

> **Health-First Rule:** Verify existing capabilities work properly and perform well *before* proposing new surface area.

## 1. Grounding & Mandatory Health Gate (Read-Only)
- Run `adw takeover` and `adw roadmap status` to see shipped milestones, active work, and current bottlenecks.
- Inspect `CHANGELOG.md`, `docs/architecture/`, and file sizes/hotspots (`scripts/` or `src/`).
- Run **`repo-health`** (`/adw-health`) — or reuse a saved `docs/audits/health-*.md` report **only** if the saved report recorded `Scope: full-repo` (never reuse a scoped subsystem audit) **and** `Working Tree: clean`, **and** the current working tree is also **clean** (no uncommitted code changes), and either `HEAD` matches or the audit is ≤7 days old with no code changes since that audit commit. Record the verdict (`RED` / `YELLOW` / `GREEN`) and any `P0`/`P1`/`P2` findings with `path:line` evidence.

## 2. Health-Gated Branching
- **`RED` (any `P0`):** **Hard-stop** — skip external feature research completely. Synthesize **only** a Stabilization & Optimization Era (1–3 phases) to clear all `P0` and `P1` findings and bring existing capabilities to `GREEN`. Do not propose expansion eras until a fresh `repo-health` re-audit returns `GREEN`.
- **`YELLOW` (0 `P0`, ≥1 `P1`):** Era 1 **must** be strictly a Stabilization & Optimization Era clearing all `P1` bugs, bottlenecks, and verification gaps. External research and Era 2+ expansion may be outlined *only* behind an explicit **`GREEN` re-audit exit gate**.
- **`GREEN` (0 `P0`, 0 `P1`):** Proceed to External Research (3–5 concrete, transferable GitHub/industry patterns — skip hype and unverified claims) and synthesize 2–3 sequential eras:
  - **Era 1 (Immediate Leverage):** Ergonomics, high-ROI refinements, and foundational gates.
  - **Era 2 (Reliability & Parity):** Evals, cross-client parity, and modularization.
  - **Era 3 (Scale & Autonomy):** Fleet-wide orchestration, smart routing, and observability.

## 3. Visual Decision Card
State the **`repo-health` Verdict (`RED` / `YELLOW` / `GREEN`)** and key `P0`/`P1` counts prominently at the top, then present:
- **Option A (Recommended):**
  - When **`RED`**: Seed and execute the Stabilization Era only (no expansion eras).
  - When **`YELLOW`**: Seed Stabilization Era 1 with an explicit `GREEN` re-audit gate before Era 2+.
  - When **`GREEN`**: Seed the full next-era roadmap in `docs/ROADMAP.md` and ship Era 1 Phase 1 immediately.
- **Option B:** Write a standalone `docs/architecture/ADW-Blueprint-Next-Era.md` first.
- **Option C:** Stress-test the architecture via `grill-me`.

## Roadmap contract

Follow `docs/_ROADMAP.template.md` for every roadmap edit. Before finalizing roadmap changes, run `adw roadmap lint --strict` and resolve all errors.
