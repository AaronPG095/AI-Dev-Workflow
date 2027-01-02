---
name: system-radar
description: Read-only cross-system AI engineering workflow audit combining low-token local evidence across ADW, ContextPlane, Local-LLM-Router-Proxy, TokenHUD, MCP-Audit, global skills/hooks, and fleet summaries with disciplined GitHub/web research, dual health and evidence-maturity gates, a capped Watchlist/Deferred Pool, and a 1–7 Visual Decision Card. Use when asked to "audit my entire workflow", "system radar", "adw-system-radar", or "/adw-system-radar".
---

# System Radar

Audit the **entire AI engineering workflow end-to-end** across tools, clients, and repositories — not just one codebase. See [REFERENCE.md](REFERENCE.md) for evidence contracts, the anti-hype rubric, output template, and `--codex` critique prompt.

> **Read-Only Default:** Never edit repos, mutate caches/SQLite state, create ADRs, or run fleet writes during a Radar run. Write a dated report to `docs/audits/system-radar-YYYY-MM-DD.md` **only** when `--save` is passed (or explicitly requested).

## Modes & Flags
- **Default (`/adw-system-radar`):** Full local gather + external GitHub/web research + Strategic Challenge + `1`–`7` Visual Decision Card.
- **`--local-only`:** Skip external web/GitHub research (faster local diagnostic).
- **`--challenge-only`:** Diagnostic + Strategic Challenge only (no execution card, roadmap seeding, or file writes).
- **`--codex`:** Opt-in adversarial critique via `codex exec` (read-only); never burn Codex quota unless requested.
- **`--save`:** Save the finished report to `AI-Dev-Workflow/docs/audits/system-radar-YYYY-MM-DD.md`.

## Ownership Boundaries
- `/adw-health`: single repo health & CI verdict.
- `/adw-era`: single repo architecture & roadmap.
- `/adw-compass`: 8–12 week product/career portfolio anti-sprawl (`Doing` WIP ≤ 2).
- **`/adw-system-radar`:** cross-system engineering lifecycle (`Intent → Context → Delegation → Implement → Verify → Review → CI/Merge → Close-out`), tool handoffs, friction, and external innovation.
- `/adw-improve` / `fleet-rollout`: execution inside approved scope.

## 1. Low-Token Local Gather (Read-Only)
Inspect existing deterministic summaries across the **5 core workflow repos** (`AI-Dev-Workflow`, `ContextPlane`, `Local-LLM-Router-Proxy`, `TokenHUD`, `MCP-Audit`), global config (`~/.gemini/config/skills`, `~/.claude/skills`, `~/.agents/skills`, `~/.codex/hooks.json`), and a summary of `knownRepos` (deep-dive at most **3** representative app repos). Default window: **28 days**.
- Missing telemetry is **`UNKNOWN`** — never coerce it to `0`.
- **Hard privacy veto:** never read raw chat transcripts, credentials, full MCP configs, or personal Notion Life OS pages.

## 2. Dual Gate (Per Recommendation)
1. **Gate A — Operational Health (`RED` / `YELLOW` / `GREEN` / `UNKNOWN`):** Broken mandatory safety, verification, or privacy gates force stabilization only.
2. **Gate B — Evidence Maturity:** `E0` intuition/vendor claim (`Watch`) · `E1` external study or isolated observation (`Investigate`) · `E2` repeated attributable local friction (`Bounded pilot` / repair) · `E3` matched local comparison w/ equal quality (`Scoped adoption`) · `E4` replicated across clients & repos (`Consider approved fleet rollout`).

**Primary outcome metric:** *Median elapsed time to independently verified completion* for comparable tasks — paired with first-pass rate, human interventions, parent+worker uncached tokens, rework/blocks, and maintenance burden. **Token savings alone never wins.**

## 3. External Research (Skip on `--local-only`)
Allocate effort **60% measured constraints · 25% alternative architectures · 15% unexpected discoveries**. Target **20–35 screened primary sources → 6–10 deep reads → 3–5 serious candidates** (stop when extra sources stop changing decisions). Prefer primary GitHub repos, release notes, specs, benchmarks, and failure/rollback reports over SEO summaries. Every candidate competes against **keep/simplify what we already have** via the anti-hype rubric in [REFERENCE.md](REFERENCE.md).

## 4. Strategic Challenge & Capped Output
1. **Find the real constraint** (primary metric, 3 ranked bottlenecks, evidence vs. unknowns).
2. **Invert the architecture** (expand vs. consolidate vs. delete/simplify; strongest counterargument).
3. **Make it falsifiable** (baseline, smallest decisive experiment, threshold, kill criterion, complexity budget).

Every recommendation maps to **one owning repo** and one action (`adopt` / `pilot` / `adapt` / `refactor` / `delete` / `watch` / `reject`).

To prevent sprawl *without losing valuable insights*, cap output into four buckets:
- **Active Top Recommendations (≤ 3, max 1 pilot):** Highest expected net value now.
- **Watchlist / Deferred Pool (≤ 5):** Promising ideas that missed the top-3 cut, each with owner, evidence level (`E0`–`E4`), reason deferred, and exact **re-entry trigger**.
- **Rejected Log (compact table):** Weak/hyped/vetoed candidates with 1-line rationale so future runs do not re-research them.
- **Ecosystem Gap & Candidate New Tools / Applications (1–2 max):** Evaluate 1–2 candidate new tools, services, or full applications that could fill a real cross-system gap across ADW, ContextPlane, Router, TokenHUD, MCP-Audit, and client surfaces. Scope is not limited to tiny scripts — larger applications are eligible when deterministically justified by observed evidence. Every candidate MUST compete against extending an existing repo and building nothing, state its owning boundary and maintenance/complexity budget, and carry an explicit verdict (`pilot-new` / `extend-existing` / `defer`).

If `--codex` is passed, run a read-only adversarial critique using the prompt in [REFERENCE.md](REFERENCE.md) before finalizing the card.

## 5. Visual Decision Card
Show the Dual Gate status, Strategic Challenge summary, Top ≤3 recommendations, Watchlist/Deferred Pool, Rejected Log, and Ecosystem Gap & Candidate New Tools / Applications (1–2 max), then present:

| # | Action | Consequence |
| --- | --- | --- |
| **1** | **Seed owning-repo roadmap** | Prepare the top eligible intervention in its owning repo's planning flow. |
| **2** | **Run bounded pilot** | Time-boxed matched experiment with frozen thresholds and kill criteria. |
| **3** | **Prune / consolidate first** | Remove redundant complexity, rules, or dead tools before adding anything. |
| **4** | **Close evidence gap** | Collect missing telemetry before committing (e.g., live account usage). |
| **5** | **Stress-test via `/grill-me-list` (or `/grill-me`)** | Challenge assumptions, tradeoffs, and sequencing before acting. |
| **6** | **Write cross-repo blueprint** | Define interfaces, ownership, sequencing, and separate approvals. |
| **7** | **Maintain / defer / watch** | Accept zero new work; record next trigger from the Watchlist. |

Stop after presenting the card (or after Section 4 under `--challenge-only`). Never mutate any repository, global config, or roadmap without explicit user approval.
