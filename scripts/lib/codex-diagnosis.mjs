import { prepareCodexSupportRequest, validateCodexSupportResult } from './codex-support-routing.mjs';

const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;
const FAILURE_LINE = /(?:AssertionError|ERR_ASSERTION|\bexpected\b|\bactual\b|\bnot ok\b|\bfailed\b|\bfailure\b|\berror\b)/iu;
const SPECIFIC_LINE = /(?:AssertionError|ERR_ASSERTION|\bexpected\b|\bactual\b)/iu;

/** Remove only Gatekeeper's line-number envelope; the artifact keeps the complete original bytes. */
export function normalizeGatekeeperChunk(chunk) {
  if (typeof chunk !== 'string') return '';
  const lines = chunk.replace(/\r\n/gu, '\n').split('\n');
  if (/^\[art_[A-Za-z0-9_-]+ mode=(?:line_range|query)\b/u.test(lines[0] || '')) lines.shift();
  return lines.map((line) => line.replace(/^(?:\*?L\d+: | L\d+: )/u, '')).join('\n');
}

/** Read a TAP 13 failure record, preserving blank lines and marking open or oversized blocks. */
function extractTapFailure(lines, maxChars) {
  const failure = lines.findIndex((line) => /^\s*not ok \d+(?:\s|$)/u.test(line));
  if (failure < 0) return null;
  const tapRecord = lines[failure + 1]?.trim() === '---'
    || lines.slice(0, failure).some((line) => /^\s*(?:TAP version \d+|# Subtest:)/u.test(line));
  if (!tapRecord) return null;

  let start = failure;
  if (start > 0 && /^\s*# Subtest:/u.test(lines[start - 1])) start -= 1;

  const end = lines.findIndex((line, index) => index > failure && /^\s*\.\.\.\s*$/u.test(line));
  if (lines[failure + 1]?.trim() !== '---' || end < 0) return { complete: false };

  const excerpt = lines.slice(start, end + 1).join('\n').trim();
  return nonEmpty(excerpt) && excerpt.length <= maxChars ? { complete: true, excerpt } : { complete: false };
}

/** Select exact failure lines first; retain the Gatekeeper artifact as the raw evidence source. */
export function extractCodexDiagnosisEvidence({ exitCode, rawText, artifactId, maxChars = 4000 }) {
  if (!Number.isInteger(exitCode)) return { eligible: false, reason: 'invalid_exit_code' };
  if (typeof rawText !== 'string') return { eligible: false, reason: 'raw_evidence_unavailable', exitCode, artifactId: artifactId ?? null };
  const rawEvidence = rawText.replace(/\r\n/gu, '\n');
  const base = { exitCode, artifactId: nonEmpty(artifactId) ? artifactId : null, rawEvidenceAvailable: true };
  if (exitCode === 0) return { ...base, status: 'passed', evidence: '' };

  if (!Number.isInteger(maxChars) || maxChars < 1) return { ...base, status: 'failed', evidence: '', ambiguous: true, reason: 'invalid_evidence_limit' };
  const lines = rawEvidence.split('\n');
  const tapFailure = extractTapFailure(lines, maxChars);
  if (tapFailure?.complete) return { ...base, status: 'failed', evidence: tapFailure.excerpt, ambiguous: false, selection: 'tap_failure' };
  if (tapFailure) return { ...base, status: 'failed', evidence: '', ambiguous: true, reason: 'incomplete_tap_failure', sourceText: rawEvidence };
  const specific = lines.findIndex((line) => SPECIFIC_LINE.test(line));
  const marker = specific >= 0 ? specific : lines.findIndex((line) => FAILURE_LINE.test(line));
  if (marker >= 0) {
    let start = marker;
    if (start > 0 && /\bnot ok\b|\bFAIL(?:ED)?\b/iu.test(lines[start - 1])) start -= 1;
    const selected = [];
    for (let index = start; index < lines.length; index += 1) {
      const line = lines[index];
      if (index > marker && line.trim() === '' && selected.length > 0) break;
      selected.push(line);
      if (index > marker && selected.filter((item) => /^\s*at\s/iu.test(item)).length >= 3) break;
      if (selected.join('\n').length > maxChars) break;
    }
    const evidence = selected.join('\n').trim();
    if (nonEmpty(evidence) && evidence.length <= maxChars) {
      return { ...base, status: 'failed', evidence, ambiguous: false, selection: specific >= 0 ? 'specific_failure' : 'failure_marker' };
    }
  }

  return { ...base, status: 'failed', evidence: '', ambiguous: true, reason: 'no_unambiguous_failure_excerpt', sourceText: rawEvidence };
}

/** Request local log trimming only when deterministic selection cannot isolate the failure. */
export function prepareCodexDiagnosisFallback({ config, diagnosis, maxChars = 4000 }) {
  if (diagnosis?.status !== 'failed' || diagnosis.ambiguous !== true || typeof diagnosis.sourceText !== 'string') {
    return { eligible: false, reason: 'fallback_not_needed' };
  }
  const prepared = prepareCodexSupportRequest({
    config,
    category: 'log_trim',
    input: {
      prompt: `Trim this test failure log to at most ${maxChars} characters. Keep exact source lines in original order. Prefer the first assertion mismatch (expected/actual) and its stack frames. Do not summarize, invent, or remove the mismatch. Return only the selected lines.\n\n${diagnosis.sourceText}`,
    },
  });
  return prepared.mode === 'mcp_request'
    ? { ...prepared, maxChars, sourceText: diagnosis.sourceText, exitCode: diagnosis.exitCode, artifactId: diagnosis.artifactId }
    : prepared;
}

/** Accept a router trim only if it stays within the limit and reproduces ordered source lines. */
export function validateCodexDiagnosisFallback({ output, sourceText, maxChars, routerAvailable = true }) {
  return validateCodexSupportResult({ category: 'log_trim', output, sourceText, maxChars, routerAvailable });
}
