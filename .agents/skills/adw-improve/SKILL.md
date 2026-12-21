---
name: adw-improve
description: Audit and assess next step (`adw improve`)
---

# /adw-improve

Audit and assess next step (`adw improve`)

Run `node scripts/ticket.mjs improve $ARGUMENTS` for read-only orientation (`ticket.mjs improve` ignores scope/loop tokens in `$ARGUMENTS`), then pass the user's `$ARGUMENTS` (scope `slice|phase|milestone|initiative`, or loop stop condition) directly into `recursive-improve`.

- **Orientation only:** Do not edit files until Stages 1–4 of `recursive-improve` complete and a Visual Decision Card is approved (or loop mode is explicitly requested).
