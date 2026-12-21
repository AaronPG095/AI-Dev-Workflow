---
name: adw-audit
description: Run Codex config/token audit (`adw audit`)
---

# /adw-audit

Run Codex config/token audit (`adw audit`)

Run `node scripts/ticket.mjs audit $ARGUMENTS` (read-only by default). Arguments: `$ARGUMENTS`.

- **Key flags:** `--apply --profile <lean|restore>`, `--dedupe-skills`, `--json`.
- **Approval boundary:** Never run `--apply` or `--dedupe-skills` without explicit user OK before mutating `~/.codex/config.toml` or global skills.
- **Output:** Summarize findings, drift, and the recommended profile concisely.
