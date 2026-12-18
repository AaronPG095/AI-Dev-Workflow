# ADW Execution Context Contract (`adw-context/v1`)

Versioned, optional execution metadata shared between **AI-Dev-Workflow (ADW)**, **ContextPlane (`Context-Gatekeeper-MCP`)**, and **Local LLM Router (`Local-LLM-Router-Proxy`)**. Each tool remains independently usable and consumes only the fields it needs.

## Schema (`adw-context/v1`)

```json
{
  "schema_version": "adw-context/v1",
  "session_id": "session-1234",
  "plan_id": "ADW-Plan-Milestone-5-3-2026-12",
  "phase": "implement",
  "revision": "abc1234",
  "privacy": "local",
  "budget": {
    "frontier_tokens": 30000,
    "context_tokens": 12000
  }
}
```

| Field | Type | Authority | Notes |
|---|---|---|---|
| `schema_version` | `"adw-context/v1"` | ADW | Required contract version. |
| `session_id` | `string` | ADW / Client | Non-empty correlation ID. |
| `plan_id` | `string \| null` | ADW | Active plan identifier, or `null` when idle. |
| `phase` | `"plan" \| "implement" \| "review" \| "ship" \| "idle"` | ADW | Current workflow phase. |
| `revision` | `string` | Git | Short HEAD SHA or `"unknown"`. |
| `privacy` | `"local" \| "non_sensitive"` | User policy | Defaults to `"local"`. |
| `budget` | `{ frontier_tokens?: number, context_tokens?: number }` | User policy | Optional token ceilings. |

## Capability Discovery and Graceful Degradation

- ADW discovers sibling repositories (`Local-LLM-Router-Proxy` / `local-llm-router`, `Context-Gatekeeper-MCP` / `context-plane`) via `discoverSiblingTools()` in `scripts/lib/execution-context.mjs`, honoring `config.toolchain.siblings` overrides.
- If ContextPlane or Local LLM Router is absent, ADW degrades gracefully to local Git and deterministic CLI checks without blocking core workflow commands.

## Fail-Closed Local Privacy

- When `privacy === "local"`, requests **must** execute locally.
- If local inference is unavailable (`localAvailable === false`), `assertLocalPrivacy()` returns `{ ok: false, reason: "local-unavailable", allowCloudFallback: false }`.
- Cloud fallback is never permitted for `privacy: "local"` tasks.
