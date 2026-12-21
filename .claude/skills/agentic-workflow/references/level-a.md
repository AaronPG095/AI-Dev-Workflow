# Level A: Autonomous Self-Healing Step Loop

1. **Obtain Next Step Brief:**
   ```bash
   node scripts/ticket.mjs step [--json]
   node scripts/ticket.mjs step --role planner|builder
   ```
2. **Implement Step:** Make minimal changes scoped strictly to the target step.
3. **Verify & Self-Heal (Max 3 Retries):**
   - Run the brief's verify tier; if tests fail, inspect errors and fix.
   - **Circuit Breaker:** After 3 consecutive failures, stop, record `node scripts/ticket.mjs handoff --agent <you> --done "..." --next "<failing step>" --open "<error>"`, and alert the user.
4. **Checkpoint & Commit:**
   ```bash
   node scripts/ticket.mjs checkpoint <#> --commit
   ```
5. **Outer-Loop Supervisor (`run`):**
   ```bash
   node scripts/ticket.mjs run [<plan>] --cmd "<runner>" [--review-cmd "<runner>"] [--commit] [--tier <name>] [--max-retries <N>] [--max-steps <N>] [--no-review] [--dry-run]
   ```
   Exports `ADW_PROMPT_FILE`, `ADW_PLAN`, `ADW_STEP`, `ADW_ROLE`, and `ADW_MODEL`.

   **Runner Examples (`--cmd` / `agentic.runnerCmd`):**
   - POSIX (`sh`/`bash`/`zsh`):
     ```json
     {
       "agentic": {
         "runnerCmd": "codex exec --model \"$ADW_MODEL\" - < \"$ADW_PROMPT_FILE\""
       }
     }
     ```
     Or per run:
     ```bash
     node scripts/ticket.mjs run --cmd 'codex exec --model "$ADW_MODEL" - < "$ADW_PROMPT_FILE"' --commit
     ```
   - Windows (`cmd.exe` / PowerShell): `runExternalPrompt` uses `spawnSync(cmd, { shell: true, input: brief })`, so stdin already receives the brief and `cmd.exe` expands `%ADW_MODEL%` (not `$ADW_MODEL`):
     ```json
     {
       "agentic": {
         "runnerCmd": "codex exec --model \"%ADW_MODEL%\" -"
       }
     }
     ```
   When `agentic.runnerCmd` is not configured, run the plan in-session with your host orchestrator (Antigravity, Claude Code, or Codex) using `dev-workflow` or `recursive-improve` instead of invoking headless `adw loop --run`.
