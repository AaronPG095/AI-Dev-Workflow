import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';

function defaultGit(args, { cwd, allowFail = false } = {}) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch (err) {
    if (allowFail) return '';
    throw err;
  }
}

export const EXECUTION_CONTEXT_SCHEMA = 'adw-context/v1';
export const VALID_PHASES = ['plan', 'implement', 'review', 'ship', 'idle'];
export const VALID_PRIVACY = ['local', 'non_sensitive'];

const DEFAULT_SIBLING_CANDIDATES = {
  'local-llm-router': ['Local-LLM-Router-Proxy', 'local-llm-router'],
  'context-plane': ['Context-Gatekeeper-MCP', 'context-plane'],
};

/**
 * Build a normalized `adw-context/v1` execution context object.
 */
export function buildExecutionContext({
  repoRoot,
  planId = null,
  phase = 'idle',
  revision = 'unknown',
  privacy = 'local',
  budget = {},
  sessionId,
} = {}) {
  const resolvedPhase = VALID_PHASES.includes(phase) ? phase : 'idle';
  const resolvedPrivacy = VALID_PRIVACY.includes(privacy) ? privacy : 'local';
  let resolvedRevision = revision;
  if ((!resolvedRevision || resolvedRevision === 'unknown') && repoRoot && existsSync(repoRoot)) {
    resolvedRevision = defaultGit(['rev-parse', '--short', 'HEAD'], { cwd: repoRoot, allowFail: true }) || 'unknown';
  }
  return {
    schema_version: EXECUTION_CONTEXT_SCHEMA,
    session_id: (sessionId && String(sessionId).trim()) || `adw-${randomUUID().slice(0, 8)}`,
    plan_id: planId ?? null,
    phase: resolvedPhase,
    revision: resolvedRevision || 'unknown',
    privacy: resolvedPrivacy,
    budget: {
      ...(Number.isFinite(budget?.frontier_tokens) ? { frontier_tokens: budget.frontier_tokens } : {}),
      ...(Number.isFinite(budget?.context_tokens) ? { context_tokens: budget.context_tokens } : {}),
    },
  };
}

/**
 * Validate an `adw-context/v1` execution context object.
 */
export function validateExecutionContext(ctx) {
  const errors = [];
  if (!ctx || typeof ctx !== 'object') {
    return { ok: false, errors: ['context must be an object'] };
  }
  if (ctx.schema_version !== EXECUTION_CONTEXT_SCHEMA) {
    errors.push(`schema_version must be ${EXECUTION_CONTEXT_SCHEMA}`);
  }
  if (!ctx.session_id || typeof ctx.session_id !== 'string' || !ctx.session_id.trim()) {
    errors.push('session_id must be a non-empty string');
  }
  if (!VALID_PHASES.includes(ctx.phase)) {
    errors.push(`phase must be one of: ${VALID_PHASES.join(', ')}`);
  }
  if (!VALID_PRIVACY.includes(ctx.privacy)) {
    errors.push(`privacy must be one of: ${VALID_PRIVACY.join(', ')}`);
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Enforce fail-closed local privacy: never allow cloud fallback when `privacy === 'local'`.
 */
export function assertLocalPrivacy(ctx, { localAvailable = false } = {}) {
  if (ctx?.privacy === 'local' && !localAvailable) {
    return { ok: false, reason: 'local-unavailable', allowCloudFallback: false };
  }
  return { ok: true };
}

/**
 * Discover ADW and sibling toolchain repositories (`Local-LLM-Router-Proxy`, `Context-Gatekeeper-MCP`).
 */
export function discoverSiblingTools({ repoRoot, config = {}, gitFn = defaultGit } = {}) {
  const parentDir = resolve(repoRoot, '..');
  const configured = config?.toolchain?.siblings || {};
  const specs = [{ name: 'AI-Dev-Workflow', candidates: [repoRoot] }];

  for (const [key, defaults] of Object.entries(DEFAULT_SIBLING_CANDIDATES)) {
    const override = configured[key];
    const names = Array.isArray(override)
      ? override
      : override
        ? [override, ...defaults]
        : defaults;
    specs.push({
      name: key,
      candidates: names.map((n) => (resolve(n) === n ? n : join(parentDir, n))),
    });
  }

  return specs.map(({ name, candidates }) => {
    const foundDir = candidates.find((d) => existsSync(d));
    if (!foundDir) {
      return { name, dir: candidates[0], present: false };
    }
    const branch = gitFn(['symbolic-ref', '--short', 'HEAD'], { cwd: foundDir, allowFail: true }) || '(detached)';
    const head = gitFn(['rev-parse', '--short', 'HEAD'], { cwd: foundDir, allowFail: true }) || 'unknown';
    const dirty = Boolean(gitFn(['status', '--porcelain'], { cwd: foundDir, allowFail: true }));
    return { name, dir: foundDir, present: true, branch, head, dirty };
  });
}

/**
 * Discover ContextPlane and Local LLM Router capabilities with graceful degradation.
 */
export function discoverToolchainCapabilities({ repoRoot, config = {}, gitFn = defaultGit, localAvailable } = {}) {
  const discovered = discoverSiblingTools({ repoRoot, config, gitFn });
  const routerTool = discovered.find((r) => r.name === 'local-llm-router') || { present: false, dir: null };
  const planeTool = discovered.find((r) => r.name === 'context-plane') || { present: false, dir: null };
  const resolvedLocalAvailable = localAvailable !== undefined ? Boolean(localAvailable) : Boolean(routerTool.present);

  return {
    schema_version: EXECUTION_CONTEXT_SCHEMA,
    contextPlane: {
      available: Boolean(planeTool.present),
      degraded: !planeTool.present,
      dir: planeTool.dir || null,
      ...(planeTool.present ? { branch: planeTool.branch, head: planeTool.head, dirty: planeTool.dirty } : {}),
      capabilities: planeTool.present ? ['repo_map', 'symbol_outline', 'read_symbol', 'run_compact'] : [],
    },
    router: {
      available: Boolean(routerTool.present),
      degraded: !routerTool.present,
      dir: routerTool.dir || null,
      ...(routerTool.present ? { branch: routerTool.branch, head: routerTool.head, dirty: routerTool.dirty } : {}),
      localAvailable: resolvedLocalAvailable,
      capabilities: routerTool.present ? ['offload_llm', 'local_privacy'] : [],
    },
  };
}
