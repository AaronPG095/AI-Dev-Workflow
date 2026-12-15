# ADR 005: December 2026 Portfolio Compass Baseline

- **Status:** Accepted
- **Date:** 2026-12-15
- **Author:** Gemini
- **Deciders:** Aaron, Gemini

## Context

The local `CODING/` fleet currently spans 20 Git repositories (13 configured in `knownRepos`), with multiple `Doing` branches (`TokenHUD`, `Fluent-Studio-Website`, `Fluent-Studio-Automations`, etc.) and dirty working trees. Without an explicit periodic **Portfolio Compass** cadence and WIP cap, near-complete projects linger un-tagged while net-new ideas compete with high-leverage flagship systems work.

## Decision

Record the **December 2026 Portfolio Compass Baseline**:

- **Close Out & Tag Now (0 open items in ADW):**
  - `TokenHUD`
  - `ContextPlane` (`Context-Gatekeeper-MCP` v2.2 Streamable HTTP branch)
  - `Fluent-Studio-Website`
- **Q1 2027 Flagship:**
  - `Local-LLM-Router-Proxy` v1.0 (benchmarks, concurrency/failure tests, ADRs, one-command demo with `ContextPlane` + `ADW`)
- **Q2 2027 Flagship:**
  - `Durable-Workflow-Engine` Phases 2–3 (Go + Postgres `SKIP LOCKED` + Mini Software Factory)
- **Maintain Only:**
  - `FluentOverlay`, `FluentTimer`, `MCP-Audit`, `AI-Dev-Workflow`, `kollektiv-spinnen-website`
- **Freeze / Park:**
  - `Open-Study-System` and all net-new repos until active `Doing` WIP drops to ≤ 2.

## Consequences

### Positive
- Eliminates lingering `0`-open-item `Doing` branches by closing and tagging `TokenHUD`, `ContextPlane`, and `Fluent-Studio-Website`.
- Concentrates Q1–Q2 2027 engineering depth on one flagship per quarter (`Local-LLM-Router-Proxy` v1.0, then `Durable-Workflow-Engine`).

### Negative / Trade-offs
- `Open-Study-System` and net-new repo ideas remain parked until active `Doing` WIP ≤ 2.

## 8–12 Week Review Checkpoints (Next Run: Feb–Mar 2027)
- `TokenHUD`, `ContextPlane` (v2.2), and `Fluent-Studio-Website` are tagged and out of `Doing`.
- `fleet-snapshot.mjs` reports `wipSummary.doingCount <= 2`.
- `Local-LLM-Router-Proxy` v1.0 has reproducible benchmarks, concurrency/failure tests, ADRs, and a working one-command demo with `ContextPlane` + `ADW`.
