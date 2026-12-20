---
name: era-architect
description: Theorize and blueprint the next era (5–10+ phases across multiple milestones) for any repository, grounded in external GitHub/industry research and local codebase/telemetry audit. Use when asked to "theorize the architecture", "plan the next era", "10-phase roadmap", or "era architect".
---

# Era Architect

Design a multi-milestone, 5–10+ phase **Next-Era Architecture** grounded in both external research and live repository reality.

## 1. Grounding (Read-Only)
- Run `adw takeover` and `adw roadmap status` to see shipped milestones, active work, and current bottlenecks.
- Inspect `CHANGELOG.md`, `docs/architecture/`, and file sizes/hotspots (`scripts/` or `src/`).

## 2. External Research
- Search GitHub and engineering literature for proven patterns in the problem domain (e.g., ratchet gates, JIT memory, agent evals, worktree isolation, CLI ergonomics).
- Extract **3–5 concrete, transferable patterns**—skip hype and unverified claims.

## 3. Synthesize 3 Eras (5–10+ Phases)
Group phases into 2–3 sequential milestones (`1.4.0` → `1.5.0` → `2.0.0`):
- **Era 1 (Immediate Leverage):** Ergonomics, high-ROI fixes, and foundational gates.
- **Era 2 (Reliability & Parity):** Evals, cross-client parity, and modularization.
- **Era 3 (Scale & Autonomy):** Fleet-wide orchestration, smart routing, and observability.

## 4. Visual Decision Card
Present the Next-Era proposal with:
- **Option A (Recommended):** Seed the full 10-phase roadmap in `docs/ROADMAP.md` and ship Era 1 Phase 1 immediately.
- **Option B:** Write a standalone `docs/architecture/ADW-Blueprint-Next-Era.md` first.
- **Option C:** Stress-test the architecture via `grill-me`.

## Roadmap contract

Follow `docs/_ROADMAP.template.md` for every roadmap edit. Before finalizing roadmap changes, run `adw roadmap lint --strict` and resolve all errors.
