import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolveCodexDispatch } from './codex-routing.mjs';

export { resolveCodexDispatch };

export const PLACEHOLDER_REVIEWER_IDS = new Set([
  'codex-sol',
  'codex-luna',
  'codex',
  'claude',
  'gemini',
  'self',
  'manual',
  'agent',
  'reviewer',
  'subagent',
  'none',
  'n/a',
  'auto',
  'unknown',
]);

/**
 * Return true if the reviewer ID is empty or a known static placeholder.
 * @param {string | undefined | null} id
 */
export function isPlaceholderReviewerId(id) {
  if (!id || !String(id).trim()) return true;
  return PLACEHOLDER_REVIEWER_IDS.has(String(id).trim().toLowerCase());
}

/**
 * Recursively scan `codexHome/sessions` for a `.jsonl` session file matching `reviewerId`.
 * @param {string} reviewerId
 * @param {string} codexHome
 */
export function findLocalCodexSession(reviewerId, codexHome, { planRel, verdict } = {}) {
  const sessionsDir = join(codexHome, 'sessions');
  if (!existsSync(sessionsDir)) {
    return { checked: false, found: false };
  }
  const needle = String(reviewerId || '').trim().toLowerCase();
  if (needle.length < 8) {
    return { checked: true, found: false };
  }
  const stack = [sessionsDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries = [];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile()) {
        const lower = entry.name.toLowerCase();
        if ((lower === `${needle}.jsonl` || lower.endsWith(`-${needle}.jsonl`)) && statSync(full).size > 0) {
          try {
            const raw = readFileSync(full, 'utf8');
            const firstLine = raw.split(/\r?\n/, 1)[0];
            const parsed = JSON.parse(firstLine);
            if (parsed && typeof parsed === 'object' && (parsed.type || parsed.timestamp)) {
              const verdictRe = verdict ? new RegExp(`VERDICT:\\s*${verdict}(?!\\|)\\b`, 'i') : /VERDICT:\s*(pass|warn|block)(?!\|)\b/i;
              if (!planRel || (raw.includes(planRel) && verdictRe.test(raw))) {
                return { checked: true, found: true, path: full };
              }
            }
          } catch {}
        }
      }
    }
  }
  return { checked: true, found: false };
}

/**
 * Parse `session id`, `VERDICT`, and `SUMMARY` from `codex exec` output.
 * @param {string} output
 */
export function parseCodexReviewOutput(output, { sessionSource = output } = {}) {
  const text = String(output || '');
  const sessionMatch = String(sessionSource || text).match(/session id:\s*([0-9a-f-]{8,})/i);
  const sessionId = sessionMatch ? sessionMatch[1].trim() : null;

  const verdictMatches = [...text.matchAll(/^VERDICT:[ \t]*(pass|warn|block)[ \t]*$/gim)];
  const lastVerdict = verdictMatches.length > 0 ? verdictMatches[verdictMatches.length - 1] : null;
  const verdict = lastVerdict ? lastVerdict[1].toLowerCase() : null;

  const summaryMatches = [...text.matchAll(/^SUMMARY:\s*(.+)/gim)];
  let summary = summaryMatches.length > 0 ? summaryMatches[summaryMatches.length - 1][1].trim() : null;
  if (!summary && lastVerdict && lastVerdict.index !== undefined) {
    const afterVerdict = text.slice(lastVerdict.index + lastVerdict[0].length).split(/\r?\n/);
    const firstNonEmpty = afterVerdict.map((l) => l.trim()).find((l) => l.length > 0);
    if (firstNonEmpty) summary = firstNonEmpty;
  }

  return { sessionId, verdict, summary };
}

/**
 * Run `codex exec -s read-only` in `repoRoot` with the given review prompt via stdin.
 * @param {{ repoRoot: string, prompt: string, model?: string, reasoning?: string, codexBin?: string, timeoutMs?: number }} opts
 */
export function runCodexExecReview({
  repoRoot,
  prompt,
  model,
  reasoning,
  codexBin = 'codex',
  timeoutMs = 180000,
}) {
  const args = ['exec', '-s', 'read-only', '-C', repoRoot];
  if (model) args.push('-m', model);
  if (reasoning) args.push('-c', `model_reasoning_effort="${reasoning}"`);

  const res = spawnSync(codexBin, args, {
    cwd: repoRoot,
    input: prompt,
    encoding: 'utf8',
    timeout: timeoutMs,
    shell: process.platform === 'win32',
  });

  const combined = `${res.stdout || ''}\n${res.stderr || ''}`;
  return {
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    error: res.error || null,
    observed: { model: null, reasoning: null, status: 'unavailable', source: 'codex-exec' },
    ...parseCodexReviewOutput(res.stdout || '', { sessionSource: combined }),
  };
}
