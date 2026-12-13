import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const ROLES = ['planner', 'builder', 'fixer', 'reviewer'];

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
