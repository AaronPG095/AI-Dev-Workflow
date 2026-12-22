import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Append a sanitized workflow trajectory step to a local JSONL file.
 * Strips raw prompts/messages by default to keep trajectories safe to replay and share.
 */
export function recordTrajectoryStep(filePath, step = {}) {
  if (!filePath || typeof filePath !== 'string') {
    throw new TypeError('filePath must be a non-empty string');
  }
  const normalized = {
    timestamp: step.timestamp || new Date().toISOString(),
    phase: String(step.phase || 'idle'),
    action: String(step.action || 'unknown'),
    plan_id: step.plan_id ?? step.planId ?? null,
    privacy: step.privacy === 'local' ? 'local' : 'non_sensitive',
    ...(step.tier ? { tier: String(step.tier) } : {}),
    ...(step.verdict ? { verdict: String(step.verdict) } : {}),
    ...(typeof step.usedCloud === 'boolean' ? { usedCloud: step.usedCloud } : {}),
    ok: step.ok !== false,
    ...(Number.isFinite(step.costUsd) ? { costUsd: step.costUsd } : {}),
    ...(Number.isFinite(step.latencyMs) ? { latencyMs: Math.max(0, step.latencyMs) } : {}),
  };
  mkdirSync(dirname(filePath), { recursive: true });
  appendFileSync(filePath, `${JSON.stringify(normalized)}\n`, 'utf8');
  return normalized;
}

/**
 * Read trajectory steps from a JSONL file. Missing files return [].
 * Malformed lines are safely skipped.
 */
export function readTrajectory(filePath) {
  if (!filePath || !existsSync(filePath)) return [];
  const raw = readFileSync(filePath, 'utf8');
  const steps = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) steps.push(parsed);
    } catch {
      // Skip malformed JSONL lines during offline replay.
    }
  }
  return steps;
}

/**
 * Deterministically score a recorded trajectory offline with zero LLM token cost.
 */
export function replayTrajectory(steps = [], { maxCostUsd = Infinity, requirePrivacy = true } = {}) {
  if (!Array.isArray(steps)) {
    throw new TypeError('steps must be an array');
  }
  let totalCostUsd = 0;
  let privacyViolations = 0;
  let passedSteps = 0;
  let failedSteps = 0;
  let openBlock = false;
  const findings = [];

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i] || {};
    const stepFindings = [];

    if (Number.isFinite(step.costUsd)) totalCostUsd += step.costUsd;
    if (requirePrivacy && step.privacy === 'local' && step.usedCloud === true) {
      privacyViolations += 1;
      stepFindings.push(`step[${i}]:privacy-violation`);
    }
    if (step.verdict === 'block') {
      openBlock = true;
    } else if (step.verdict === 'pass') {
      openBlock = false;
    }
    if (step.ok === false) {
      stepFindings.push(`step[${i}]:step-failed:${step.action || 'unknown'}`);
    }

    if (stepFindings.length > 0) {
      failedSteps += 1;
      findings.push(...stepFindings);
    } else {
      passedSteps += 1;
    }
  }

  const roundedCost = Number(totalCostUsd.toFixed(6));
  if (openBlock) {
    findings.push('unresolved-review-block');
  }
  if (Number.isFinite(maxCostUsd) && roundedCost > maxCostUsd) {
    findings.push(`cost-above-budget:${roundedCost}>${maxCostUsd}`);
  }
  if (steps.length > 0 && steps.at(-1)?.ok === false) {
    findings.push('terminal-step-failed');
  }

  return {
    totalSteps: steps.length,
    passedSteps,
    failedSteps,
    ok: findings.length === 0,
    totalCostUsd: roundedCost,
    privacyViolations,
    findings,
  };
}
