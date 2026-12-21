# Portfolio Compass — Reference, Rubric & Templates

## 1. Anti-Sprawl 6-Dimension Scoring Rubric (1–5 Scale)

| Dimension | 1 (Low) | 3 (Moderate) | 5 (High) |
| --- | --- | --- | --- |
| **Market Relevance** | Niche hobby / saturated | Useful internal tool | Directly sought in German Werkstudent / Backend / Full-Stack / AI-Tooling roles |
| **Differentiation** | Commodity clone | Solid execution | Clear systems/architecture angle (evals, routing, durability, MCP) |
| **Maturity** | Idea / broken prototype | Working core, missing polish | Tested, documented, tagged/demoable |
| **Demonstrability** | Hard to show in 2 min | Screenshots/README | One-command demo, benchmarks, CI badges, architecture ADRs |
| **Remaining Effort** | Multi-month rewrite | 1–2 focused weeks | ≤ 1–3 days to close out & tag |
| **Opportunity Cost** | Blocks flagship work | Neutral | Unblocks flagship focus or closes out lingering WIP |

**Portfolio Tiers:**
1. **Close Out & Tag Now:** 0–2 days left, high maturity → finish, tag, and drop from `Doing`.
2. **Flagship (Max 1 per quarter):** Highest Market Relevance × Differentiation.
3. **Maintain Only:** Bugfix/security only; no new feature scope.
4. **Stop / Freeze / Archive (Mandatory):** Explicitly name what is paused until `Doing` WIP ≤ 2.

---

## 2. Codex Adversarial Second Opinion Prompt (Read-Only)

Resolve model and reasoning via `node scripts/ticket.mjs route --client codex --role reviewer`, then run via `codex_exec` (`sandbox: "read-only"`) or stdin-piped `codex exec`:

> Review the attached `fleet-snapshot.mjs` JSON, external market signals, and proposed portfolio tiers.
> 1. Compare against prior `portfolioAdrs`—which previous predictions held or failed?
> 2. Challenge the proposed Flagship and Maintain lists: where is hidden WIP sprawl or sunk-cost fallacy?
> 3. Verify `Doing` WIP ≤ 2 and confirm explicit Stop / Freeze / Archive items are named.
> Return a concise critique (≤ 15 bullets) with concrete risks.

---

## 3. Visual Decision Card Template

```mermaid
flowchart LR
  S["Fleet Snapshot + Research"] --> K1{"#1 Close-Out Scope"}
  K1 -->|"1A (Rec)"| C["Close out 0-item Doing repos now"]
  K1 -->|"1B"| D["Defer close-outs"]
  C --> K2{"#2 Q1/Q2 Flagships"}
  D --> K2
  K2 -->|"2A (Rec)"| F["Single flagship per quarter + Freeze others"]
  K2 -->|"2B"| M["Multiple concurrent flagships"]
```

| Knob | Decision | Options and tradeoffs | Recommendation |
| --- | --- | --- | --- |
| `#1` | Close-out batch | **A:** Tag & close 0-open-item repos now; **B:** Leave open | **A** |
| `#2` | WIP & flagship cap | **A:** 1 flagship/quarter, freeze rest (`Doing` ≤ 2); **B:** Parallelize | **A** |

---

## 4. Portfolio Decision ADR Template

```markdown
# ADR NNN: <Month YYYY> Portfolio Compass Review

- **Status:** Accepted
- **Date:** YYYY-MM-DD
- **Author:** <Client>
- **Deciders:** Aaron, <Client>

## Context
- Fleet snapshot summary (`totalRepos`, `doingCount`, `dirtyRepos`) + dated market signals.
- Comparison against prior Portfolio ADR predictions.

## Decision
- **Close Out & Tag Now:** ...
- **Current Quarter Flagship:** ...
- **Next Quarter Flagship:** ...
- **Maintain Only:** ...
- **Stop / Freeze / Archive:** ...

## 8–12 Week Review Checkpoints (Next Run: YYYY-MM-DD)
- Measurable outcomes to verify on the next `fleet-snapshot.mjs` run.
```

---

## 5. Optional Notion Life OS Sync (Only With User OK)
- Fetch `Start Here — Life OS for any AI` first.
- Stamp any created record in Tasks/Notes/Projects with `Capture Source = <client>` and `Capture State = Pending`.
