---
title: Blueprint: Codex Token Efficiency and Orchestration
status: active
plannerModel: gpt-6.2-sol
created: 2026-12-04
---
# Codex Token Efficiency and Orchestration

**Status** · Approved direction and first implementation slice, 2026-12-04

## Goal

Make Codex as efficient in practice as Aaron’s Antigravity workflow. Use GPT‑6.2 Sol medium for planning and independent review, GPT‑6 Luna for scoped implementation and fixes, and local or eligible verified-free routing for as much verifiable support work as possible. Compare completed work and verification quality alongside usage.

## Audit

| Capability | Implemented | Gap |
| --- | --- | --- |
| Codex role policy | ADW resolves Sol medium for planner/reviewer and Luna high for builder/fixer. Sol medium is the configured complex-execution route, Sol xhigh is escalation, and Astra is opt-in. | A resolved route still needs correct dispatch. The broad-work exception can move execution to Sol. Actual role, reason, and fallback are not consistently recorded. |
| Codex role execution | December 3 session logs show Sol medium on roadmap and pilot planning and independent review, Luna high on README and pilot builders and the README fixer, and Sol medium on a fleet-conflict worker. Both main agents ran Sol medium. | A correctly routed worker does not control how much work the Sol parent retains, how much history a worker receives, or how often the parent polls. The fleet-conflict log establishes the model, not why it was chosen. |
| Antigravity execution | ADW documents choosing explicit worker model IDs with Antigravity’s swarm dispatcher. Codex has a separate role profile and native-agent dispatch instructions. Aaron reports much better real-world efficiency in Antigravity. | The Codex path lacks a comparable end-to-end execution contract with bounded context, narrow role packets, dispatch receipts, and a matched benchmark. Comparable Antigravity token records are still unavailable. |
| Context Gatekeeper | Available and required for compact inspection. | During the December 3 spike the two chats recorded 319 model calls, one repository-map call, zero compact-command calls, and 70 wait calls. Installed hook replay accepted direct bulk reads and a one-second wait. |
| Local LLM Router | The Codex profile allows local-only `commit_msg`, `log_trim`, and `classify`. A live log trim reached Ollama. A live classification returned labels outside the requested set. | The measured spike had zero offloads. Eligibility and attempts are not systematically audited. Other support tasks and verified-free cloud routing require explicit policy and evidence. |

Repository anchors are `AGENTS.md`, `scripts/ticket.config.json` (`agentic.modelProfiles.codex`), `scripts/hooks/adw-hook.mjs`, and `.agents/skills/agentic-workflow/references/level-b.md`. The incident audit covers approximately 22:56–23:11 Berlin time on December 3. Usage logs show model activity. The shared five-hour allowance has no exact per-chat attribution in this evidence.

## Design

```mermaid
flowchart LR
    A[ADW plan and next action] --> B{Work type}
    B -->|Plan or independent review| S[GPT-6.2 Sol medium]
    B -->|Scoped implementation or fix| L[GPT-6 Luna]
    B -->|Eligible support| R[Local LLM Router]
    R -->|Local usable| V[Validate output]
    R -->|Local unavailable and eligible| F[Verified-free approved provider]
    F --> V
    V -->|Accepted output| E[Record compact evidence]
    V -->|Invalid output or no eligible provider| X[Record fallback reason]
    S --> E
    L --> E
```

- Make compact repository reads and waits enforceable where the Codex host emits hook events. Explicitly measure uncovered paths. Do not equate synthetic hook replay with desktop enforcement.
- Give each worker a fresh, compact role packet with the active plan, scope, already-collected facts, and a verifier. Keep the parent on handoffs, workflow gates, and decisions. Reuse an existing worker only when its scope and context still fit. Keep implementation and independent review separate.
- Route deterministic transforms to scripts first. For eligible model-assisted support, prefer local. Permit verified-free remote only for explicitly approved non-sensitive task types and providers with verified zero cost, an enforceable cap, and usage provenance. Private content stays local. A failed eligibility check or unknown price closes the free route.
- Record task category, resolved and actual model or provider, privacy class, validation outcome, and reason for fallback or escalation. Retain metadata and sanitized measurements without storing prompt contents or credentials in receipts.

## Proposed PRs and acceptance criteria

| PR | Dependency | Acceptance criteria |
| --- | --- | --- |
| 1. Codex Context and Polling Enforcement | None | A replay of the December 3 patterns reproduces the original permissive behavior. The revised path redirects recognized bulky reads, rejects repeated short empty polls, preserves bounded commands and interactive stdin, and reports what the real desktop hook can and cannot observe. A matched fixture reports model calls, polls, tool-output sizes, and context. |
| 2. Codex ADW Role Dispatch | PR 1 | Demonstrate an ADW plan flowing through Sol medium planning, Luna implementation, and independent Sol medium review. Capture actual models and escalation reasons. Keep role packets bounded, prevent avoidable worker fan-out, and verify normal plan, review, and closeout gates. |
| 3. Local-First Support Routing | PR 1 | Exercise existing support categories, verify output contracts including classification, and expand eligibility only for tasks with a verifier. Demonstrate local success, local unavailability, invalid output, verified-free eligibility, sensitive-input denial for remote, and unknown-price denial. Report eligible attempts and accepted offloads separately. |
| 4. Matched Pilot and Rollout | PRs 2 and 3 | Run the same task set in baseline and revised Codex, plus Antigravity where comparable instrumentation is available. Report task success, review quality, calls, polls, context sizes, cached and uncached input, output, local/free share, and elapsed time. Pre-register improvement targets after collecting a baseline. Use account meter deltas only when the run is isolated. Publish results before global or fleet rollout. |

### Initial budgets and desktop evidence

- PR 1 starts with a configurable 2,000-token output ceiling for direct inspection and a 15-second minimum for repeated empty polls of the same background execution. The plan must pin which command shapes count as bulky and include fixtures for scoped reads, interactive stdin, immediate status on a completed run, and required ADW verification. Measure the fixture before changing these proposed numbers.
- PR 1 captures one real desktop attempt per targeted tool path and shows the emitted tool name, policy result, and whether bulky output entered context. Where the desktop hook never receives the call, verify a compact wrapper through the normal ADW path and label the direct tool path unenforced. Synthetic hook success alone does not close that criterion.
- PR 2 starts with a 4,000-token budget for the worker handoff, including attached evidence supplied by the parent. Record whether the spawn inherited history, and compare the worker's first recorded input with a fresh-worker baseline of the same role and tool surface. Require a recorded exception for a larger packet or inherited history.

## Risks and scope

Hook coverage, model availability, provider policy, and client telemetry may differ across hosts. A local router response can be invalid even when transport succeeds. Verified-free providers may change terms or availability. Benchmark completion and independent verification guard against saving tokens by leaving work unfinished. Current ADW release assignments, provider enablement, global installation, and fleet writes remain separate approval decisions.

## Approval and handoff

Aaron approved the recommended decisions and the first implementation PR on 2026-12-04.

> Approved. Use your recommendations.

First plan: [Codex Context and Polling Enforcement](../plans/ADW-Plan-Codex-Context-and-Polling-Enforcement-2026-12.plan.md). Later PRs have separate scopes and plans. Global installation, fleet rollout, and enabling verified-free remote providers remain separate approvals.
