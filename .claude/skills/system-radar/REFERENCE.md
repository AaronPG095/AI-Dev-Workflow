# System Radar Reference

Companion reference for [SKILL.md](SKILL.md).

## 1. Low-Token Local Evidence Contract

Inspect existing summaries only; never trigger writes, DB migrations, or full-fleet `/adw-health` runs during a read-only Radar pass.

| Surface | Preferred read-only sources | What to look for |
| --- | --- | --- |
| **ADW** | `node scripts/ticket.mjs stats --fleet --days 28 --compact`, `stats --ledger --json`, `stats --codex`, `docs/architecture/*Pilot*.md` | Ceremony overhead, review blocks, retries, handoffs, stale/missing pilot gates |
| **ContextPlane** | `contextplane ledger --json` (if installed), existing benchmark/audit notes | Retrieval counts, refetches, compressor hits, token savings vs. extra turns |
| **Local-LLM-Router-Proxy** | `router_metrics` (read-only), `/metrics/summary` (if running) | Cache eligibility/hits, Tier 0 offload rate, paid fallback rate, latency/errors |
| **TokenHUD** | Existing summary/reading snapshots (never raw transcripts) | Cached vs. new input, parent vs. worker consumption, telemetry gaps |
| **MCP-Audit** | Redacted scan summaries, lockfile drift, skipped/error counts | Missing capabilities, unexpected schema changes, redundant servers |
| **Global config** | Skill names/hashes/sizes across `~/.gemini`, `~/.claude`, `~/.agents`; `~/.codex/hooks.json`; `node scripts/ticket.mjs audit --json` | Duplicate rules, shadowed skills, stale hooks, bloated always-on instructions |
| **Downstream fleet** | `node scripts/fleet-snapshot.mjs` (default `known-plus-siblings` mode surfaces unregistered siblings via `inKnownRepos: false`; deep-dive ≤3 representative repos) | Cross-repo drift, unregistered ADW repos, recurring CI/pre-push blockers, diverged branches |

Rules:
- Default window: **28 days** (compare with prior 28 days when available).
- Mark unavailable/incompatible metrics as **`UNKNOWN`** with the reason.
- Never read raw conversation transcripts, API keys/tokens, full MCP config secrets, or personal Notion Life OS pages.

## 2. External Research Protocol & Anti-Hype Rubric

Allocation: **60% measured constraints · 25% alternative architectures · 15% unexpected discoveries**.
Target for a full run: **20–35 screened primary sources → 6–10 deep reads → 3–5 serious candidates**. Stop early when additional sources stop changing any decision.

Research lanes:
- **Agent harnesses:** Codex, Claude Code, OpenCode, Aider, Cline, mini-SWE-agent
- **Context engineering:** dynamic/deferred tool discovery, repo maps, retrieval/compaction papers
- **Orchestration:** LangGraph, DSPy, official agent SDKs, A2A — verifying when delegation beats a single agent
- **Evaluation:** SWE-bench, Terminal-Bench, METR, trace-derived regression evals
- **Interoperability:** MCP specs, SDK release notes, OpenTelemetry conventions
- **Cost & routing:** provider caching docs, local inference benchmarks, negative/rollback reports

### Weighted Scoring Rubric
| Dimension | Weight | Required evidence |
| --- | ---: | --- |
| Relevance to measured friction | 25% | Tied to a recurring local problem |
| Demonstrated effectiveness | 25% | Comparable benchmarks, replications, or local tests |
| Architectural fit | 15% | Windows compatibility, local-first, matches owning repo |
| Integration & maintenance cost | 15% | Dependencies, migration, ongoing maintenance |
| Maturity & reliability | 10% | Active maintenance, real production reports, known bugs |
| Reversibility & simplicity | 10% | Easy rollback, net complexity vs. keeping/simplifying existing stack |

**Hard vetoes (override score):** incompatible license, unsafe data handling/privacy leak, weakened verification/review gates, unsupported required platform (Windows), or breaking ADW's zero-external-npm-dependency rule.

### Citation & Freshness Rules
- Cite dated primary sources (GitHub repo, release note, paper, spec, maintainer issue) rather than SEO blog recaps.
- Tag every external claim **`UNVERIFIED` locally** until tested on Aaron's actual tasks.
- Always compare each external candidate against the simplest internal alternative (keep, simplify, or delete).

## 3. Output Template (Chat & Optional `--save`)

```markdown
# System Radar — YYYY-MM-DD

**Mode:** <full | --local-only | --challenge-only> | **Window:** 28 days | **Codex critique:** <used | skipped>
**Operational Health:** <RED | YELLOW | GREEN | UNKNOWN>
**Primary Metric:** Median elapsed time to independently verified completion (<value | UNKNOWN>)

## 1. Executive Summary & Dual Gate
- **Top constraint:** ...
- **Key unknowns:** ...

## 2. Active Recommendations (≤ 3, max 1 pilot)
| Rank | Intervention | Owner | Action | Gate A / Evidence | Expected Net Value |
| ---: | --- | --- | --- | --- | --- |

## 3. Watchlist / Deferred Pool (≤ 5 — not lost!)
| Idea | Owner | Evidence | Why Deferred | Re-entry Trigger |
| --- | --- | --- | --- | --- |

## 4. Rejected Log (do not re-research without new evidence)
| Candidate | Source (dated) | Reason Rejected / Veto |
| --- | --- | --- |

## 5. Ecosystem Gap & Candidate New Tools / Applications (1–2 max)
Scope is not limited to small helper scripts — evaluate larger tools, services, or full applications when deterministically justified by observed recurring gaps and clear ROI.
| Candidate Tool / Application | Ecosystem Gap (Observed) | Why Not Extend Existing Repo? | Complexity / Maintenance Budget | Evidence | Verdict (`pilot-new` / `extend-existing` / `defer`) |
| --- | --- | --- | --- | --- | --- |

## 6. Strategic Challenge
1. **Real constraint:** ...
2. **Architecture inversion:** ...
3. **Falsifiable thesis:** baseline / experiment / threshold / kill criterion / complexity budget

## 7. External Research Digest
- Sources screened / deep-read / candidates evaluated + key dated links (`UNVERIFIED` locally).

## 8. Visual Decision Card (1–7)
...
```

## 4. Optional `--codex` Adversarial Critique Prompt

Pass only redacted summaries (never raw transcripts or secrets) to read-only `codex exec`:

```text
Review this System Radar draft critically as a skeptical principal engineer.
1. Which recommendation relies on proxy metrics, hype, or missing evidence?
2. Which existing tool, rule, or layer should be simplified or deleted instead of expanded?
3. Are owning-repo boundaries respected (ADW vs ContextPlane vs Router vs TokenHUD vs MCP-Audit vs Global Config)?
4. Is any deferred idea misclassified (should be rejected, or promoted into top 3)?
5. Is each proposed new tool or application truly a cross-system gap (with deterministic evidence and acceptable maintenance budget), or better solved by extending/deleting an existing repo or building nothing?
6. Return 3–5 concise, concrete challenges with evidence gaps.
```
