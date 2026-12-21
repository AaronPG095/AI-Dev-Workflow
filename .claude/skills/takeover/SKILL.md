---
name: takeover
description: Get a read-only session takeover brief when inheriting repository work or switching AI clients.
---

# Session takeover

Run `node scripts/ticket.mjs takeover` from the repository root (`adw takeover` in universal mode). The brief shows the branch, divergence from `origin/main`, worktrees, dirty files, open PRs, and active plans and blueprints.

## Handling Common States

1. **Dirty working tree / uncommitted edits:** Inspect `git status --short` and `git diff --stat` before switching branches or editing. Never discard or overwrite uncommitted user work.
2. **Competing or multiple active plans:** If `takeover` reports ambiguity (`multiple-branch-matches` or `competing-candidates`), inspect branch and handoff provenance and confirm the target plan before editing.
3. **Linked worktrees:** Check active worktrees (`node scripts/ticket.mjs wt list` or `wave --status`) so edits happen in the plan's assigned worktree rather than `main`.
4. **`resume` vs. `prime`:**
   - Use `node scripts/ticket.mjs resume <plan>` when continuing an in-progress plan with handoff or Progress log history.
   - Use `node scripts/ticket.mjs prime [--verify]` for a cold start or baseline health check.

Always read the active plan and its latest Progress log entry before editing, then continue with the first open step.
