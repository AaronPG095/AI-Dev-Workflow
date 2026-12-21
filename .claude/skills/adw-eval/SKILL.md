---
name: adw-eval
description: Run skill/prompt eval harness (`adw eval`)
---

# /adw-eval

Run skill/prompt eval harness (`adw eval`)

Run `node scripts/ticket.mjs eval $ARGUMENTS`. Arguments: `$ARGUMENTS`.

- **Key flags:** `--lint`, `--tasks`, `--skill <name>`, `--strict`, `--json`.
- **Output:** Report pass/warn/fail counts; for any warning or failure, cite the exact skill or task path and give a concrete fix direction.
