---
name: fleet-rollout
description: Plan and execute an explicitly scoped rollout of the canonical AI-Dev-Workflow to downstream repositories, with per-repository safety checks and evidence.
---

# Fleet rollout

Use this skill when the user asks to synchronize or upgrade workflow files across multiple repositories. The configured upstream is the source of truth; downstream changes must be traceable to that version.

## Scope and authorization

1. Read the active plan and `docs/architecture/` blueprint when present. Establish the exact repository list from the user's request or configured `knownRepos`; do not guess at private repositories or expand scope silently.
2. `Approved + fleet` includes upstream PR merge/closeout and authorizes the read-only check `node scripts/sync.mjs --all-known --check` for configured `knownRepos`. It does not authorize writes to downstream repositories. Any fleet sync write needs separate explicit approval naming the operation and targets. Plain `Approved` applies only to the presented plan/action scope.
3. Preserve downstream local configuration and user changes. Never overwrite dirty/uncommitted work, delete records, or force-push. If a target is dirty or ambiguous, exclude it from any batch write. Continue only on independently approved clean targets, using explicit per-repository paths for subsets or dirty exclusions.

## Rollout sequence

1. **Inventory.** Run `node scripts/ticket.mjs overview` and `node scripts/ticket.mjs doctor --fleet --compact` to inspect configured repositories and drift. Confirm the canonical source, target branches, and each repository's working-tree status before writing.
2. **Prepare.** Read root `AGENTS.md`, applicable downstream instructions, and each target's workflow config. Record upstream version/commit and exact sync scope. Do not copy upstream personal settings or secrets.
3. **Sync.** After upstream closeout, run `node scripts/sync.mjs --all-known --check`; this reports drift without writing. For an approved fleet write, use `node scripts/sync.mjs --all-known --ensure-invariants` only when every configured target is in scope and clean (add `--ensure-ignore` only when approved). If the approved scope is a subset or some repositories are dirty/excluded, run `node scripts/sync.mjs <repo-path>` separately for each explicitly approved clean target. Do not use blanket cleanup or overwrite options to resolve conflicts.
4. **Review each target.** Inspect diff and status; confirm only approved workflow files changed and local customizations remain. Run that repository's documented test/verify command and `node scripts/ticket.mjs doctor --compact`. Keep per-repository commands, results, blockers, and resulting commit/PR links.
5. **Close out.** Run `node scripts/ticket.mjs doctor --fleet --compact` again and compare drift with baseline. Summarize synced, already-current, blocked, and failed repositories separately. Create or update plans/tickets only as approved workflow requires; never mark work complete before checks pass.

## Boundaries

- `node scripts/sync.mjs --all-known` writes to multiple repositories. Run it only after fleet scope and clean-status preflight are established.
- `node scripts/ticket.mjs exec "git status --short"` can help inspect configured repos; avoid arbitrary fleet `exec` commands unless read-only or explicitly approved.
- Keep one target's failure from hiding another target's status, but never proceed past a safety blocker in that target.
- Report exact repository scope, commands, verification evidence, remaining drift, and any approval needed for merges.
