import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import { scripts, url, fixture, created, repository, doneGitHubFixture } from './helpers.mjs';


test('review command records verdict and blocks check when verdict is block', (t) => {
  const f = fixture(t, `ticket: ${url}\nagent: Gemini\n`, [], { requireReview: true });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'base');
  const unreviewed = f.run('check');
  assert.notEqual(unreviewed.status, 0);
  assert.match(unreviewed.stderr, /no passing review recorded/);

  const blocked = f.run('review', [
    '--agent',
    'Gemini',
    '--verdict',
    'block',
    '--summary',
    'Missing null check in handler',
  ]);
  assert.equal(blocked.status, 0, blocked.stderr);
  assert.match(blocked.plan, /reviewedBy: Gemini/);
  assert.match(blocked.plan, /reviewVerdict: block/);
  assert.match(
    blocked.plan,
    /\(review: block\): Missing null check in handler/,
  );

  const blockedCheck = f.run('check');
  assert.notEqual(blockedCheck.status, 0);
  assert.match(blockedCheck.stderr, /review verdict is block/);

  const passed = f.run('review', [
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'Null check added and verified',
  ]);
  assert.equal(passed.status, 0, passed.stderr);
  assert.match(passed.plan, /reviewedBy: Codex/);
  assert.match(passed.plan, /reviewVerdict: pass/);

  const passedCheck = f.run('check');
  assert.equal(passedCheck.status, 0, passedCheck.stderr);
});

test('pack outputs compact review packet, filters lockfiles, and truncates large diffs', (t) => {
  const f = fixture(
    t,
    `ticket: ${url}\nstatus: in-progress\nbranch: feat/pack\n`,
    [],
    { packMaxFileLines: 8 },
  );
  f.git('init', '-b', 'main');
  mkdirSync(join(f.root, 'src'), { recursive: true });
  writeFileSync(join(f.root, 'src/app.js'), 'export const x = 1;\n');
  writeFileSync(join(f.root, 'pnpm-lock.yaml'), 'lockfileVersion: 9.0\n');
  f.git('add', '.');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'base',
  );

  f.git('checkout', '-b', 'feat/pack');
  writeFileSync(
    join(f.root, 'src/app.js'),
    Array.from({ length: 20 }, (_, i) => `export const v${i} = ${i};`).join(
      '\n',
    ) + '\n',
  );
  writeFileSync(
    join(f.root, 'pnpm-lock.yaml'),
    'lockfileVersion: 9.0\npackages: {}\n',
  );

  const p = f.run('pack', [], [], { omitPlan: true });
  assert.equal(p.status, 0, p.stderr);
  assert.match(p.stdout, /# Review Packet: Plan - Process: Test/);
  assert.match(p.stdout, /Verify command: `npm test`/);
  assert.match(p.stdout, /Skipped noisy files: pnpm-lock\.yaml/);
  assert.match(p.stdout, /truncated \d+ lines in src\/app\.js/);
});

test('pack with --test embeds test execution result into review packet', (t) => {
  const f = fixture(t, 'status: in-progress\n', [], {
    verifyCommand: 'node -e "console.log(\'mock tests 10 passed\')"',
  });
  f.git('init', '-b', 'main');
  f.git('add', '.');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'base',
  );
  const r = f.run('pack', ['--test']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /## Test Verification/);
  assert.match(r.stdout, /Result: PASS \(exit code 0\)/);
  assert.match(r.stdout, /mock tests 10 passed/);
});

test('ci-check requires a plan for workflow policy changes', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: https://www.notion.so/test\n',
  );
  f.git('init', '-b', 'main');
  f.git('add', '.');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'init',
  );
  const baseSha = f.git('rev-parse', 'HEAD').trim();

  // Create a branch modifying workflow files
  f.git('checkout', '-b', 'chore/sync-workflow');
  writeFileSync(join(f.root, 'AGENTS.md'), '# Updated Development Process\n');
  f.git('add', 'AGENTS.md');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'chore(workflow): sync',
  );
  const headSha = f.git('rev-parse', 'HEAD').trim();

  const r = f.run('ci-check', ['--base', baseSha, '--head', headSha], [], {
    envOverrides: { NO_PLAN: '1' },
    omitPlan: true,
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no workflow policy changes/);
  writeFileSync(join(f.root, 'notes.txt'), 'Small documentation change.\n');
  f.git('add', 'notes.txt');
  f.git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-m', 'docs: clarify notes');
  const trivial = f.run('ci-check', ['--base', headSha, '--head', 'HEAD'], [], {
    envOverrides: { NO_PLAN: '1' },
    omitPlan: true,
  });
  assert.equal(trivial.status, 0, trivial.stderr);
});

test('ci-check accepts the canonical Notion app page URL only on a trusted host', (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', 'scripts');
  f.git('commit', '-m', 'base');
  const base = f.git('rev-parse', 'HEAD');
  const plan = readFileSync(f.plan, 'utf8');
  const check = (host) => {
    writeFileSync(f.plan, plan.replace('status: draft', `status: in-progress\nticket: https://${host}/p/Test-00000000000000000000000000000001`));
    f.git('add', 'docs/plans');
    f.git('commit', '-m', 'set ticket URL');
    return f.run('ci-check', ['--base', base, '--head', 'HEAD'], [], { omitPlan: true });
  };
  assert.equal(check('app.notion.com').status, 0);
  assert.match(check('app.notion.com.example.org').stderr, /ticket does not match/);
});

test('ci-check validates committed plan identity, evidence, hygiene, and review scope', (t) => {
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\nagent: Gemini\n', [], {
    tracker: 'local',
    requireReview: true,
  });
  const approved = readFileSync(f.plan, 'utf8');
  writeFileSync(f.plan, approved.replace('status: draft', 'status: in-progress'));
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'historical plan');
  const base = f.git('rev-parse', 'HEAD');
  f.git('switch', '-c', 'fix/test-gate');
  const commit = () => {
    f.git('add', '.');
    f.git('commit', '-m', 'candidate');
  };
  const check = () => f.run('ci-check', ['--base', base, '--head', 'HEAD'], [], {
    omitPlan: true,
    envOverrides: { NO_PLAN: '' },
  });
  const review = (plan) => f.run('review', [
    plan, '--agent', 'Codex', '--verdict', 'pass', '--summary', 'fixture',
  ], [], { omitPlan: true });

  writeFileSync(f.plan, approved + '\n<!-- unrelated edit -->\n');
  writeFileSync(join(f.root, 'app.mjs'), 'export const value = 1;\n');
  commit();
  assert.match(check().stderr, /no plan with a ticket header changed/);

  const plan = 'docs/plans/FO-Plan-Current.plan.md';
  const planPath = join(f.root, plan);
  const current = approved.replace('local://FO:FO-Plan-Test', 'local://FO:FO-Plan-Current');
  writeFileSync(planPath, current);
  commit();
  assert.match(check().stderr, /no passing review recorded/);
  const stamped = review(plan);
  assert.equal(stamped.status, 0, stamped.stderr);
  const reviewed = readFileSync(planPath, 'utf8');
  writeFileSync(planPath, reviewed.replace('status: draft', 'status: shipped'));
  commit();
  assert.equal(check().status, 0, check().stderr);
  writeFileSync(planPath, 'invalid working-copy plan');
  assert.equal(check().status, 0, check().stderr);

  const selfReview = reviewed.replace('reviewedBy: Codex', 'reviewedBy: Gemini');
  writeFileSync(planPath, selfReview);
  commit();
  assert.match(check().stderr, /self-review blocked/);
  writeFileSync(planPath, selfReview.replace('reviewedBy: Gemini', 'reviewedBy: Gemini\nreviewSession: fixture-independent-review'));
  commit();
  assert.equal(check().status, 0, check().stderr);
  for (const field of ['agent', 'reviewedBy']) {
    writeFileSync(planPath, reviewed.replace(new RegExp(`^${field}:.*\\n`, 'm'), ''));
    f.git('add', '--', plan);
    f.git('commit', '-m', `remove ${field}`);
    assert.match(check().stderr, /configured implementing agent and reviewer/);
  }

  writeFileSync(planPath, reviewed.replace('local://FO:FO-Plan-Current', 'local://'));
  commit();
  assert.match(check().stderr, /ticket does not match/);

  writeFileSync(planPath, reviewed.replace('Works verified: fixture', 'Replacement verified:'));
  commit();
  const replacement = check();
  assert.match(replacement.stderr, /criterion ticked without evidence/);
  assert.match(replacement.stderr, /checkbox removed or replaced/);
  writeFileSync(planPath, reviewed.replace('- [x] Implement', '- [ ] Implement deferred:'));
  commit();
  assert.match(check().stderr, /open item: Implement deferred:/);
  writeFileSync(planPath, reviewed);
  writeFileSync(join(f.root, 'app.mjs'), 'export const value = 2;\n');
  commit();
  assert.match(check().stderr, /review does not cover this change/);

  mkdirSync(join(f.root, 'src/coverage'), { recursive: true });
  writeFileSync(join(f.root, 'src/coverage/debris.txt'), 'artifact');
  commit();
  assert.match(check().stderr, /committed hygiene issues/);
  writeFileSync(join(f.root, 'src/coverage/debris.txt'), 'updated artifact');
  const hygiene = f.run('hygiene', [], [], { omitPlan: true });
  assert.equal(hygiene.status, 1);
  assert.match(hygiene.stdout, /src\/coverage\/debris\.txt/);
});

test('ci-check validates roadmap sync from the target commit, including docs-relative plan links', (t) => {
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\nstatus: draft\n', [], {
    tracker: 'local',
    requireReview: false,
  });
  const original = readFileSync(f.plan, 'utf8')
    .replace('title: Plan - Process: Test', 'title: Plan - Feature: Roadmap Test')
    .replace('- [x] Works verified: fixture', '- [ ] Works')
    .replace('- [x] Implement', '- [ ] Implement');
  writeFileSync(f.plan, original);
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'base');
  const base = f.git('rev-parse', 'HEAD');

  const closedPlan = original
    .replace('status: draft', 'status: in-progress')
    .replace('- [ ] Works', '- [x] Works verified: fixture')
    .replace('- [ ] Implement', '- [x] Implement');
  const roadmapPath = join(f.root, 'docs/ROADMAP.md');
  const synced = [
    '# Roadmap',
    '',
    '## Current Status',
    '- **Latest shipped:** 0.9.0',
    '',
    '## Active Milestone',
    '### 1.0.0 — Active',
    '- **Status:** In Progress',
    '- **Goal:** Complete the test roadmap milestone.',
    '- **Done when:** The linked plan is checked off.',
    '#### Phase 1: Work',
    '- [x] Roadmap Test — [plan](plans/FO-Plan-Test.plan.md)',
    '',
  ].join('\n');
  writeFileSync(f.plan, closedPlan);
  writeFileSync(roadmapPath, synced);
  f.git('add', '.');
  f.git('commit', '-m', 'synced roadmap');
  const syncedHead = f.git('rev-parse', 'HEAD');

  // The target commit is synced; a dirty working copy must not override its state.
  writeFileSync(roadmapPath, synced.replace('[x]', '[ ]'));
  const pass = f.run('ci-check', ['--base', base, '--head', syncedHead], [], { omitPlan: true });
  assert.equal(pass.status, 0, pass.stderr);

  // Conversely, a checked working copy cannot hide an unchecked roadmap at the target commit.
  f.git('add', 'docs/ROADMAP.md');
  f.git('commit', '-m', 'unchecked roadmap');
  const uncheckedHead = f.git('rev-parse', 'HEAD');
  writeFileSync(roadmapPath, synced);
  const blocked = f.run('ci-check', ['--base', base, '--head', uncheckedHead], [], { omitPlan: true });
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /not checked off in docs\/ROADMAP\.md/);
});

test('verify command executes tiered commands and falls back to legacy verifyCommand', (t) => {
  // 1. Tiered config
  const fTiered = fixture(t, '', [], {
    verify: {
      fast: 'node -e "console.log(\'fast-passed\')"',
      test: 'node -e "console.log(\'test-passed\')"',
      full: 'node -e "console.log(\'full-passed\')"',
    },
  });

  // Default tier is 'test'
  const rDefault = fTiered.run('verify', [], [], { omitPlan: true });
  assert.equal(rDefault.status, 0, rDefault.stderr);
  assert.match(rDefault.stdout, /Running verification \(test\)/);
  assert.match(rDefault.stdout, /test-passed/);

  // Custom tier --tier full
  const rFull = fTiered.run('verify', ['--tier', 'full'], [], {
    omitPlan: true,
  });
  assert.equal(rFull.status, 0, rFull.stderr);
  assert.match(rFull.stdout, /Running verification \(full\)/);
  assert.match(rFull.stdout, /full-passed/);

  // --all executes all tiers sequentially
  const rAll = fTiered.run('verify', ['--all'], [], { omitPlan: true });
  assert.equal(rAll.status, 0, rAll.stderr);
  assert.match(
    rAll.stdout,
    /Running all verification tiers: fast -> test -> full/,
  );
  assert.match(rAll.stdout, /Tier "fast" passed/);
  assert.match(rAll.stdout, /Tier "test" passed/);
  assert.match(rAll.stdout, /Tier "full" passed/);

  // Unknown tier fails with exit code 1
  const rUnknown = fTiered.run('verify', ['--tier', 'lint'], [], {
    omitPlan: true,
  });
  assert.equal(rUnknown.status, 1);
  assert.match(rUnknown.stderr, /unknown verification tier "lint"/);

  // 2. Legacy fallback to verifyCommand
  const fLegacy = fixture(t, '', [], {
    verifyCommand: 'node -e "console.log(\'legacy-passed\')"',
  });
  const rLegacy = fLegacy.run('verify', [], [], { omitPlan: true });
  assert.equal(rLegacy.status, 0, rLegacy.stderr);
  assert.match(rLegacy.stdout, /Running verification \(test\)/);
  assert.match(rLegacy.stdout, /legacy-passed/);
});

test('hygiene command detects unmerged conflicts, disallowed files, oversized files and integrates with check and pack', (t) => {
  const f = fixture(
    t,
    'ticket: https://www.notion.so/00000000000000000000000000000001\n',
    [],
    {
      hygiene: {
        maxFileSizeKB: 1,
        disallowedPatterns: ['*.dump'],
      },
    },
  );

  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  // Clean hygiene check
  const rClean = f.run('hygiene', [], [], { omitPlan: true });
  assert.equal(rClean.status, 0, rClean.stderr);
  assert.match(rClean.stdout, /Working tree hygiene clean\./);

  // Pack reports clean hygiene
  const rPackClean = f.run('pack', [], [], { omitPlan: true });
  assert.equal(rPackClean.status, 0, rPackClean.stderr);
  assert.match(rPackClean.stdout, /Hygiene check: clean/);

  // Introduce a disallowed directory and pattern
  mkdirSync(join(f.root, '.tmp'), { recursive: true });
  writeFileSync(join(f.root, '.tmp/cache.json'), '{}');
  writeFileSync(join(f.root, 'error.dump'), 'dump');

  const rDirty = f.run('hygiene', [], [], { omitPlan: true });
  assert.equal(rDirty.status, 1);
  assert.match(rDirty.stdout, /Disallowed temporary or build artifact: \.tmp/);
  assert.match(
    rDirty.stdout,
    /Disallowed temporary or build artifact: error\.dump/,
  );

  // Introduce oversized file (> 1KB)
  writeFileSync(join(f.root, 'bigfile.dat'), 'A'.repeat(2048));
  const rWarn = f.run('hygiene', [], [], { omitPlan: true });
  assert.match(rWarn.stdout, /File exceeds size budget/);

  // Check with --strict fails when hygiene issues exist
  const rCheckStrict = f.run('check', ['--strict']);
  assert.equal(rCheckStrict.status, 1);
  assert.match(rCheckStrict.stderr, /working tree hygiene failed/);

  // Check without --strict warns but succeeds
  const rCheckWarn = f.run('check', []);
  assert.equal(rCheckWarn.status, 0);
  assert.match(rCheckWarn.stderr, /Hygiene issues detected/);
});

test('pack with --tier executes specific tier and embeds output', (t) => {
  const f = fixture(t, '', [], {
    verify: {
      fast: 'node -e "console.log(\'fast-pack-verified\')"',
      test: 'node -e "console.log(\'test-pack-verified\')"',
    },
  });

  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  const rPack = f.run('pack', ['--test', '--tier', 'fast'], [], {
    omitPlan: true,
  });
  assert.equal(rPack.status, 0, rPack.stderr);
  assert.match(rPack.stdout, /Verify command: `node -e .*` \(fast\)/);
  assert.match(rPack.stdout, /## Test Verification/);
  assert.match(rPack.stdout, /fast-pack-verified/);
  assert.match(rPack.stdout, /Hygiene check: clean/);
});

test('review enhancements: --prompt, dual-pass metadata, and verdict guardrails', (t) => {
  const f = fixture(
    t,
    'ticket: https://www.notion.so/00000000000000000000000000000001\n',
    [],
    { verifyCommand: 'npm test' },
  );

  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'initial commit');

  // 1. review --prompt emits formatted review request
  const rPrompt = f.run('review', ['--prompt'], [], { omitPlan: true });
  assert.equal(rPrompt.status, 0, rPrompt.stderr);
  assert.match(rPrompt.stdout, /# Single-Pass Review Request/);
  assert.match(rPrompt.stdout, /## Acceptance Criteria to Verify/);
  assert.match(rPrompt.stdout, /## Review Rubric/);

  // 2. review guardrail: unticked criteria rejects pass verdict without --force
  writeFileSync(
    f.plan,
    readFileSync(f.plan, 'utf8').replace(
      '- [x] Works verified: fixture',
      '- [ ] Works to be done',
    ),
  );

  const rGuardFail = f.run('review', [
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'premature pass',
  ]);
  assert.equal(rGuardFail.status, 1);
  assert.match(
    rGuardFail.stderr,
    /cannot stamp review verdict "pass": 1 acceptance criteria remain unticked/,
  );

  // Passing --force overrides the guardrail
  const rGuardForce = f.run('review', [
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'forced pass',
    '--force',
  ]);
  assert.equal(rGuardForce.status, 0, rGuardForce.stderr);

  // 3. dual-pass review flags
  const rDualWarn = f.run('review', [
    '--agent',
    'Gemini',
    '--standards',
    'warn',
    '--spec',
    'pass',
    '--summary',
    'minor standards warning',
  ]);
  assert.equal(rDualWarn.status, 0, rDualWarn.stderr);
  assert.match(
    rDualWarn.stdout,
    /Review \(warn \[standards: warn, spec: pass\]\) recorded/,
  );

  const rDualBlock = f.run('review', [
    '--agent',
    'Gemini',
    '--standards',
    'pass',
    '--spec',
    'block',
    '--summary',
    'spec regression found',
  ]);
  assert.equal(rDualBlock.status, 0, rDualBlock.stderr);
  assert.match(
    rDualBlock.stdout,
    /Review \(block \[standards: pass, spec: block\]\) recorded/,
  );
});

test('T1.1: requireReview enforces independent subagent or second-model review and gates --self-review behind allowSelfReview', (t) => {
  const f = fixture(t, 'agent: Gemini\n', [], {
    tracker: 'local',
    requireReview: true,
  });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');
  f.git('checkout', '-b', 'feat/self-review');
  const createRes = f.run('create', ['--agent', 'Gemini']);
  assert.equal(createRes.status, 0, createRes.stderr);
  f.git('add', '.');
  f.git('commit', '-m', 'ticketed');

  // Same agent without --reviewer-id is blocked
  const selfBlocked = f.run('review', [
    '--agent',
    'Gemini',
    '--verdict',
    'pass',
    '--summary',
    'self check',
  ]);
  assert.notEqual(selfBlocked.status, 0);
  assert.match(selfBlocked.stderr, /self-review blocked/);

  // Same agent with --self-review is also blocked when allowSelfReview is false/unset
  const selfReasonBlocked = f.run('review', [
    '--agent',
    'Gemini',
    '--verdict',
    'pass',
    '--summary',
    'solo attempt',
    '--self-review',
    'no second model available',
  ]);
  assert.notEqual(selfReasonBlocked.status, 0);
  assert.match(selfReasonBlocked.stderr, /--self-review is disabled/);

  // Short --subagent / --reviewer-id (<4 chars) is rejected
  const shortSubagentBlocked = f.run('review', [
    '--agent',
    'Gemini',
    '--subagent',
    'abc',
    '--verdict',
    'pass',
    '--summary',
    'short id',
  ]);
  assert.notEqual(shortSubagentBlocked.status, 0);
  assert.match(shortSubagentBlocked.stderr, /at least 4 characters/);

  // Same agent with independent subagent --reviewer-id succeeds and passes check
  const subagentRes = f.run('review', [
    '--agent',
    'Gemini',
    '--reviewer-id',
    'subagent-61f13605',
    '--verdict',
    'pass',
    '--summary',
    'independent subagent pass',
  ]);
  assert.equal(subagentRes.status, 0, subagentRes.stderr);
  assert.match(readFileSync(f.plan, 'utf8'), /reviewSession: subagent-61f13605/);
  assert.match(readFileSync(f.plan, 'utf8'), /\[reviewer: subagent-61f13605\]/);
  const checkSub = f.run('check');
  assert.equal(checkSub.status, 0, checkSub.stderr);

  // Tampering reviewSession out of frontmatter causes check to fail
  const planPath = f.plan;
  writeFileSync(
    planPath,
    readFileSync(planPath, 'utf8').replace(/^reviewSession:.*\r?\n/m, ''),
  );
  const checkSubTampered = f.run('check');
  assert.notEqual(checkSubTampered.status, 0);
  assert.match(checkSubTampered.stderr, /self-review blocked/);

  // Enabling allowSelfReview allows --self-review override and detects tampering
  const cfgPath = join(f.root, 'scripts/ticket.config.json');
  const prevCfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  writeFileSync(cfgPath, JSON.stringify({ ...prevCfg, allowSelfReview: true }, null, 2));

  const selfAllowed = f.run('review', [
    '--agent',
    'Gemini',
    '--verdict',
    'pass',
    '--summary',
    'solo session',
    '--self-review',
    'no second model available',
  ]);
  assert.equal(selfAllowed.status, 0, selfAllowed.stderr);
  assert.match(readFileSync(f.plan, 'utf8'), /reviewSelfReason: no second model available/);

  const checkSelf = f.run('check');
  assert.equal(checkSelf.status, 0, checkSelf.stderr);

  writeFileSync(
    planPath,
    readFileSync(planPath, 'utf8').replace(/^reviewSelfReason:.*\r?\n/m, ''),
  );
  const checkTampered = f.run('check');
  assert.notEqual(checkTampered.status, 0);
  assert.match(checkTampered.stderr, /self-review blocked/);

  // Different AI client clears reviewSelfReason and passes check without --reviewer-id
  const indepRes = f.run('review', [
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'independent pass',
  ]);
  assert.equal(indepRes.status, 0, indepRes.stderr);
  assert.doesNotMatch(readFileSync(f.plan, 'utf8'), /reviewSelfReason:/);
  const checkIndep = f.run('check');
  assert.equal(checkIndep.status, 0, checkIndep.stderr);
});

test('T1.2: pack and review detect deleted tests and added skips unless --allow-test-drop is given', (t) => {
  const f = fixture(t, `ticket: local://FO:FO-Plan-Test\nagent: Gemini\n`, [], {
    tracker: 'local',
    requireReview: true,
  });
  writeFileSync(
    join(f.root, 'sample.test.mjs'),
    "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('a', () => { assert.equal(1, 1); });\ntest('b', () => { assert.equal(2, 2); });\n",
  );
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');
  f.git('checkout', '-b', 'feat/test-integrity');

  // Clean pack reports Test Integrity OK
  const packClean = f.run('pack');
  assert.equal(packClean.status, 0, packClean.stderr);
  assert.match(packClean.stdout, /## Test Integrity[\s\S]*OK/);

  // Drop one test and skip the other
  writeFileSync(
    join(f.root, 'sample.test.mjs'),
    "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest.skip('a', () => { assert.equal(1, 1); });\n",
  );
  f.git('add', 'sample.test.mjs');

  const packWarn = f.run('pack');
  assert.equal(packWarn.status, 0, packWarn.stderr);
  assert.match(packWarn.stdout, /Net drop in test cases/);
  assert.match(packWarn.stdout, /Added test skip\/only\/todo marker/);

  const reviewBlocked = f.run('review', [
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'looks ok',
  ]);
  assert.notEqual(reviewBlocked.status, 0);
  assert.match(reviewBlocked.stderr, /test integrity check flagged/);

  const reviewAllowed = f.run('review', [
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'intentional removal',
    '--allow-test-drop',
    'obsolete test removed after refactor',
  ]);
  assert.equal(reviewAllowed.status, 0, reviewAllowed.stderr);
  assert.match(readFileSync(f.plan, 'utf8'), /reviewTestDropReason: obsolete test removed after refactor/);
});

test('T1.3: tick --verify-cmd runs command, stamps typed evidence, and check --strict rejects manual-only criteria', (t) => {
  const f = fixture(t, `ticket: local://FO:FO-Plan-Test\n`, [], {
    tracker: 'local',
    requireReview: false,
    verifyCommand: 'node -e "process.exit(0)"',
  });
  const planPath = join(f.root, 'docs/plans/FO-Plan-Test.plan.md');
  writeFileSync(
    planPath,
    [
      '---',
      'title: Plan - Feature: Evidence',
      'ticket: local://FO:FO-Plan-Test',
      'status: in-progress',
      '---',
      '# Evidence',
      '',
      '## Summary',
      'Test typed and executable evidence.',
      '',
      '## Acceptance criteria',
      '- [ ] AC1: Manual check',
      '- [ ] AC2: Automated check',
      '',
      '## Steps',
      '- [x] Done',
      '',
    ].join('\n'),
  );
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  // Manual tick works for non-strict check, fails --strict when all criteria are manual
  const tickManual = f.run('tick', [
    '1',
    '--evidence-type',
    'manual',
    '--verified',
    'inspected output',
  ]);
  assert.equal(tickManual.status, 0, tickManual.stderr);
  assert.match(readFileSync(planPath, 'utf8'), /verified\(manual\): inspected output/);

  // Failing --verify-cmd must not tick AC2
  const failCmd = f.run('tick', [
    '1',
    '--verify-cmd',
    'node -e "process.exit(1)"',
  ]);
  assert.notEqual(failCmd.status, 0);
  assert.match(readFileSync(planPath, 'utf8'), /- \[ \] AC2: Automated check/);

  // Tick AC2 manually first to test check --strict rejection when all criteria are manual
  const tickManual2 = f.run('tick', [
    '1',
    '--evidence-type',
    'manual',
    '--verified',
    'manual check 2',
  ]);
  assert.equal(tickManual2.status, 0, tickManual2.stderr);
  const strictFail = f.run('check', ['--strict']);
  assert.notEqual(strictFail.status, 0);
  assert.match(strictFail.stderr, /--strict requires at least one automated verification proof/);

  // Re-open AC2 and tick with --verify-cmd (exit 0) -> check --strict passes
  writeFileSync(
    planPath,
    readFileSync(planPath, 'utf8').replace(
      /- \[x\] AC2: Automated check.*$/m,
      '- [ ] AC2: Automated check',
    ),
  );
  const passCmd = f.run('tick', [
    '1',
    '--verify-cmd',
    'node -e "process.exit(0)"',
  ]);
  assert.equal(passCmd.status, 0, passCmd.stderr);
  assert.match(readFileSync(planPath, 'utf8'), /verified\(cmd\): `node -e "process\.exit\(0\)"` exit 0 @[0-9a-f]+/);

  const strictPass = f.run('check', ['--strict']);
  assert.equal(strictPass.status, 0, strictPass.stderr);
});

test('T2.6: appetite diff-size budget warns/fails when exceeded and excludes plansDir', (t) => {
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\nappetite: S\n', [], {
    tracker: 'local',
    requireReview: false,
    appetite: { S: { maxLines: 5, maxFiles: 1 } },
  });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');
  f.git('checkout', '-b', 'feat/appetite-test');

  // Adding lines inside docs/plans/ does not trip S budget
  writeFileSync(
    join(f.root, 'docs/plans/extra-notes.md'),
    Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n'),
  );
  f.git('add', '.');
  f.git('commit', '-m', 'plan docs only');
  const checkDocsOnly = f.run('check', ['--strict']);
  assert.equal(checkDocsOnly.status, 0, checkDocsOnly.stderr);

  // Adding 10 code lines exceeds S maxLines=5
  writeFileSync(
    join(f.root, 'app.js'),
    Array.from({ length: 10 }, (_, i) => `export const v${i} = ${i};`).join('\n'),
  );
  f.git('add', 'app.js');
  f.git('commit', '-m', 'exceed appetite');

  const packRes = f.run('pack');
  assert.equal(packRes.status, 0, packRes.stderr);
  assert.match(packRes.stdout, /Appetite: S \(10\/5 lines, 1\/1 files — EXCEEDED\)/);

  const checkStrict = f.run('check', ['--strict']);
  assert.notEqual(checkStrict.status, 0);
  assert.match(checkStrict.stderr, /Appetite S exceeded.*split/);
});

test('T1.5: runInvariants enforces mirrorDirs, readmeCliSync, zeroDependencies, noSecretsPatterns, and customChecks', (t) => {
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    requireReview: false,
    invariants: {
      mirrorDirs: [['.agents/skills', '.claude/skills']],
      readmeCliSync: true,
      zeroDependencies: true,
      noSecretsPatterns: ['\\bntn_test_[A-Za-z0-9]{6,}'],
      customChecks: [{ name: 'ok-check', cmd: 'node -e "process.exit(0)"' }],
    },
  });
  mkdirSync(join(f.root, '.agents/skills/demo'), { recursive: true });
  mkdirSync(join(f.root, '.claude/skills/demo'), { recursive: true });
  writeFileSync(join(f.root, '.agents/skills/demo/SKILL.md'), 'same\n');
  writeFileSync(join(f.root, '.claude/skills/demo/SKILL.md'), 'same\n');
  writeFileSync(
    join(f.root, 'README.md'),
    [
      'new', 'prime', 'tick', 'defer', 'step', 'checkpoint', 'run', 'create', 'start',
      'log', 'handoff', 'resume', 'pack', 'review', 'check', 'lint', 'ship', 'pr', 'merge', 'done',
      'overview', 'hook', 'adr', 'exec', 'wt', 'recall', 'archive', 'doctor', 'verify',
      'hygiene', 'switch', 'split', 'fleet', 'wave', 'lesson', 'stats', 'release', 'blueprint', 'takeover',
      'ready', 'map', 'route', 'model-check', 'codex-audit', 'audit', 'loop', 'improve', 'open', 'init', 'roadmap', 'eval', 'refresh', 'help',
    ].join(' '),
  );
  writeFileSync(join(f.root, 'package.json'), JSON.stringify({ name: 'test', dependencies: {} }));
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  // All invariants pass initially
  const passCheck = f.run('check');
  assert.equal(passCheck.status, 0, passCheck.stderr);

  const docRes = f.run('doctor', [], [], { omitPlan: true });
  assert.equal(docRes.status, 0, docRes.stderr);
  assert.match(docRes.stdout, /Invariants: 5\/5 passed/);

  // Break mirrorDirs
  writeFileSync(join(f.root, '.claude/skills/demo/SKILL.md'), 'drifted\n');
  const failMirror = f.run('check');
  assert.notEqual(failMirror.status, 0);
  assert.match(failMirror.stderr, /mirrorDirs mismatch|content differs/);
  writeFileSync(join(f.root, '.claude/skills/demo/SKILL.md'), 'same\n');

  // Break zeroDependencies
  writeFileSync(join(f.root, 'package.json'), JSON.stringify({ dependencies: { lodash: '^4.0.0' } }));
  const failDeps = f.run('check');
  assert.notEqual(failDeps.status, 0);
  assert.match(failDeps.stderr, /zeroDependencies/);
  writeFileSync(join(f.root, 'package.json'), JSON.stringify({ dependencies: {} }));

  // Break noSecretsPatterns
  writeFileSync(join(f.root, 'leak.txt'), 'token=ntn_test_12345678\n');
  f.git('add', 'leak.txt');
  const failSecret = f.run('check');
  assert.notEqual(failSecret.status, 0);
  assert.match(failSecret.stderr, /noSecretsPatterns/);
});

