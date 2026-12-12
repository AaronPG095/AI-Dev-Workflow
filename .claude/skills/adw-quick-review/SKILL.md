---
name: adw-quick-review
description: Run single-pass review (`quick-review`)
---

# /adw-quick-review

Run single-pass review (`quick-review`)

Run `node scripts/ticket.mjs pack $ARGUMENTS` and perform a single-pass review, then stamp with `node scripts/ticket.mjs review <plan> --agent <client> --reviewer-id <id> --verdict <pass|warn|block> --summary "<findings>"`.
