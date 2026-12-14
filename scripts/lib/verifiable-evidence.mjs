import { createHash } from 'node:crypto';

function digestInputs(payload) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function createProvenanceRecord({ revision, acceptanceCriteria = [], env = {}, resultDigest = '' } = {}) {
  const inputs = { revision, acceptanceCriteria, env, resultDigest };
  return { ...inputs, inputDigest: digestInputs(inputs) };
}

export function verifyProvenanceRecord(record, currentInputs) {
  if (!record || !record.inputDigest) return { ok: false, reason: 'missing-digest' };
  const expected = digestInputs(currentInputs);
  if (record.inputDigest !== expected) return { ok: false, reason: 'altered-inputs' };
  return { ok: true, reason: 'ok' };
}

export function verifyReviewProvenance({ review, authorId, currentRevision } = {}) {
  if (!review || !review.reviewerId || review.authenticated !== true) {
    return { ok: false, reason: 'unauthenticated-review' };
  }
  if (review.reviewerId === authorId) {
    return { ok: false, reason: 'self-review' };
  }
  if (review.revision && currentRevision && review.revision !== currentRevision) {
    return { ok: false, reason: 'stale-approval' };
  }
  return { ok: true, reason: 'ok' };
}

export function checkContractCompatibility({ providerFields = [], consumers = [] } = {}) {
  const provided = new Set(providerFields);
  const breaking = [];
  for (const c of consumers) {
    const missing = (c.requiredFields || []).filter((f) => !provided.has(f));
    if (missing.length > 0) {
      breaking.push({ consumer: c.name, missingFields: missing });
    }
  }
  return { compatible: breaking.length === 0, breaking };
}

export function rehearseRelease({ verifiedResults = [], openRisks = [], rollbackOk = true, forwardFixRequired = false } = {}) {
  return {
    readOnly: true,
    verifiedCount: verifiedResults.length,
    openRisks,
    rollbackOk,
    forwardFixRequired,
    recoveryStrategy: rollbackOk ? 'rollback' : forwardFixRequired ? 'forward-fix' : 'manual',
  };
}
