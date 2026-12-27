---
title: Plan - feature: Milestone 9.1 Verifiable Attestations and in-toto Provenance
ticket: local://ADW:ADW-Plan-Milestone-9-1-Verifiable-Attestations-and-in-toto-Provenance-2026-12
status: shipped
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Milestone-9-1-Verifiable-Attestations-and-in-toto-Provenance-2026-12
agent: Codex
branch: feat/m9-1-verifiable-attestations-in-toto
worktree: AI-Dev-Workflow
startedAt: 2026-12-27
reviewedBy: Codex
reviewVerdict: pass
reviewSession: 01a2b727-6f5e-70f2-8cb3-a23014459a1c
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: c16c7f3a9f0ffa09ee022d8d00be32f52dce79f42e592f1d25d4ddce22794868
pr: https://github.com/AaronPG095/AI-Dev-Workflow/pull/193
---
# Milestone 9.1 Verifiable Attestations and in-toto Provenance

## Summary

Extend `adw-attestation/v1` with optional `https://in-toto.io/Statement/v1` provenance envelopes (`--format in-toto`) and a CLI verifier (`check --verify-attestation <file>`) that validates saved manifests against plan content and HEAD commit with zero external dependencies.

## Context

- `scripts/lib/gate-attestation.mjs` exports `ATTESTATION_SCHEMA_VERSION`, `buildGateAttestation`, and `verifyGateAttestation` (with recursive key-sorting `canonicalize()`).
- `scripts/lib/commands/review-ship.mjs` wires `--attest` inside `check()`.
- `scripts/ticket.mjs` parses CLI flags (`BOOLEAN_FLAGS` / value flags).

## Open questions

None

## Acceptance criteria

- [x] AC1: `scripts/lib/gate-attestation.mjs` exports `IN_TOTO_STATEMENT_TYPE = 'https://in-toto.io/Statement/v1'`, `ADW_PREDICATE_TYPE = 'https://adw.dev/attestation/v1'`, and `buildInTotoStatement(attestation)`, and `verifyGateAttestation()` validates both raw `adw-attestation/v1` and `in-toto/Statement/v1` envelopes (checking `_type`, `predicateType`, `subject[0].digest.sha256 === predicate.planSha256`, and inner `attestationSha256`). verified: cmd:node --test scripts/tests/circuit-breaker-attestation.test.mjs
- [x] AC2: `check --attest --format <adw|in-toto>` emits raw `adw-attestation/v1` by default and an `in-toto/Statement/v1` envelope when `--format in-toto` (rejecting unknown `--format` values non-zero). verified: cmd:node --test scripts/tests/circuit-breaker-attestation.test.mjs
- [x] AC3: `check --verify-attestation <file>` verifies a saved attestation or in-toto JSON file against the plan content and HEAD commit (exiting non-zero with clear errors on tamper, missing file, invalid JSON, or mismatch). verified: cmd:node --test scripts/tests/circuit-breaker-attestation.test.mjs
- [x] AC4: Unit and CLI integration tests cover valid, tampered predicate, tampered subject digest, and mismatched plan cases; `README.md`, `CHANGELOG.md`, and `scripts/ticket.config.json` (`9.1.0`) are updated with zero external deps. verified: cmd:node --test scripts/tests/circuit-breaker-attestation.test.mjs

## Steps

- [x] Add `IN_TOTO_STATEMENT_TYPE`, `ADW_PREDICATE_TYPE`, `buildInTotoStatement`, and dual-format `verifyGateAttestation` in `scripts/lib/gate-attestation.mjs` (AC1)
- [x] Wire `--format` and `--verify-attestation` value flags in `scripts/ticket.mjs` and `scripts/lib/commands/review-ship.mjs` (AC2, AC3)
- [x] Add unit + CLI integration tests in `scripts/tests/circuit-breaker-attestation.test.mjs` and update `README.md`, `CHANGELOG.md`, `scripts/ticket.config.json` (AC4)

## Risks

- Putting `--format` or `--verify-attestation` in `BOOLEAN_FLAGS` would break value parsing. Mitigate by keeping both as value flags and testing CLI invocations end-to-end.
- Unchecked commitSha mismatches could allow replaying an old attestation. Mitigate by comparing `commitSha` against HEAD when present.

## Out of scope

- Cryptographic Sigstore/DSSE signing, key management, and network calls.
- MCP prompts/resources and command-module splits (deferred to 9.2.0).
- `## Backlog (Unassigned)` items.

## Notes

- Approved by user: `"adw-loop through all using codex"`.
- Codex routing: builder/fixer `gpt-6-luna` (`medium`), reviewer `gpt-6.3-astra` (`medium`).

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-27 11:00 UTC, Codex (review: pass): Previous HEAD-resolution blocker resolved in b3b0b56; 10 independent in-memory checks and AC1-AC4 verified with zero regressions. [reviewer: 01a2b727-6f5e-70f2-8cb3-a23014459a1c]
