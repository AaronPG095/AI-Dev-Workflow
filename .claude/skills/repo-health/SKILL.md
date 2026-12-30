---
name: repo-health
description: Periodic read-only codebase health, bug, performance bottleneck, and existing-capability verification audit. Returns a severity-ranked GREEN/YELLOW/RED verdict with path:line evidence before any expansion. Use when asked to audit repo health, hunt bugs or bottlenecks, verify existing functionality, or invoke /adw-health.
---

# Repo Health Audit

Run a disciplined, **read-only** audit of **existing** repository capabilities to surface bugs, broken wiring, performance bottlenecks, verification gaps, and hygiene/security risks.

> **Strict No-New-Surface-Area Rule:** Never propose new features, speculative abstractions, or roadmap expansion during a `repo-health` audit. Focus exclusively on fixing, repairing, hardening, and optimizing what already exists.

## Optional Arguments
- `<path|topic>` — Narrow the targeted sweep to a subsystem (e.g., `scripts/lib`, `performance`, `tests`).
- `--deep` — Expand the code sweep beyond hot paths and recently changed files.
- `--adversarial` — Add an opt-in read-only Codex second opinion (model/effort resolved via `node scripts/ticket.mjs route --client codex --role reviewer`) after collecting evidence (recommended when `RED` or before `/adw-era`).
- `--save` — Persist the report to `docs/audits/health-<YYYY-MM-DD>.md` (include `HEAD` SHA and audit date). Default output is chat only.

## 1. Empirical Verification First (Zero Guessing)
Run the repository's real checks before reading code in depth:
1. Read project config (`scripts/ticket.config.json`, `package.json`, `pyproject.toml`, `*.csproj`, etc.) and record `HEAD` SHA (`git rev-parse --short HEAD`) and date.
2. Run configured verification commands (`verify.test`, `verify.full`, lint, typecheck, build) and `adw doctor` / `adw hygiene` when ADW-managed. Capture exit codes, failing outputs, and noticeably slow commands/tests.
3. Inspect open bug reports and live CI status (`gh issue list --label bug`, `gh run list --limit 5`) for the relevant branch/commit, distinguishing supported-platform matrix failures from cancelled runs or optional experimental platforms:

| CI Matrix State | Health Classification | Effect on Expansion |
| :--- | :--- | :--- |
| **`PASS`** | Apply normal local severity rules | Eligible if local verdict is `GREEN` |
| **`FAIL`** (supported-platform test/build) | `P0` / `RED` | Blocks expansion |
| **`FAIL`** (infra/flaky verification) | Typically `P1` / `YELLOW` | Blocks expansion pending resolution |
| **`UNKNOWN`** (offline, unauthenticated, inaccessible, pending, or missing run) | Preserve local findings; note incomplete verification | Withhold expansion approval when CI is expected |
| **`N/A`** (genuinely no applicable CI) | Apply normal local rules | Eligible if local verdict is `GREEN` |

## 2. Targeted 5-Axis Read-Only Sweep
Prefer `context-gatekeeper` (`repo_map` → `symbol_outline` → `read_symbol`) on large repos. Inspect across five axes (scoped to `<path|topic>` if provided, expanded under `--deep`):
1. **Broken / Partially Wired Capabilities** — Documented or exposed CLI commands, APIs, UI flows, skills, or configs that fail, no-op, drift from docs/tests, or are unreachable.
2. **Correctness & Edge-Case Bugs** — Unhandled error paths, silent failures, race conditions, state corruption, bad input handling, or cross-platform issues.
3. **Performance & Bottlenecks** — Slow tests/builds/commands, hot loops, redundant I/O or queries, blocking calls, or unnecessary token/context bloat.
4. **Test & Verification Gaps** — Critical paths lacking real assertions, flaky tests, mocked-out core behavior, or unverified migrations/integrations.
5. **Hygiene, Dead Code & Security** — Stale files, unused exports/modules, unsafe defaults, secret exposure, or unmaintained/vulnerable dependencies.

## 3. Optional Adversarial Pass (`--adversarial` or `RED` / pre-era)
When `--adversarial` is passed (or escalated on `RED` / before a major `/adw-era`), resolve the reviewer route via `node scripts/ticket.mjs route --client codex --role reviewer` and run a read-only `codex exec` critique against the empirical output and findings ledger to challenge blind spots and verify severity ratings.

## 4. Severity-Ranked Verdict & Ledger

| Verdict | Criteria | Effect on Expansion (`/adw-era`) |
| :--- | :--- | :--- |
| **`RED`** | Any `P0` finding (failing tests/build, broken or unwired documented capability, data-loss/security bug, or silent failure on a core path) | Hard-stop: stabilize first; skip external feature research |
| **`YELLOW`** | Zero `P0`, ≥1 `P1` finding (meaningful performance bottleneck, unhandled edge-case bug, flaky/missing tests on critical paths, or severe doc/code drift) | Era 1 is strictly stabilization & optimization; Era 2+ locked behind a `GREEN` re-audit gate |
| **`GREEN`** | Zero `P0` and zero `P1` (`P2` minor polish/hygiene allowed and logged, never blocks) | Existing capabilities verified healthy; expansion eligible when CI matrix is `PASS` or `N/A` |

Present:
1. **Verdict header:** `RED` / `YELLOW` / `GREEN`, `HEAD` SHA, date, **scope** (`full-repo` or `<path|topic>`), working-tree state (`clean` / `dirty`), and empirical command summary (pass/fail + slowest timings).
2. **Findings ledger:** Table with `Severity (P0/P1/P2)`, `Axis`, `Location (path:line)`, `Evidence`, and `Fix Direction`.
3. **Freshness note (when `--save` is used):** Write `docs/audits/health-<YYYY-MM-DD>.md` recording exact `HEAD` SHA, audit date, `Scope: full-repo | <path|topic>`, and `Working Tree: clean | dirty`. `/adw-era` may reuse a saved report **only** when it recorded `Scope: full-repo` and `Working Tree: clean`, the current working tree is clean, and either `HEAD` matches or it is ≤7 days old with no code changes since that commit.
