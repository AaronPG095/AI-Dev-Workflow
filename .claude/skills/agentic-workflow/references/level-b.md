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

For repositories with `agentic.modelProfiles.codex`, use `node scripts/ticket.mjs route --client codex --role <role>` (or `adw route` in universal installs). It works before a plan exists. For native dispatch, save the complete intended message to a valid UTF-8 regular file and use `--file <path> --task-name <unique_id> --guided`. `--guided` is the normal worker packet: it appends instructions for one terminal response, batching independent evidence, and stating blockers with evidence, while preserving the original handoff as an exact prefix. It asks workers to use `send_message` only when blocked on a parent decision, not for status or completion reports. Omitting it keeps the exact legacy message contract. Choose a unique native task name using only lowercase letters, digits, and underscores. The JSON `nativeSpawnArgs` can be passed to Codex `spawn_agent`; it contains the message, task name, resolved `model` and `reasoning_effort`, and `fork_turns: "none"`. This command is a pure preflight and does not launch a worker. Dispatched messages above 4,000 UTF-8 bytes need `--reason "..."`; files above 65,536 bytes are rejected before reading. Escalation uses `--escalate --reason "..."` and the configured escalation model. Without `--file`, legacy route JSON is unchanged.

Keep planning and independent review read-only. Give the reviewer the review packet in its own fresh context. From compact host telemetry, record a small receipt with requested and observed model/reasoning, distinct worker ID, handoff UTF-8 byte count, and first-input token count/source. Include exception reasons; leave missing observations `unverified`. Put the receipt in plan progress evidence and never copy the private handoff message or full transcript into it. Record the reviewer's actual model with `review --model <id>`.

For a tightly scoped builder or fixer task with a clear verification command, use the primary route. For broad implementation or ambiguous debugging, select `complexExecution` directly. If a scoped attempt cannot pass verification, hand the failing check and current state to `complexExecution`.

When the resolved route includes `escalation`, use it directly for work that clearly requires deeper reasoning, or give it one focused attempt when routine reasoning leaves a concrete blocker. Pass the blocker, evidence, and expected verification to the subagent. Keep escalated planning and review read-only, and use fresh contexts for independent review. If difficult work still needs deeper reasoning after the escalation, or the profile lacks that route, report what remains and ask before using `optIn`. Record the model, reasoning level, escalation trigger, and verification result in the plan progress log. Run native Codex agents at standard speed so they use the signed-in Codex allowance when available.

For Codex support tasks, start with the deterministic helpers in `scripts/lib/codex-support-routing.mjs`. `prepareCodexSupportRequest` reads the existing `agentic.modelProfiles.codex.offload.tasks` allowlist, runs a deterministic transform when its inputs suffice, or prepares the exact `offload_llm` argument object. When `mode` is `mcp_request`, pass `result.request` verbatim to the host's `llm-router` MCP `offload_llm` tool; it already contains `task`, `prompt`, and `privacy: "local"`, plus `labels` for `classify`. Do not add or enable remote options such as `allow_free_cloud` or `semantic_cache`. The helper never invokes MCP transport. Validate returned output with `validateCodexSupportResult`; for `log_trim`, provide the original `sourceText` so validation can check exact ordered surviving lines. On rejection or router failure, record the reason and continue in the existing Codex session. Use `createCodexSupportReceipt` for separate attempt and acceptance events; receipts contain metadata only. `evaluateVerifiedFreeFixture` is fixture-only: even an eligible result never enables or sends a remote request. The parent owns workflow gates and verifies all model-produced work.

For one-call diagnosis, run `node scripts/codex-diagnosis.mjs --gatekeeper-cli <path> --gatekeeper-db <writable-db> --router-launcher <path> --cwd <repo> -- <check argv...>`. The CLI calls Gatekeeper `run` once, fetches the raw lines for that artifact, deterministically selects mismatch and stack evidence, and starts the configured local router MCP only when selection is ambiguous. It validates `log_trim` output against exact ordered source lines and always reports the Gatekeeper artifact ID and exit code. Keep the writable artifact database if the evidence must remain retrievable. The command allowlists check executables/arguments and never evaluates output as code or reruns the check. See README for the full invocation.

If router startup is blocked by host policy or otherwise unavailable, the action records `router_unavailable`, preserves the raw artifact and exit status, and continues without retrying or changing machine policy.

## Codex model check

Use `prime --client codex` or `resume --client codex` on normal startup. If it prints `Model check due`, keep working on the current task and batch the following public-source reads with other independent work when possible. Use the reported last successful check to focus on changes and compare them with the pinned Codex profile. Check announced retirements for currently pinned models regardless of announcement date.

- [Codex changelog](https://learn.chatgpt.com/docs/changelog)
- [Codex pricing](https://learn.chatgpt.com/docs/pricing#token-rates)
- [OpenAI API deprecations](https://developers.openai.com/api/docs/deprecations)

Surface only candidates available in Codex, material rate changes, or retirements that affect pinned models. Run `node scripts/ticket.mjs model-check --complete` (or `adw model-check --complete` in universal installs) once all sources were checked, including when there is nothing to report. If a source is unavailable, continue the main task and leave the check due. Any model promotion still goes through matched evaluation and a reviewed PR.
