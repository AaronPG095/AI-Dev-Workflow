---
title: Plan - fix: Antigravity Skill Copy
ticket: local://ADW:ADW-Plan-Antigravity-Skill-Copy-2026-12
status: in-progress
priority: 
state: 
due: 
appetite: 
version: 
impact: 
dependsOn: 
devTicketKey: ADW:ADW-Plan-Antigravity-Skill-Copy-2026-12
agent: Gemini
branch: fix/antigravity-skill-copy
worktree: fix-antigravity-skill-copy
startedAt: 2026-12-22
reviewedBy: Gemini
reviewVerdict: pass
reviewSession: subagent-36bfe92d-fbd9-466a-b5ff-afd9c1987942
reviewProvenance: session-id
baseBranch: main
reviewFingerprint: 75d1222cb5f49ca3a07e0271efb9ae526a93c01a936581b9e7e10ca8d002dacf
---
# Antigravity Skill Copy

## Summary

On Windows, Antigravity skips nested NTFS junctions inside `~/.gemini/config/skills/` (especially when `~/.gemini/config/skills` is itself a junction to `~/.agents/skills`), causing skills like `/adw-era` and `era-architect` to disappear from slash commands. This updates `scripts/install-global.mjs` to install real directory copies for `~/.gemini/config/skills` on Windows while keeping junctions for Claude and Codex, and deduplicates roots that resolve to the same physical directory via `realpathSync`.

## Context

- `scripts/install-global.mjs`: previously created NTFS junctions (`linkType = 'junction'`) for all three roots (`~/.gemini/config/skills`, `~/.claude/skills`, `~/.agents/skills`) on Windows.
- On machines where `~/.gemini/config/skills` is a junction to `~/.agents/skills`, Antigravity skipped nested junctions inside it, and copying into `~/.gemini/config/skills` without root deduplication would cause `~/.agents/skills` to report `[SKIP] ... not a managed link`.
- `scripts/tests/commands.test.mjs:2676-2698`: tests `install-global.mjs` install, `--check`, unmanaged-dir preservation (`[SKIP]`), and `--uninstall`.

## Open questions

None

## Acceptance criteria

- [x] AC1: On Windows, `scripts/install-global.mjs` installs real directory copies into `~/.gemini/config/skills` while keeping junctions for `~/.claude/skills` and `~/.agents/skills` when separate. verified: scripts/install-global.mjs copies to ~/.gemini/config/skills on Windows and links Claude/Codex
- [x] AC2: When `~/.gemini/config/skills` resolves to the same physical directory as another root (e.g. `~/.agents/skills`), `scripts/install-global.mjs` deduplicates by `realpathSync` and treats that root as copy mode. verified: realpathSync root deduplication promotes aliased roots to copy mode; real home --check showed 16 [OK] (copy)
- [x] AC3: `--check` verifies copied directories match source contents (`[OK]` / `[DRIFT]`), `--uninstall` removes only managed matching copies, and `commands.test.mjs` + `distribution-sync.test.mjs` pass. verified: node --test scripts/tests/commands.test.mjs scripts/tests/distribution-sync.test.mjs passed (114/114)

## Steps

- [x] Update `scripts/install-global.mjs` with Windows copy mode for `~/.gemini/config/skills`, `realpathSync` root deduplication, and `dirsMatch()` validation (AC1, AC2) verified: scripts/install-global.mjs edited (+71/-8 lines)
- [x] Verify with `node --test scripts/tests/commands.test.mjs scripts/tests/distribution-sync.test.mjs` and `node scripts/install-global.mjs --check` (AC3) verified: 114/114 tests passed and install-global.mjs --check verified

## Risks

- A drifted/modified copy could be silently overwritten if `install-global.mjs` overwrote non-matching directories. Mitigated by requiring `dirsMatch(target, dest)` before treating a copy as managed (non-matching dirs emit `[SKIP]` and are preserved).
- Replacing a junction with a copy must remove only the junction link, never the source directory. Mitigated by checking `isManagedLink` and using `rmSync(dest, { recursive: true, force: true })` (verified safe on junctions in Node.js 22+).

## Out of scope

- Changing Claude or Codex skill link behavior on separate roots.
- Adding skill syncing to `scripts/mcp/adw-mcp.mjs`.
- Modifying the unrelated `feat/m5-4-context-integration` branch.

## Notes

- User approved approach: "Copy skills into ~/.gemini/config/skills on Windows (keep junctions for Claude/Codex)" and "Create a separate clean git worktree off main for a fix branch", then requested "Complete all remaining work, including merge, etc."

## Progress log

<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->
- 2026-12-22 11:43 UTC, Gemini (review: pass): AC1-AC3 verified; Windows copy mode for ~/.gemini/config/skills, realpathSync root deduplication, safe rmSync on managed links/copies, 114/114 tests pass. [reviewer: subagent-36bfe92d-fbd9-466a-b5ff-afd9c1987942]
- 2026-12-22 11:44 UTC, Gemini (review: pass): No code changes since reviewed commit 8a544a6; only ROADMAP.md marked done. AC1-AC3 and 114/114 tests verified. [reviewer: subagent-36bfe92d-fbd9-466a-b5ff-afd9c1987942]
- 2026-12-22 11:45 UTC, Gemini (review: pass): Rebased onto origin/main; scripts/install-global.mjs unchanged from reviewed pass. AC1-AC3 and 114/114 tests verified. [reviewer: subagent-36bfe92d-fbd9-466a-b5ff-afd9c1987942]
