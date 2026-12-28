# ADR-006: December 2026 Portfolio Compass Review

- **Status:** Accepted
- **Date:** 2026-12-28
- **Author:** Antigravity + Codex (`gpt-6.3-astra`, session `01a2bc6d-1970-7ca3-899f-fa0f49e63912`)
- **Deciders:** Aaron

## Context
- `node scripts/fleet-snapshot.mjs`: `totalRepos: 21`, `knownReposCount: 13`, **`doingCount: 6`** (cap `≤ 2`), `openPlanRepos: 2`, `dirtyRepos: 10`.
- `ADR-005` scorecard: `Local-LLM-Router-Proxy v1.0.0` shipped early; close-out discipline lapsed (`TokenHUD` untagged, `Website` dirty, `ContextPlane` v2.2 vs `v0.9.0`); `AI-Dev-Workflow` reached `9.2.0` despite *Maintain Only*; net-new `DJ-Pipeline` appeared while `doingCount = 6`.
- 2026 Germany Werkstudent market favors TypeScript/Python/Go/Java, Postgres, Docker/CI, practical LLM/MCP tooling, and one-command demonstrable repos.

## Decision
- **Close Out & Tag Now:** `AI-Dev-Workflow` (`v9.2.0`), `TokenHUD`, and the 3 `chore/adw-universal-sync` PRs (`Durable-Workflow-Engine`, `Fluent-Studio-Atlas`, `FluentOverlay`).
- **Q1 2027 Flagship (after `doingCount ≤ 2`):** `Durable-Workflow-Engine` (Go + Postgres `SKIP LOCKED`: transactional correctness, crash recovery, idempotency, concurrency benchmarks, one-command demo; defer Mini Software Factory until core engine proves itself).
- **Maintain Only:** `AI-Dev-Workflow` (freeze Era 10 unless downstream blocker), `Local-LLM-Router-Proxy` (`v1.0.0`), `Context-Gatekeeper-MCP`, `MCP-Audit`, `TokenHUD`, `FluentOverlay`, `FluentTimer`, `kollektiv-spinnen-website`.
- **Stop / Freeze / Archive:** `Open-Study-System`, `Fluent-Studio-Automations` (8 open, 23 dirty), `Fluent-Studio-Website` (reconcile 28 dirty files first), `Fluent-Studio-Atlas` (park after sync PR), `DJ-Pipeline` (personal hobby — out of engineering WIP), and all net-new repos until `doingCount ≤ 2` and DWE ships its first demonstrable milestone.

## 8–12 Week Checkpoints (Next Run: 2027-03-01)
- `fleet-snapshot.mjs` reports `doingCount ≤ 2` (plus dirty repos and unmerged branches tracked alongside `Doing`).
- `AI-Dev-Workflow v9.2.0` and `TokenHUD` tagged; `ContextPlane` version reconciled.
- `Durable-Workflow-Engine` ships core engine tests, concurrency benchmark, and one-command demo.
