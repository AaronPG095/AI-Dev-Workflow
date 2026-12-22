export const SARIF_SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';
export const SARIF_VERSION = '2.1.0';

const ALLOWED_LEVELS = new Set(['error', 'warning', 'note']);

/**
 * Build a SARIF 2.1.0 JSON log object for native GitHub PR inline annotations
 * and Code Scanning ingestion.
 */
export function buildSarifLog({
  toolName = 'ADW',
  toolVersion = '8.0.0',
  findings = [],
} = {}) {
  if (!Array.isArray(findings)) {
    throw new TypeError('findings must be an array');
  }
  const rulesById = new Map();
  const results = findings.map((finding) => {
    const ruleId = String(finding?.ruleId || 'adw/finding');
    const level = ALLOWED_LEVELS.has(finding?.level) ? finding.level : 'warning';
    const message = String(finding?.message || ruleId);
    if (!rulesById.has(ruleId)) {
      rulesById.set(ruleId, {
        id: ruleId,
        shortDescription: { text: message.slice(0, 120) },
      });
    }
    const result = {
      ruleId,
      level,
      message: { text: message },
    };
    if (finding?.file) {
      const region = Number.isInteger(finding.line) && finding.line > 0
        ? { startLine: finding.line }
        : undefined;
      result.locations = [{
        physicalLocation: {
          artifactLocation: { uri: String(finding.file).replace(/\\/g, '/') },
          ...(region ? { region } : {}),
        },
      }];
    }
    return result;
  });

  return {
    $schema: SARIF_SCHEMA,
    version: SARIF_VERSION,
    runs: [{
      tool: {
        driver: {
          name: toolName,
          version: toolVersion,
          rules: [...rulesById.values()],
        },
      },
      results,
    }],
  };
}

/**
 * Convert `checkHygiene()` output into normalized SARIF findings.
 */
export function hygieneToSarifFindings(hygiene = {}) {
  const findings = [];
  for (const issue of hygiene.issues || []) {
    findings.push({ ruleId: 'adw/hygiene-error', level: 'error', message: String(issue) });
  }
  for (const warning of hygiene.warnings || []) {
    findings.push({ ruleId: 'adw/hygiene-warning', level: 'warning', message: String(warning) });
  }
  return findings;
}

/**
 * Convert `runInvariants()` output into normalized SARIF findings.
 */
export function invariantsToSarifFindings(invariants = {}) {
  const findings = [];
  for (const failure of invariants.failures || []) {
    const text = String(failure);
    const lineMatch = text.match(/in\s+([^\s:]+):(\d+)/);
    findings.push({
      ruleId: 'adw/invariant-violation',
      level: 'error',
      message: text,
      ...(lineMatch ? { file: lineMatch[1], line: Number(lineMatch[2]) } : {}),
    });
  }
  return findings;
}
