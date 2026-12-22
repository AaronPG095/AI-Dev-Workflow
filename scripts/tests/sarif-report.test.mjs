import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SARIF_SCHEMA,
  SARIF_VERSION,
  buildSarifLog,
  hygieneToSarifFindings,
  invariantsToSarifFindings,
} from '../lib/sarif-report.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const ticketCli = join(repoRoot, 'scripts', 'ticket.mjs');

test('buildSarifLog emits valid SARIF 2.1.0 schema with deduplicated rules and locations', () => {
  const log = buildSarifLog({
    toolName: 'ADW',
    toolVersion: '8.0.0',
    findings: [
      { ruleId: 'adw/test', level: 'error', message: 'boom', file: 'src\\a.js', line: 12 },
      { ruleId: 'adw/test', level: 'warning', message: 'second' },
    ],
  });
  assert.equal(log.$schema, SARIF_SCHEMA);
  assert.equal(log.version, SARIF_VERSION);
  assert.equal(log.runs.length, 1);
  assert.equal(log.runs[0].tool.driver.rules.length, 1);
  assert.equal(log.runs[0].results.length, 2);
  assert.equal(log.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri, 'src/a.js');
  assert.equal(log.runs[0].results[0].locations[0].physicalLocation.region.startLine, 12);
});

test('hygieneToSarifFindings and invariantsToSarifFindings map severities and line locations', () => {
  const hf = hygieneToSarifFindings({ issues: ['bad'], warnings: ['warn'] });
  assert.equal(hf.length, 2);
  assert.equal(hf[0].level, 'error');
  assert.equal(hf[1].level, 'warning');

  const inv = invariantsToSarifFindings({
    failures: ['noSecretsPatterns: potential secret in scripts/foo.mjs:42'],
  });
  assert.equal(inv.length, 1);
  assert.equal(inv[0].file, 'scripts/foo.mjs');
  assert.equal(inv[0].line, 42);
});

test('hygiene --sarif and doctor --sarif emit valid SARIF 2.1.0 JSON', () => {
  const hygOut = JSON.parse(execFileSync(process.execPath, [ticketCli, 'hygiene', '--sarif'], {
    cwd: repoRoot,
    encoding: 'utf8',
  }));
  assert.equal(hygOut.version, '2.1.0');
  assert.equal(Array.isArray(hygOut.runs[0].results), true);

  const docOut = JSON.parse(execFileSync(process.execPath, [ticketCli, 'doctor', '--sarif'], {
    cwd: repoRoot,
    encoding: 'utf8',
  }));
  assert.equal(docOut.version, '2.1.0');
  assert.equal(Array.isArray(docOut.runs[0].results), true);
});
