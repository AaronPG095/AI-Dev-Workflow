---
title: Plan - Feature: Cross Client Mechanical Enforcement
ticket: local://ADW:ADW-Plan-Cross-Client-Mechanical-Enforcement-2026-12
status: shipped
priority: 
state: 
due: 
appetite: M
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Cross-Client-Mechanical-Enforcement-2026-12
agent: Gemini
branch: feat/cross-client-enforcement
worktree: AI-Dev-Workflow
startedAt: 2026-12-03
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: af416e29-d547-48c1-a606-a7f0ad0df77d
baseBranch: main
reviewFingerprint: c02a26ff5b27a70557cce7fbb6e3924908128d15948361a3bf74e68094b69833
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/70
---
# Cross Client Mechanical Enforcement

## Summary

Add hard mechanical enforcement across Codex CLI, Claude Code, and all git-based editors: upgrade `scripts/hooks/adw-hook.mjs` with Codex `apply_patch` parsing, a strict source-file plan gate, `session-start` / `prompt-guard` context injection, and Universal `adw` support; wire `ticket.mjs hook install` to both git `pre-commit` + `pre-push` and `.codex/hooks.json` + `.claude/settings.json`; wire global `~/.codex/hooks.json` in `scripts/install-global.mjs`; and harden `response-style/SKILL.md` with anti-filler rules and a Good vs. Avoid example.

## Context

- `scripts/hooks/adw-hook.mjs` currently only parses Claude `Edit`/`Write` payloads, only gates `WORKFLOW_FILE_SET` (missing `response-style/SKILL.md` and `adw.mjs`), and hardcodes `scripts/ticket.mjs` in `handleStop`.
- `scripts/ticket.mjs` (`hook()`, lines 5323–5522) only installs git `pre-push` (no `pre-commit`) and `--agent-hooks` only writes `.claude/settings.json` (no `.codex/hooks.json`).
- `codex-cli 0.172.0` has `hooks = stable (true)` and supports `~/.codex/hooks.json` and `.codex/hooks.json`.

## Open questions

None.

## Acceptance criteria

- [x] AC1: `scripts/hooks/adw-hook.mjs` exits 0 silently outside ADW repos, parses Codex `apply_patch` payloads, enforces the strict source-file plan gate (blocking non-plan edits on protected branches or without an active `in-progress` plan unless `ADW_NO_PLAN=1` or `hooks.strictPlanGate === false`), loads `WORKFLOW_FILE_SET` dynamically from `workflow-manifest.json`, and supports Universal `adw` mode in `handleStop`. verified: T2.3, K1, and sync --check --bundle-only . passed
- [x] AC2: `scripts/hooks/adw-hook.mjs` adds `session-start` and `prompt-guard` modes outputting compact live branch/plan/`grill-me`/`response-style` banners. verified: T2.3, K1, and sync --check --bundle-only . passed
- [x] AC3: `scripts/ticket.mjs hook [install|uninstall|status]` manages both git `pre-commit` (blocks protected-branch commits and non-trivial commits without an active plan, with `ADW_NO_PLAN=1` / `GIT_ALLOW_PROTECTED_COMMIT=1` escape hatches) and `pre-push`, and `--agent-hooks` wires all 5 events into both `.claude/settings.json` and `.codex/hooks.json` while preserving user hooks. verified: T2.3, K1, and sync --check --bundle-only . passed
- [x] AC4: `scripts/install-global.mjs` installs/checks/uninstalls global `~/.codex/hooks.json` pointing to `adw-hook.mjs` (preserving non-ADW entries). verified: T2.3, K1, and sync --check --bundle-only . passed
- [x] AC5: `.agents/skills/response-style/SKILL.md` and `.claude/skills/response-style/SKILL.md` are byte-identical and include explicit anti-filler rules plus a concise Good vs. Avoid example. verified: T2.3, K1, and sync --check --bundle-only . passed
- [x] AC6: `README.md` is updated, and `node --test scripts/ticket.test.mjs` + `node scripts/sync.mjs --check --bundle-only .` pass with new assertions covering AC1–AC5. verified: T2.3, K1, and sync --check --bundle-only . passed

## Steps

- [x] Upgrade `scripts/hooks/adw-hook.mjs` for Codex `apply_patch`, strict plan gate, dynamic manifest, Universal `adw`, `session-start`, and `prompt-guard` (AC1, AC2) verified: completed
- [x] Upgrade `scripts/ticket.mjs` `hook` command for git `pre-commit` + `pre-push` and `.codex/hooks.json` + `.claude/settings.json` (AC3) verified: completed
- [x] Add global `~/.codex/hooks.json` management to `scripts/install-global.mjs` (AC4) verified: completed
- [x] Harden `.agents/skills/response-style/SKILL.md` and `.claude/skills/response-style/SKILL.md` with anti-filler rules and Good vs. Avoid example (AC5) verified: completed
- [x] Update `README.md` and `scripts/ticket.test.mjs` and verify full suite + bundle check (AC6) verified: completed

## Risks

- **Over-blocking trivial edits:** Mitigated by `ADW_NO_PLAN=1`, `hooks.strictPlanGate: false`, and allowing planning docs (`docs/plans/`, `docs/architecture/`, `docs/decisions/`) on feature branches.
- **Global hook interference:** Mitigated by exiting 0 immediately in `adw-hook.mjs` when `scripts/ticket.config.json` is absent.

## Out of scope

- Rolling out `.codex/hooks.json` or `pre-commit` to downstream repos in this PR (handled by `sync.mjs` / `hook install --fleet` after merge).

## Notes

> As you recommend, implement all.

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-03 08:40 UTC, Gemini (review: pass): All 6 plan ACs verified: 105/105 tests pass, sync --check --bundle-only . passes, working tree clean. [reviewer: 15dc1f4f-2e0e-4663-a340-85bbb5020302]
- 2026-12-03 09:00 UTC, Gemini (review: pass): Added docs/ROADMAP.md and docs/_ROADMAP.template.md to planning-doc allowlist; T2.3 and bundle check pass. [reviewer: af416e29-d547-48c1-a606-a7f0ad0df77d]
