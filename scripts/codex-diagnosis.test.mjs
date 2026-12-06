import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { callLocalRouter } from './lib/codex-diagnosis-mcp.mjs';

const cliPath = resolve('scripts/codex-diagnosis.mjs');

test('diagnosis preserves one check result, targets long failures, and tolerates optional services', async () => {
  const fixtureDir = mkdtempSync(join(tmpdir(), 'codex-diagnosis-cli-'));
  const gatekeeperPath = join(fixtureDir, 'gatekeeper.mjs');
  const countPath = join(fixtureDir, 'runs.txt');
  const fetchCountPath = join(fixtureDir, 'fetches.txt');
  const routerCallsPath = join(fixtureDir, 'router-calls.txt');
  const routerPath = join(fixtureDir, 'router.mjs');
  const earlyExitPath = join(fixtureDir, 'early-exit.mjs');
  const cwd = join(fixtureDir, 'repo');
  const scriptsDir = join(cwd, 'scripts');
  const run = (extra = [], check = ['node', 'check.mjs']) => spawnSync(process.execPath, [cliPath, '--gatekeeper-cli', gatekeeperPath, '--cwd', cwd, ...extra, '--', ...check], {
    cwd, encoding: 'utf8', timeout: 5000,
  });
  try {
    mkdirSync(scriptsDir, { recursive: true });
    writeFileSync(gatekeeperPath, `
      import { appendFileSync } from 'node:fs';
      const args = process.argv.slice(2);
      if (args.includes('run')) {
        appendFileSync(${JSON.stringify(countPath)}, 'run\\n');
        const isExitSeven = args.includes('exit-7.mjs');
        const hasExitGuard = args.some((arg) => arg.includes('if (-not $?') && arg.includes('$LASTEXITCODE'));
        const missingCommand = args.includes('missing-command.py');
        const status = missingCommand ? (hasExitGuard ? 1 : 0) : isExitSeven && hasExitGuard ? 7 : 1;
        const artifact = args.includes('short-open.mjs') ? 'artifact-short-open'
          : args.includes('missing-command.py') ? 'artifact-missing-command'
            : args.includes('non-tap.mjs') ? 'artifact-nontap'
              : args.includes('typed-error.mjs') ? 'artifact-typed-error'
                : args.includes('passing-typed-label.mjs') ? 'artifact-passing-typed'
                  : args.includes('ambiguous-typed.mjs') ? 'artifact-ambiguous-typed'
              : args.includes('no-marker.mjs') ? 'artifact-no-marker'
            : 'artifact-abc';
        process.stdout.write('artifact_id=' + artifact + ' exit=' + status + '\\n');
      } else if (args.includes('fetch')) {
        if (args.includes('--query') && args.includes('artifact-short-open')) {
          process.stdout.write('[art_abc mode=query lines=1/10]\\n*L2: not ok 1 - incomplete block\\n');
        }
        else if (args.includes('--query') && args.includes('artifact-nontap') && args.includes('Error')) process.stdout.write('[art_abc mode=query lines=2/900]\\n L200: expected output from passing test\\n*L501: Error: late failure expected 1 actual 2\\n');
        else if (args.includes('--query') && args.includes('artifact-no-marker')) process.stdout.write('[art_abc mode=query lines=2/900]\\n L200: expected output from passing test\\n L300: ordinary log record\\n');
        else if (args.includes('--query') && args.includes('artifact-typed-error') && ['TypeError', 'AggregateError', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError'].includes(args[args.indexOf('--query') + 1])) process.stdout.write('[art_abc mode=query lines=2/900]\\n*L501: TypeError: late failure\\n L502:     at check (check.mjs:9:1)\\n');
        else if (args.includes('--query') && args.includes('artifact-passing-typed') && ['TypeError', 'AggregateError', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError'].includes(args[args.indexOf('--query') + 1])) process.stdout.write('[art_abc mode=query lines=3/900]\\n L500: ok 42 - handles TypeError for expected output\\n*L501: TypeError: expected branch\\n L502:     at check (check.mjs:9:1)\\n');
        else if (args.includes('--query') && args.includes('artifact-ambiguous-typed') && !['TypeError', 'AggregateError', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError'].includes(args[args.indexOf('--query') + 1])) process.stdout.write('[art_abc mode=query lines=1/900]\\n*L400: PASS handles TypeError: invalid config\\n');
        else if (args.includes('--query') && args.includes('artifact-ambiguous-typed') && args[args.indexOf('--query') + 1] === 'TypeError') process.stdout.write('[art_abc mode=query lines=2/900]\\n*L501: TypeError: first late failure\\n L502:     at check (check.mjs:9:1)\\n');
        else if (args.includes('--query') && args.includes('artifact-ambiguous-typed') && args[args.indexOf('--query') + 1] === 'RangeError') process.stdout.write('[art_abc mode=query lines=2/900]\\n*L701: RangeError: second late failure\\n L702:     at check (check.mjs:19:1)\\n');
        else if (args.includes('--query') && ['artifact-typed-error', 'artifact-passing-typed', 'artifact-ambiguous-typed'].some((artifactId) => args.includes(artifactId))) process.stdout.write('[art_abc mode=query lines=1/900]\\n L300: ordinary log record\\n');
        else if (args.includes('--query')) process.stdout.write('[art_abc mode=query lines=3/900]\\n L500: # Subtest: validates expected output\\n*L501: not ok 501 - late failure\\n---\\n');
        else if (args.includes('--range') && args[args.indexOf('--range') + 1].startsWith('2..')) process.stdout.write('[art_abc mode=line_range lines=5/10]\\n L2: not ok 1 - incomplete block\\n L3: ---\\n L4:   error: AssertionError: mismatch\\n L5:   ...\\n');
        else if (args.includes('--range') && args.includes('artifact-abc') && args[args.indexOf('--range') + 1].startsWith('501..')) process.stdout.write('[art_abc mode=line_range lines=13/900]\\n L501: not ok 501 - late failure\\n L502:   ---\\n L503:   location: check.mjs:4:1\\n L504:   error: |-\\n L505:     AssertionError: expected 1 actual 2\\n L506:   stack: |-\\n L507:     at test (check.mjs:4:1)\\n L508:   ...\\n L509: ok 502 - following passing test\\n');
        else if (args.includes('--range') && args[args.indexOf('--range') + 1].startsWith('496..')) process.stdout.write('[art_abc mode=line_range lines=8/900]\\n L496: routine worker trace\\n L501: Error: late failure expected 1 actual 2\\n L502:   at check (check.mjs:9:1)\\n');
        else if (args.includes('--range') && args[args.indexOf('--range') + 1].startsWith('501..') && args.includes('artifact-typed-error')) process.stdout.write('[art_abc mode=line_range lines=2/900]\\n L501: TypeError: late failure\\n L502:     at check (check.mjs:9:1)\\n');
        else if (args.includes('--range') && args[args.indexOf('--range') + 1].startsWith('501..') && args.includes('artifact-passing-typed')) process.stdout.write('[art_abc mode=line_range lines=2/900]\\n L501: TypeError: expected branch\\n L502:     at check (check.mjs:9:1)\\n');
        else if (args.includes('artifact-short-open')) process.stdout.write('[art_abc mode=line_range lines=4/10]\\n L1: TAP version 13\\n L2: not ok 1 - incomplete block\\n L3: ---\\n L4:   error: AssertionError: mismatch\\n');
        else if (args.includes('artifact-nontap')) process.stdout.write('[art_abc mode=line_range lines=500/900]\\n' + Array.from({ length: 500 }, (_, i) => ' L' + (i + 1) + ': passing test name expected output').join('\\n') + '\\n');
        else if (args.includes('artifact-no-marker')) process.stdout.write('[art_abc mode=line_range lines=500/900]\\n' + Array.from({ length: 500 }, (_, i) => ' L' + (i + 1) + ': passing test name expected output').join('\\n') + '\\n');
        else if (['artifact-typed-error', 'artifact-passing-typed', 'artifact-ambiguous-typed'].some((artifactId) => args.includes(artifactId))) process.stdout.write('[art_abc mode=line_range lines=500/900]\\n' + Array.from({ length: 500 }, (_, i) => ' L' + (i + 1) + ': routine worker trace').join('\\n') + '\\n');
        else process.stdout.write('[art_abc mode=line_range lines=500/900]\\n L1: TAP version 13\\n' + Array.from({ length: 499 }, (_, i) => ' L' + (i + 2) + ': ok ' + (i + 1) + ' - expected output works').join('\\n') + '\\n');
      }
    `);
    writeFileSync(routerPath, `import { appendFileSync } from 'node:fs'; appendFileSync(${JSON.stringify(routerCallsPath)}, 'called\\n'); process.exitCode = 50;`);
    writeFileSync(earlyExitPath, `process.exit(3);`);

    const longLog = run(['--router-launcher', routerPath]);
    assert.equal(longLog.status, 0, longLog.stderr);
    const result = JSON.parse(longLog.stdout);
    assert.equal(result.exitCode, 1);
    assert.equal(result.artifactId, 'artifact-abc');
    assert.equal(result.status, 'failed');
    assert.match(result.evidence, /late failure/);
    assert.match(result.evidence, /AssertionError/);
    assert.doesNotMatch(result.evidence, /expected output works/);
    assert.doesNotMatch(result.evidence, /following passing test/);
    assert.equal(readFileSync(countPath, 'utf8').trim().split(/\r?\n/u).length, 1, 'check command must run exactly once');

    const exitSeven = run([], ['node', 'exit-7.mjs']);
    assert.equal(exitSeven.status, 0, exitSeven.stderr);
    assert.equal(JSON.parse(exitSeven.stdout).exitCode, process.platform === 'win32' ? 7 : 1);

    const missingCommand = run([], ['python', 'missing-command.py']);
    assert.equal(missingCommand.status, 0, missingCommand.stderr);
    assert.equal(JSON.parse(missingCommand.stdout).exitCode, process.platform === 'win32' ? 1 : 0);

    const shortOpen = run([], ['node', 'short-open.mjs']);
    assert.equal(shortOpen.status, 0, shortOpen.stderr);
    const shortOpenResult = JSON.parse(shortOpen.stdout);
    assert.equal(shortOpenResult.artifactId, 'artifact-short-open');
    assert.match(shortOpenResult.evidence, /incomplete block/);
    assert.match(shortOpenResult.evidence, /AssertionError: mismatch/);

    const nonTap = run(['--router-launcher', routerPath], ['node', 'non-tap.mjs']);
    assert.equal(nonTap.status, 0, nonTap.stderr);
    const nonTapResult = JSON.parse(nonTap.stdout);
    assert.equal(nonTapResult.artifactId, 'artifact-nontap');
    assert.equal(nonTapResult.selection, 'specific_failure');
    assert.match(nonTapResult.evidence, /Error: late failure/);
    assert.doesNotMatch(nonTapResult.evidence, /routine worker trace/);
    assert.doesNotMatch(nonTapResult.evidence, /passing test name expected output/);

    const typedError = run([], ['node', 'typed-error.mjs']);
    assert.equal(typedError.status, 0, typedError.stderr);
    const typedErrorResult = JSON.parse(typedError.stdout);
    assert.equal(typedErrorResult.artifactId, 'artifact-typed-error');
    assert.equal(typedErrorResult.selection, 'typed_exception_stack');
    assert.match(typedErrorResult.evidence, /TypeError: late failure/);
    assert.match(typedErrorResult.evidence, /at check/);
    assert.doesNotMatch(typedErrorResult.evidence, /routine worker trace/);

    const passingTypedLabel = run([], ['node', 'passing-typed-label.mjs']);
    assert.equal(passingTypedLabel.status, 0, passingTypedLabel.stderr);
    const passingTypedResult = JSON.parse(passingTypedLabel.stdout);
    assert.equal(passingTypedResult.artifactId, 'artifact-passing-typed');
    assert.equal(passingTypedResult.selection, 'typed_exception_stack');
    assert.match(passingTypedResult.evidence, /TypeError: expected branch/);
    assert.match(passingTypedResult.evidence, /at check/);
    assert.doesNotMatch(passingTypedResult.evidence, /ok 42/);

    const ambiguousTyped = run(['--router-launcher', routerPath], ['node', 'ambiguous-typed.mjs']);
    assert.equal(ambiguousTyped.status, 0, ambiguousTyped.stderr);
    const ambiguousTypedResult = JSON.parse(ambiguousTyped.stdout);
    assert.equal(ambiguousTypedResult.artifactId, 'artifact-ambiguous-typed');
    assert.equal(ambiguousTypedResult.evidence, '');
    assert.equal(ambiguousTypedResult.rawEvidenceAvailable, true);
    assert.equal(ambiguousTypedResult.fallback.reason, 'ambiguous_typed_exception_artifact_only');
    assert.equal(existsSync(routerCallsPath), false, 'ambiguous typed matches must remain artifact-only');

    const noMarker = run(['--router-launcher', routerPath], ['node', 'no-marker.mjs']);
    assert.equal(noMarker.status, 0, noMarker.stderr);
    const noMarkerResult = JSON.parse(noMarker.stdout);
    assert.equal(noMarkerResult.artifactId, 'artifact-no-marker');
    assert.equal(noMarkerResult.evidence, '');
    assert.equal(noMarkerResult.fallback.reason, 'no_failure_match_artifact_only');
    assert.equal(existsSync(routerCallsPath), false, 'unmatched long logs must never be routed');

    // Missing config and launcher still return the check status as JSON without invoking a router.
    writeFileSync(gatekeeperPath, `
      const args = process.argv.slice(2);
      if (args.includes('run')) process.stdout.write('artifact_id=artifact-no-config exit=2\\n');
      else if (args.includes('fetch')) process.stdout.write('[art_abc mode=line_range lines=2/2]\\n L1: opaque worker output\\n L2: still opaque\\n');
    `);
    writeFileSync(join(scriptsDir, 'ticket.config.json'), JSON.stringify({
      agentic: { modelProfiles: { codex: { offload: { privacy: 'local', tasks: ['log_trim'] } } } },
    }));
    const optional = run();
    assert.equal(optional.status, 0, optional.stderr);
    const optionalResult = JSON.parse(optional.stdout);
    assert.equal(optionalResult.exitCode, 2);
    assert.equal(optionalResult.artifactId, 'artifact-no-config');
    assert.equal(optionalResult.fallback.reason, 'router_unavailable');

    rmSync(join(scriptsDir, 'ticket.config.json'));
    const missingConfig = run();
    assert.equal(missingConfig.status, 0, missingConfig.stderr);
    assert.equal(JSON.parse(missingConfig.stdout).fallback.reason, 'config_unavailable');

    writeFileSync(gatekeeperPath, `
      import { appendFileSync } from 'node:fs';
      const args = process.argv.slice(2);
      if (args.includes('run')) process.stdout.write('artifact_id=artifact-fetch-failed exit=7\\n');
      else if (args.includes('fetch')) { appendFileSync(${JSON.stringify(fetchCountPath)}, 'fetch\\n'); process.exit(1); }
    `);
    const missingFetch = run();
    assert.equal(missingFetch.status, 0, missingFetch.stderr);
    const missingFetchResult = JSON.parse(missingFetch.stdout);
    assert.equal(missingFetchResult.exitCode, 7);
    assert.equal(missingFetchResult.artifactId, 'artifact-fetch-failed');
    assert.equal(missingFetchResult.fallback.reason, 'evidence_fetch_unavailable');

    writeFileSync(gatekeeperPath, `
      import { appendFileSync } from 'node:fs';
      const args = process.argv.slice(2);
      if (args.includes('run')) process.stdout.write('artifact_id=artifact-success exit=0\\n');
      else if (args.includes('fetch')) appendFileSync(${JSON.stringify(fetchCountPath)}, 'unexpected\\n');
    `);
    const success = run();
    assert.equal(success.status, 0, success.stderr);
    const successResult = JSON.parse(success.stdout);
    assert.equal(successResult.status, 'passed');
    assert.equal(successResult.artifactId, 'artifact-success');
    assert.equal(successResult.rawEvidenceAvailable, false);
    assert.equal(readFileSync(fetchCountPath, 'utf8'), 'fetch\n', 'successful checks must not fetch evidence');

    await assert.rejects(callLocalRouter(earlyExitPath, { task: 'log_trim', prompt: 'fixture', privacy: 'local' }, { timeoutMs: 2000 }), /exited before replying|closed stdout/);
  } finally {
    rmSync(fixtureDir, { recursive: true, force: true });
  }
});
