import { findCheckboxes } from '../markdown-plan.mjs';
import {
  syncRoadmapPlan, checkRoadmapPlanSynced, parseActiveMilestonePhases,
} from '../roadmap-sync.mjs';
import {
  selectRoadmapLoopQueue, runRoadmapLoop, runFleetRoadmapLoop, readLoopLedger,
} from '../roadmap-loop.mjs';
import { resolveOffloadTier } from '../offload-router.mjs';
import { verifyRecallEntryJit } from '../stats-lessons.mjs';
import { codexAudit } from './codex-audit.mjs';
import { evaluateSkills, formatEvalReport } from '../eval-harness.mjs';
import { isPlaceholderReviewerId, findLocalCodexSession, runCodexExecReview } from '../codex-review.mjs';
import { init as initCommand } from './init.mjs';
import { takeover } from './takeover.mjs';
import { stats as statsCommand, printRepoStatsReport, codexSessionStats } from './stats.mjs';
import { release as releaseCommand } from './release.mjs';

export function createWorkspaceOps(deps) {
  const {
    ctx, isRequireReviewProvenance,
    process, URL, console, rest, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync, renameSync, lstatSync, realpathSync, statSync, rmSync, linkSync, isUtf8, dirname, join, resolve, relative, basename, execFileSync, execSync, spawn, spawnSync, randomUUID, section, appendToSection, findRunnerTarget, countOpenQuestions, missingCheckboxes, bodyOf, tailLines, parsePlanTypeFromMeta, parseDependsOn, here, workflowRoot, command, repoRoot, config, NOTION_TEXT_LIMIT, isLocal, OPTIONAL, VERDICTS, IMPACTS, VERIFIED_RE, EVIDENCE_TYPES, DEFAULT_PACK_IGNORE, WORKFLOW_FILES, today, opts, fail, isRequireReview, isAllowSelfReview, isReviewAgent, getVerifyTiers, resolveVerifyCommand, resolvePrePushVerifyTier, verifyExecEnv, artifactPatterns, isArtifact, checkHygiene, hasTicket, readPlan, readPlanText, writePlan, problems, deferredItems, git, originalPlan, checkAppetite, runInvariants, lintPlan, readEnvToken, token, notion, startTicket, ticketKey, existingTicket, recordTicket, isNotionTaskUrl, closeTicket, text, allPlans, architectureBlueprints, renderDocumentTemplate, renderRoadmap, hookBlocksByClient, registeredWorktrees, comparablePath, containsPath, worktreeIsMerged, worktreePlan, planWorktreeBranch, worktreePlanClosed, worktreeCatalog, ensurePlanWorktree, localPlanStatusForDir, localPlanStatus, isPlanCompletedOrArchived, resolveDependencyState, collectRepoSymbolMap, resolvePlanAndTarget, resolveActivePlan, onePlan, configuredPrBase, resolveDiffBase, plannedBaseBranch, reviewFingerprint, analyzeTestIntegrity, formatFilteredDiff, getKnownRepoDirs, readRepoConfig, resolveHookPath, resolveRepoActivePlan, pullRequestBody, assertPrSnapshot, prCommand, readPullRequest, isChangedPlan, pullRequestFiles, planFromPullRequest, pullPlanIsLinked, matchingPullPlan, mergedPullDate, closeMergedPullPlan, pushPrCommit, linkPullRequest, resolveStepContext, AGENTIC_ROLES, modelCheckStatePath, codexModelCheckDueHint, resolveModelProfile, resolveRoleModel, formatAgenticModelsSummary, loadLessons, appendLesson, autoCaptureBlockerResolutionLesson, autoCaptureBugLesson, selectRelevantLessons, scanPlansIncludingArchive, collectRepoStats, buildStepBrief, runVerifyCmd, runBootBaselineCheck, executeCheckpoint, runExternalPrompt, pruneLinkedWorktrees, printTable, openInEditor,
  } = deps;
  const commands = {

  };
  return commands;
}
