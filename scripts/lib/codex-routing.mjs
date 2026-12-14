import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const ROLES = ['planner', 'builder', 'fixer', 'reviewer'];
const REASONING_EFFORTS = new Set(['low', 'medium', 'high', 'xhigh']);

export function loadCanonicalCodexProfile(configPath = join(scriptDir, '..', 'ticket.config.json')) {
  let config;
  try {
    config = JSON.parse(readFileSync(configPath, 'utf8'));
  } catch (error) {
    throw new Error(`canonical Codex policy unavailable at ${configPath}: ${error.message}`);
  }
  const profile = config?.agentic?.modelProfiles?.codex;
  for (const role of ROLES) {
    if (typeof profile?.models?.[role] !== 'string' || !profile.models[role].trim()) {
      throw new Error(`canonical Codex policy missing models.${role} in ${configPath}`);
    }
    if (profile?.reasoning?.[role] !== 'medium') {
      throw new Error(`canonical Codex policy reasoning.${role} in ${configPath} must be "medium"`);
    }
  }
  if (profile.offload?.privacy !== 'local') {
    throw new Error(`canonical Codex policy offload.privacy in ${configPath} must be "local"`);
  }
  return profile;
}

export function resolveCodexProfile({ targetConfig, canonicalConfigPath } = {}) {
  const expected = loadCanonicalCodexProfile(canonicalConfigPath);
  const target = targetConfig?.agentic?.modelProfiles?.codex;
  if (target === undefined) return expected;
  if (target === null || typeof target !== 'object' || Array.isArray(target)) {
    throw new Error(`Codex profile conflict: agentic.modelProfiles.codex from target scripts/ticket.config.json has malformed value ${JSON.stringify(target)}; expected an object with models, reasoning and offload matching bundled scripts/ticket.config.json`);
  }

  for (const field of ['complexExecution', 'escalation', 'optIn']) {
    if (Object.hasOwn(target, field)) {
      throw new Error(`Codex profile conflict: agentic.modelProfiles.codex.${field} from target scripts/ticket.config.json; expected absent under canonical policy`);
    }
  }
  for (const role of ROLES) {
    for (const [section, value] of [['models', expected.models[role]], ['reasoning', expected.reasoning[role]]]) {
      const actual = target?.[section]?.[role];
      if (actual !== value) {
        const shown = actual === undefined ? '<missing>' : JSON.stringify(actual);
        throw new Error(`Codex profile conflict: agentic.modelProfiles.codex.${section}.${role} from target scripts/ticket.config.json is ${shown}; expected ${JSON.stringify(value)} from bundled scripts/ticket.config.json`);
      }
    }
  }
  if (target.offload?.privacy !== expected.offload.privacy ||
      JSON.stringify(target.offload?.tasks) !== JSON.stringify(expected.offload.tasks)) {
    throw new Error(`Codex profile conflict: agentic.modelProfiles.codex.offload from target scripts/ticket.config.json is ${JSON.stringify(target.offload)}; expected ${JSON.stringify(expected.offload)} from bundled scripts/ticket.config.json`);
  }
  return expected;
}

export function resolveCodexDispatch({
  role, task = '', targetConfig, canonicalConfigPath, approval, requested, observed, adapter = 'unknown', revision = 'unknown', now = Date.now(),
} = {}) {
  const normalizedRole = String(role || '').trim().toLowerCase();
  if (!ROLES.includes(normalizedRole)) throw new Error(`unknown Codex role ${JSON.stringify(role)}`);
  const profile = resolveCodexProfile({ targetConfig, canonicalConfigPath });
  const canonicalModel = profile.models[normalizedRole];
  const canonicalReasoning = profile.reasoning[normalizedRole];
  const requestedModel = requested?.model ?? canonicalModel;
  const requestedReasoning = requested?.reasoning ?? canonicalReasoning;
  if ((requestedModel !== canonicalModel || requestedReasoning !== canonicalReasoning) && approval == null) {
    throw new Error('Codex dispatch override denied: model and reasoning require a matching scoped user approval');
  }
  let model = canonicalModel;
  let reasoning = canonicalReasoning;
  let exception = null;

  if (approval !== undefined && approval !== null) {
    const taskId = String(task || '').trim();
    const expiresAt = typeof approval.expiresAt === 'string' ? Date.parse(approval.expiresAt) : NaN;
    const nowMs = now instanceof Date ? now.getTime() : typeof now === 'string' ? Date.parse(now) : Number(now);
    const allowedModels = new Set(Object.values(profile.models));
    if (!taskId || approval.task !== taskId || approval.role !== normalizedRole ||
        approval.approvedBy !== 'user' || typeof approval.approvalId !== 'string' || !approval.approvalId.trim() ||
        typeof approval.model !== 'string' || !allowedModels.has(approval.model) ||
        !REASONING_EFFORTS.has(approval.reasoning) || !Number.isFinite(expiresAt) || !Number.isFinite(nowMs) || expiresAt <= nowMs) {
      throw new Error(`Codex dispatch exception denied: approval must match task, role, an available canonical model and supported effort, identify user approval, and have a future expiry`);
    }
    model = approval.model;
    reasoning = approval.reasoning;
    if (requestedModel !== model || requestedReasoning !== reasoning) {
      throw new Error('Codex dispatch exception denied: requested model and effort must exactly match the scoped approval');
    }
    if (model !== canonicalModel || reasoning !== canonicalReasoning) {
      exception = {
        approvalId: approval.approvalId,
        approvedBy: approval.approvedBy,
        task: taskId,
        role: normalizedRole,
        model,
        reasoning,
        expiresAt: new Date(expiresAt).toISOString(),
      };
    }
  }

  const observedModel = typeof observed?.model === 'string' && observed.model.trim() ? observed.model : null;
  const observedReasoning = typeof observed?.reasoning === 'string' && observed.reasoning.trim() ? observed.reasoning : null;
  const observedSource = typeof observed?.source === 'string' && observed.source.trim() ? observed.source : 'none';
  const hasObservation = observedModel !== null || observedReasoning !== null;
  const observedMismatch = (observedModel !== null && observedModel !== model) ||
    (observedReasoning !== null && observedReasoning !== reasoning);
  const result = {
    role: normalizedRole,
    task: String(task || ''),
    model,
    reasoning,
    requested: { model, reasoning },
    observed: {
      model: observedModel,
      reasoning: observedReasoning,
      source: observedSource,
      status: observedMismatch ? 'mismatch' : hasObservation ? 'reported' : 'unavailable',
    },
    adapter,
    revision,
    exception,
  };
  if (observedMismatch) {
    result.mismatch = { requested: result.requested, observed: result.observed };
  }
  return result;
}

/**
 * Serialize prompt safely for codex_exec without truncating multi-line or Windows paths.
 */
export function serializeCodexPrompt({ instruction = '', skillPaths = [], planPath = '', workdir = '' } = {}) {
  const parts = [];
  if (workdir) parts.push(`Workdir: ${String(workdir).replace(/\\/g, '/')}`);
  if (skillPaths.length > 0) parts.push(`Skills: ${skillPaths.join(', ')}`);
  if (planPath) parts.push(`Plan: ${String(planPath).replace(/\\/g, '/')}`);
  if (instruction) parts.push(String(instruction));
  return parts.join('\n\n');
}

/**
 * Validate a codex_exec payload for low-tier orchestrators.
 */
export function validateCodexExecPayload(payload = {}) {
  const errors = [];
  if (!payload.workdir || !String(payload.workdir).trim()) errors.push('Missing explicit workdir');
  if (!payload.model || !String(payload.model).trim()) errors.push('Missing explicit model');
  if (!payload.reasoning_effort || !REASONING_EFFORTS.has(payload.reasoning_effort)) errors.push('Missing or invalid reasoning_effort');
  if (!payload.sandbox || !String(payload.sandbox).trim()) errors.push('Missing explicit sandbox');
  if (!payload.prompt || !String(payload.prompt).trim()) errors.push('Missing prompt');
  return { valid: errors.length === 0, errors };
}

/**
 * Build a deterministic thin-orchestrator dispatch payload.
 */
export function buildThinOrchestratorDispatch({
  workdir,
  model = 'gpt-6-luna',
  reasoning_effort = 'medium',
  sandbox = 'workspace-write',
  skillPaths = [],
  planPath = '',
  instruction = '',
} = {}) {
  const prompt = serializeCodexPrompt({ instruction, skillPaths, planPath, workdir });
  const payload = { cwd: workdir, workdir, model, reasoning_effort, sandbox, prompt };
  const check = validateCodexExecPayload(payload);
  if (!check.valid) {
    throw new Error(`Invalid codex_exec payload: ${check.errors.join('; ')}`);
  }
  return payload;
}
