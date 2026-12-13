# Level B: Role-Isolated Adversarial Review

Prevent confirmation bias by separating Builder and Reviewer contexts:

1. **Spawn Reviewer in Fresh Context:**
   ```bash
   node scripts/ticket.mjs step --role reviewer
   ```
2. **Run Deterministic Review Digest:**
   ```bash
   node scripts/ticket.mjs pack --test
   ```
   Check spec fidelity, test proof, verification honesty, and working-tree hygiene.
3. **Stamp Verdict:**
   ```bash
   node scripts/ticket.mjs review --agent <client> --reviewer-id <id> [--model <model-id>] --verdict <pass|warn|block> --summary "<concise findings>"
   ```
4. **Resolve Block Verdicts (Fixer Role):**
   ```bash
   node scripts/ticket.mjs step --role fixer
   ```
   Fix the blocker findings from Progress log, re-run verification, and request re-review.

## Codex dispatch

Codex role routing comes only from the bundled `scripts/ticket.config.json`: planner and reviewer use `gpt-6.3-astra` at medium reasoning; builder and fixer use `gpt-6-luna` at medium. Missing downstream profiles inherit this table; conflicting or malformed profiles stop dispatch. Use `node scripts/ticket.mjs route --client codex --role <role>` before dispatch. Pass both returned model and reasoning explicitly to CLI and native subagent dispatch. Do not select broad, escalation, or opt-in profiles. An exception requires a JSON user approval scoped to exact task, role, model, reasoning effort, and future expiry, supplied as `--codex-approval`.

Keep planning and independent review read-only. Give the reviewer the review packet in its own fresh context. Record requested and observed model/reasoning separately with role, adapter, revision, and evidence source. Mark unavailable host observations unknown and surface mismatches. `review --codex` dispatches the canonical reviewer model and effort and records its distinct session ID; `--model` cannot override policy without a valid `--codex-approval`. A host that cannot switch an existing session or attest actual execution must say so; never report requested values as observed.

For builder or fixer work, use the canonical role route and pass both model and effort. If verification fails, resolve the fixer role and pass its model and effort explicitly.

Do not silently escalate to another model. If the canonical role route is unavailable or inadequate, report the blocker and request explicit, task-scoped user approval before dispatching an exception. Use a fresh context and preserve independent reviewer identity checks.

For Codex support tasks, start with the deterministic helpers in `scripts/lib/codex-support-routing.mjs`. `prepareCodexSupportRequest` reads the existing `agentic.modelProfiles.codex.offload.tasks` allowlist, runs a deterministic transform when its inputs suffice, or prepares the exact `offload_llm` argument object. When `mode` is `mcp_request`, pass `result.request` verbatim to the host's `llm-router` MCP `offload_llm` tool; it already contains `task`, `prompt`, and `privacy: "local"`, plus `labels` for `classify`. Do not add or enable remote options such as `allow_free_cloud` or `semantic_cache`. The helper never invokes MCP transport. Validate returned output with `validateCodexSupportResult`; for `log_trim`, provide the original `sourceText` so validation can check exact ordered surviving lines. On rejection or router failure, record the reason and continue in the existing Codex session. Use `createCodexSupportReceipt` for separate attempt and acceptance events; receipts contain metadata only. `evaluateVerifiedFreeFixture` is fixture-only: even an eligible result never enables or sends a remote request. The parent owns workflow gates and verifies all model-produced work.

## Codex model check

Use `prime --client codex` or `resume --client codex` on normal startup. If it prints `Model check due`, keep working on the current task and batch the following public-source reads with other independent work when possible. Use the reported last successful check to focus on changes and compare them with the pinned Codex profile. Check announced retirements for currently pinned models regardless of announcement date.

- [Codex changelog](https://learn.chatgpt.com/docs/changelog)
- [Codex pricing](https://learn.chatgpt.com/docs/pricing#token-rates)
- [OpenAI API deprecations](https://developers.openai.com/api/docs/deprecations)

Surface only candidates available in Codex, material rate changes, or retirements that affect pinned models. Run `node scripts/ticket.mjs model-check --complete` (or `adw model-check --complete` in universal installs) once all sources were checked, including when there is nothing to report. If a source is unavailable, continue the main task and leave the check due. Any model promotion still goes through matched evaluation and a reviewed PR.
