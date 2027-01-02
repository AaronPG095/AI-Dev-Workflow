# AI-Dev-Workflow — V5 Engineering Workflow

A portable, token-lean development workflow for **Claude Code, OpenAI Codex, Gemini / Antigravity, Cursor, and GitHub Copilot**. It combines human-approved planning, evidence-backed implementation, independent review, and close-out gates with optional agentic execution. The core CLI has **zero external npm dependencies** and runs on Node.js 22+.

**Release status:** `5.2.0` is shipped — `ticket.mjs` Final Decomposition (extracted `scripts/lib/hygiene.mjs`) + `5.1.0` Zero-Waste Pre-Review Gate, `adw stats` `waste` telemetry, and auto-compact on `adw merge`.

---

## Four Layers of Mechanical Enforcement

```mermaid
flowchart TD
    I["1. Instructions\nAGENTS.md · Claude bridge · editor bridges"] --> S["2. Portable skills\n7 mirrored workflow skills"]
    S --> H["3. Runtime hooks\nSession and tool lifecycle checks"]
    H --> G["4. Git and CI gates\npre-commit · pre-push · plan-check"]
    G --> E["Verified, independently reviewed change"]
```

1. **Instructions** define shared process and hard stops; Claude Code imports `AGENTS.md` through `CLAUDE.md`, while Cursor and Copilot receive pointers.
2. **Portable skills** provide reusable planning, review, response, takeover, and rollout routines.
3. **Runtime hooks** guard selected client actions and can run bounded post-edit checks (`hook install --agent-hooks`).
4. **Git and CI** guard branches, commits, pushes, plan criteria, review freshness, and close-out.

---

## Choose the Planning Horizon

Use the smallest planning structure that covers the work:

| Scope | Use | Purpose |
|---|---|---|
| Trivial: at most 40 changed lines, no new files under `scripts/`, no managed workflow changes | `no-plan` | Fast path for a small PR; repository invariants still apply |
| One PR | **Plan** | Acceptance criteria, implementation steps, review, and close-out |
| Two or more PRs in one milestone | **Blueprint** | Architecture, dependencies, and ordered PR slices |
| New product or work spanning two or more milestones | `docs/ROADMAP.md` | Milestone goals, release horizons, and backlog |

Scaffold plans with `node scripts/ticket.mjs new`, blueprints with `blueprint`, and a canonical roadmap with `release init`. The starter templates live at `docs/plans/_template.plan.md`, `docs/architecture/_BLUEPRINT.template.md`, `docs/decisions/_ADR.template.md`, and `docs/_ROADMAP.template.md`.

---

## Twelve Portable Skills

The twelve skills in `.agents/skills/` are mirrored byte-for-byte in `.claude/skills/`: `dev-workflow`, `quick-review`, `agentic-workflow`, `response-style`, `takeover`, `fleet-rollout`, `milestone-planner`, `recursive-improve`, `era-architect`, `portfolio-compass`, `repo-health`, and `system-radar` (`/adw-system-radar`).

---

## Universal Mode and `adw-mcp`

**Universal Mode** installs the `adw` CLI once per machine; `scripts/sync.mjs --universal` configures repositories to use it. The thin **`adw-mcp`** stdio server exposes six workflow tools and live `adw://` resources. Both are shipped capabilities; see `docs/ROADMAP.md` and the setup sections below.

---

## Execution UX

- `tick --commit` and `handoff --commit` can create local checkpoint commits without pushing.
- `ticket.mjs open` opens the active plan and roadmap in the configured editor; session start can also open them.
- `merge` prints a Post-Merge Debrief with the next roadmap item and follow-up checks.
- `takeover` provides a compact read-only snapshot of branch, worktrees, plans, and next action; `stats` reports hook blocks by client.
- Approval shorthand and Visual Decision Cards make workflow proposals easier to review and steer.

---

## 60-Second Quickstart (Adopt in Any Repository)

With the global CLI installed, run `adw init` from inside the target Git repository. It configures Universal Mode, creates the editor bridges and a starter `docs/ROADMAP.md`, and installs the pre-commit and pre-push hooks. Use `adw init --prefix FO --tools none` to initialize with a specific prefix and skip tool selection.

Adopt the full token-lean AI development workflow into any git repository with a single command:

### macOS / Linux / WSL
```bash
curl -fsSL https://raw.githubusercontent.com/AaronPG095/AI-Dev-Workflow/main/scripts/install.sh | bash
# Or with a custom ticket prefix (e.g. FO):
curl -fsSL https://raw.githubusercontent.com/AaronPG095/AI-Dev-Workflow/main/scripts/install.sh | bash -s -- --prefix FO
```

### Windows (PowerShell)
```powershell
irm https://raw.githubusercontent.com/AaronPG095/AI-Dev-Workflow/main/scripts/install.ps1 | iex
# Or with a custom ticket prefix:
$installer = [scriptblock]::Create((irm https://raw.githubusercontent.com/AaronPG095/AI-Dev-Workflow/main/scripts/install.ps1))
& $installer -Prefix FO
```

**What the installer does automatically:**
1. Downloads the engine (`scripts/ticket.mjs`), test suite, sync tool, skills, and GitHub Actions workflows.
2. Generates a starter `scripts/ticket.config.json` in local tracker mode (ready to use immediately with zero API keys or external services).
3. Installs git pre-push guardrails (`.git/hooks/pre-push`) to prevent accidental pushes to protected branches.
4. Sets up agent skills for Claude Code (`.claude/skills/`), Antigravity/Gemini, Codex, and Cursor (`.agents/skills/`).

---

## The 6-Step Workflow

Trivial changes (`<= 40` changed lines, no new files in the main source folder, and no changes to managed workflow files) can skip the plan using the `no-plan` PR label. Workflow syncs require a plan. CI applies repository invariants even to trivial and archive-only changes. All non-trivial changes follow six steps:

1. **Plan** — Investigate read-only, then for every new project before approval offer `grill-me` (one question at a time), `grill-me-list` (batch questions), or continue. Explain the selected format and wait for the choice. If the skill is unavailable, ask directly in that format. Skipping continues the workflow. Offer again at consequential later decisions and name the decision to stress-test. Propose the approach and wait for human approval.
2. **Plan Doc** — Scaffold automatically with `node scripts/ticket.mjs new "<Topic>" [--type Feature] [--branch]` or copy `docs/plans/_template.plan.md` to `docs/plans/<PREFIX>-Plan-<Topic>-<YYYY-MM>.plan.md` with `- [ ]` checkboxes for Acceptance Criteria and Steps. Plans bigger than one PR are split into sequential plans via `node scripts/ticket.mjs split <plan> --after <#|query>`.
3. **Ticket (`create`)** — Run `node scripts/ticket.mjs create <plan> --agent <Claude|Codex|Gemini|Other>`. Supports **Local mode** (`local://<key>`, zero external setup) and **Notion mode** (deduplicated via `Dev Ticket Key`).
4. **Implement (`start`, `prime` & `log`)** — Branch, run `node scripts/ticket.mjs start`, and tick each checkbox as it is completed.
   - Switch or isolate worktrees on-demand with `node scripts/ticket.mjs switch [<plan|branch>]`.
   - Cold starts: run `node scripts/ticket.mjs prime` for an instant 20-line session primer, or `node scripts/ticket.mjs overview` for multi-repo status.
   - Every ticked acceptance criterion must end with concise `verified: <how and result>` evidence. Uncompleted items are never deleted—mark them `deferred: <reason>`.
   - When pausing or switching AI clients, run `node scripts/ticket.mjs handoff --agent <client> --done "<done>" --next "<step>" [--open "<questions>"]` (or `log`).
5. **Review (`pack` & `review`)** — Run `node scripts/ticket.mjs pack [--test]` (0 LLM tokens, embeds test results with `--test`) to produce a compact review packet.
   - Verify specific tiers with `node scripts/ticket.mjs verify [--tier <name>|--all]`.
   - Generate structured subagent prompts with `node scripts/ticket.mjs review --prompt`.
   - Run an **independent sub-agent, fresh-session, or second-model review** (`requireReview: true`, `allowSelfReview: false` by default) and stamp the result:
   ```powershell
   node scripts/ticket.mjs review --agent <client> --reviewer-id <subagent-id> --verdict <pass|warn|block> --summary "<findings>"
   # Or dual-pass review from a second model:
   node scripts/ticket.mjs review --agent <client> --standards pass --spec pass --summary "<findings>"
   ```
6. **Finish (`check`, `ship`, `merge`)** — Verify close-out and working-tree hygiene with `node scripts/ticket.mjs check [--strict]`, open the PR, and link it via `node scripts/ticket.mjs ship --pr <url>` (or run `node scripts/ticket.mjs pr [--verify] [--auto] [--draft]`). Once approved, run `node scripts/ticket.mjs merge [<plan>]` to merge via `gh pr merge` and close out the Notion Task locally with zero GitHub Actions minutes (or let `ticket-done.yml` close it on merge). `plan-check.yml` skips Draft PRs (`draft == false`, re-triggering on `ready_for_review`), skips redundant ticket CLI test runs when `ciSkipTicketTests: true` in the base config, and evaluates committed PR files with the base branch's validator.

Stage new files before preparing a review. The review records a fingerprint of the diff and plan requirements. Code or requirement edits require a new review. PR linking and progress log updates preserve the fingerprint. `requireReview` defaults to `true` and `allowSelfReview` defaults to `false` (require an independent `--agent` or `--reviewer-id <subagent-id>`). When adopting an older plan that lacks its implementing `agent`, restore the actual client in the plan before recording review.

Plan check verifies the recorded reviewer fields and the freshness of the review fingerprint. An independent sub-agent or fresh session can supply the review in a solo repository. The plan stamp records reviewer provenance as supplied by the reviewer.

`pr` requires a clean committed working tree. With `--verify`, it tests the initial commit and any new plan-link commit before pushing each revision. It stops if verification changes the checkout. If shipping fails after opening the PR, retry the command to reuse the open PR on that branch. The link commit contains only the selected plan.

Use `review --base <protected branch>` when the PR targets a secondary branch. The review records that base for subsequent `pack`, `check`, and `pr` runs. The `pr` command uses it on GitHub and rejects a reused PR with a different base. With `pr --retro` or `ship --retro`, the takeaway goes in the plan's progress log and preserves the code review. Use `lesson` for a shared entry in `docs/lessons.md`.

The `ticket-done.yml` workflow looks up the merged PR and all changed files through GitHub, so ticket closure covers merge commits, squash merges, and rebase merges. To retry in Actions, run **Close ticket on merge** from the default branch with the merged PR number. Set `"ci": { "ticketDoneWorkflow": false }` to disable automatic runs and keep this manual fallback. You can also retry with `ticket.mjs done <plan> --pr <url>` or `ticket.mjs ci-done --pr-number <number>`. A queued merge leaves the Task open until GitHub confirms the merge. Local mode derives closure from protected branch history.

Notion writes require the page to match the plan's Dev Ticket Key, Development lane, configured data source, project, and exact plan path recorded in the Task's Description. When renaming a plan or reconciling an older Task with missing provenance, update the original Task's Description with `Plan: <repo-relative plan path>` as its final line. Preserve the Dev Ticket Key and Notion URL. The automatic workflow runs trusted default-branch code with the merge contents read as data. For repositories with contributors who can dispatch workflows on their branches, scope the Notion secret to a protected GitHub environment and attach the close-out job to it.

- `node scripts/ticket.mjs open [<plan>]` — opens the active plan and `docs/ROADMAP.md` in your editor (`ADW_EDITOR` / `editor.command`, skipped in CI/tests or `ADW_NO_OPEN=1`).
- `tick --commit` / `git.commitOnStepTick: true` and `handoff --commit` — creates a local checkpoint commit on Step ticks or session handoffs without pushing.
- `merge` — prints a **Post-Merge Debrief** (next `docs/ROADMAP.md` item, global install check, and fleet repo count).

Run `node scripts/ticket.mjs hook install` to install git `pre-commit` (blocks protected-branch commits and non-trivial commits without an active plan) and `pre-push` guardrails. Add `--agent-hooks` to wire 5 runtime events (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`) into `.claude/settings.json` and `.codex/hooks.json`, with explicit client markers on each registration (`scripts/install-global.mjs` also wires global `~/.codex/hooks.json` as Codex). With `prePushVerify` configured, the hook requires a clean checkout of the commit being pushed. Push different commits separately. The hook checks the checkout again after verification.

Pre-tool and stop blocks (exit 2) append a best-effort JSONL record to `adw-telemetry.jsonl` in the current worktree's Git directory. Each record includes the timestamp, mode, client, branch, and reason. Client detection uses `ADW_CLIENT`, then `CODEX_THREAD_ID` for Codex, then `CLAUDE_CODE` for Claude, and otherwise records `Unknown`. When the file is present, `stats` shows all recorded blocks by client for the current worktree, including with `--compact`. With `--json`, the counts appear under `hookBlocksByClient`.

Codex PreToolUse redirects recognized direct canonical `Bash` inspections such as full `git diff`, `git show`, and full-file reads with `cat` or `Get-Content` to Context Gatekeeper. A `--client codex` marker is added to Codex registrations; the same Bash rule does not run for Claude. Legacy hook commands without a marker use runtime client identifiers when available and otherwise keep the previous behavior. Rerun `node scripts/ticket.mjs hook install --agent-hooks` to refresh repository registrations or `node scripts/install-global.mjs` to refresh the global Codex registration.

Compact summaries such as `git diff --stat` remain available only when no patch flag is present; `git diff --stat --patch` is redirected. Commands with `--output` are left alone because they write a file. Mixed commands, pipelines, shell redirections, background operators, backticks, and `$()` substitutions are also left alone because the handler does not parse or reroute compound or side-effecting shell commands. Quoted PowerShell file paths and `git.exe` forms are recognized. Line-limited reads such as `Get-Content -TotalCount 20` are caller-bounded, but a line count is not a guaranteed token cap. The documented canonical Bash payload guarantees `command` only, so this hook cannot verify an output cap and does not infer one from shell syntax or JavaScript passed to `functions.exec`.

The Codex policy is configurable in `scripts/ticket.config.json`:

```json
{
  "hooks": {
    "codexTokenPolicy": {
      "enabled": true,
      "maxOutputTokens": 2000,
      "minEmptyPollMs": 15000
    }
  }
}
```

Set `enabled` to `false` to disable the inspection redirect and its SessionStart guidance. `maxOutputTokens` is a recommended caller limit for `functions.exec`; it is guidance only because PreToolUse cannot see that wrapper's parameters. `minEmptyPollMs` changes the suggested wait duration and cannot be configured below 15,000 ms. For example, a compact invocation can use the wrapper pragma:

```js
// @exec: {"yield_time_ms":15000,"max_output_tokens":2000}
const result = await tools.mcp__context_gatekeeper__run_compact({
  command: "git diff",
});
text(result);
```

If `functions.exec` returns an active cell ID, call `functions.wait` with `yield_time_ms` at or above the configured floor (default 15,000 ms) and a bounded `max_tokens`, for example `{"cell_id":"<active-cell-id>","yield_time_ms":15000,"max_tokens":2000}`. Do not poll completed cells; leave interactive stdin and completed-job queries alone. The handler has no verified PreToolUse coverage for `functions.exec` or `functions.wait`; those paths are guidance only. Desktop hook delivery has not been observed here, so do not treat this policy as desktop-wide enforcement. To roll back only this guard, set `hooks.codexTokenPolicy.enabled` to `false` in the repository's `scripts/ticket.config.json`.

---

### Approval Shorthand

| Reply | Authorized workflow |
|---|---|
| `Approved` | Implement, run independent review, and open the PR. |
| `Approved + merge` | Complete the above, merge after the gates pass, and close the ticket. |
| `Approved + fleet` | Complete the merge and ticket close-out, then run `node scripts/sync.mjs --all-known --check`. |

Use **Visual Decision Cards** for architecture or workflow proposals. Include a compact Mermaid diagram and a table of decision knobs numbered `#1`, `#2`, `#3`, so the user can steer by number. Link files by basename in IDE and chat UIs (`[basename](file:///...)`), and use `path:line` in plain terminals that cannot render file links.

The generated development process in `AGENTS.md` includes **HARD STOPS**. Keep code edits off `protectedBranches` and under an active plan unless the trivial `no-plan` exception applies. Use the CLI to update `.plan.md` checkboxes and obtain independent review.

Use the `milestone-planner` skill to turn roadmap milestones into blueprints and dependency-ordered PR plans (optionally grouped into `#### Phase N: <Name>` batch-execution units while keeping 1 PR per Plan). Use `fleet-rollout` to check drift after a workflow merge and coordinate an approved rollout across repositories. Use `repo-health` (`/adw-health`) for periodic read-only bug, bottleneck, and existing-capability audits (`RED` / `YELLOW` / `GREEN` verdict, live CI matrix classification, optional `--deep`, `--adversarial`, `--save` to `docs/audits/health-<YYYY-MM-DD>.md`) with a strict no-new-surface-area rule. `era-architect` (`/adw-era`) runs a health-scoped Strategic Challenge; `--challenge-only` reports the diagnostic without an execution card, roadmap seeding, or file writes. It refreshes applicable live CI before strategic branching and compares maintenance, consolidation, contraction, and focused expansion. Use `recursive-improve` to run a read-only 5-stage audit at any scope (`slice`, `phase`, `milestone`, `initiative`) — prioritizing `P0`/`P1` health findings ahead of milestone features — or an autonomous `loop` (`loop <N>`, `until quota`, `until codex-quota`, `for <duration>`, `until phase-done|milestone-done`).

## Repository Structure

```text
AI-Dev-Workflow/
├── .agents/skills/               # Eleven portable workflow skills
├── .claude/skills/               # Mirrored skills for Claude Code
├── .github/
│   ├── workflows/                # CI, plan gates, reusable gates, ticket close-out
│   └── pull_request_template.md
├── docs/
│   ├── architecture/             # Blueprints and multi-PR plans
│   ├── decisions/                # Architecture Decision Records (ADRs)
│   ├── dev-workflow/             # Downstream setup guide
│   ├── plans/                    # Plans and plan template
│   ├── _ROADMAP.template.md      # Canonical milestone roadmap template
│   └── ROADMAP.md                # Shipped, active, upcoming, and backlog horizons
├── scripts/
│   ├── hooks/adw-hook.mjs        # Optional client runtime hooks
│   ├── lib/                      # Plan, invariant, stats, and symbol helpers
│   ├── mcp/adw-mcp.mjs           # Thin stdio MCP server (`outputSchema`, `structuredContent`, `notifications/progress`)
│   ├── adw.mjs                   # Universal CLI entry point
│   ├── ticket.mjs                # Zero-dependency workflow CLI (Node 22+)
│   ├── tests/                    # Hermetic node:test suites and shared fixtures
│   ├── ticket.test.mjs           # Compatibility entry point for older test commands
│   ├── workflow-manifest.json    # Files and templates distributed to repositories
│   ├── sync.mjs                  # Local, remote, and Universal Mode sync
│   ├── install-global.mjs        # Global `adw` and MCP installation
│   ├── sync-repos.ps1            # PowerShell multi-repository wrapper
│   ├── install.ps1               # Windows bootstrapper
│   └── install.sh                # macOS / Linux / WSL bootstrapper
├── AGENTS.md                     # Shared agent instructions and hard stops
├── CLAUDE.md                     # Imports AGENTS.md for Claude Code
└── ticket.config.example.json    # Local and Notion tracker configuration example
```

---
## CLI Reference (`scripts/ticket.mjs`)

```sh
adw codex-audit [--apply --profile <lean|restore>] [--dedupe-skills] [--json]
adw audit [--apply --profile <lean|restore>] [--dedupe-skills] [--json]
adw loop [N|quota [codex]]
adw improve
```

`audit` is a short alias for `codex-audit`. `loop` previews the active roadmap queue by default; `loop <N>` runs up to N roadmap items, and `loop quota codex` runs until Codex quota is exhausted. `improve` prints a takeover and roadmap/ready orientation, then points to the `recursive-improve` skill and its `slice`, `phase`, `milestone`, or `initiative` scopes.

`codex-audit` reports the configured model and reasoning effort, plugin and MCP server counts, enabled plugin and MCP server names, global skills, and the size of Codex's `AGENTS.md`. It reads `CODEX_HOME` or defaults to `<home>/.codex`. The skill count includes both Codex's `skills/` and `<home>/.agents/skills/`. The audit flags more than eight enabled plugins or 30 global skills.

It also reports `duplicateSkills` found in both skill directories. `--dedupe-skills` removes those same-named directories from Codex's `skills/` only, leaves `.system` alone, and reports `removedDuplicateSkills`.

The default audit is read-only. `--apply --profile lean` creates `config.toml.bak` on first use and disables plugins outside the GitHub, Notion, Vercel, and Codex App Tools allowlist. It preserves MCP server settings. `--apply --profile restore` restores the saved configuration and keeps the backup available. `--json` prints a machine-readable report, including the resulting settings when a profile is applied.

The audit supports TOML section headers and dotted keys. It warns when it encounters inline plugin or MCP maps, and lean stops before editing inline plugin maps.

```sh
adw init [--prefix <PREFIX>] [--tools <csv|all|none>] [--non-interactive]
```

`init` derives an uppercase ticket prefix from the repository folder on first setup. `--prefix` sets or updates the prefix. Reruns preserve the existing roadmap and Git hooks. `--tools` accepts a comma-separated list of tool slugs or names, `all`, or `none` and records the selection as `adjacentTools` in `scripts/ticket.config.json`. The interactive prompt shows detected tools. With `--non-interactive` or piped input, omitting `--tools` prints a picker with commands to run later.

Requires **Node.js 22+**. When `<plan>` is omitted on a feature branch, `ticket.mjs` automatically resolves the active plan for the current branch.

`blueprint` and `adr` use the repository's `docs/architecture/_BLUEPRINT.template.md` and `docs/decisions/_ADR.template.md` when present. The workflow bundle copies both templates. The blueprint includes a Mermaid diagram, PR slice table, invariants, and a place to quote approval. The ADR includes context, an options table, the decision, and consequences.

`new --type Bug` adds **Reproduction (Red Command)**, **Root Cause**, and **Regression Test** sections to the plan.

```powershell
# 1. Plan Scaffolding, Splitting & Ignition
# Optional for new projects / multi-PR initiatives: scaffold, list, or inspect child-plan rollup status of architecture blueprints in docs/architecture/
node scripts/ticket.mjs blueprint "Auth Architecture" [--version 1.2.0] [--force]
node scripts/ticket.mjs blueprint [list]
node scripts/ticket.mjs blueprint status [<blueprint-path>] [--json]

# Automatically creates docs/plans/<PREFIX>-Plan-<Topic>-<YYYY-MM>.plan.md (supports --type Feature|Bug|Refactor|Spike [--timebox 2h])
node scripts/ticket.mjs new "Smart Shortcut Suggestions" --type Feature [--appetite S|M|L] [--timebox 2h] [--version 1.2.0] [--impact none|patch|minor|major] [--blueprint docs/architecture/ADW-Blueprint-Auth-Architecture.md] [--depends-on "<plan-or-key>"] [--context "<findings>"] [--branch]

# List unblocked ready plans (dependencies satisfied) or atomically claim/release a plan for a worker
node scripts/ticket.mjs ready [--blueprint <path>] [--claim --agent <client>] [--release [<plan>]] [--json]

# Generate a zero-dependency repository symbol outline (exported functions, classes, and CLI commands with file:L<line> coordinates)
node scripts/ticket.mjs map [<path-or-filter>] [--max <N>] [--json]

# Fast one-command ignition: scaffold, set criteria, checkout branch, ticket, and start Doing
node scripts/ticket.mjs new "Fast Feature" --summary "..." --appetite M --version 1.2.0 --impact minor --criteria "c1|c2" --steps "s1|s2" --branch --create --start --agent Gemini

# Split an oversized plan into Part 1 and Part 2 without deleting checkboxes (defers moved items)
node scripts/ticket.mjs split docs/plans/ADW-Plan-Big-Feature.plan.md --after 3 [--title "Part 2 Title"]

# 2. Ticket Lifecycle
# Create ticket (Notion Task or local:// key)
node scripts/ticket.mjs create docs/plans/ADW-Plan-Example-2026-11.plan.md --agent Gemini

# Start work on a feature branch (records branch + worktree; optionally creates ticket if missing)
node scripts/ticket.mjs start [--create]

# 3. Agent Session Ignition, Worktree Switching & Handoff
# Prints a compact ~20-line context primer with numbered [1], [2] checkboxes (--verify runs fast/test baseline health check first)
node scripts/ticket.mjs prime [--verify]

# Instant context switching into an isolated worktree with .env setup (or return to main)
node scripts/ticket.mjs switch [<plan|branch>] [--path]
# Shell navigation alias helper:
cd $(node scripts/ticket.mjs switch <branch> --path)

# Tick checkboxes by index, comma-separated batch (1,2,3), --all-steps, or substring without editing markdown files
node scripts/ticket.mjs tick 1 --verified "tests pass"
node scripts/ticket.mjs tick 1,2,3 --verified "batch checks pass"
node scripts/ticket.mjs tick --all-steps
node scripts/ticket.mjs tick 1 --verify-cmd "npm test" [--evidence-type test|cmd|manual|inspect]
node scripts/ticket.mjs tick 1 --red "node --test scripts/failing.test.mjs"
node scripts/ticket.mjs defer 2 --reason "covered in follow-up"

# Record structured handoff between AI models (Gemini -> Claude -> Codex)
node scripts/ticket.mjs handoff --agent Gemini --done "Built parser" --next "Write tests" --open "none"

# Print a 0-token takeover brief with the branch, origin/main divergence, worktrees,
# dirty file count, open PRs (when gh is available), active plans and blueprints, and the next step
node scripts/ticket.mjs takeover

# Resume session with dirty tree check, optional baseline health check, and next pending action
node scripts/ticket.mjs resume [--verify]

# View active plans and branch status across all known repositories
node scripts/ticket.mjs overview

# 4. Review, Tiered Verification & Hygiene
# Run configured verification tiers (e.g. fast, test, full) or all tiers (--quiet prints 1-line summary on pass)
node scripts/ticket.mjs verify [--tier <name>|--all] [--quiet]

# Inspect working tree for disallowed artifacts (.tmp, test-results, coverage, *.log), oversized files, and dangling worktrees
node scripts/ticket.mjs hygiene [--sarif]

# Generate a 0-token review packet (includes Test Integrity check; --compact caps diff lines to 40/150); optionally embed test results
node scripts/ticket.mjs pack [--test] [--tier <name>] [--compact]

# Generate a structured review prompt for sub-agents or secondary models
node scripts/ticket.mjs review --prompt

# Record a single-pass or dual-pass independent review verdict (pass | warn | block)
# requireReview defaults to true and allowSelfReview defaults to false; pass --reviewer-id <id> for same-provider sub-agents; --model <id> records reviewModel; test drops require --allow-test-drop "<reason>"
node scripts/ticket.mjs review [--base <protected-branch>] --agent Codex [--model <model-id>] --verdict pass --summary "Criteria verified, clean hygiene"
node scripts/ticket.mjs review --agent Gemini --reviewer-id subagent-61f13605 --model gemini-4-neon-low --standards pass --spec pass --summary "Independent sub-agent dual-pass pass"

# 5. Finish & Gatekeeper
# Inspect, lint, or sync roadmap state
node scripts/ticket.mjs roadmap [status|lint [--strict] [--fleet] [--json]|sync [<plan>] [--in-progress|--done]]
# Preview the dependency-ordered queue (default / --dry-run); --run executes its next ready plan in a worktree
node scripts/ticket.mjs roadmap loop [--dry-run|--run] [--max <N>] [--until <phase-done|milestone-done|quota|codex-quota>] [--json]
# `--run` executes start → run → independent review → check → Ratchet Gate → pr → merge for ready plans, up to `--max` (unbounded when omitted). Requires `agentic.runnerCmd` in `scripts/ticket.config.json` (or `--cmd`); when unset, run in-session with Antigravity/Claude/Codex orchestrator or `recursive-improve`. The gate rejects a lower passing-test count or bundle-sync failure before PR/merge. It recomputes the queue after each merge and resumes from `.git/adw-loop-ledger.jsonl`, skipping plans already recorded as merged; rejected regressions are recorded as `ratchet-rejected`. `--dry-run` always stays read-only.
# `pr` links or discovers the PR; `roadmap loop` invokes `ticket.mjs pr` and `ticket.mjs merge` in sequence (`scripts/lib/roadmap-loop.mjs`).
# `start` and `merge` sync roadmap state automatically. `--no-roadmap` skips the check for one closeout;
# set `"roadmap": { "enforce": false }` in scripts/ticket.config.json to disable check/CI enforcement,
# or `"roadmap": { "lint": "strict" }` to fail check/CI on canonical v2 schema errors (missing headings, active plan links, or versioning drift).

# Verify all checkboxes are closed, roadmap state is synced, invariants pass, and working tree hygiene is clean
node scripts/ticket.mjs check [--strict] [--no-roadmap] [--attest [--format adw|in-toto]] [--verify-attestation <file>]
# CI checks the roadmap and plan from --head (the checked-out commit is irrelevant); --no-roadmap is available there too.
node scripts/ticket.mjs ci-check --base <sha> --head <sha> [--no-roadmap]

# Lint a plan for placeholders, unresolved open questions, vague criteria, and uncovered AC# IDs (0 tokens)
node scripts/ticket.mjs lint [<plan>] [--strict] [--json]

# Automated PR creation and ticket shipping, with optional verification and retrospective
node scripts/ticket.mjs pr [--base <protected-branch>] [--verify] [--auto] [--draft] [--retro "<takeaway>"]

# Or link an already-opened PR manually:
node scripts/ticket.mjs ship --pr https://github.com/owner/repo/pull/1 [--retro "<takeaway>"]

# Merge PR via GitHub CLI and close the Notion Task locally (0 Actions minutes):
node scripts/ticket.mjs merge [<plan>] [--squash|--merge|--rebase] [--keep-branch] [--archive]
node scripts/ticket.mjs done [<plan>] [--pr <url>]

# Run configured verification tier (or pre-push check when prePushVerify is enabled):
node scripts/ticket.mjs verify [--tier fast|test|full] [--all] [--pre-push]
# The installed hook supplies --pushed-head <sha> to bind --pre-push to the outgoing commit.

# 6. Technical Memory, Metrics, Worktrees & Safety
# Scaffold in-repo Architecture Decision Record in docs/decisions/
node scripts/ticket.mjs adr "Use Native Child Process Over External Packages"

# Capture a reusable retrospective takeaway in docs/lessons.md (deduplicated; also auto-captured on Bug/Debug close-out and review block->pass; surfaced in recall & reviewer briefs)
node scripts/ticket.mjs lesson "<takeaway>" [--tags <a,b>] [--plan <path>]

# Instant keyword search across in-repo ADRs, architecture blueprints, dev-workflow docs, plan Notes, Progress logs, and docs/lessons.md
node scripts/ticket.mjs recall "Notion" [--lessons] [--fleet] [--verify-jit] [--json]
node scripts/ticket.mjs loop [--fleet] [--max <n>] [--run]
node scripts/ticket.mjs stats [--ui] [--once] [--port <n>] [--ledger] [--otel] [--ledger-path <path>] [--plan <planId>] [--json]
node scripts/ticket.mjs route --task <name> [--privacy local|non_sensitive] [--local-unavailable] [--context-query <text>] [--router-prompt <text>] [--max-tokens <n>] [--json]   # emits adw-context/v1; fails closed (exit 1) when privacy=local and local is unavailable
node scripts/ticket.mjs review [<plan>] --codex
node scripts/ticket.mjs eval [--lint] [--tasks] [--pilot <file> [--report <out>]] [--policy <file>] [--replay <file>] [--skill <name>] [--strict] [--json]   # validates frontmatter, links, CLI refs, thin 1-line wrappers (except `adw-help`), hardcoded Codex model IDs, `.agents/skills` ↔ `.claude/skills` mirror parity, matched pilot benchmarks (with optional Markdown report), adaptive policy candidates, and offline trajectory replays
node scripts/ticket.mjs refresh [--pull] [--json]   # `refresh` tool repos & chat context
node scripts/fleet-snapshot.mjs [--root <dir>] [--known-only] [--pretty] [--out <file>] [--strict-wip <max>]   # zero-token Portfolio Compass fleet snapshot (`/adw-compass`)
node scripts/ticket.mjs help [--json]
# --verify-jit checks backticked repo file paths and annotates each match; --json returns each match's jit status and missingRefs

# Local workflow metrics (cycle time, review block/self-review rates, deferrals, retries, hunk/most-recent 14-day escaped defects)
node scripts/ticket.mjs stats [--fleet] [--days <N>] [--all-overlaps] [--compact] [--codex] [--json]

`stats --codex` adds hook-block counts from `.git/adw-telemetry.jsonl` and aggregates sessions, turns, and input/output/total tokens from `.codex/sessions` (or `CODEX_HOME/sessions`) for the last 30 days. Missing session data reports zero totals.

# Safely archive completed or merged plans to docs/plans/archive/<YYYY-MM>/
node scripts/ticket.mjs archive [--all|--merged] [--fleet] [--dry-run]

# Isolated worktree lifecycle management with Windows extended-path cleanup
node scripts/ticket.mjs wt list [--fleet]
node scripts/ticket.mjs wt new [<plan>] [--name <dir>]
node scripts/ticket.mjs wt prune [--fleet] [--all] [--dry-run]

# Workspace and fleet diagnostic audit (drift, hooks, tracker tokens, worktrees, dirty state)
node scripts/ticket.mjs doctor [--fleet] [--compact] [--sarif]

# Unified Fleet Dashboard across all repositories (branches, dirty status, active plans, review verdicts)
node scripts/ticket.mjs fleet
node scripts/ticket.mjs fleet --pr
node scripts/ticket.mjs fleet --worktrees

# Run verification tiers across all repositories in the fleet with pass/fail summary
node scripts/ticket.mjs fleet verify [--tier <name>|--all]

# Execute command across all local repositories in parallel
node scripts/ticket.mjs exec "git status --short"

# Install, check, or remove the pre-push hook or opt-in AI client runtime hooks (.claude/settings.json -> scripts/hooks/adw-hook.mjs)
node scripts/ticket.mjs hook install
node scripts/ticket.mjs hook [install|uninstall|status] [--agent-hooks] [--fleet] [--preserve-existing]

# 7. Optional Agentic Engine (Levels A, B, C)
# Level A: Get the next unticked step, verify command, and retry budget
node scripts/ticket.mjs step
node scripts/ticket.mjs step --json

# Level A: Stage the intended changes, then verify and commit them with the plan
node scripts/ticket.mjs checkpoint <#> --commit [--message "<msg>"] [--tier <name>]

# Outer-Loop Autonomous Supervisor (drive an external CLI runner step-by-step up to maxRetries; exports ADW_PROMPT_FILE/ADW_MODEL; configure `agentic.runnerCmd` in scripts/ticket.config.json or pass --cmd; see level-a.md for examples, or use `recursive-improve` interactively when unset)
node scripts/ticket.mjs run [<plan>] --cmd "<runner>" [--review-cmd "<runner>"] [--commit] [--tier <name>] [--max-retries <N>] [--max-steps <N>] [--no-review] [--dry-run]

# Level B: Generate role-isolated sub-agent briefs (Planner, Builder, Adversarial Reviewer, Block-Fixer)
node scripts/ticket.mjs step --role planner
node scripts/ticket.mjs step --role builder
node scripts/ticket.mjs step --role reviewer
node scripts/ticket.mjs step --role fixer

# Level C: Parallel Worktree Wave Swarm (provision, monitor, check, and prune isolated worktrees)
node scripts/ticket.mjs wave --spawn [--dry-run]
node scripts/ticket.mjs wave docs/plans/Plan-A.plan.md docs/plans/Plan-B.plan.md --spawn
node scripts/ticket.mjs wave --status
node scripts/ticket.mjs wave --check [--test] [--strict]
node scripts/ticket.mjs wave --verify-integration [--tier <tier>] [--all] [--json]
node scripts/ticket.mjs wave --prune [--dry-run] [--all]

# 8. Versioning & Release Train Management (Opt-In)
# Inspect release train status across active + archived plans (shipped, ready, in-progress, planned) and docs/ROADMAP.md
node scripts/ticket.mjs release [status] [<version>] [--json] [--all]

# Generate Keep-a-Changelog Markdown section from closed-out plans targeting <version> (--all includes open plans; --write updates CHANGELOG.md)
node scripts/ticket.mjs release notes [<version>] [--write] [--all]

# Scaffold a release closeout plan for <version>
node scripts/ticket.mjs release closeout <version> [--branch]

# Initialize a canonical single-file docs/ROADMAP.md
node scripts/ticket.mjs release init [--force]

# Run the hermetic test suite
node --test scripts/tests/*.test.mjs
```

Wave uses Git's registered worktrees. A worker owns its plan after creation, and rerunning spawn preserves its progress. Dry runs leave the repository and worktrees untouched. Prune considers clean, unlocked, inactive worktrees under the primary checkout's `.worktrees` directory.

### Runtime Hooks, Boot Verification & Versioning Config (`scripts/ticket.config.json`)
- `bootVerifyTier`: Verification tier executed by `prime --verify` and `resume --verify` (defaults to `fast`, falling back to `test` or `full`).
- `agentic.models`: Optional role-to-model routing map (`planner`, `builder`, `fixer`, `reviewer`; defaults to `gemini-4-neon-medium`, `gemini-4-hydrogen-medium`, `gemini-4-hydrogen-medium`, `gemini-4-neon-low`). Surfaced by `step`, `prime`, `review --prompt`, and `run` (`ADW_MODEL` env var). In Antigravity, delegate each role to a `swarm` worker pinned to its configured `model`; other clients (Claude Code, Codex, Cursor) can customize or omit `agentic.models`.
- `agentic.modelProfiles`: Optional maps by client name. Codex roles resolve from the bundled policy (`gpt-6.3-astra` medium for planner/reviewer; `gpt-6-luna` medium for builder/fixer). A missing downstream Codex profile inherits that policy; a partial or conflicting profile blocks routing with a field-level diagnostic. Local support offload remains explicitly `privacy: local`. Other client profiles retain their existing per-role model and reasoning configuration.
- `hooks.postToolVerify`: Set `true` in `ticket.config.json` to run bounded `fast`/`test` verification after edit tools in `scripts/hooks/adw-hook.mjs post-tool`.
- `hooks.postToolStrict`: Set `true` to exit `2` (blocking) when `post-tool` verification fails instead of warning cleanly.
- `versioning`: Opt-in release train management (`enabled`, `currentVersion`, `activeTrain`, `roadmapPath` default `docs/ROADMAP.md`, `changelogPath` default `CHANGELOG.md`, `tagPrefix` default `v`, `requireVersionOnPlans`). When `version` is set on a plan, `create` stamps `Target Version` on the Notion Task.

### Model routing by client

Use `node scripts/ticket.mjs route --client codex --role <planner|builder|fixer|reviewer>` to resolve a route as JSON before a plan exists. The JSON includes `cliModelFlag` with the `-m <model>` flag for `codex exec`. Add `--text` to print the flag on its own. Use `--client codex` with `step`, `prime`, `review --prompt`, and `run` to use the same profile's model IDs. Omit `--client` for the default model map. Antigravity uses that map unless it has its own profile.

The Codex profile uses Sol Medium for planning, independent review, and broad changes, and Luna for narrow changes. Sol Extra High is the escalation for hard tasks or a blocker that Sol Medium cannot resolve. Astra requires explicit approval. Codex delegates these roles with its native agents and records the actual model and verification in the plan. Supported mechanical work goes through the script-first helpers in `scripts/lib/codex-support-routing.mjs`: `prepareCodexSupportRequest({ config, category, input })` resolves the existing allowlist, runs a deterministic transform when sufficient, or prepares the exact `offload_llm` argument object. For `mode: "mcp_request"`, pass `result.request` verbatim to the host's `offload_llm` MCP tool. It already contains `task`, `prompt`, `privacy: "local"`, and `labels` for `classify`; do not add `allow_free_cloud`, `semantic_cache`, or other remote options. The helper does not call MCP. Check provider output with `validateCodexSupportResult`; log trimming validation also needs the original `sourceText` and accepts only exact ordered surviving lines. Rejected output includes a reason and `continue_in_codex` fallback. `createCodexSupportReceipt` emits separate metadata-only attempt and acceptance receipts. `evaluateVerifiedFreeFixture` checks approval, local privacy, non-sensitive input, provider availability, fresh zero-price proof, and an enforced unexhausted zero-charge cap; it is fixture-only and always returns `remoteRequestAllowed: false`. A focused check is `node --test scripts/codex-support-routing.test.mjs`. Preserve the existing plan, ticket, and independent-review gates when using support helpers. An external `run --cmd` runner receives the primary role model via `ADW_MODEL` and owns its model invocation.

- `scripts/lib/codex-driver.mjs` provides zero-dependency Codex CLI argv construction, compact receipts bounded to 2,048 UTF-8 bytes, and opt-in single-plan build, test, review, repair, CI, PR, and authorized merge orchestration.

For native Codex dispatch, put the complete handoff message in a valid UTF-8 regular file and run `node scripts/ticket.mjs route --client codex --role <role> --file <path> --task-name <unique_id>`. Supply a caller-chosen unique task name using only lowercase letters, digits, and underscores. The JSON includes `nativeSpawnArgs` (`task_name`, `message`, `fork_turns: "none"`, resolved `model`, and `reasoning_effort`) for the host to pass to `spawn_agent`; the command only prepares arguments and never launches a worker. It rejects messages over 4,000 UTF-8 bytes unless `--reason "..."` records why the larger packet is needed. Files above 65,536 bytes are rejected before reading. Use `--escalate --reason "..."` to select the configured escalation model and effort.

The adjacent `receipt` object records requested role/model/reasoning, escalation status, exception reason, and handoff byte count. Its observed worker ID, model, reasoning, and first-input token count/source start as `unverified`; replace those values only from compact host telemetry after dispatch. Record the compact receipt with the plan progress evidence, including a distinct worker ID for an independent reviewer and its observed model/reasoning. Keep the handoff text and full transcript out of receipts; if host telemetry is unavailable, leave observations marked unverified.

### Updating pinned models

1. **Discover candidates when due.** With a configured Codex model profile and `--client codex`, `prime` and `resume` show a due hint if at least seven days have passed since the last successful check, or if local state is unavailable. Codex checks for new usable models, changed rates, and retirements alongside the current task. It reports actionable changes and runs `node scripts/ticket.mjs model-check --complete` after all sources were checked successfully. The OS temporary directory holds the timestamp, shared by worktrees in the same clone. A failed lookup leaves the check due for the next startup. [Codex changelog](https://learn.chatgpt.com/docs/changelog) · [Codex pricing](https://learn.chatgpt.com/docs/pricing#token-rates) · [OpenAI API deprecations](https://developers.openai.com/api/docs/deprecations)
2. **Evaluate by role.** Set a quality bar and spend budget before running the candidate and incumbent on the same representative tasks, with the same context, checks, and speed. Score plans against requirements, implementations against acceptance tests, and reviews against known findings and false positives. Record evidence, latency, and cost per accepted result including retries. Use measured usage where available and label estimates with their billing basis. API prices and included Codex allowance are distinct measures.
3. **Promote through a PR.** Choose a candidate if it meets the quality bar at lower cost or improves quality within the role's budget. Keep the current route when evidence is inconclusive. Update the affected role or escalation in the runtime config, example config, and starter manifest, preserving downstream overrides. Include the old and new routes, evaluation results, and a live client smoke test. Run `node --test scripts/tests/*.test.mjs` and obtain independent review before merging.
4. **Roll back on regression.** Restore the previous route from the promotion PR if verification quality drops, usage exceeds the role's budget, or the client stops supporting the route. If a retirement prevents rollback, qualify a supported route using the same checks.

---

## ADW MCP server (`adw-mcp`)

`adw-mcp` runs the workflow over stdio with Node.js 22+ and zero npm dependencies. `node scripts/install-global.mjs` links it alongside `adw`. The client examples below launch the script directly.

- Tools: `adw_status`, `adw_plan`, `adw_tick`, `adw_review`, `adw_ship`, and `adw_roadmap`.
- Prompts: `prompts/list` and `prompts/get` expose all 13 registered slash commands.
- Live Markdown resources: `adw://rules/workflow`, `adw://rules/response-style`, `adw://templates/plan`, `adw://templates/roadmap`, `adw://state/roadmap`, and `adw://state/active-plan`.

Replace `/absolute/path/AI-Dev-Workflow` with the path to your workflow checkout. Pass the target repo’s absolute path as the tool’s `cwd` when it differs from the server’s working directory. Use `args` for additional CLI arguments, such as `["--compact"]` for `adw_status` with `action: "doctor"`.

For Codex, add this entry to `~/.codex/config.toml`. [Codex MCP configuration](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

```toml
[mcp_servers.adw]
command = "node"
args = ["/absolute/path/AI-Dev-Workflow/scripts/mcp/adw-mcp.mjs"]
```

For Claude Code, use the project’s `.mcp.json`. For Antigravity, use `~/.gemini/config/mcp_config.json`. [Claude Code MCP configuration](https://code.claude.com/docs/en/mcp), [Antigravity MCP configuration](https://antigravity.google/docs/mcp)

```json
{
  "mcpServers": {
    "adw": {
      "command": "node",
      "args": ["/absolute/path/AI-Dev-Workflow/scripts/mcp/adw-mcp.mjs"]
    }
  }
}
```

## Cross-Machine Syncing & Downstream Repositories

### Remote Sync (Any Machine, Zero Local Sibling Dependencies)
In any target repository clone anywhere in the world, sync directly from GitHub:

```powershell
# Check for drift against upstream
node scripts/sync.mjs --remote --check

# Pull latest CLI, skills, plan template, and workflows
node scripts/sync.mjs --remote
```

### Local Multi-Repo Batch Sync
When developing locally with sibling repositories in the same parent folder, list them under `knownRepos` in a gitignored `scripts/ticket.config.local.json` (checked before `scripts/ticket.config.json`):

```powershell
# Check drift across all configured repositories
.\scripts\sync-repos.ps1 -AllKnown -Check

# Sync latest workflow files across all repositories
.\scripts\sync-repos.ps1 -AllKnown
node scripts/sync.mjs --all-known [--ensure-invariants] [--ensure-ignore]

# Run a full sync in the current repository, including instruction bridges
node scripts/sync.mjs --ensure-bridges

# Or switch to Universal (`adw`) Mode (install once globally, remove per-repo vendored copies)
node scripts/install-global.mjs [--check|--uninstall] [--skip-npm]
# ADW_SKIP_NPM=1 also skips global npm link/unlink checks (useful in isolated tests).
# Links core skills plus all `/adw-*` slash wrappers and skips unmanaged directories instead of deleting them.
node scripts/sync.mjs --all-known --universal [--pin <tag|sha>]

# Bootstrap a brand-new repository with starter config
.\scripts\sync-repos.ps1 C:\path\to\my-repo -InitPrefix MYP
```

Both installers and `sync.mjs` use the same versioned manifest. Remote sync resolves its ref to one Git commit before loading files. Use `--branch <commit-sha>` for an exact release. Existing `scripts/ticket.config.json` files are preserved. To upgrade an older copy without the manifest, run the current installer from GitHub in the target repo.

`adw init` uses `sync.mjs --universal --bootstrap` to preserve existing files at vendored workflow paths and `hook install --preserve-existing` to install missing hooks in the target repository or its Git metadata directory.

Full sync generates `.cursor/rules/adw-workflow.mdc` with `alwaysApply: true` and adds a pointer to `.github/copilot-instructions.md`, preserving existing Copilot instructions. Both point to `AGENTS.md`. With no target, `--ensure-bridges` selects the current repository for a full sync and requires its workflow config.

`--check` exits with **0** when current, **1** for managed-file drift or absence, and **2** for an incomplete check such as missing config or a failed download. `--check --bundle-only` checks the manifest-managed files and skips generated agent documentation. Add `--ensure-bridges` to include the bridge files in that check. Doctor uses bundle-only mode against the local bundle.

See [`docs/dev-workflow/setup-other-repos.md`](docs/dev-workflow/setup-other-repos.md) for full details on Local vs. Notion configuration.
