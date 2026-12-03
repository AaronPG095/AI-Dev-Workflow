---
title: Blueprint: Workflow V5 Enforcement And Zero Sync
status: active
plannerModel: gemini-4-neon-medium
created: 2026-12-03
---
# Architecture Blueprint: Workflow V5 Enforcement And Zero Sync

## Goal & Non-Goals

Eliminate LLM and editor adherence drift across Codex CLI, Claude Code, Antigravity, and git-based editors, while moving from 13-repo vendored sync churn to Universal mode + a thin `adw-mcp` server.

## Architecture & Boundaries

- **Hard Walls:** `scripts/hooks/adw-hook.mjs` (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`) + git `pre-commit` / `pre-push` + CI `plan-check.yml`.
- **Execution UX (Slice A):** Step-checkbox local commits (`tick --commit`, `handoff --commit`), best-effort editor auto-open (`openInEditor`, `ticket.mjs open`), and Post-Merge Debrief (`ticket.mjs merge`).
- **Handoff & Templates (Slice B):** `adw takeover`, `docs/architecture/_BLUEPRINT.template.md`, `docs/decisions/_ADR.template.md`, `--type Bug` reproduction/root-cause fields, and per-client compliance telemetry (`stats` / `doctor`).
- **Skills & Prompt Hardening (Slice C):** Approval shorthand (`dev-workflow`), Visual Decision Cards (`response-style`), `fleet-rollout` & `milestone-planner` skills, `HARD STOPS` in `AGENTS.md`, and Cursor/Copilot rule bridges.
- **Zero-Sync Distribution (Slice D):** Universal fleet migration (`sync.mjs --universal`) and thin `adw-mcp` server (6 coarse tools + live `adw://` resources).

## Contracts & Invariants

- Preserve `.agents/skills/` ↔ `.claude/skills/` byte-parity (`invariants.mirrorDirs`).
- Keep `renderDevProcessSection` in `scripts/sync.mjs` strictly `< 2000` chars.
- Never auto-push on `tick --commit` or `handoff --commit`; never auto-open editor windows in CI (`CI=1`), tests (`NODE_TEST_CONTEXT`), or when `ADW_NO_OPEN=1`.

## PR Slice Breakdown

1. **Slice A (`0.9.0`):** Execution UX (`#1` step-commits + `handoff --commit`, `#2` auto-open plan/roadmap + `open`, `#3` post-merge debrief, `#18` ADW `docs/ROADMAP.md` + Blueprint).
2. **Slice B (`0.9.0`):** Handoff, Templates & Telemetry (`#4` `adw takeover`, `#5` `_BLUEPRINT.template.md`, `#6` `_ADR.template.md`, `#7` Bug plan shape, `#17` per-client compliance telemetry).
3. **Slice C (`0.9.0`):** Skills & Prompt Hardening (`#8` approval shorthand, `#9` Visual Decision Cards, `#10` `fleet-rollout` & `milestone-planner`, `#14` `HARD STOPS` in `AGENTS.md`, `#15` Cursor/Copilot bridges, `#16` terminal `file://` note).
4. **Slice D (`1.0.0`):** Zero-Sync Distribution (`#11` Universal fleet migration, `#12` thin `adw-mcp` server).

## Living Updates & ADRs

> Good, then plan approved. (Aaron, 2026-12-03)
