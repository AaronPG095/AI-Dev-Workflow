---
title: Plan - Feature: Milestone 13.5 Conditional Turn 1 Context Diagnostic
ticket: local://ADW:ADW-Plan-Milestone-13-5-Conditional-Turn-1-Context-Diagnostic-2027-01
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 13.5.0
impact: minor
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-13-5-Conditional-Turn-1-Context-Diagnostic-2027-01
agent: Gemini
branch: feat/m13-5-turn1-context-diagnostic
worktree: AI-Dev-Workflow
startedAt: 2027-01-02
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: 5be748fd-f439-4387-8c43-5f7781862d27
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 477aeabd0af69f25656a9ef830f506e805a68c33ee5afb806d30b50f032b7847
---
# Milestone 13.5 Conditional Turn 1 Context Diagnostic

## Summary

Extend `scripts/lib/commands/codex-audit.mjs` (zero new repos or deps) with a bounded read-only Turn-1 context diagnostic separating estimated config/skill/`AGENTS.md` bytes from observed injected tokens (`"UNKNOWN"` when absent), and reframe the unverified `> 30` global-skill warning as an estimate-only diagnostic note.

## Context

- `scripts/lib/commands/codex-audit.mjs:236-246`: reports `globalSkillCount`, `agentsMdBytes`, `agentsMdLines`, and emits `'Turn-1 bloat: more than 30 global skills.'` without distinguishing estimated config size from observed injected/cached token counts.
- `scripts/tests/commands-codex-routing.test.mjs:813-820`: has a strict `deepEqual` assertion on the `codex-audit --json` report shape and warning text.
- System Radar (`2027-01-02`, reviewed by `gpt-6.3-astra`) recommended extending `codex-audit` conditionally instead of creating a new repo, and dropping the arbitrary `<= 30` skill target pending measured fresh-vs-cached token data.

## Open questions

None.

## Acceptance criteria

- [x] AC1: `codex-audit --json` includes `contextDiagnostic` with `{ estimatedConfigBytes: { agentsMdBytes, globalSkillMdBytes, totalEstimatedBytes }, mcpServerCount, observedInjectedTokens: 'UNKNOWN', basis: 'config-estimate-only' }`. verified: commands-codex-routing + commands 74/74, roadmap lint 128L 0W
- [x] AC2: The `> 30` global-skill warning is reframed as `'Diagnostic: more than 30 global skills (config count only; observed injected tokens UNKNOWN).'` (dropping the unverified `'Turn-1 bloat'` claim). verified: commands-codex-routing + commands 74/74, roadmap lint 128L 0W
- [x] AC3: Text output prints the compact config-estimate summary line (`Config estimate: ... bytes (observed injected tokens: UNKNOWN)`). verified: commands-codex-routing + commands 74/74, roadmap lint 128L 0W
- [x] AC4: Updated assertions in `scripts/tests/commands-codex-routing.test.mjs` and new regression coverage pass (`node --test scripts/tests/commands-codex-routing.test.mjs scripts/tests/commands.test.mjs`). verified: commands-codex-routing + commands 74/74, roadmap lint 128L 0W

## Steps

- [x] Add read-only `measureSkillMdBytes()` helper and `contextDiagnostic` object in `scripts/lib/commands/codex-audit.mjs` (AC1) verified: commands-codex-routing + commands 74/74, roadmap lint 128L 0W
- [x] Reframe the `> 30` skill warning and add compact text output line in `scripts/lib/commands/codex-audit.mjs` (AC2, AC3) verified: commands-codex-routing + commands 74/74, roadmap lint 128L 0W
- [x] Update `scripts/tests/commands-codex-routing.test.mjs` strict `deepEqual` and verify `contextDiagnostic` + reframed warning wording (AC4) verified: commands-codex-routing + commands 74/74, roadmap lint 128L 0W
- [x] Run `commands-codex-routing.test.mjs`, `commands.test.mjs`, and `roadmap lint --strict` (AC4) verified: commands-codex-routing + commands 74/74, roadmap lint 128L 0W

## Risks

- `SKILL.md` files may be missing or unreadable inside a skill directory (or symlinked); handle gracefully with `try/catch` and skip unreadable files without throwing.
- `commands-codex-routing.test.mjs` asserts exact JSON equality; keep it updated to match the exact new schema.

## Out of scope

- Building a new repo or standalone profiler CLI.
- Auto-deleting global skills or changing `~/.codex/config.toml`.
- Parsing raw Codex session transcripts.

## Notes

Approved by Aaron (`2027-01-02`): "Seed all repo roadmaps with the relevant changes/improvements, including the new tool suggestions. Then adw-loop through all AI dev workflow milestones that remain with codex."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2027-01-02 14:33 UTC, Gemini (review: pass): AC1-AC4 verified independently (and by gpt-6.3-astra): contextDiagnostic, reframed >30 warning, text summary, and cycle-safe measureSkillMdBytes() matching countCodexSkills(). [reviewer: 5be748fd-f439-4387-8c43-5f7781862d27]
