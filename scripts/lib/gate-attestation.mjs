import { createHash } from 'node:crypto';

export const ATTESTATION_SCHEMA_VERSION = 'adw-attestation/v1';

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

/**
 * Verify the integrity of an `adw-attestation/v1` manifest (and optionally its source plan content).
 */
export function verifyGateAttestation(attestation, { planContent } = {}) {
  if (!attestation || typeof attestation !== 'object') {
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
  return { ok: errors.length === 0, errors };
}
