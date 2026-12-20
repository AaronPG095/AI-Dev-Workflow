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

test('stats --codex aggregates telemetry and isolated recent session usage', (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  const home = join(f.root, 'isolated-home');
  const codexHome = join(f.root, 'isolated-codex');
  const session = join(codexHome, 'sessions', '2026', '06', 'session.jsonl');
  mkdirSync(join(session, '..'), { recursive: true });
  const timestamp = new Date().toISOString();
  const startedAt = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
  writeFileSync(session, [
    JSON.stringify({ timestamp: startedAt, type: 'session_meta', payload: {} }),
    JSON.stringify({ timestamp, type: 'event_msg', payload: { type: 'task_complete' } }),
    JSON.stringify({ timestamp, type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { input_tokens: 120, output_tokens: 30, total_tokens: 150 } } } }),
  ].join('\n') + '\n');
  writeFileSync(join(f.root, '.git', 'adw-telemetry.jsonl'), [
    JSON.stringify({ mode: 'pre-tool', client: 'Codex' }),
    JSON.stringify({ mode: 'pre-tool', client: 'Codex' }),
    JSON.stringify({ mode: 'pre-tool', client: 'Other' }),
  ].join('\n') + '\n');
  const result = f.run('stats', ['--codex', '--json'], [], {
    omitPlan: true,
    envOverrides: { HOME: home, USERPROFILE: home, CODEX_HOME: codexHome },
  });
  assert.equal(result.status, 0, result.stderr);
  const stats = JSON.parse(result.stdout);
  assert.deepEqual(stats.hookBlocksByClient, { Codex: 2, Other: 1 });
  assert.deepEqual(stats.codex, {
    hookBlocksByClient: { Codex: 2, Other: 1 },
    sessions: { windowDays: 30, sessionCount: 1, turns: 1, inputTokens: 120, outputTokens: 30, totalTokens: 150 },
  });

  const empty = f.run('stats', ['--codex', '--json'], [], {
    omitPlan: true,
    envOverrides: { HOME: home, USERPROFILE: home, CODEX_HOME: join(home, 'missing-codex') },
  });
  assert.equal(empty.status, 0, empty.stderr);
  assert.equal(JSON.parse(empty.stdout).codex.sessions.sessionCount, 0);
  assert.equal(JSON.parse(empty.stdout).codex.sessions.totalTokens, 0);
});

test('Codex hook blocks reads of three SKILL.md files and permits one targeted read', (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  const hookPath = join(f.root, 'scripts', 'hooks', 'adw-hook.mjs');
  mkdirSync(join(f.root, 'scripts', 'hooks'), { recursive: true });
  copyFileSync(join(scripts, 'hooks', 'adw-hook.mjs'), hookPath);
  const invoke = (command) => spawnSync(process.execPath, [hookPath, 'pre-tool', '--client', 'codex'], {
    cwd: f.root,
    encoding: 'utf8',
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
    env: { ...process.env, CODEX_THREAD_ID: 'test-thread', ADW_CLIENT: 'codex', ADW_NO_OPEN: '1' },
  });
  const blocked = invoke('cat .agents/skills/a/SKILL.md .agents/skills/b/SKILL.md .agents/skills/c/SKILL.md');
  assert.equal(blocked.status, 2, blocked.stderr);
  assert.match(blocked.stderr, /targeted single-skill reads|one targeted skill/i);
  const allowed = invoke('cat .agents/skills/a/SKILL.md');
  assert.equal(allowed.status, 0, allowed.stderr);
});

test('T2.1: lint catches placeholders, open questions, task verbs, vague words, and uncovered AC# IDs', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  const planPath = join(f.root, 'docs/plans/FO-Plan-Test.plan.md');
  writeFileSync(
    planPath,
    [
      '---',
      'title: Plan - Feature: Lint Target',
      'status: draft',
      '---',
      '# Lint Target',
      '',
      '## Summary',
      'Test lint diagnostics.',
      '',
      '## Open questions',
      '- [ ] Unresolved assumption?',
      '',
      '## Acceptance criteria',
      '- [ ] AC1: Implement parser cleanly',
      '- [ ] AC2: Output is valid JSON',
      '',
      '## Steps',
      '- [ ] Build parser (AC1)',
      '',
      '## Risks',
      '<Pre-mortem: placeholder>',
      '',
      '## Out of scope',
      'Nothing else.',
      '',
    ].join('\n'),
  );

  // lint --json reports errors + warnings + uncoveredAc
  const lintJson = f.run('lint', ['--json']);
  assert.notEqual(lintJson.status, 0);
  const parsed = JSON.parse(lintJson.stdout);
  assert.equal(parsed.ok, false);
  assert.ok(parsed.errors.some((e) => /Open questions/i.test(e)));
  assert.ok(parsed.errors.some((e) => /Risks.*placeholder/i.test(e)));
  assert.ok(parsed.warnings.some((w) => /task verb/i.test(w)));
  assert.ok(parsed.warnings.some((w) => /vague/i.test(w)));
  assert.deepEqual(parsed.uncoveredAc, ['AC2']);

  // create aborts when lint has errors
  const createFail = f.run('create', ['--agent', 'Gemini']);
  assert.notEqual(createFail.status, 0);
  assert.match(createFail.stderr, /plan lint failed/);

  // Fix errors & warnings -> lint --strict passes
  writeFileSync(
    planPath,
    [
      '---',
      'title: Plan - Feature: Lint Target',
      'status: draft',
      '---',
      '# Lint Target',
      '',
      '## Summary',
      'Test lint diagnostics.',
      '',
      '## Open questions',
      'None',
      '',
      '## Acceptance criteria',
      '- [ ] AC1: WHEN input is valid THE SYSTEM SHALL parse fields',
      '- [ ] AC2: Output is valid JSON',
      '',
      '## Steps',
      '- [ ] Build parser (AC1, AC2)',
      '',
      '## Risks',
      'Malformed input returns exit 1.',
      '',
      '## Out of scope',
      'Nothing else.',
      '',
    ].join('\n'),
  );
  const lintStrict = f.run('lint', ['--strict']);
  assert.equal(lintStrict.status, 0, lintStrict.stderr);
  assert.match(lintStrict.stdout, /Plan lint clean/);
});

test('T2.2: stats aggregates active/archive plans, cycle time median/p90, review/deferral/retry metrics, and 14d escaped defects', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');

  const dayIso = (daysAgo) =>
    new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);

  // Clean out default FO-Plan-Test so counts match fixture plans cleanly
  rmSync(join(f.root, 'docs/plans/FO-Plan-Test.plan.md'));
  mkdirSync(join(f.root, 'docs/plans/archive/2026-11'), { recursive: true });
  mkdirSync(join(f.root, 'src'), { recursive: true });

  // Feature plan #1 (archived, 2d cycle time, block + pass review, 1 deferral)
  writeFileSync(join(f.root, 'src/parser.js'), 'export const parse = () => 1;\n');
  writeFileSync(
    join(f.root, 'docs/plans/archive/2026-11/FO-Plan-Feat1.plan.md'),
    [
      '---',
      'title: Plan - Feature: Parser V1',
      'ticket: local://FO:FO-Plan-Feat1',
      'status: done',
      `startedAt: ${dayIso(10)}`,
      `completedAt: ${dayIso(8)}`,
      'retryCount: 2',
      '---',
      '# Parser V1',
      '',
      '## Summary',
      'Initial parser.',
      '',
      '## Acceptance criteria',
      '- [x] Parses numbers verified: test passes',
      '- [ ] Handles streaming deferred: phase 2',
      '',
      '## Steps',
      '- [x] Add parser',
      '',
      '## Progress log',
      '- 2026-11-01 10:00 UTC, Codex (review: block): missing edge case',
      '- 2026-11-01 11:00 UTC, Claude (review: pass): fixed [self-review: solo]',
      '',
    ].join('\n'),
  );
  f.git('add', '.');
  f.git('commit', '-m', 'feat: Parser V1', '--date', `${dayIso(8)}T12:00:00Z`);

  // Bug plan within 14d touching src/parser.js -> potential escaped defect!
  writeFileSync(join(f.root, 'src/parser.js'), 'export const parse = () => 2;\n');
  writeFileSync(
    join(f.root, 'docs/plans/FO-Plan-FixParser.plan.md'),
    [
      '---',
      'title: Debug - Bug: Fix Parser Crash',
      'ticket: local://FO:FO-Plan-FixParser',
      'status: in-progress',
      `startedAt: ${dayIso(4)}`,
      '---',
      '# Fix Parser Crash',
      '',
      '## Summary',
      'Fixes crash in parser.',
      '',
      '## Acceptance criteria',
      '- [x] No crash verified: test',
      '',
      '## Steps',
      '- [x] Fix bug',
      '',
      '## Progress log',
      '- 2026-11-05 09:00 UTC, Gemini (review: warn): check callers',
      '',
    ].join('\n'),
  );
  f.git('add', '.');
  f.git('commit', '-m', 'fix: Fix Parser Crash', '--date', `${dayIso(4)}T12:00:00Z`);

  // Feature plan #2 + immediate Revert commit on src/cache.js -> escaped defect #2
  writeFileSync(join(f.root, 'src/cache.js'), 'export const cache = true;\n');
  writeFileSync(
    join(f.root, 'docs/plans/FO-Plan-Feat2.plan.md'),
    [
      '---',
      'title: Plan - Feature: Cache Layer',
      'ticket: local://FO:FO-Plan-Feat2',
      'status: done',
      `startedAt: ${dayIso(12)}`,
      `completedAt: ${dayIso(6)}`,
      '---',
      '# Cache Layer',
      '',
      '## Summary',
      'Add cache.',
      '',
      '## Acceptance criteria',
      '- [x] Cached verified: test',
      '',
      '## Steps',
      '- [x] Write cache',
      '',
    ].join('\n'),
  );
  f.git('add', '.');
  f.git('commit', '-m', 'feat: Cache Layer', '--date', `${dayIso(6)}T12:00:00Z`);

  // Revert touching src/cache.js within 14d of Feat2
  writeFileSync(join(f.root, 'src/cache.js'), 'export const cache = false;\n');
  f.git('add', 'src/cache.js');
  f.git('commit', '-m', 'Revert "feat: Cache Layer"', '--date', `${dayIso(2)}T12:00:00Z`);

  const statsJson = f.run('stats', ['--json'], [], { omitPlan: true });
  assert.equal(statsJson.status, 0, statsJson.stderr);
  const s = JSON.parse(statsJson.stdout);

  assert.equal(s.totalPlans, 3);
  assert.equal(s.byStatus.done, 2);
  assert.equal(s.byStatus['in-progress'], 1);
  assert.equal(s.byType.Feature, 2);
  assert.equal(s.byType.Bug, 1);
  assert.equal(s.cycleTimeDays.sampleSize, 2);
  assert.equal(s.cycleTimeDays.median, 4); // median of [2, 6]
  assert.equal(s.cycleTimeDays.p90, 6);
  assert.equal(s.reviews.total, 3);
  assert.equal(s.reviews.pass, 1);
  assert.equal(s.reviews.warn, 1);
  assert.equal(s.reviews.block, 1);
  assert.equal(s.reviews.selfReviews, 1);
  assert.equal(s.checkboxes.deferred, 1);
  assert.equal(s.retries.totalRetries, 2);
  assert.ok(
    s.escapedDefects.some((d) => d.kind === 'bug-plan' && d.sourcePlan.includes('Feat1')),
    `Expected bug-plan escaped defect for Feat1, got: ${JSON.stringify(s.escapedDefects)}`,
  );
  assert.ok(
    s.escapedDefects.some((d) => d.kind === 'revert' && d.sourcePlan.includes('Feat2')),
    `Expected revert escaped defect for Feat2, got: ${JSON.stringify(s.escapedDefects)}`,
  );

  const statsText = f.run('stats', [], [], { omitPlan: true });
  assert.equal(statsText.status, 0, statsText.stderr);
  assert.match(statsText.stdout, /Escaped defects: 2 potential within 14d/);
});

test('T2.4: prime --verify and resume --verify report baseline PASS/FAIL without aborting', (t) => {
  const fPass = fixture(t, 'ticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    requireReview: false,
    bootVerifyTier: 'fast',
    verify: { fast: 'node -e "process.exit(0)"', test: 'node -e "process.exit(0)"' },
  });
  const primePass = fPass.run('prime', ['--verify']);
  assert.equal(primePass.status, 0, primePass.stderr);
  assert.match(primePass.stdout, /Baseline: PASS/);

  const resumePass = fPass.run('resume', ['--verify']);
  assert.equal(resumePass.status, 0, resumePass.stderr);
  assert.match(resumePass.stdout, /Baseline: PASS/);

  const fFail = fixture(t, 'ticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    requireReview: false,
    bootVerifyTier: 'fast',
    verify: { fast: 'node -e "console.error(\'broken test\'); process.exit(1)"' },
  });
  const primeFail = fFail.run('prime', ['--verify']);
  assert.equal(primeFail.status, 0, primeFail.stderr);
  assert.match(primeFail.stdout, /Baseline: FAIL .*fix baseline before starting next step/);

  const resumeFail = fFail.run('resume', ['--verify']);
  assert.equal(resumeFail.status, 0, resumeFail.stderr);
  assert.match(resumeFail.stdout, /Baseline: FAIL .*fix baseline before starting next step/);
});

test('T2.5: tick --red records failing reproduction unchecked, rejects exit 0, and new --type Refactor seeds characterization step', (t) => {
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    requireReview: false,
  });
  writeFileSync(
    f.plan,
    readFileSync(f.plan, 'utf8').replace('- [x] Works verified: fixture', '- [ ] First criterion'),
  );

  // 1. tick --red with exit 0 fails
  const redZero = f.run('tick', ['1', '--red', 'node -e "process.exit(0)"']);
  assert.notEqual(redZero.status, 0);
  assert.match(redZero.stderr, /expected failing reproduction/);

  // 2. tick --red with non-zero exit stamps red: ... without checking [x]
  const redFail = f.run('tick', ['1', '--red', 'node -e "process.exit(2)"']);
  assert.equal(redFail.status, 0, redFail.stderr);
  assert.match(redFail.stdout, /Red reproduction recorded on \[1\]: - \[ \]/);
  const updatedPlan = readFileSync(f.plan, 'utf8');
  assert.match(updatedPlan, /- \[ \] First criterion red: `node -e "process\.exit\(2\)"` exit 2 @/);

  // 3. new --type Refactor without --steps seeds characterization-test step
  const refactorNew = f.run('new', ['Clean Module', '--type', 'Refactor'], [], { omitPlan: true });
  assert.equal(refactorNew.status, 0, refactorNew.stderr);
  const createdFile = readdirSync(join(f.root, 'docs/plans')).find((n) =>
    n.includes('Clean-Module'),
  );
  assert.ok(createdFile, 'expected refactor plan file');
  const refactorBody = readFileSync(join(f.root, 'docs/plans', createdFile), 'utf8');
  assert.match(refactorBody, /Lock existing behaviour with characterization tests before structural changes/);
});

test('T3.1: versioning new --version --impact, activeTrain default, split preservation, and requireVersionOnPlans lint/check', (t) => {
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
    requireReview: false,
    versioning: {
      enabled: true,
      currentVersion: '1.1.0',
      activeTrain: '1.2.0',
      roadmapPath: 'docs/ROADMAP.md',
      changelogPath: 'CHANGELOG.md',
      tagPrefix: 'v',
      requireVersionOnPlans: true,
    },
  });
  copyFileSync(
    join(scripts, '..', 'docs/plans/_template.plan.md'),
    join(f.root, 'docs/plans/_template.plan.md'),
  );

  // 1. Existing fixture plan without version/impact fails check & lint when requireVersionOnPlans: true
  const failCheck = f.run('check');
  assert.notEqual(failCheck.status, 0);
  assert.match(failCheck.stderr, /version is required in frontmatter/);
  assert.match(failCheck.stderr, /impact is required in frontmatter/);

  const failLint = f.run('lint', ['--json']);
  assert.notEqual(failLint.status, 0);
  const lintJson = JSON.parse(failLint.stdout);
  assert.ok(lintJson.errors.some((e) => /"version" is required/.test(e)));
  assert.ok(lintJson.errors.some((e) => /"impact" is required/.test(e)));

  // 2. Invalid impact is rejected by new and check
  const badNew = f.run('new', ['Bad Impact', '--impact', 'breaking'], [], { omitPlan: true });
  assert.notEqual(badNew.status, 0);
  assert.match(badNew.stderr, /--impact must be one of none, patch, minor, major/);

  // 3. new without --version inherits activeTrain (1.2.0) and infers minor for Feature, patch for Bug
  const featNew = f.run(
    'new',
    ['Overlay Search', '--type', 'Feature', '--appetite', 'M', '--criteria', 'AC1: Search works|AC2: Fast', '--steps', 'Step 1 (AC1)|Step 2 (AC2)'],
    [],
    { omitPlan: true },
  );
  assert.equal(featNew.status, 0, featNew.stderr);
  const featFile = readdirSync(join(f.root, 'docs/plans')).find((n) =>
    n.includes('Overlay-Search'),
  );
  assert.ok(featFile);
  const featRel = `docs/plans/${featFile}`;
  const featContent = readFileSync(join(f.root, featRel), 'utf8');
  assert.match(featContent, /^version: 1\.2\.0$/m);
  assert.match(featContent, /^impact: minor$/m);
  assert.match(featContent, /^appetite: M$/m);

  // 4. split preserves appetite, version, and impact in Part 2
  const splitRes = f.run('split', [featRel, '--after', '1'], [], { omitPlan: true });
  assert.equal(splitRes.status, 0, splitRes.stderr);
  const part2File = readdirSync(join(f.root, 'docs/plans')).find((n) =>
    n.includes('Overlay-Search-Part-2'),
  );
  assert.ok(part2File);
  const part2Content = readFileSync(join(f.root, 'docs/plans', part2File), 'utf8');
  assert.match(part2Content, /^appetite: M$/m);
  assert.match(part2Content, /^version: 1\.2\.0$/m);
  assert.match(part2Content, /^impact: minor$/m);
});

test('T3.3: release init, status, notes (--write), closeout, and prime/resume/pack/doctor/stats version surfacing', (t) => {
  const f = fixture(
    t,
    'ticket: local://FO:FO-Plan-Test\nstatus: done\nversion: 1.2.0\nimpact: minor\npr: https://github.com/owner/repo/pull/42\n',
    [],
    {
      tracker: 'local',
      requireReview: false,
      versioning: {
        enabled: true,
        currentVersion: '1.1.0',
        activeTrain: '1.2.0',
        roadmapPath: 'docs/ROADMAP.md',
        changelogPath: 'CHANGELOG.md',
        tagPrefix: 'v',
        requireVersionOnPlans: false,
      },
    },
  );
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');

  // Add a second Bug plan targeting 1.2.0 in archive
  mkdirSync(join(f.root, 'docs/plans/archive/2026-11'), { recursive: true });
  writeFileSync(
    join(f.root, 'docs/plans/archive/2026-11/FO-Plan-Fix-Crash-2026-11.plan.md'),
    [
      '---',
      'title: Plan - Bug: Fix Overlay Crash',
      'ticket: local://FO:FO-Plan-Fix-Crash-2026-11',
      'status: done',
      'version: 1.2.0',
      'impact: patch',
      'pr: https://github.com/owner/repo/pull/43',
      '---',
      '# Fix Overlay Crash',
      '',
      '## Summary',
      'Prevent null-pointer crash when closing overlay.',
      '',
      '## Acceptance criteria',
      '- [x] AC1: No crash verified: test',
      '',
      '## Steps',
      '- [x] Fix guard (AC1)',
      '',
    ].join('\n'),
  );

  // Update main fixture plan to Feature for release notes categorization
  writeFileSync(
    f.plan,
    readFileSync(f.plan, 'utf8').replace(
      'title: Plan - Process: Test',
      'title: Plan - Feature: Command Palette',
    ),
  );

  f.git('add', '.');
  f.git('commit', '-m', 'init plans');

  // 1. release init creates docs/ROADMAP.md
  const initRes = f.run('release', ['init'], [], { omitPlan: true });
  assert.equal(initRes.status, 0, initRes.stderr);
  assert.ok(existsSync(join(f.root, 'docs/ROADMAP.md')));
  const rmContent = readFileSync(join(f.root, 'docs/ROADMAP.md'), 'utf8');
  assert.match(rmContent, /### 1\.1\.0/);
  assert.match(rmContent, /### 1\.2\.0/);
  assert.match(rmContent, /### 1\.3\.0/);
  assert.match(rmContent, /- \[ \] /);

  // 2. release status --json aggregates active + archived plans and detects ROADMAP.md entry
  const statusRes = f.run('release', ['status', '1.2.0', '--json'], [], { omitPlan: true });
  assert.equal(statusRes.status, 0, statusRes.stderr);
  const statusJson = JSON.parse(statusRes.stdout);
  assert.equal(statusJson.versioningEnabled, true);
  assert.equal(statusJson.roadmapExists, true);
  assert.equal(statusJson.trains.length, 1);
  assert.equal(statusJson.trains[0].version, '1.2.0');
  assert.equal(statusJson.trains[0].inRoadmap, true);
  assert.equal(statusJson.trains[0].highestImpact, 'minor');
  assert.equal(statusJson.trains[0].totalPlans, 2);
  assert.equal(statusJson.trains[0].counts.ready, 2);

  // 3. release notes --write generates Keep-a-Changelog sections in CHANGELOG.md
  const notesRes = f.run('release', ['notes', '1.2.0', '--write'], [], { omitPlan: true });
  assert.equal(notesRes.status, 0, notesRes.stderr);
  const clContent = readFileSync(join(f.root, 'CHANGELOG.md'), 'utf8');
  assert.match(clContent, /## \[1\.2\.0\] - \d{4}-\d{2}-\d{2}/);
  assert.match(clContent, /### Added\n- \*\*Command Palette\*\*: Test fixture \(\[#42\]/);
  assert.match(clContent, /### Fixed\n- \*\*Fix Overlay Crash\*\*: Prevent null-pointer crash when closing overlay\. \(\[#43\]/);

  // 4. release closeout scaffolds a valid V5 closeout plan that passes lint
  const closeoutRes = f.run('release', ['closeout', '1.2.0'], [], { omitPlan: true });
  assert.equal(closeoutRes.status, 0, closeoutRes.stderr);
  const closeoutFile = readdirSync(join(f.root, 'docs/plans')).find((n) =>
    n.includes('Release-Closeout-1-2-0'),
  );
  assert.ok(closeoutFile);
  const lintCloseout = f.run('lint', [`docs/plans/${closeoutFile}`], [], { omitPlan: true });
  assert.equal(lintCloseout.status, 0, lintCloseout.stderr);

  // 4b. release status and release notes exclude closeout plans and skip draft/open plans by default
  writeFileSync(
    join(f.root, 'docs/plans/FO-Plan-Draft-Future-Work-2026-11.plan.md'),
    [
      '---',
      'title: Plan - Feature: Unfinished Draft Feature',
      'ticket:',
      'status: draft',
      'version: 1.2.0',
      'impact: minor',
      '---',
      '# Unfinished Draft Feature',
      '',
      '## Summary',
      'Should not appear in CHANGELOG until closed out.',
      '',
      '## Acceptance criteria',
      '- [ ] AC1: Pending',
      '',
      '## Steps',
      '- [ ] Pending step (AC1)',
      '',
    ].join('\n'),
  );
  const postCloseoutStatus = f.run('release', ['status', '1.2.0', '--json'], [], { omitPlan: true });
  assert.equal(postCloseoutStatus.status, 0, postCloseoutStatus.stderr);
  const postCloseoutJson = JSON.parse(postCloseoutStatus.stdout);
  assert.equal(postCloseoutJson.trains[0].totalPlans, 3); // 2 done + 1 draft; closeout excluded
  assert.equal(postCloseoutJson.trains[0].counts.ready, 2);
  assert.equal(postCloseoutJson.trains[0].counts.planned, 1);

  const notesDefault = f.run('release', ['notes', '1.2.0'], [], { omitPlan: true });
  assert.equal(notesDefault.status, 0, notesDefault.stderr);
  assert.doesNotMatch(notesDefault.stdout, /Release Closeout/);
  assert.doesNotMatch(notesDefault.stdout, /Unfinished Draft Feature/);
  assert.match(notesDefault.stderr, /skipping 1 unclosed plan/);

  const notesAll = f.run('release', ['notes', '1.2.0', '--all'], [], { omitPlan: true });
  assert.equal(notesAll.status, 0, notesAll.stderr);
  assert.doesNotMatch(notesAll.stdout, /Release Closeout/);
  assert.match(notesAll.stdout, /Unfinished Draft Feature/);

  // 4c. release notes --write creates nested changelogPath parent directories automatically
  const cfgPath = join(f.root, 'scripts/ticket.config.json');
  const prevCfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  writeFileSync(
    cfgPath,
    JSON.stringify({ ...prevCfg, versioning: { ...prevCfg.versioning, changelogPath: 'docs/releases/CHANGELOG.md' } }, null, 2),
  );
  const nestedWrite = f.run('release', ['notes', '1.2.0', '--write'], [], { omitPlan: true });
  assert.equal(nestedWrite.status, 0, nestedWrite.stderr);
  assert.ok(existsSync(join(f.root, 'docs/releases/CHANGELOG.md')));
  // Restore changelogPath & remove extra draft plan before single-plan prime/resume/pack checks
  writeFileSync(cfgPath, JSON.stringify(prevCfg, null, 2));
  rmSync(join(f.root, 'docs/plans/FO-Plan-Draft-Future-Work-2026-11.plan.md'), { force: true });

  // 5. prime, resume, pack, doctor, and stats surface version metadata
  const primeRes = f.run('prime');
  assert.equal(primeRes.status, 0, primeRes.stderr);
  assert.match(primeRes.stdout, /Version: 1\.2\.0 \(minor\)/);

  const resumeRes = f.run('resume');
  assert.equal(resumeRes.status, 0, resumeRes.stderr);
  assert.match(resumeRes.stdout, /Version:\s+1\.2\.0 \(minor\)/);

  const packRes = f.run('pack');
  assert.equal(packRes.status, 0, packRes.stderr);
  assert.match(packRes.stdout, /Version: 1\.2\.0 \(minor\)/);

  const docRes = f.run('doctor', [], [], { omitPlan: true });
  assert.equal(docRes.status, 0, docRes.stderr);
  assert.match(docRes.stdout, /Version:\s+current=1\.1\.0, train=1\.2\.0 \(roadmap: present, changelog: present\)/);

  const statsRes = f.run('stats', ['--json'], [], { omitPlan: true });
  assert.equal(statsRes.status, 0, statsRes.stderr);
  const statsJson = JSON.parse(statsRes.stdout);
  assert.equal(statsJson.byVersion['1.2.0'], 3);
});

test('T3.4: omitted requireReview defaults to true, enforces independent review, and doctor reports status', (t) => {
  const f = fixture(t, 'agent: Gemini\n', [], { tracker: 'local' });
  const cfgPath = join(f.root, 'scripts/ticket.config.json');
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  delete cfg.requireReview;
  delete cfg.allowSelfReview;
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');
  f.git('checkout', '-b', 'feat/default-review');

  const createRes = f.run('create', ['--agent', 'Gemini']);
  assert.equal(createRes.status, 0, createRes.stderr);
  f.git('add', '.');
  f.git('commit', '-m', 'ticketed');

  // Check fails without review even though requireReview was omitted from config
  const unreviewedCheck = f.run('check');
  assert.notEqual(unreviewedCheck.status, 0);
  assert.match(unreviewedCheck.stderr, /no passing review recorded/);

  // Doctor explicitly reports mandatory independent review
  const docRes = f.run('doctor', [], [], { omitPlan: true });
  assert.equal(docRes.status, 0, docRes.stderr);
  assert.match(docRes.stdout, /Review:\s+required \(independent sub-agent \/ second model; self-review blocked\)/);

  // Independent subagent review with --reviewer-id unblocks check and ci-check
  const revRes = f.run('review', [
    '--agent',
    'Gemini',
    '--reviewer-id',
    'subagent-9999',
    '--verdict',
    'pass',
    '--summary',
    'independent subagent check passed',
  ]);
  assert.equal(revRes.status, 0, revRes.stderr);
  assert.equal(f.run('check').status, 0);
});

test('F1: cached git fixture, verify.fast, archive --merged [--fleet] [--dry-run], sync --ensure-invariants, and doctor dirty protected branch warning', (t) => {
  const f = fixture(t, '', [], {
    tracker: 'local',
    requireReview: false,
    verify: {
      fast: 'node --check scripts/ticket.mjs',
      test: 'node -e "process.exit(0)"',
    },
  });

  // 1. Cached git fixture preserves pre-existing files on init -b and short-circuits default config calls
  writeFileSync(join(f.root, 'pre-init.txt'), 'kept\n');
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  assert.equal(readFileSync(join(f.root, 'pre-init.txt'), 'utf8'), 'kept\n');
  assert.equal(f.git('config', '--get', 'user.name'), 'Test');
  assert.equal(f.git('config', '--get', 'user.email'), 'test@example.invalid');

  // 2. verify --tier fast works and repo config + manifest have fast / invariants configured
  const repoCfg = JSON.parse(readFileSync(join(scripts, 'ticket.config.json'), 'utf8'));
  if (repoCfg.prefix === 'ADW') {
    assert.equal(repoCfg.verify?.fast, 'node --check scripts/ticket.mjs');
  }
  const fixtureCfg = JSON.parse(readFileSync(join(f.root, 'scripts', 'ticket.config.json'), 'utf8'));
  assert.equal(fixtureCfg.verify?.fast, 'node --check scripts/ticket.mjs');
  const manifest = JSON.parse(readFileSync(join(scripts, 'workflow-manifest.json'), 'utf8'));
  assert.ok(Array.isArray(manifest.starterConfig?.invariants?.noSecretsPatterns));
  assert.ok(Array.isArray(manifest.starterConfig?.invariants?.excludePaths));

  const fastVerify = f.run('verify', ['--tier', 'fast'], [], { omitPlan: true });
  assert.equal(fastVerify.status, 0, fastVerify.stderr);

  // 3. archive --merged [--dry-run] [--fleet]
  const shippedClosed = join(f.root, 'docs/plans/FO-Plan-Shipped-Closed.plan.md');
  const inProgressOpen = join(f.root, 'docs/plans/FO-Plan-Open.plan.md');
  const mergedLocal = join(f.root, 'docs/plans/FO-Plan-Test.plan.md');
  writeFileSync(
    shippedClosed,
    [
      '---',
      'title: Plan - Feature: Shipped Closed',
      'ticket: https://www.notion.so/00000000000000000000000000000001',
      'status: shipped',
      'completedAt: 2026-11-15',
      '---',
      '# Shipped Closed',
      '',
      '## Summary',
      'Shipped and merged.',
      '',
      '## Acceptance criteria',
      '- [x] AC1: Done verified: ok',
      '',
      '## Steps',
      '- [x] Step 1',
      '',
    ].join('\n'),
  );
  writeFileSync(
    inProgressOpen,
    [
      '---',
      'title: Plan - Feature: Open Work',
      'ticket: local://FO:FO-Plan-Open',
      'status: in-progress',
      '---',
      '# Open Work',
      '',
      '## Summary',
      'Still working.',
      '',
      '## Acceptance criteria',
      '- [ ] AC1: Pending',
      '',
      '## Steps',
      '- [ ] Step 1',
      '',
    ].join('\n'),
  );
  writeFileSync(
    mergedLocal,
    [
      '---',
      'title: Plan - Feature: Local Merged',
      'ticket: local://FO:FO-Plan-Test',
      'status: in-progress',
      'completedAt: 2026-11-10',
      '---',
      '# Local Merged',
      '',
      '## Summary',
      'Merged to main.',
      '',
      '## Acceptance criteria',
      '- [x] AC1: Works verified: ok',
      '',
      '## Steps',
      '- [x] Step 1',
      '',
    ].join('\n'),
  );

  f.git('add', '.');
  f.git('commit', '-m', 'commit plans on main');

  // Dry-run previews without moving
  const dryArchive = f.run('archive', ['--merged', '--dry-run'], [], { omitPlan: true });
  assert.equal(dryArchive.status, 0, dryArchive.stderr);
  assert.match(dryArchive.stdout, /\[dry-run\] Would archive: docs\/plans\/FO-Plan-Shipped-Closed\.plan\.md/);
  assert.match(dryArchive.stdout, /\[dry-run\] Would archive: docs\/plans\/FO-Plan-Test\.plan\.md/);
  assert.doesNotMatch(dryArchive.stdout, /FO-Plan-Open\.plan\.md/);
  assert.ok(existsSync(shippedClosed));
  assert.ok(existsSync(mergedLocal));

  // Real archive --merged moves closed/merged plans and leaves open plan untouched
  const realArchive = f.run('archive', ['--merged'], [], { omitPlan: true });
  assert.equal(realArchive.status, 0, realArchive.stderr);
  assert.ok(!existsSync(shippedClosed));
  assert.ok(!existsSync(mergedLocal));
  assert.ok(existsSync(join(f.root, 'docs/plans/archive/2026-11/FO-Plan-Shipped-Closed.plan.md')));
  assert.ok(existsSync(join(f.root, 'docs/plans/archive/2026-11/FO-Plan-Test.plan.md')));
  assert.ok(existsSync(inProgressOpen));

  // 4. doctor warns when on a dirty protected branch (main has uncommitted changes)
  const docDirty = f.run('doctor', [], [], { omitPlan: true });
  assert.equal(docDirty.status, 0, docDirty.stderr);
  assert.match(docDirty.stdout, /Warning:\s+Protected branch "main" has \d+ uncommitted file\(s\)/);

  // 5. sync.mjs --ensure-invariants backfills starterConfig.invariants without causing --check --bundle-only drift
  const targetRepo = mkdtempSync(join(tmpdir(), 'ticket-sync-inv-'));
  t.after(() => rmSync(targetRepo, { recursive: true, force: true }));
  const initSync = spawnSync(
    process.execPath,
    [join(scripts, 'sync.mjs'), targetRepo, '--init-prefix', 'TST'],
    { encoding: 'utf8' },
  );
  assert.equal(initSync.status, 0, initSync.stderr);

  // Strip invariants from targetRepo's ticket.config.json to simulate an older downstream config
  const targetCfgPath = join(targetRepo, 'scripts/ticket.config.json');
  const strippedCfg = JSON.parse(readFileSync(targetCfgPath, 'utf8'));
  delete strippedCfg.invariants;
  writeFileSync(targetCfgPath, JSON.stringify(strippedCfg, null, 2) + '\n');

  // --check --bundle-only must NOT report drift when invariants is missing
  const bundleCheck = spawnSync(
    process.execPath,
    [join(scripts, 'sync.mjs'), targetRepo, '--check', '--bundle-only'],
    { encoding: 'utf8' },
  );
  assert.equal(bundleCheck.status, 0, bundleCheck.stdout + bundleCheck.stderr);

  // --ensure-invariants backfills starterConfig.invariants
  const backfillSync = spawnSync(
    process.execPath,
    [join(scripts, 'sync.mjs'), targetRepo, '--ensure-invariants'],
    { encoding: 'utf8' },
  );
  assert.equal(backfillSync.status, 0, backfillSync.stderr);
  const backfilledCfg = JSON.parse(readFileSync(targetCfgPath, 'utf8'));
  assert.deepEqual(backfilledCfg.invariants, manifest.starterConfig.invariants);
});

test('G1: hunk/most-recent escaped-defect precision, deduplicated auto-lessons on block->pass and Bug close-out, and recall across blueprints/docs', (t) => {
  const f = fixture(t, '', [], {
    tracker: 'local',
    requireReview: false,
    verifyCommand: 'node -e "process.exit(0)"',
  });

  const dayIso = (daysAgo) =>
    new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);

  rmSync(join(f.root, 'docs/plans/FO-Plan-Test.plan.md'));
  mkdirSync(join(f.root, 'src'), { recursive: true });
  mkdirSync(join(f.root, 'docs/dev-workflow'), { recursive: true });
  mkdirSync(join(f.root, 'docs/architecture'), { recursive: true });

  // Create a 20-line shared file touched by >2 feature plans at distinct line ranges
  const baseLines = Array.from({ length: 20 }, (_, i) => `export const line${i + 1} = ${i + 1};`);
  writeFileSync(join(f.root, 'src/god.js'), baseLines.join('\n') + '\n');
  writeFileSync(join(f.root, 'README.md'), '# Doc v0\n');
  writeFileSync(join(f.root, 'Strings.resw'), '<root>v0</root>\n');

  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'chore: base', '--date', `${dayIso(12)}T10:00:00Z`);

  const writeClosedPlan = (relPath, title, startedDaysAgo, completedDaysAgo) => {
    const full = join(f.root, relPath);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(
      full,
      [
        '---',
        `title: ${title}`,
        `ticket: local://FO:${basename(relPath, '.plan.md')}`,
        'status: done',
        `startedAt: ${dayIso(startedDaysAgo)}`,
        `completedAt: ${dayIso(completedDaysAgo)}`,
        '---',
        `# ${title}`,
        '',
        '## Summary',
        `Summary for ${title}.`,
        '',
        '## Acceptance criteria',
        '- [x] AC1: Works verified: test',
        '',
        '## Steps',
        '- [x] Step 1',
        '',
      ].join('\n'),
    );
  };

  // Feat1 touches line 2 of src/god.js + noise files
  const lines1 = [...baseLines];
  lines1[1] = 'export const line2 = 200;';
  writeFileSync(join(f.root, 'src/god.js'), lines1.join('\n') + '\n');
  writeFileSync(join(f.root, 'README.md'), '# Doc v1\n');
  writeClosedPlan('docs/plans/FO-Plan-Feat1.plan.md', 'Plan - Feature: Feat 1', 11, 10);
  f.git('add', '.');
  f.git('commit', '-m', 'feat: Feat 1', '--date', `${dayIso(10)}T12:00:00Z`);

  // Feat2 touches line 10 of src/god.js
  const lines2 = [...lines1];
  lines2[9] = 'export const line10 = 1000;';
  writeFileSync(join(f.root, 'src/god.js'), lines2.join('\n') + '\n');
  writeClosedPlan('docs/plans/FO-Plan-Feat2.plan.md', 'Plan - Feature: Feat 2', 9, 8);
  f.git('add', '.');
  f.git('commit', '-m', 'feat: Feat 2', '--date', `${dayIso(8)}T12:00:00Z`);

  // Feat3 touches line 19 of src/god.js (unrelated hunk to line 10!)
  const lines3 = [...lines2];
  lines3[18] = 'export const line19 = 1900;';
  writeFileSync(join(f.root, 'src/god.js'), lines3.join('\n') + '\n');
  writeClosedPlan('docs/plans/FO-Plan-Feat3.plan.md', 'Plan - Feature: Feat 3', 7, 6);
  f.git('add', '.');
  f.git('commit', '-m', 'feat: Feat 3', '--date', `${dayIso(6)}T12:00:00Z`);

  // Bug1 fixes line 10 of src/god.js (should attribute to Feat2 by hunk overlap, NOT Feat3 or Feat1!)
  const linesBug = [...lines3];
  linesBug[9] = 'export const line10 = 1001;';
  writeFileSync(join(f.root, 'src/god.js'), linesBug.join('\n') + '\n');
  writeFileSync(join(f.root, 'README.md'), '# Doc v2\n');
  writeFileSync(join(f.root, 'Strings.resw'), '<root>v2</root>\n');
  const bugPlanRel = 'docs/plans/FO-Plan-Bug1.plan.md';
  writeFileSync(
    join(f.root, bugPlanRel),
    [
      '---',
      'title: Debug - Bug: Fix Line 10 Overflow',
      'ticket: local://FO:FO-Plan-Bug1',
      'status: in-progress',
      `startedAt: ${dayIso(3)}`,
      '---',
      '# Fix Line 10 Overflow',
      '',
      '## Summary',
      'Guard line 10 against integer overflow in shared module.',
      '',
      '## Acceptance criteria',
      '- [x] AC1: No overflow verified: test',
      '',
      '## Steps',
      '- [x] Fix line 10',
      '',
    ].join('\n'),
  );
  f.git('add', '.');
  f.git('commit', '-m', 'fix: Fix Line 10 Overflow', '--date', `${dayIso(3)}T12:00:00Z`);

  // 1. Verify stats attributes Bug1 ONLY to Feat2 (hunk match on line 10, noise files README.md/Strings.resw ignored)
  const statsRes = f.run('stats', ['--json'], [], { omitPlan: true });
  assert.equal(statsRes.status, 0, statsRes.stderr);
  const statsData = JSON.parse(statsRes.stdout);
  assert.equal(statsData.escapedDefects.length, 1);
  assert.equal(statsData.escapedDefects[0].sourcePlan, 'docs/plans/FO-Plan-Feat2.plan.md');
  assert.equal(statsData.escapedDefects[0].defectRef, bugPlanRel);
  assert.deepEqual(statsData.escapedDefects[0].overlappingFiles, ['src/god.js']);

  // 2. Auto-lesson on review block -> pass + deduplication
  const blockRes = f.run('review', [
    bugPlanRel,
    '--agent',
    'Codex',
    '--verdict',
    'block',
    '--summary',
    'Missing negative boundary check',
  ], [], { omitPlan: true });
  assert.equal(blockRes.status, 0, blockRes.stderr);

  const passRes = f.run('review', [
    bugPlanRel,
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'Added negative boundary check and unit test',
  ], [], { omitPlan: true });
  assert.equal(passRes.status, 0, passRes.stderr);

  const lessonsPath = join(f.root, 'docs/lessons.md');
  assert.ok(existsSync(lessonsPath), 'docs/lessons.md should be auto-created on block->pass');
  const afterReviewLessons = readFileSync(lessonsPath, 'utf8');
  assert.match(afterReviewLessons, /review-blocker · docs\/plans\/FO-Plan-Bug1\.plan\.md \| Resolved review blocker \(Missing negative boundary check\): Added negative boundary check and unit test/);

  // Re-stamping the same pass review does not duplicate the lesson
  const passDup = f.run('review', [
    bugPlanRel,
    '--agent',
    'Codex',
    '--verdict',
    'pass',
    '--summary',
    'Added negative boundary check and unit test',
  ], [], { omitPlan: true });
  assert.equal(passDup.status, 0, passDup.stderr);
  assert.equal(readFileSync(lessonsPath, 'utf8'), afterReviewLessons);

  // 3. Auto-lesson on Bug plan close-out (done / ship) + deduplication
  const doneRes = f.run('done', [bugPlanRel], [], { omitPlan: true });
  assert.equal(doneRes.status, 0, doneRes.stderr);
  const afterDoneLessons = readFileSync(lessonsPath, 'utf8');
  assert.match(afterDoneLessons, /bug-fix · docs\/plans\/FO-Plan-Bug1\.plan\.md \| Guard line 10 against integer overflow in shared module\./);

  // Re-running done does not duplicate the bug-fix lesson
  const doneDup = f.run('done', [bugPlanRel], [], { omitPlan: true });
  assert.equal(doneDup.status, 0, doneDup.stderr);
  assert.equal(readFileSync(lessonsPath, 'utf8'), afterDoneLessons);

  // 4. recall searches docs/dev-workflow/ ([Doc]) and docs/architecture/ ([Blueprint])
  writeFileSync(
    join(f.root, 'docs/dev-workflow/setup-guide.md'),
    '# Setup Guide\n\nUse UniqueWorkflowDocToken for multi-repo sync.\n',
  );
  writeFileSync(
    join(f.root, 'docs/architecture/FO-Blueprint-Core.md'),
    '# Core Blueprint\n\nUse UniqueArchBlueprintToken for system boundaries.\n',
  );

  const recallDoc = f.run('recall', ['UniqueWorkflowDocToken'], [], { omitPlan: true });
  assert.equal(recallDoc.status, 0, recallDoc.stderr);
  assert.match(recallDoc.stdout, /\[Doc\] docs\/dev-workflow\/setup-guide\.md/);

  const recallBp = f.run('recall', ['UniqueArchBlueprintToken'], [], { omitPlan: true });
  assert.equal(recallBp.status, 0, recallBp.stderr);
  assert.match(recallBp.stdout, /\[Blueprint\] docs\/architecture\/FO-Blueprint-Core\.md/);
});

test('L1: quick-review --compact, sync --ensure-ignore, and merge --archive', async (t) => {
  // 1. patchIgnoreFile idempotency and preservation of existing entries
  const { patchIgnoreFile } = await import('../sync.mjs');
  const first = patchIgnoreFile('custom.log\n');
  assert.match(first, /custom\.log/);
  assert.match(first, /# managed by AI-Dev-Workflow/);
  assert.match(first, /\.agents\/skills\//);
  assert.match(first, /scripts\/ticket\.mjs/);
  assert.equal(patchIgnoreFile(first), first);

  // 2. sync.mjs --check --bundle-only --ensure-ignore skips workflowRoot (exits 0 without flagging .ignore)
  const rootDir = dirname(scripts);
  const selfCheck = spawnSync(
    process.execPath,
    [join(rootDir, 'scripts/sync.mjs'), rootDir, '--check', '--bundle-only', '--ensure-ignore'],
    { cwd: rootDir, encoding: 'utf8' },
  );
  assert.equal(selfCheck.status, 0, selfCheck.stderr || selfCheck.stdout);
  assert.doesNotMatch(selfCheck.stdout, /\.ignore/);

  // 3. sync.mjs <tempRepo> --ensure-ignore writes .ignore and leaves .gitignore untouched
  const targetDir = mkdtempSync(join(tmpdir(), 'adw-sync-ignore-'));
  t.after(() => rmSync(targetDir, { recursive: true, force: true }));
  mkdirSync(join(targetDir, 'scripts'), { recursive: true });
  writeFileSync(
    join(targetDir, 'scripts/ticket.config.json'),
    JSON.stringify({ tracker: 'local', projectPrefix: 'IG', defaultBranch: 'main' }, null, 2),
  );
  writeFileSync(join(targetDir, '.gitignore'), 'node_modules/\n');
  const syncRes = spawnSync(
    process.execPath,
    [join(rootDir, 'scripts/sync.mjs'), targetDir, '--ensure-ignore'],
    { cwd: rootDir, encoding: 'utf8' },
  );
  assert.equal(syncRes.status, 0, syncRes.stderr || syncRes.stdout);
  const targetIgnore = readFileSync(join(targetDir, '.ignore'), 'utf8');
  assert.match(targetIgnore, /# managed by AI-Dev-Workflow/);
  assert.match(targetIgnore, /\.agents\/skills\//);
  assert.equal(readFileSync(join(targetDir, '.gitignore'), 'utf8'), 'node_modules/\n');

  // 4. merge --archive (--dry-run and actual move)
  const f = fixture(t, `ticket: local://FO:FO-Plan-Test\npr: ${repository.url}/pull/1\n`, [], {
    tracker: 'local',
    requireReview: false,
  });
  const mergeDry = f.run('merge', ['--archive', '--dry-run'], undefined, {
    github: doneGitHubFixture(readFileSync(f.plan, 'utf8'), { merged: true, state: 'closed' }),
  });
  assert.equal(mergeDry.status, 0, mergeDry.stderr);
  assert.match(mergeDry.stdout, /Dry run: archive .*docs\/plans\/archive\/\d{4}-\d{2}\//);
  assert.ok(existsSync(f.plan));

  const mergeReal = f.run('merge', ['--archive'], undefined, {
    github: doneGitHubFixture(readFileSync(f.plan, 'utf8'), { merged: true, state: 'closed' }),
  });
  assert.equal(mergeReal.status, 0, mergeReal.stderr);
  assert.match(mergeReal.stdout, /Archived: .* -> docs\/plans\/archive\/\d{4}-\d{2}\//);
  assert.ok(!existsSync(f.plan));
});
