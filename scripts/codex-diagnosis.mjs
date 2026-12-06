#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { extractCodexDiagnosisEvidence, normalizeGatekeeperChunk, prepareCodexDiagnosisFallback, validateCodexDiagnosisFallback } from './lib/codex-diagnosis.mjs';
import { callLocalRouter } from './lib/codex-diagnosis-mcp.mjs';

const CHECK_COMMANDS = new Set(['node', 'npm', 'pnpm', 'yarn', 'bun', 'pytest', 'python', 'python3']);
const SAFE_ARGUMENT = /^[\p{L}\p{N}_./:=+@%-]+$/u;

function parseArgs(argv) {
  const options = {};
  let index = 0;
  while (index < argv.length && argv[index] !== '--') {
    const key = argv[index++];
    if (!['--gatekeeper-cli', '--gatekeeper-db', '--router-launcher', '--cwd', '--max-chars'].includes(key) || index >= argv.length) {
      throw new Error(`unknown or incomplete option: ${key}`);
    }
    options[key.slice(2).replace(/-([a-z])/gu, (_, letter) => letter.toUpperCase())] = argv[index++];
  }
  if (argv[index] !== '--') throw new Error('separate the check command with --');
  options.command = argv.slice(index + 1);
  options.gatekeeperCli ??= process.env.CONTEXT_GATEKEEPER_CLI;
  options.gatekeeperDb ??= process.env.CONTEXT_GATEKEEPER_DB;
  options.routerLauncher ??= process.env.CODEX_LOCAL_ROUTER_MCP_LAUNCHER;
  options.cwd = resolve(options.cwd || process.cwd());
  options.maxChars = Number(options.maxChars || 4000);
  if (!options.gatekeeperCli) throw new Error('set CONTEXT_GATEKEEPER_CLI or pass --gatekeeper-cli <path>');
  if (!Number.isInteger(options.maxChars) || options.maxChars < 1) throw new Error('--max-chars must be a positive integer');
  if (!options.command.length || !CHECK_COMMANDS.has(options.command[0])) throw new Error('check must use a supported executable (node, npm, pnpm, yarn, bun, pytest, python, python3)');
  if (options.command.some((part) => !SAFE_ARGUMENT.test(part))) throw new Error('check arguments may contain only letters, numbers, and _ . / : = + @ % -');
  return options;
}

function callGatekeeper(options) {
  const gatekeeperDb = options.gatekeeperDb ? resolve(options.cwd, options.gatekeeperDb) : null;
  const dbArgs = gatekeeperDb ? ['--db', gatekeeperDb] : [];
  const command = [...options.command];
  if (process.platform === 'win32') {
    command.push('; if (-not $?) { if ($null -eq $LASTEXITCODE -or $LASTEXITCODE -eq 0) { exit 1 } }; exit $LASTEXITCODE');
  }
  const run = spawnSync(process.execPath, [options.gatekeeperCli, '--root', options.cwd, ...dbArgs, 'run', ...command], {
    cwd: options.cwd, encoding: 'utf8', windowsHide: true, timeout: 15 * 60 * 1000, maxBuffer: 8 * 1024 * 1024,
  });
  if (run.error) throw run.error;
  const receipt = run.stdout || '';
  const artifactId = receipt.match(/(?:^|\s)artifact_id=([A-Za-z0-9_-]+)/u)?.[1];
  const exitMatch = receipt.match(/(?:^|\s)exit=(-?\d+)/u);
  if (!artifactId || !exitMatch) throw new Error(`Gatekeeper run did not return artifact and exit status: ${(receipt || run.stderr || '').trim()}`);
  const result = { artifactId, exitCode: Number(exitMatch[1]), rawText: null, gatekeeperReceipt: receipt.trim(), gatekeeperDb, gatekeeperDbArgs: dbArgs };
  return result;
}

function findFailureLine(queryText, { tapOnly = false } = {}) {
  for (const line of queryText.split('\n')) {
    const match = line.match(/^\*L(\d+):\s*(.*)$/u);
    if (!match) continue;
    const text = match[2];
    const isFailureMarker = /^not ok\b/iu.test(text) || /AssertionError|ERR_ASSERTION|\b[A-Za-z]*Error:/u.test(text)
      || /^\s*FAIL(?:ED|URE)?\b/iu.test(text) || /\btests? failed\b/iu.test(text);
    if (isFailureMarker && (!tapOnly || /^not ok\b/iu.test(text))) return Number(match[1]);
  }
  return null;
}

const TYPED_EXCEPTION_NAMES = ['AggregateError', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError'];

function findTypedExceptionLines(queryText, exceptionName) {
  const lines = queryText.split('\n');
  const matches = [];
  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(/^\s*\*?L(\d+):\s*(.*)$/u);
    if (!match || !new RegExp(`^${exceptionName}:\\s+\\S`, 'u').test(match[2])) continue;
    const exceptionLine = Number(match[1]);
    const stack = lines.slice(index + 1, index + 6).some((line) => {
      const lineNumber = line.match(/^\s*\*?L(\d+):/u);
      return lineNumber && Number(lineNumber[1]) > exceptionLine && Number(lineNumber[1]) - exceptionLine <= 5
        && /(?:^|\s)at\s+[^\s(]+(?:\s|\()/u.test(line.replace(/^\s*\*?L\d+:\s*/u, ''));
    });
    if (stack) matches.push(Number(match[1]));
  }
  return matches;
}

function extractTypedExceptionEvidence(text, exceptionName, maxChars) {
  const lines = text.replace(/\r\n/gu, '\n').split('\n');
  const header = new RegExp(`^${exceptionName}:\\s+\\S`, 'u');
  const stackFrame = /^\s*at\s+[^\s(]+(?:\s|\()/u;
  const start = lines.findIndex((line) => header.test(line));
  if (start < 0) return null;
  const selected = [lines[start]];
  for (let index = start + 1; index < lines.length && selected.length < 21; index += 1) {
    if (!stackFrame.test(lines[index])) break;
    if ([...selected, lines[index]].join('\n').length > maxChars) break;
    selected.push(lines[index]);
  }
  if (selected.length < 2) return null;
  return selected.join('\n').trim();
}

function fetchArtifact(options, gatekeeper, args, { normalize = true } = {}) {
  const fetch = spawnSync(process.execPath, [options.gatekeeperCli, '--root', options.cwd, ...gatekeeper.gatekeeperDbArgs, 'fetch', gatekeeper.artifactId, ...args], {
    cwd: options.cwd, encoding: 'utf8', windowsHide: true, timeout: 30000, maxBuffer: 8 * 1024 * 1024,
  });
  if (fetch.error || fetch.status !== 0) throw new Error((fetch.stderr || fetch.error?.message || 'Gatekeeper fetch failed').trim());
  const output = fetch.stdout || '';
  return normalize ? normalizeGatekeeperChunk(output) : output;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const gatekeeper = callGatekeeper(options); // The only check execution in this action.
  let diagnosis;
  let fetchError = null;
  let artifactOnlyReason = null;
  if (gatekeeper.exitCode === 0) {
    diagnosis = { status: 'passed', evidence: '', rawEvidenceAvailable: false };
  } else {
    try {
      gatekeeper.rawText = fetchArtifact(options, gatekeeper, ['--range', '1..500', '--max-lines', '500']);
      diagnosis = extractCodexDiagnosisEvidence({ ...gatekeeper, maxChars: options.maxChars });
      const isTap = /(?:^|\n)\s*(?:TAP version\b|(?:not )?ok \d+\b)/u.test(gatekeeper.rawText);
      const isLongOutput = gatekeeper.rawText.split('\n').length >= 500;
      const needsTarget = isLongOutput || diagnosis.reason === 'incomplete_tap_failure';
      if (needsTarget) {
        const tapTarget = isTap || diagnosis.reason === 'incomplete_tap_failure';
        const queries = tapTarget ? ['"not ok"'] : ['AssertionError', 'ERR_ASSERTION', 'Error', 'FAILED', 'FAILURE', 'FAIL'];
        let failureLine = null;
        let ordinaryFailureQuery = null;
        let typedFailure = false;
        let typedExceptionName = null;
        for (const queryText of queries) {
          const query = fetchArtifact(options, gatekeeper, ['--query', queryText, '--context', '1', '--max-lines', '200'], { normalize: false });
          failureLine = findFailureLine(query, { tapOnly: tapTarget });
          if (failureLine !== null) {
            ordinaryFailureQuery = query;
            break;
          }
        }
        const typedHeaderSelectedByOrdinarySearch = failureLine !== null && TYPED_EXCEPTION_NAMES.some((name) => findTypedExceptionLines(ordinaryFailureQuery, name).includes(failureLine));
        const ordinarySelectedText = ordinaryFailureQuery?.split('\n').map((line) => line.match(/^\s*\*?L(\d+):\s*(.*)$/u))
          .find((match) => match && Number(match[1]) === failureLine)?.[2] || '';
        const typedLabelOnly = failureLine !== null && !typedHeaderSelectedByOrdinarySearch
          && TYPED_EXCEPTION_NAMES.some((name) => ordinarySelectedText.includes(`${name}:`));
        if (!tapTarget && isLongOutput && (failureLine === null || typedHeaderSelectedByOrdinarySearch || typedLabelOnly)) {
          const typedMatches = new Map();
          let typedSearchUnavailable = false;
          let typedSearchIncomplete = false;
          try {
            for (const exceptionName of TYPED_EXCEPTION_NAMES) {
              const query = fetchArtifact(options, gatekeeper, ['--query', exceptionName, '--context', '5', '--max-lines', '200'], { normalize: false });
              if (query.split('\n').filter((line) => /^\s*\*L\d+:/u.test(line)).length >= 50) {
                typedSearchIncomplete = true;
                break;
              }
              for (const line of findTypedExceptionLines(query, exceptionName)) typedMatches.set(line, exceptionName);
            }
          } catch {
            typedSearchUnavailable = true;
          }
          if (typedSearchIncomplete) {
            diagnosis = { status: 'failed', evidence: '', rawEvidenceAvailable: true, ambiguous: false, reason: 'typed_exception_search_incomplete_artifact_only' };
            artifactOnlyReason = 'typed_exception_search_incomplete_artifact_only';
            failureLine = null;
          } else if (typedSearchUnavailable) {
            diagnosis = { status: 'failed', evidence: '', rawEvidenceAvailable: true, ambiguous: false, reason: 'typed_exception_search_unavailable_artifact_only' };
            artifactOnlyReason = 'typed_exception_search_unavailable_artifact_only';
            failureLine = null;
          } else if (typedMatches.size === 1) {
            [failureLine, typedExceptionName] = [...typedMatches.entries()][0];
            typedFailure = true;
          }
          else if (typedMatches.size > 1) {
            diagnosis = { status: 'failed', evidence: '', rawEvidenceAvailable: true, ambiguous: false, reason: 'ambiguous_typed_exception_artifact_only' };
            artifactOnlyReason = 'ambiguous_typed_exception_artifact_only';
            failureLine = null;
          } else if (typedLabelOnly) {
            failureLine = null;
          }
        }
        if (failureLine !== null) {
          const startLine = tapTarget || typedFailure ? failureLine : Math.max(1, failureLine - 5);
          const endLine = startLine + 499;
          const targeted = fetchArtifact(options, gatekeeper, ['--range', `${startLine}..${endLine}`, '--max-lines', '500']);
          const typedEvidence = typedFailure ? extractTypedExceptionEvidence(targeted, typedExceptionName, options.maxChars) : null;
          const targetedDiagnosis = typedFailure
            ? typedEvidence
              ? { status: 'failed', evidence: typedEvidence, rawEvidenceAvailable: true, ambiguous: false, selection: 'typed_exception_stack' }
              : { status: 'failed', evidence: '', rawEvidenceAvailable: true, ambiguous: false, reason: 'typed_exception_stack_unavailable' }
            : extractCodexDiagnosisEvidence({ ...gatekeeper, rawText: targeted, maxChars: options.maxChars });
          gatekeeper.rawText = targeted;
          diagnosis = targetedDiagnosis;
          if (typedFailure && !typedEvidence) artifactOnlyReason = 'typed_exception_stack_unavailable_artifact_only';
        } else if (artifactOnlyReason === null) {
          // A prefix-only or unmatched failure stream is not useful evidence for a router.
          diagnosis = { status: 'failed', evidence: '', rawEvidenceAvailable: true, ambiguous: false, reason: 'failure_marker_not_found' };
          artifactOnlyReason = 'no_failure_match_artifact_only';
        }
      }
    } catch (error) {
      fetchError = error.message;
      diagnosis = { status: 'failed', evidence: '', ambiguous: false, rawEvidenceAvailable: false };
    }
  }
  const response = {
    status: diagnosis.status,
    exitCode: gatekeeper.exitCode,
    artifactId: gatekeeper.artifactId,
    gatekeeperDb: gatekeeper.gatekeeperDb,
    evidence: diagnosis.evidence,
    selection: diagnosis.selection || null,
    rawEvidenceAvailable: diagnosis.rawEvidenceAvailable === true,
    fallback: null,
  };
  if (fetchError) {
    response.fetchError = fetchError;
    response.fallback = { accepted: false, reason: 'evidence_fetch_unavailable' };
  }
  if (artifactOnlyReason) response.fallback = { accepted: false, reason: artifactOnlyReason };
  if (diagnosis.ambiguous) {
    let config;
    try { config = JSON.parse(readFileSync(resolve(options.cwd, 'scripts/ticket.config.json'), 'utf8')); }
    catch (error) {
      response.fallback = { accepted: false, reason: 'config_unavailable' };
      response.configError = error.message;
    }
    const prepared = config
      ? prepareCodexDiagnosisFallback({ config, diagnosis, maxChars: options.maxChars })
      : { mode: 'unavailable', reason: 'config_unavailable' };
    if (prepared.mode !== 'mcp_request') {
      response.fallback = { accepted: false, reason: prepared.reason || 'local_router_fallback_not_eligible' };
    } else if (!options.routerLauncher) {
      response.fallback = { accepted: false, reason: 'router_unavailable' };
    } else {
      try {
        const routed = await callLocalRouter(options.routerLauncher, prepared.request);
        const validation = validateCodexDiagnosisFallback({ output: routed.output, sourceText: prepared.sourceText, maxChars: prepared.maxChars, routerAvailable: routed.routerAvailable });
        response.fallback = { accepted: validation.accepted, reason: validation.reason || null };
        if (validation.accepted) {
          response.evidence = validation.value;
          response.selection = 'validated_local_log_trim';
        }
      } catch (error) {
        response.fallback = { accepted: false, reason: 'router_unavailable' };
        response.routerError = error.message;
      }
    }
  }
  process.stdout.write(`${JSON.stringify(response, null, 2)}\n`);
}

main().catch((error) => {
  process.stderr.write(`codex-diagnosis: ${error.message}\n`);
  process.exitCode = 1;
});
