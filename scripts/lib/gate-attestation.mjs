import { createHash } from 'node:crypto';

export const ATTESTATION_SCHEMA_VERSION = 'adw-attestation/v1';
export const IN_TOTO_STATEMENT_TYPE = 'https://in-toto.io/Statement/v1';
export const ADW_PREDICATE_TYPE = 'https://adw.dev/attestation/v1';

function sha256Hex(value) {
  return createHash('sha256').update(String(value ?? ''), 'utf8').digest('hex');
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]));
  }
  return value;
}

function canonicalPayload(attestation) {
  return JSON.stringify({
    schemaVersion: attestation.schemaVersion,
    planPath: attestation.planPath,
    planSha256: attestation.planSha256,
    commitSha: attestation.commitSha,
    review: {
      reviewerId: attestation.review?.reviewerId ?? null,
      verdict: attestation.review?.verdict ?? null,
    },
    tests: canonicalize(attestation.tests ?? {}),
    sarifStatus: attestation.sarifStatus ?? 'pass',
    timestamp: attestation.timestamp ?? null,
  });
}

/**
 * Build a deterministic, tamper-evident SHA-256 verification attestation manifest.
 */
export function buildGateAttestation({
  planPath,
  planContent = '',
  commitSha = '',
  reviewerId = null,
  verdict = null,
  testSummary = {},
  sarifStatus = 'pass',
  timestamp = new Date().toISOString(),
} = {}) {
  const base = {
    schemaVersion: ATTESTATION_SCHEMA_VERSION,
    planPath: String(planPath || '').replace(/\\/g, '/'),
    planSha256: sha256Hex(planContent),
    commitSha: String(commitSha || ''),
    review: {
      reviewerId: reviewerId ?? null,
      verdict: verdict ?? null,
    },
    tests: testSummary && typeof testSummary === 'object' ? { ...testSummary } : {},
    sarifStatus: String(sarifStatus || 'pass'),
    timestamp,
  };
  return {
    ...base,
    attestationSha256: sha256Hex(canonicalPayload(base)),
  };
}

/** Wrap an ADW manifest in an in-toto Statement v1 envelope. */
export function buildInTotoStatement(attestation) {
  if (!attestation || typeof attestation !== 'object' || Array.isArray(attestation)) {
    throw new TypeError('attestation must be an object');
  }
  if (!attestation.planPath || !attestation.planSha256) {
    throw new TypeError('attestation must include planPath and planSha256');
  }
  return {
    _type: IN_TOTO_STATEMENT_TYPE,
    subject: [{ name: attestation.planPath, digest: { sha256: attestation.planSha256 } }],
    predicateType: ADW_PREDICATE_TYPE,
    predicate: attestation,
  };
}

function verifyRawAttestation(attestation, { planContent, commitSha } = {}) {
  if (!attestation || typeof attestation !== 'object' || Array.isArray(attestation)) {
    return { ok: false, errors: ['attestation must be an object'] };
  }
  const errors = [];
  if (attestation.schemaVersion !== ATTESTATION_SCHEMA_VERSION) {
    errors.push(`unexpected schemaVersion: ${attestation.schemaVersion}`);
  }
  const expectedDigest = sha256Hex(canonicalPayload(attestation));
  if (attestation.attestationSha256 !== expectedDigest) {
    errors.push('attestationSha256 mismatch (manifest modified)');
  }
  if (planContent !== undefined && attestation.planSha256 !== sha256Hex(planContent)) {
    errors.push('planSha256 mismatch (plan content modified)');
  }
  if (commitSha !== undefined) {
    if (!String(commitSha || '').trim()) {
      errors.push('expected commitSha could not be resolved');
    } else if (attestation.commitSha !== commitSha) {
      errors.push(`commitSha mismatch (expected ${commitSha}, got ${attestation.commitSha || ''})`);
    }
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Verify the integrity of an `adw-attestation/v1` manifest (and optionally its source plan content).
 */
export function verifyGateAttestation(input, { planContent, commitSha } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['attestation must be an object'] };
  }
  if ('_type' in input || 'predicateType' in input) {
    const errors = [];
    if (input._type !== IN_TOTO_STATEMENT_TYPE) {
      errors.push(`unexpected in-toto _type: ${input._type}`);
    }
    if (input.predicateType !== ADW_PREDICATE_TYPE) {
      errors.push(`unexpected predicateType: ${input.predicateType}`);
    }
    if (!Array.isArray(input.subject) || input.subject.length === 0 ||
        input.subject[0]?.digest?.sha256 !== input.predicate?.planSha256) {
      errors.push('subject[0].digest.sha256 mismatch (must match predicate.planSha256)');
    }
    const predicateResult = verifyRawAttestation(input.predicate, { planContent, commitSha });
    errors.push(...predicateResult.errors);
    return { ok: errors.length === 0, errors };
  }
  return verifyRawAttestation(input, { planContent, commitSha });
}
