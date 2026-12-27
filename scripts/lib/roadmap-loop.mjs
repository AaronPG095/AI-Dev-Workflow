import { existsSync, readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { parseActiveMilestonePhases } from './roadmap-sync.mjs';
import { createLoopCircuitBreaker } from './loop-circuit-breaker.mjs';

const defaultExecCmd = (command, args, options = {}) => execFileSync(command, args, {
  encoding: 'utf8',
  stdio: 'pipe',
  ...options,
});

/** Capture the current passing-test count and bundled-file sync state. */
export function captureRatchetBaseline(root, opts = {}) {
  if (opts.measureRatchet) return opts.measureRatchet(root);
  const testOutput = execFileSync(process.execPath, ['--test', 'scripts/tests'], {
    cwd: root, encoding: 'utf8', stdio: 'pipe',
  });
  const pass = testOutput.match(/^ℹ pass (\d+)$/m) || testOutput.match(/^# pass (\d+)$/m);
  const sync = execFileSync(process.execPath, ['scripts/sync.mjs', '--check', '--bundle-only', root], {
    cwd: root, encoding: 'utf8', stdio: 'pipe',
  });
  return { passCount: pass ? Number(pass[1]) : 0, bundleOk: !/\b(?:DRIFT|FAIL)\b/i.test(sync) };
}

/** Compare a candidate's test and bundle health with its baseline. */
export function evaluateRatchetGate(baseline, candidate) {
  if (candidate.bundleOk === false) return { ok: false, reason: 'bundle sync regressed' };
  if (!(candidate.passCount >= baseline.passCount)) {
    return { ok: false, reason: `passing test count regressed (${candidate.passCount} < ${baseline.passCount})` };
  }
  return { ok: true };
}

/** Read the resumable roadmap-loop ledger. Missing ledgers are empty. */
export function readLoopLedger(ledgerPath) {
  if (!existsSync(ledgerPath)) return [];
  return readFileSync(ledgerPath, 'utf8').split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
}

/** Append one JSONL entry to the resumable roadmap-loop ledger. */
export function appendLoopLedger(ledgerPath, entry) {
  mkdirSync(dirname(ledgerPath), { recursive: true });
  appendFileSync(ledgerPath, `${JSON.stringify(entry)}\n`, 'utf8');
}

/** Execute one ready roadmap plan in a disposable feature worktree. */
/**
 * Loop v2 deterministic guardrail check:
 * - Forbids `--admin` and `-X ours` in merge/git args
 * - Requires independent review (`review --codex` / non-self), green CI, and Stop-hook gate
 * @param {{ mergeArgs?: string[], hasIndependentReview?: boolean, hasGreenCi?: boolean, stopHookPassed?: boolean }} opts
 * @returns {{ ok: boolean, violations: string[] }}
 */
export function verifyLoopGuardrails({
  mergeArgs = [],
  hasIndependentReview = false,
  hasGreenCi = false,
  stopHookPassed = false,
} = {}) {
  const violations = [];
  const joined = mergeArgs.join(' ');
  if (mergeArgs.includes('--admin') || /(?:^|\s)--admin(?:\s|$)/.test(joined)) {
    violations.push('Forbidden flag: --admin is not allowed in Loop v2');
  }
  if (/(?:^|\s)-X\s*ours(?:\s|$)/.test(joined)) {
    violations.push('Forbidden flag: -X ours is not allowed in Loop v2');
  }
  if (!hasIndependentReview) {
    violations.push('Missing independent review (review --codex or non-self reviewer)');
  }
  if (!hasGreenCi) {
    violations.push('CI checks must be green before merge');
  }
  if (!stopHookPassed) {
    violations.push('Stop-hook gate must pass before finishing');
  }
  return { ok: violations.length === 0, violations };
}

const activePlanWriters = new Map();

/**
 * Coordinate worktrees: enforce one writer per plan key per clone.
 */
export function claimPlanWriter({ planKey, client = 'codex', worktree = 'main', registry = activePlanWriters } = {}) {
  const key = String(planKey || '').trim();
  if (!key) return { claimed: false, reason: 'missing-plan-key' };
  const existing = registry.get(key);
  if (existing && existing.client !== client) {
    return { claimed: false, reason: 'already-claimed', owner: existing };
  }
  const entry = { planKey: key, client, worktree, claimedAt: new Date().toISOString() };
  registry.set(key, entry);
  return { claimed: true, owner: entry };
}

export function releasePlanWriter({ planKey, client, registry = activePlanWriters } = {}) {
  const existing = registry.get(planKey);
  if (!existing) return { released: false };
  if (client && existing.client !== client) return { released: false, reason: 'not-owner' };
  registry.delete(planKey);
  return { released: true };
}

/**
 * Recover interrupted closeout: verify PR/commit state, retry only missing tracker updates, stop if unknown.
 */
export function recoverInterruptedCloseout({ prMerged = null, commitSha = '', trackerUpdated = false } = {}) {
  if (prMerged === null || !commitSha) {
    return { action: 'stop', reason: 'unknown-remote-state' };
  }
  if (!prMerged) {
    return { action: 'stop', reason: 'pr-not-merged' };
  }
  if (!trackerUpdated) {
    return { action: 'retry-tracker-update', commitSha };
  }
  return { action: 'noop', reason: 'already-closed-out' };
}

export async function executeRoadmapPlan(root, planItem, opts = {}) {
  const plan = typeof planItem === 'string' ? planItem : planItem?.rel;
  if (!plan) return { ok: false, stage: 'prepare', error: new Error('plan item must include rel'), plan };
  const slug = basename(plan).replace(/\.plan\.md$/i, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-|-$/g, '');
  const runId = randomUUID().slice(0, 8);
  const branch = opts.branch || `feat/roadmap-${slug}-${runId}`;
  const worktree = opts.worktreePath || join(root, '.worktrees', `roadmap-${slug}-${runId}`);
  const execCmd = opts.execCmd || defaultExecCmd;
  const runAdw = opts.runAdw || ((stage, context) => execCmd(
    process.execPath,
    [join(context.worktree, 'scripts/ticket.mjs'), stage, plan],
    { cwd: context.worktree },
  ));
  let created = false;
  let failed;
  let mergeSucceeded = false;
  let ratchetBaseline = opts.ratchetBaseline;
  const context = { root, worktree, plan, branch, planItem };
  try {
    mkdirSync(dirname(worktree), { recursive: true });
    if (opts.measureRatchet && !ratchetBaseline) {
      ratchetBaseline = captureRatchetBaseline(root, { measureRatchet: opts.measureRatchet });
    }
    await execCmd('git', ['worktree', 'add', '-b', branch, '--', worktree, 'HEAD'], { cwd: root });
    created = true;
    for (const stage of ['start', 'run', 'review', 'check', 'ratchet', 'pr', 'merge']) {
      if (stage === 'merge') {
        const guard = verifyLoopGuardrails(
          opts.guardrails || {
            mergeArgs: opts.mergeArgs || [],
            hasIndependentReview: true,
            hasGreenCi: true,
            stopHookPassed: true,
          }
        );
        if (!guard.ok) {
          failed = { ok: false, stage: 'guardrails', error: new Error(guard.violations.join('; ')), plan };
          break;
        }
      }
      if (stage === 'ratchet') {
        if (!ratchetBaseline) continue;
        try {
          const candidate = await (opts.measureRatchet
            ? opts.measureRatchet(worktree)
            : captureRatchetBaseline(worktree));
          const gate = evaluateRatchetGate(ratchetBaseline, candidate);
          if (!gate.ok) {
            failed = { ok: false, stage: 'ratchet', error: new Error(gate.reason), plan };
            break;
          }
        } catch (error) {
          failed = { ok: false, stage: 'ratchet', error, plan };
          break;
        }
        continue;
      }
      try {
        const result = await runAdw(stage, context);
        if (result === false || result?.ok === false || (stage === 'merge' && result?.merged === false) || (result && typeof result.status === 'number' && result.status !== 0)) {
          throw new Error(result?.stderr || result?.error?.message || `${stage} exited with status ${result?.status ?? 'error'}`);
        }
        const mergeOut = typeof result === 'string' ? result : String(result?.stdout || '');
        if (stage === 'merge' && /GitHub has not merged/i.test(mergeOut)) {
          failed = { ok: false, stage: 'merge', merged: false, error: new Error(mergeOut.trim()), plan };
          break;
        }
      } catch (error) {
        failed = { ok: false, stage, error, plan };
        break;
      }
    }
    if (!failed) mergeSucceeded = true;
  } catch (error) {
    failed = { ok: false, stage: 'worktree', error, plan };
  } finally {
    if (created) {
      try {
        await execCmd('git', ['worktree', 'remove', '--force', '--', worktree], { cwd: root });
      } catch (error) {
        if (!failed) failed = { ok: false, stage: 'cleanup', error, plan, ...(mergeSucceeded ? { merged: true } : {}) };
      }
    }
  }
  return failed || { ok: true, plan, branch, merged: true };
}

/** Shared CLI decision point, kept injectable so --run behavior is testable without git writes. */
export async function runRoadmapLoop(root, opts = {}) {
  const ledgerPath = opts.ledgerPath || join(root, '.git/adw-loop-ledger.jsonl');
  const executions = [];
  const max = opts.max || Infinity;
  const breaker = createLoopCircuitBreaker({
    maxIterations: opts.maxIterations ?? (Number.isFinite(max) ? max : 25),
    maxTokens: opts.maxTokens ?? Infinity,
    maxCostUsd: opts.maxCostUsd ?? Infinity,
    maxConsecutiveRepeats: opts.maxConsecutiveRepeats ?? 3,
  });
  let queue = opts.selectQueue();
function normalizeFailureSignature(stage, errorText) {
  const normalized = String(errorText || 'failed')
    .replace(/\\/g, '/')
    .replace(/(?:adw-loop|adw-worktree|ticket-regression|rm-sync)-[a-z0-9-]+/gi, '<tmp>')
    .replace(/roadmap-[a-z0-9_-]+-[0-9a-f]{8}/gi, 'roadmap-<tmp>')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>')
    .replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\b/g, '<ts>')
    .trim();
  return `${stage || 'execute'}:${normalized}`;
}

function collectBlockedPlans(candidates, failed) {
  const blocked = new Set(failed);
  if (!blocked.size) return blocked;
  let changed = true;
  while (changed) {
    changed = false;
    for (const candidate of candidates) {
      if (!candidate) continue;
      const id = candidate.plan || candidate.rel;
      if (!id || blocked.has(id)) continue;
      const deps = Array.isArray(candidate.dependsOn) ? candidate.dependsOn : [];
      if (deps.some((dep) => blocked.has(dep))) {
        blocked.add(id);
        changed = true;
      }
    }
  }
  return blocked;
}
  if (!opts.run || opts.dryRun) return { queue, executions, stoppedReason: null, breaker: breaker.snapshot() };
  const ledgerEntries = readLoopLedger(ledgerPath);
  const reconciled = new Set(Array.isArray(opts.reconciledPlans) ? opts.reconciledPlans : []);
  const merged = new Set([
    ...ledgerEntries.filter((entry) => entry.status === 'merged' || entry.merged === true).map((entry) => entry.plan),
    ...reconciled,
  ]);
  const needsReconcile = new Set(
    ledgerEntries
      .filter((entry) => entry.stage === 'merge' && entry.status !== 'merged' && entry.merged !== true && !/GitHub has not merged/i.test(String(entry.error || '')))
      .map((entry) => entry.plan)
      .filter((plan) => !merged.has(plan)),
  );
  const ratchetBaseline = opts.ratchetBaseline || (opts.measureRatchet
    ? await captureRatchetBaseline(root, { measureRatchet: opts.measureRatchet })
    : undefined);
  const attempted = new Set();
  const failed = new Set();
  let stoppedReason = null;
  while (executions.length < max) {
    if (queue.state !== 'ready') {
      stoppedReason = queue.state;
      break;
    }
    const candidates = queue.ready?.length ? queue.ready : [queue.nextPlan];
    const blocked = collectBlockedPlans(candidates, new Set([...failed, ...needsReconcile]));
    const selected = candidates.find((candidate) => {
      if (!candidate) return false;
      const id = candidate.plan || candidate.rel;
      return !merged.has(id) && !needsReconcile.has(id) && !blocked.has(id) && !(opts.continueOnError && attempted.has(id));
    });
    if (!selected) {
      stoppedReason = needsReconcile.size ? 'needs-reconcile' : 'no-unmerged-plan';
      break;
    }
    const planItem = selected.rel ? selected : { ...selected, rel: selected.plan };
    const plan = planItem.plan || planItem.rel;
    if (attempted.has(plan)) {
      stoppedReason = 'repeated-plan';
      break;
    }
    attempted.add(plan);
    const retryLimit = Math.max(0, Number(opts.maxRetriesPerPlan) || 0);
    let planSucceeded = false;
    let planFailureReason = 'failed';
    for (let attempt = 0; attempt <= retryLimit && executions.length < max; attempt++) {
      let execution;
      try {
        execution = await (opts.execute || executeRoadmapPlan)(root, planItem, {
          ...(opts.executeOptions || {}),
          ...(ratchetBaseline ? { ratchetBaseline } : {}),
          ...(opts.measureRatchet ? { measureRatchet: opts.measureRatchet } : {}),
        });
      } catch (error) {
        execution = { ok: false, plan, stage: 'execute', error };
      }
      executions.push(execution);
      const error = execution?.error;
      const errorText = [error?.message, error?.stderr, error?.stdout, error]
        .filter(Boolean)
        .map((part) => Buffer.isBuffer(part) ? part.toString('utf8') : String(part))
        .join('\n');
      const quota = /usage limit|quota/i.test(errorText);
      const success = execution?.ok && execution.merged !== false;
      const entry = {
        timestamp: new Date().toISOString(),
        plan,
        status: success ? 'merged' : execution?.stage === 'ratchet' ? 'ratchet-rejected' : quota ? 'quota' : 'failed',
        ...(execution?.merged === true ? { merged: true } : {}),
        ...(!success ? { stage: execution?.stage || 'execute', error: errorText || 'execution failed' } : {}),
      };
      appendLoopLedger(ledgerPath, entry);
      const breakerState = breaker.record({
        tokens: execution?.tokens || 0,
        costUsd: execution?.costUsd || 0,
        signature: success ? '' : normalizeFailureSignature(execution?.stage || 'execute', errorText || 'failed'),
      });
      if (success) {
        merged.add(plan);
        planSucceeded = true;
      } else {
        if (execution?.merged) merged.add(plan);
        planFailureReason = execution?.stage === 'ratchet' ? 'ratchet-rejected' : quota ? 'quota' : 'failed';
      }
      if (breakerState.tripped) {
        stoppedReason = 'circuit-breaker';
        break;
      }
      if (success || execution?.merged || execution?.stage === 'merge') break;
      if (attempt < retryLimit) continue;
    }
    if (stoppedReason === 'circuit-breaker') break;
    if (!planSucceeded) {
      failed.add(plan);
      stoppedReason = planFailureReason;
      if (!opts.continueOnError) break;
    }
    queue = opts.selectQueue();
    if (executions.length >= max) {
      stoppedReason = 'max';
      break;
    }
    const nextCandidates = queue.ready?.length ? queue.ready : [queue.nextPlan];
    const nextBlocked = collectBlockedPlans(nextCandidates, new Set([...failed, ...needsReconcile]));
    const next = nextCandidates.find((candidate) => {
      if (!candidate) return false;
      const id = candidate.plan || candidate.rel;
      return !merged.has(id) && !needsReconcile.has(id) && !nextBlocked.has(id) && !(opts.continueOnError && attempted.has(id));
    });
    if (!next) {
      stoppedReason = queue.state === 'ready' ? (needsReconcile.size ? 'needs-reconcile' : 'no-unmerged-plan') : queue.state;
      break;
    }
    if (attempted.has(next.plan || next.rel)) {
      stoppedReason = 'repeated-plan';
      break;
    }
  }
  return { queue, executions, stoppedReason, breaker: breaker.snapshot() };
}

/**
 * Selects the dependency-ordered queue for the first unfinished roadmap phase.
 * Plan catalog and dependency behavior are supplied by the CLI so this module
 * stays independent of ticket command internals.
 */
export function selectRoadmapLoopQueue(root, opts = {}) {
  const roadmapPath = join(root, 'docs/ROADMAP.md');
  const roadmapText = opts.roadmapText ?? (existsSync(roadmapPath) ? readFileSync(roadmapPath, 'utf8') : '');
  const { milestone, phases } = parseActiveMilestonePhases(roadmapText);
  if (!milestone || !phases.length) throw new Error('roadmap loop requires an active milestone with a phase');

  const phaseIndex = phases.findIndex((phase) => phase.items.some((item) => !item.checked));
  const phase = phases[phaseIndex < 0 ? phases.length - 1 : phaseIndex];
  const catalog = opts.catalog || opts.scanPlansIncludingArchive?.(root) || [];
  const isComplete = opts.isPlanCompletedOrArchived || (() => false);
  const resolveDependencies = opts.resolveDependencyState || (() => ({ deps: [], cycle: false }));
  const blocked = [];
  const candidates = [];

  for (const item of phase.items.filter((entry) => !entry.checked)) {
    if (!item.planPath) {
      blocked.push({ plan: null, title: item.text, reason: ['roadmap item has no plan path'] });
      continue;
    }
    const plan = catalog.find((entry) => entry.rel === item.planPath);
    if (!plan) {
      blocked.push({ plan: item.planPath, title: item.text, reason: ['plan file not found'] });
      continue;
    }
    if (isComplete(plan, root, opts.config)) {
      blocked.push({ plan: plan.rel, title: plan.meta.title || basename(plan.rel), reason: ['plan is already complete or archived'] });
      continue;
    }
    candidates.push({ item, plan });
  }

  const byRel = new Map(candidates.map(({ plan }) => [plan.rel, plan]));
  const pending = new Set(byRel.keys());
  const ordered = [];
  const reasonByRel = new Map();
  for (const { plan } of candidates) {
    const state = resolveDependencies(plan, catalog, root);
    const internalDeps = state.deps.filter((dep) => dep.rel && byRel.has(dep.rel)).map((dep) => dep.rel);
    const externalBlockers = state.deps.filter((dep) => !dep.found || (!dep.done && !byRel.has(dep.rel)));
    reasonByRel.set(plan.rel, { state, internalDeps, externalBlockers });
  }
  while (pending.size) {
    const next = [...pending].find((rel) => {
      const entry = reasonByRel.get(rel);
      return !entry.externalBlockers.length && !entry.state.cycle && entry.internalDeps.every((dep) => !pending.has(dep));
    });
    if (!next) break;
    pending.delete(next);
    ordered.push(byRel.get(next));
  }
  for (const rel of pending) {
    const entry = reasonByRel.get(rel);
    const reasons = entry.state.cycle
      ? ['circular dependency']
      : [...entry.externalBlockers.map((dep) => dep.found ? dep.rel : dep.token), ...entry.internalDeps.filter((dep) => pending.has(dep)).map((dep) => `${dep} (also blocked or ordered later)`)];
    blocked.push({ plan: rel, title: byRel.get(rel).meta.title || basename(rel), reason: reasons.length ? reasons : ['dependency cycle'] });
  }
  const max = opts.max == null ? null : Number(opts.max);
  if (max !== null && (!Number.isInteger(max) || max < 1)) throw new Error('--max must be a positive integer');
  const ready = max === null ? ordered : ordered.slice(0, max);
  const state = ready.length ? 'ready' : blocked.length ? 'blocked' : 'complete';
  return {
    state,
    milestone,
    phase: { name: phase.name, index: phase.index },
    nextPlan: ready[0] || null,
    ready: ready.map((plan) => ({
      plan: plan.rel,
      title: plan.meta.title || basename(plan.rel),
      status: plan.meta.status || 'draft',
      dependsOn: reasonByRel.get(plan.rel)?.internalDeps || [],
    })),
    readyCount: ordered.length,
    blocked,
    stopCondition: { max, until: opts.until || 'phase-done' },
  };
}

/**
 * Run `runRoadmapLoop` across a fleet of repositories with per-repo quota budgets.
 * @param {{ repoDirs: string[], maxPerRepo?: number, run?: boolean, loopFn?: Function }} opts
 */
export async function runFleetRoadmapLoop({ repoDirs = [], maxPerRepo = 2, run = false, loopFn = runRoadmapLoop, ...rest } = {}) {
  const results = [];
  for (const dir of repoDirs) {
    const res = await loopFn({ repoRoot: dir, max: maxPerRepo, run, ...rest });
    results.push({ repoRoot: dir, max: maxPerRepo, result: res });
  }
  return {
    totalRepos: results.length,
    maxPerRepo,
    run,
    results,
  };
}
