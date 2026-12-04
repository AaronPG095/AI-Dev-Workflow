const CATEGORIES = new Set(['commit_msg', 'log_trim', 'classify']);
const RECEIPT_FIELDS = new Set([
  'phase', 'category', 'provider', 'model', 'transport', 'privacy', 'status', 'reason', 'timestamp',
]);

const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;
const validLabels = (labels) => Array.isArray(labels) && labels.length > 0
  && labels.every((label) => nonEmpty(label) && label === label.trim() && !/[\r\n\u2028\u2029]/u.test(label))
  && new Set(labels).size === labels.length;

function codexOffload(config) {
  return config?.agentic?.modelProfiles?.codex?.offload;
}

/** Resolve the task against the configured Codex allowlist and privacy policy. */
export function resolveCodexSupportTask(config, category) {
  const offload = codexOffload(config);
  if (!CATEGORIES.has(category)) return { eligible: false, reason: 'unsupported_category' };
  if (!Array.isArray(offload?.tasks) || !offload.tasks.includes(category)) {
    return { eligible: false, reason: 'not_in_codex_allowlist' };
  }
  if (offload.privacy !== 'local') return { eligible: false, reason: 'privacy_not_local' };
  return { eligible: true, category, privacy: 'local' };
}

function deterministicResult(category, input) {
  if (category === 'commit_msg' && nonEmpty(input?.type) && nonEmpty(input?.summary)) {
    const type = input.type.trim().toLowerCase();
    const scope = nonEmpty(input.scope) ? `(${input.scope.trim()})` : '';
    const breaking = input.breaking === true ? '!' : '';
    const summary = input.summary.trim().replace(/[\r\n\u2028\u2029]+/gu, ' ');
    const subject = `${type}${scope}${breaking}: ${summary}`;
    if (subject.length <= 72 && /^[a-z][a-z0-9-]*\([^\r\n()]+\)!?: .+|^[a-z][a-z0-9-]*!?: .+$/u.test(subject)) {
      return { value: subject };
    }
    return null;
  }

  if (category === 'log_trim' && typeof input?.text === 'string' && Number.isInteger(input.maxChars) && input.maxChars > 0) {
    const source = input.text.replace(/\r\n/g, '\n');
    const lines = source.split('\n');
    const keptReversed = [];
    let keptLength = 0;
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const separatorLength = keptReversed.length > 0 ? 1 : 0;
      const nextLength = keptLength + separatorLength + lines[index].length;
      if (nextLength > input.maxChars) break;
      keptReversed.push(lines[index]);
      keptLength = nextLength;
    }
    const value = keptReversed.reverse().join('\n');
    if (!nonEmpty(value)) return null;
    return { value, truncated: value !== source };
  }

  if (category === 'classify' && Array.isArray(input?.rules) && validLabels(input.allowedLabels)) {
    const rule = input.rules.find((candidate) => candidate && input.value === candidate.when && input.allowedLabels.includes(candidate.label));
    if (rule) return { value: [rule.label] };
  }
  return null;
}

/** Prefer a deterministic transform; otherwise return a request for the host to send to MCP. */
export function prepareCodexSupportRequest({ config, category, input }) {
  const policy = resolveCodexSupportTask(config, category);
  if (!policy.eligible) return { eligible: false, reason: policy.reason, fallback: 'continue_in_codex' };

  const transformed = deterministicResult(category, input);
  if (transformed) {
    const validation = validateCodexSupportResult({
      category,
      output: transformed.value,
      allowedLabels: input.allowedLabels,
      maxChars: input.maxChars,
      sourceText: input.text,
    });
    if (validation.accepted) return { eligible: true, mode: 'script', category, privacy: 'local', result: transformed };
  }
  if (!nonEmpty(input?.prompt)) return { eligible: false, reason: 'insufficient_input', fallback: 'continue_in_codex' };

  const request = { task: category, prompt: input.prompt };
  request.privacy = 'local';
  if (category === 'classify') {
    if (!validLabels(input.allowedLabels)) {
      return { eligible: false, reason: 'classify_requires_allowed_labels', fallback: 'continue_in_codex' };
    }
    request.labels = [...input.allowedLabels];
  }
  return {
    eligible: true,
    mode: 'mcp_request',
    tool: 'offload_llm',
    category,
    privacy: 'local',
    request,
    transportInvoked: false,
  };
}

/** Validate provider output against the selected support-task contract. */
export function validateCodexSupportResult({ category, output, allowedLabels, maxChars, sourceText, routerAvailable = true }) {
  if (!CATEGORIES.has(category)) return { accepted: false, reason: 'unsupported_category', fallback: 'continue_in_codex' };
  if (routerAvailable !== true) return { accepted: false, reason: 'router_unavailable', fallback: 'continue_in_codex' };

  if (category === 'commit_msg') {
    const subject = typeof output === 'string' ? output : '';
    const valid = subject.length > 0 && subject === subject.trim() && subject.length <= 72 && !/[\r\n\u2028\u2029]/u.test(subject)
      && /^[a-z][a-z0-9-]*(?:\([^\r\n()]+\))?!?: .+$/u.test(subject);
    return valid
      ? { accepted: true, value: subject }
      : { accepted: false, reason: 'invalid_commit_msg', fallback: 'continue_in_codex' };
  }

  if (category === 'log_trim') {
    const normalizedSource = typeof sourceText === 'string' ? sourceText.replace(/\r\n/g, '\n') : null;
    const normalizedOutput = typeof output === 'string' ? output.replace(/\r\n/g, '\n') : null;
    const sourceLines = normalizedSource?.split('\n');
    const outputLines = normalizedOutput?.split('\n');
    let sourceIndex = 0;
    const orderedSurvivors = Boolean(sourceLines && outputLines?.some((line) => line.trim())
      && outputLines.every((outputLine) => {
        const foundAt = sourceLines.indexOf(outputLine, sourceIndex);
        if (foundAt < 0) return false;
        sourceIndex = foundAt + 1;
        return true;
      }));
    const valid = typeof output === 'string' && output.length > 0 && Number.isInteger(maxChars)
      && maxChars > 0 && output.length <= maxChars && orderedSurvivors;
    return valid
      ? { accepted: true, value: output }
      : { accepted: false, reason: 'invalid_log_trim', fallback: 'continue_in_codex' };
  }

  const valid = Array.isArray(output) && output.length > 0 && validLabels(allowedLabels)
    && output.every((label) => nonEmpty(label) && allowedLabels.includes(label))
    && new Set(output).size === output.length;
  return valid
    ? { accepted: true, value: [...output] }
    : { accepted: false, reason: 'classification_out_of_set_or_malformed', fallback: 'continue_in_codex' };
}

/** Create separate, metadata-only attempt and acceptance receipts. */
export function createCodexSupportReceipt(metadata) {
  if (!metadata || !['attempt', 'acceptance'].includes(metadata.phase)) throw new TypeError('phase must be attempt or acceptance');
  const receipt = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (RECEIPT_FIELDS.has(key) && value !== undefined && typeof value === 'string') receipt[key] = value;
  }
  receipt.timestamp ??= new Date().toISOString();
  if (!CATEGORIES.has(receipt.category)) throw new TypeError('receipt category is unsupported');
  if (receipt.privacy !== undefined && receipt.privacy !== 'local') throw new TypeError('receipt privacy must be local');
  if (!Number.isFinite(Date.parse(receipt.timestamp)) || new Date(receipt.timestamp).toISOString() !== receipt.timestamp) {
    throw new TypeError('receipt timestamp must be ISO 8601');
  }
  for (const key of ['provider', 'model', 'transport', 'privacy', 'status', 'reason']) {
    if (receipt[key] !== undefined && !/^[A-Za-z0-9_.:/-]{1,100}$/u.test(receipt[key])) {
      throw new TypeError(`receipt ${key} must be a compact metadata token`);
    }
  }
  return receipt;
}

/** Evaluate a fixture policy only; this module never sends remote requests. */
export function evaluateVerifiedFreeFixture(policy, { now = Date.now(), maxPricingAgeMs = 24 * 60 * 60 * 1000 } = {}) {
  const reasons = [];
  if (!Number.isFinite(now) || !Number.isFinite(maxPricingAgeMs) || maxPricingAgeMs < 0) reasons.push('invalid_pricing_time_window');
  if (policy?.approved !== true) reasons.push('explicit_approval_required');
  if (policy?.privacy !== 'local') reasons.push('privacy_must_be_local');
  if (policy?.sensitive !== false) reasons.push('sensitive_or_unknown_input');
  if (!nonEmpty(policy?.provider)) reasons.push('provider_required');
  if (policy?.providerAvailable !== true) reasons.push('provider_unavailable');

  const pricing = policy?.pricing;
  const verifiedAt = typeof pricing?.verifiedAt === 'string' ? Date.parse(pricing.verifiedAt) : NaN;
  if (!Number.isFinite(verifiedAt) || !Number.isFinite(now) || !Number.isFinite(maxPricingAgeMs) || maxPricingAgeMs < 0
    || verifiedAt > now || now - verifiedAt > maxPricingAgeMs) reasons.push('pricing_proof_missing_or_stale');
  if (pricing?.price !== 0) reasons.push('price_not_verified_zero');

  const cap = policy?.cap;
  if (cap?.enforced !== true || cap?.maxCharge !== 0) reasons.push('hard_no_charge_cap_required');
  if (cap?.exhausted !== false || cap?.spent !== 0) reasons.push('no_charge_cap_exhausted');

  return {
    fixtureEligible: reasons.length === 0,
    reasons,
    remoteRequestAllowed: false,
  };
}
