# Unified Event Ledger Diagnosis — January 2027

## Finding

`.adw/events.jsonl` reports zero events (`adw: 0`, `context-plane: 0`, `router: 0`)
because `appendEvent()` in `scripts/lib/event-ledger.mjs:10` has zero production
callers in `scripts/lib/`. The writer exists, but ADW does not emit events through it.

## Normalized event contract

Every event has `timestamp`, `source`, `type`, `session_id`, `plan_id`, and `phase`.
`source` is one of `adw`, `context-plane`, or `router`. Optional fields are `costUsd`,
`cacheHit`, `correction`, `refetch`, and `metadata`. The ledger is append-only JSONL.

## Ownership

- `AI-Dev-Workflow`: emit `adw` events.
- `ContextPlane` (`v11.3`): emit `context-plane` events.
- `Local-LLM-Router-Proxy` (`M38`): emit `router` events.
- `TokenHUD`: visualization consumer only; it does not own event emission.

## Verification and exit criterion

Verify with `node scripts/ticket.mjs stats --ledger --json`. Close this diagnosis after
one end-to-end traced completion is visible across the emitting systems. If no
actionable signal appears after one week, delete the unused ledger stubs.
