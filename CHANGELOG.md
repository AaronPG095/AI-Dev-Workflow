# Changelog

All notable changes to this project will be documented in this file.

## [12.3.0] - 2026-12-30

### Added
- **Era 12 Matched Pilot & Rollout Decision**: Added `docs/architecture/ADW-Era-12-Orchestration-Pilot-2026-12.md` documenting the 8-scenario Variant A/B/C pilot matrix, measured vs. pending Antigravity telemetry, promotion/kill criteria, and `HOLD FLEET ROLLOUT` decision.

## [12.2.0] - 2026-12-30

### Added
- **Single-Plan Deterministic Codex Driver**: Added zero-dependency `scripts/lib/codex-driver.mjs` (`buildCodexExecArgs`, `<= 2,048` byte `formatDriverReceipt`, and fail-closed `runSinglePlanDriver`) with fault-injection tests in `scripts/tests/codex-driver.test.mjs`, registered in `scripts/workflow-manifest.json` (`shownFiles: 51`).

## [12.1.0] - 2026-12-30

### Fixed
- **Verification Integrity & Fail-Closed Guardrails**: Made `pack --test` exit non-zero on failing verification, tightened `parseCodexReviewOutput()` to require exact horizontal-whitespace `VERDICT:` lines (rejecting the literal placeholder `pass|warn|block` and multiline verdicts), defaulted `executeRoadmapPlan()` guardrails to `false` with `resolveGuardrails` verifying frontmatter `reviewedBy` + `reviewVerdict` and live `gh pr checks`/`ticket.mjs check`, and qualified `repo-health` `GREEN` eligibility with `PASS` or `N/A` CI state.

## [12.0.0] - 2026-12-30

### Added
- **Era Architect Strategic Challenge & Live CI Matrix Gate**: Added health-scoped 3-step `Strategic Challenge`, removed structural expansion bias from `era-architect`'s `GREEN` branch, added `PASS`/`FAIL`/`UNKNOWN`/`N/A` live CI matrix classification in `repo-health` (refreshed even on cached audits), broadened decision option `7` to Maintain/defer/housekeeping, and documented `--challenge-only` in `command-registry.mjs` and generated `adw-era` wrappers.

## [11.3.0] - 2026-12-30

### Fixed
- **Distribution Checks & Cleanup**: Accept valid intermediate-dot Git ref segments, remove unused CLI imports, and refresh release metadata and documentation.

## [11.2.0] - 2026-12-30

### Fixed
- **Pinned Workflow Validation**: Quote rendered workflow refs and harden `--pin` Git ref validation.

## [11.1.0] - 2026-12-30

### Fixed
- **Roadmap Integrity**: Correct roadmap plan matching, status reporting, checklist validation, and close-out cleanup.

## [10.2.0] - 2026-12-29

### Added
- **Pinned Reusable Workflows & Sub-1,000-Line Command Modules**: Added validated `--pin <ref>` to `scripts/sync.mjs --universal` to pin both `reusable-plan-check.yml` and `reusable-ticket-done.yml`, and extracted `ship-ops.mjs` (`499` lines) and `workspace-eval.mjs` (`353` lines) so every file under `scripts/lib/commands/*.mjs` is under 1,000 lines.

## [10.1.0] - 2026-12-29

### Added
- **Anti-Gaming Fleet Telemetry & WIP Gate**: Extended `scripts/fleet-snapshot.mjs` with `aheadBehind` (diverged-branch detection), `unmergedBranches`, `untaggedHead`, matching `wipSummary` counters, and `--strict-wip <max>`.

## [10.0.0] - 2026-12-29

### Fixed
- **Universal Sync Completeness & Review Hygiene**: `sync.mjs --universal` now migrates `.github/workflows/ticket-done.yml` to `reusable-ticket-done.yml@main`, retires obsolete vendored `scripts/hooks/adw-hook.mjs` and `scripts/install.{ps1,sh}`, detects remaining stale `scripts/ticket.mjs` callers via `findStaleTicketCliCallers()` on `--check`, and `autoCaptureBlockerResolutionLesson()` skips creating untracked `docs/lessons.md` files unless `config.lessons.autoCreate === true`.

## [9.2.0] - 2026-12-27

### Added
- **MCP Prompts & Live State Resources**: Exposed all 13 slash commands through `prompts/list` and `prompts/get`, with live roadmap and active-plan resources.
- **Command Module Decomposition**: Extracted plan lifecycle and advanced workspace handlers into registered command submodules.

## [9.1.0] - 2026-12-27

### Added
- **Verifiable Attestations & in-toto Provenance**: Added in-toto Statement v1 output and `check --verify-attestation <file>` validation against the current plan and HEAD commit.

## [9.0.0] - 2026-12-27

### Fixed
- **Milestone Stabilization**: Canonicalized nested gate-attestation payloads, populated check attestation reviewer identity, added opt-in roadmap-loop retries and continue-on-error with circuit-breaker snapshots, deduplicated roadmap plan bullets (including splice-index fix), and split `scripts/tests/commands.test.mjs` into 3 balanced parallel test files registered in `scripts/workflow-manifest.json`.

## [8.2.0] - 2026-12-23

### Added
- **In-Loop Economic Circuit Breakers & Gate Attestations**: Added `scripts/lib/loop-circuit-breaker.mjs` wired into `runRoadmapLoop()`, and `scripts/lib/gate-attestation.mjs` (`adw-attestation/v1`) wired into `check --attest`.

## [8.1.0] - 2026-12-23

### Added
- **MCP Structured Outputs & Thin Core (`< 2,000` Lines)**: Upgraded `scripts/mcp/adw-mcp.mjs` with `outputSchema`, `structuredContent`, and `_meta.progressToken` progress notifications; extracted `scripts/lib/repo-stats.mjs` and `scripts/lib/step-runner.mjs` from `scripts/ticket.mjs`.

## [8.0.0] - 2026-12-23

### Added
- **SARIF 2.1.0 Gate Diagnostics**: Added `scripts/lib/sarif-report.mjs` and wired `--sarif` into `hygiene` and `doctor` for native GitHub PR inline annotations.

## [7.2.0] - 2026-12-22

### Added
- **Parallel Wave Merge Queue & Semantic Dry-Run**: Added `scripts/lib/wave-queue.mjs` (`detectHotspotConflicts`, `runSemanticIntegrationDryRun`) and wired `wave --verify-integration` for disposable-worktree integration checks.

## [7.1.0] - 2026-12-22

### Added
- **Deterministic Trajectory Replay & Thin Core**: Added `scripts/lib/trajectory-replay.mjs` and `eval --replay <file>`, and extracted `scripts/lib/notion-client.mjs` and `scripts/lib/worktree-ops.mjs` from `scripts/ticket.mjs`.

## [7.0.0] - 2026-12-22

### Added
- **OTel GenAI Ledger & CLI Polish**: Added `exportOtelGenAiSpans()` (`NO_CONTENT` default) and malformed JSONL tolerance in `scripts/lib/event-ledger.mjs`, wired `stats --ledger --otel`, and added strict validation for `eval --report` and `route --max-tokens`.

## [6.2.0] - 2026-12-22

### Added
- **Ticket CLI Final Decomposition & Opt-In Fleet Sync**: Extracted `checkAppetite`, `runInvariants`, and `lintPlan` from `scripts/ticket.mjs` into `scripts/lib/plan-quality.mjs` and verified read-only bundle sync checks.

## [6.1.0] - 2026-12-22

### Added
- **Paired Pilot Runner & Telemetry Evidence**: Added `scripts/lib/pilot-runner.mjs`, wired `eval --pilot [--report <out>]`, and generated `docs/architecture/ADW-Pilot-6-1-Paired-Telemetry-2026-12.md` ([#183](https://github.com/AaronPG095/AI-Dev-Workflow/pull/183)).

## [6.0.0] - 2026-12-22

### Added
- **Stabilization, Runtime Wiring & Hygiene (`GREEN` Exit Gate)**: Hardened `roadmap-sync.mjs` and fail-closed `adaptive-policy.mjs` ([#180](https://github.com/AaronPG095/AI-Dev-Workflow/pull/180)), wired all 5 `5.4.0`–`5.8.0` runtime modules into `stats`, `eval`, and `route` ([#181](https://github.com/AaronPG095/AI-Dev-Workflow/pull/181)), archived merged PR #174 plan and synced version/changelog metadata ([#182](https://github.com/AaronPG095/AI-Dev-Workflow/pull/182)).

## [5.8.0] - 2026-12-22

### Added
- **Phase-Adaptive Policies & Roadmap Auto-Promotion**: Added opt-in `scripts/lib/adaptive-policy.mjs` with threshold checks and automatic rollback ([#178](https://github.com/AaronPG095/AI-Dev-Workflow/pull/178)), plus `promoteCompletedMilestone()` auto-promotion on merge ([#179](https://github.com/AaronPG095/AI-Dev-Workflow/pull/179)).

## [5.7.0] - 2026-12-22

### Added
- **Integrated Pilot & Evaluation**: Added `scripts/lib/pilot-eval.mjs` matched benchmark evaluator with deterministic `adopt`/`hold`/`reject` gating ([#177](https://github.com/AaronPG095/AI-Dev-Workflow/pull/177)).

## [5.6.0] - 2026-12-22

### Added
- **Cross-System Event Ledger**: Added `scripts/lib/event-ledger.mjs` append-only local JSONL ledger joining ADW, ContextPlane, and Router events ([#176](https://github.com/AaronPG095/AI-Dev-Workflow/pull/176)).

## [5.5.0] - 2026-12-22

### Added
- **Inference Integration**: Added `scripts/lib/inference-adapter.mjs` with revision-aware SHA-256 cache keys, local privacy invariants, and plan-level usage attribution ([#175](https://github.com/AaronPG095/AI-Dev-Workflow/pull/175)).

## [5.4.0] - 2026-12-22

### Added
- **Context Integration & Antigravity Skill Copy**: Added `scripts/lib/context-plane-adapter.mjs` for bounded ContextPlane requests and gap tracking ([#173](https://github.com/AaronPG095/AI-Dev-Workflow/pull/173)), and fixed Antigravity skill copy ([#174](https://github.com/AaronPG095/AI-Dev-Workflow/pull/174)).

## [5.3.0] - 2026-12-22

### Added
- **Shared Execution Context, Toolchain Doctor & Skill Quality**: Emitted `adw-context/v1` across `start`/`resume`/`route`, added `discoverToolchainCapabilities()` and fail-closed local privacy gating, shared fixtures, and hardened skills & eval harness ([#166](https://github.com/AaronPG095/AI-Dev-Workflow/pull/166)–[#172](https://github.com/AaronPG095/AI-Dev-Workflow/pull/172)).

## [5.2.0] - 2026-12-18

### Added
- **Ticket CLI Final Decomposition**: Extracted `hygiene.mjs` from `scripts/ticket.mjs` ([#156](https://github.com/AaronPG095/AI-Dev-Workflow/pull/156)).

## [5.1.0] - 2026-12-18

### Added
- **Pre-Review Gate & Waste Telemetry**: Added pre-review gate, `adw stats` waste telemetry, and merge compaction ([#155](https://github.com/AaronPG095/AI-Dev-Workflow/pull/155)).

## [1.4.0] - 2026-12-07

### Added
- **Era 1 (`era-architect`, Succinct CLI, Ratchet Gate & JIT Memory)**: Added `era-architect` portable skill and succinct CLI aliases (`adw loop [N|quota codex]`, `adw audit`, `adw improve`) ([#104](https://github.com/AaronPG095/AI-Dev-Workflow/pull/104), [#105](https://github.com/AaronPG095/AI-Dev-Workflow/pull/105)), deterministic Ratchet Gate in `roadmap-loop.mjs` ([#106](https://github.com/AaronPG095/AI-Dev-Workflow/pull/106)), and JIT Memory Verification (`adw recall --verify-jit`) ([#107](https://github.com/AaronPG095/AI-Dev-Workflow/pull/107)).

## [1.3.0] - 2026-12-07

### Added
- **Roadmap Phases, Modular CLI, Mechanical Roadmap Enforcement & Bounded Loops**: Added optional `#### Phase N` roadmap groupings and multi-scope/loop `recursive-improve` ([#96](https://github.com/AaronPG095/AI-Dev-Workflow/pull/96)), extracted 5 command modules into `scripts/lib/commands/` ([#95](https://github.com/AaronPG095/AI-Dev-Workflow/pull/95)), added mechanical roadmap enforcement (`adw roadmap sync`, `start` auto-in-progress, `check`/`merge` sync) ([#97](https://github.com/AaronPG095/AI-Dev-Workflow/pull/97)), phase-scoped state resolution ([#98](https://github.com/AaronPG095/AI-Dev-Workflow/pull/98)), dry-run loop preview ([#99](https://github.com/AaronPG095/AI-Dev-Workflow/pull/99)), shared queue selector ([#100](https://github.com/AaronPG095/AI-Dev-Workflow/pull/100)), isolated worktree execution ([#101](https://github.com/AaronPG095/AI-Dev-Workflow/pull/101)), and resumable `.git/adw-loop-ledger.jsonl` with multi-plan `--max` execution ([#102](https://github.com/AaronPG095/AI-Dev-Workflow/pull/102)).

## [1.2.0] - 2026-12-06

### Added
- **Codex Efficiency V2 (`codex-audit`, `route -m`, `stats --codex`)**: Added `adw codex-audit [--apply --profile <lean|restore>] [--dedupe-skills] [--json]` (pruning 28 → 4 plugins, cutting live Turn-1 probe from ~25,350 to 13,983 tokens on Sol and 10,313 tokens on Luna), `cliModelFlag` (`-m <model>` / `--text`) in `route --client codex`, multi-skill `SKILL.md` bulk-read guard in `scripts/hooks/adw-hook.mjs`, and `stats --codex` session/hook telemetry. ([#91](https://github.com/AaronPG095/AI-Dev-Workflow/pull/91), [#93](https://github.com/AaronPG095/AI-Dev-Workflow/pull/93))

## [1.1.0] - 2026-12-06

### Added
- **Auto-Bootstrap & Tool Picker (`adw init`)**: Added `adw init [--prefix <PREFIX>] [--tools <csv|all|none>] [--non-interactive]` to bootstrap any git repo in Universal Mode (`AGENTS.md`, `CLAUDE.md`, Cursor/Copilot bridges, `docs/ROADMAP.md`, git hooks) and wire adjacent tools (`Context-Gatekeeper-MCP`, `Local-LLM-Router-Proxy`, `MCP-Audit`, `Durable-Workflow-Engine`, `adw-mcp`), plus a non-blocking `SessionStart` unbootstrapped-repo guard in `scripts/hooks/adw-hook.mjs`. ([#87](https://github.com/AaronPG095/AI-Dev-Workflow/pull/87))
- **Recursive Project Improvement Skill (`recursive-improve`)**: Added portable 5-stage read-only audit/brainstorm/score/Visual Decision Card skill in `.agents/skills/recursive-improve/` and `.claude/skills/recursive-improve/`, registered in `scripts/workflow-manifest.json` and `scripts/install-global.mjs`. ([#88](https://github.com/AaronPG095/AI-Dev-Workflow/pull/88))

## [1.0.0] - 2026-12-06

### Added
- **Thin ADW MCP Server**: Implement Slice D2 of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`: add a zero-dependency stdio MCP server (`scripts/mcp/adw-mcp.mjs`, exposed via `adw-mcp` bin in `package.json`) with 6 coarse workflow tools (`adw_status`, `adw_plan`, `adw_tick`, `adw_review`, `adw_ship`, `adw_roadmap`) and 4 live `adw://` resources (`adw://rules/workflow`, `adw://rules/response-style`, `adw://templates/plan`, `adw://templates/roadmap`), wired into `scripts/install-global.mjs` and tested in `scripts/ticket.test.mjs`. ([#75](https://github.com/AaronPG095/AI-Dev-Workflow/pull/75))
- **Universal Mode Fleet Migration**: Completed Slice D1 across all downstream repositories (`FT#18`, `CGK#24`, `LLRP#39`, `MCPA#12`, `FO#55`, `TH#23`, `FSA#12`, `DWE#5`, `FSW#58`, `PW#21`, `AI-Cortex`, `Fluent-Studio-Automations`).

## [0.9.0] - 2026-12-03

### Added
- **Workflow V5 Execution UX**: Implement Slice A of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`: local commits on Step ticks (`tick --commit` / `git.commitOnStepTick`) and `handoff --commit`, best-effort editor auto-open for the active plan and `docs/ROADMAP.md` (`openInEditor`, `ticket.mjs open`, `session-start`), Post-Merge Debrief in `ticket.mjs merge`, and `AI-Dev-Workflow`'s own `docs/ROADMAP.md`. ([#72](https://github.com/AaronPG095/AI-Dev-Workflow/pull/72))
- **Workflow V5 Skills And Prompt Hardening**: Implement Slice C of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`: add Approval Shorthand (`dev-workflow`), Visual Decision Cards + terminal `file://` note (`response-style`), `fleet-rollout` and `milestone-planner` skills (mirrored + registered), `HARD STOPS` in `renderDevProcessSection` (`< 2000` chars) & `AGENTS.md`, and Cursor/Copilot rule bridges in `scripts/sync.mjs`. ([#74](https://github.com/AaronPG095/AI-Dev-Workflow/pull/74))
- **Workflow V5 Takeover And Templates**: Implement Slice B of Workflow V5. Give incoming agents a CLI handoff brief, standardize document and Bug scaffolds, and show hook block counts by client. ([#73](https://github.com/AaronPG095/AI-Dev-Workflow/pull/73))
