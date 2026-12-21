---
name: adw-takeover
description: Get cold-start takeover brief (`adw takeover`)
---

# /adw-takeover

Get cold-start takeover brief (`adw takeover`)

Run `node scripts/ticket.mjs takeover $ARGUMENTS` and follow the `takeover` skill. Arguments: `$ARGUMENTS`.

- Inspect branch/divergence, dirty files, linked worktrees, and competing active plans.
- Read the active plan and its latest Progress log entry before editing; use `resume <plan>` to continue in-progress work or `prime [--verify]` for a cold start.
