---
name: portfolio-compass
description: Periodic 8–12 week engineering portfolio review, anti-sprawl audit, and roadmap/ADR decision loop. Use when running a portfolio compass review, deciding what to close out, flagship, maintain, or freeze/archive across the repo fleet, or invoking `/adw-compass`.
---

# Portfolio Compass

Run this 6-step loop every **8–12 weeks** to prevent WIP sprawl and align engineering effort with market demand. See [REFERENCE.md](REFERENCE.md) for the scoring rubric, Codex critique prompt, and ADR/Notion templates.

## 1. Fleet Snapshot (Zero-Token Local Gather)
- Run `node scripts/fleet-snapshot.mjs` (from `AI-Dev-Workflow` root in universal-mode repos; add `--known-only` to restrict to `knownRepos`).
- Never manually `ls` or read every repository; inspect `wipSummary`, `repos[]`, and prior `portfolioAdrs[]` from the JSON output.

## 2. External Market Research
- Run targeted web/GitHub searches on current engineering portfolio signals and **German Werkstudent / Backend / Full-Stack / AI-Tooling** market demand.
- Keep findings **dated, cited, and deduplicated** (skip hype; extract concrete hiring/engineering signals).

## 3. Anti-Sprawl Scoring Rubric
- Score active repos and candidate ideas on the 6 dimensions in [REFERENCE.md](REFERENCE.md):
  *Market Relevance, Differentiation, Maturity, Demonstrability, Remaining Effort,* and *Opportunity Cost*.
- **Mandatory rule:** Every review **MUST** explicitly name what to **Stop / Freeze / Archive** and enforce `Doing` WIP ≤ 2.

## 4. Codex Adversarial Second Opinion
- Resolve the reviewer route via `node scripts/ticket.mjs route --client codex --role reviewer`, then run a read-only `codex exec` critique using the prompt in [REFERENCE.md](REFERENCE.md) to challenge assumptions, compare against prior `portfolioAdrs`, and flag WIP overload.

## 5. Visual Decision Card (Approval Gate)
- Present a compact **Mermaid** decision flow + numbered `#1, #2, #3` **knobs table** (per `response-style`).
- Wait for explicit user sign-off before mutating any repo, roadmap, or tracker.

## 6. Decision Recording
- Write a dated Decision ADR via `node scripts/ticket.mjs adr "<Title>"` (or `adw_plan adr`).
- Update `docs/ROADMAP.md` (`adw_roadmap` / `adw_plan`) with the approved tiers and 8–12 week checkpoints.
- Optionally sync a `Pending` summary to Notion Life OS (`Capture Source = <client>`, `Capture State = Pending`) only with explicit user OK.
