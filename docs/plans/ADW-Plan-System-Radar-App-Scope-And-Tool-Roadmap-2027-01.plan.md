---
title: Plan - Feature: System Radar App Scope And Tool Roadmap
ticket: local://ADW:ADW-Plan-System-Radar-App-Scope-And-Tool-Roadmap-2027-01
status: planned
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-System-Radar-App-Scope-And-Tool-Roadmap-2027-01
agent: Gemini
---
# System Radar App Scope And Tool Roadmap

## Summary

Broaden `system-radar`'s **Ecosystem Gap & Candidate New Tools / Applications (1–2 max)** section so it can deterministically evaluate and propose larger tools, services, or full applications (not only small scripts) when justified by observed cross-system gaps, and seed the two suggested tools (`13.1.0` Workflow Outcome Evaluator and `13.2.0` MCP Failure Replay Harness) into `docs/ROADMAP.md` `## Upcoming Milestones` (with owning-repo boundaries clearly preserved).

## Context

- Aaron requested: plan in both suggested tools (**Workflow Outcome Evaluator** and **MCP Failure Replay Harness**) and make `system-radar` able to deterministically suggest larger applications/projects when warranted (not limited to tiny tools).
- From the Astra 6.3 `/adw-system-radar --codex` run (`01a2d634-3046-7850-b30a-17f9e2b1ad8a`):
  - **Workflow Outcome Evaluator:** `extend-existing` (belongs inside `AI-Dev-Workflow`, no new repo/DB/daemon).
  - **MCP Failure Replay Harness:** `defer` (belongs inside `MCP-Audit` as synthetic negative fixtures, e.g. `isError: true` inside HTTP 200; no downstream repo write without explicit per-repo approval).

## Open questions

None

## Acceptance criteria

- [ ] AC1: `.agents/skills/system-radar/SKILL.md` (<100 lines) and `REFERENCE.md` broaden **Ecosystem Gap & Candidate New Tools / Applications (1–2 max)** to explicitly cover larger tools, services, or full applications when deterministically justified by evidence (observed gap, why not extend an existing repo, complexity/maintenance budget, evidence level, and verdict `pilot-new` / `extend-existing` / `defer`).
- [ ] AC2: `.claude/skills/system-radar/SKILL.md` and `.claude/skills/system-radar/REFERENCE.md` match `.agents/skills/system-radar/` byte-for-byte.
- [ ] AC3: `docs/ROADMAP.md` records `13.1.0 — Workflow Outcome Evaluator` (owner: `AI-Dev-Workflow`, `extend-existing`) and `13.2.0 — MCP Failure Replay Harness` (owner: `MCP-Audit`, synthetic fixtures / deferred pending explicit approval or trigger) cleanly under `## Upcoming Milestones`, with `## Active Milestone` remaining `- None currently active.`.
- [ ] AC4: `node --test scripts/tests/distribution-sync.test.mjs`, `node scripts/sync.mjs . --check --bundle-only`, `node scripts/ticket.mjs eval --strict`, and `node scripts/ticket.mjs roadmap lint --strict` all pass.

## Steps

- [ ] Update `.agents/skills/system-radar/SKILL.md` and `REFERENCE.md` for tools/applications scope. (AC1)
- [ ] Mirror byte-for-byte to `.claude/skills/system-radar/`. (AC2)
- [ ] Seed `13.1.0` and `13.2.0` under `## Upcoming Milestones` in `docs/ROADMAP.md`. (AC3)
- [ ] Verify with `distribution-sync.test.mjs`, `sync.mjs . --check --bundle-only`, `eval --strict`, and `roadmap lint --strict`. (AC4)

## Risks

- **Over-scoping into speculative new apps:** Mitigated by keeping the evaluation deterministic — every larger tool/application proposal must cite an observed gap, compete against extending an existing repo and building nothing, and state its maintenance/complexity budget.
- **Unapproved downstream repo edits:** `13.2.0` is recorded as a planned/deferred cross-repo item in ADW's roadmap only; no write is made to `MCP-Audit`.

## Out of scope

Implementing either `13.1.0` or `13.2.0` yet, modifying `MCP-Audit` or any downstream repo, adding npm dependencies.

## Notes

> User approval (2027-01-02): "Also, let's plan in the creation of the two tools that you suggested, Workflow Outcome Evaluator and MCP Failure Replay Harness. And make sure that the System Radar skill doesn't just suggest tools but also applications, for example, if something larger needs to be created. Scope shouldn't be limited in that regard; it can suggest larger projects if it makes sense, but deterministically."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
