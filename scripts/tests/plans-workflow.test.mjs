import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { scripts, url, fixture, empty, created } from './helpers.mjs';


test('auto-resolves active plan when plan argument is omitted', (t) => {
  const f = fixture(
    t,
    `ticket: ${url}\nstatus: in-progress\nbranch: feat/auto\n`,
  );
  f.git('init', '-b', 'feat/auto');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '--allow-empty',
    '-m',
    'base',
  );

  const chk = f.run('check', [], [], { omitPlan: true });
  assert.equal(chk.status, 0, chk.stderr);
  assert.match(chk.stdout, /FO-Plan-Test\.plan\.md: closed out/);
});

test('new command scaffolds a valid plan doc with slugified title and frontmatter', (t) => {
  const f = fixture(t);
  const r = f.run(
    'new',
    ['"Smart Shortcut Suggestions"', '--type', 'Feature', '--priority', 'high'],
    [],
    { omitPlan: true },
  );
  assert.equal(r.status, 0, r.stderr);
  assert.match(
    r.stdout,
    /Created plan: docs\/plans\/FO-Plan-Smart-Shortcut-Suggestions-/,
  );

  const plans = readdirSync(join(f.root, 'docs/plans')).filter((p) =>
    p.startsWith('FO-Plan-Smart-Shortcut-Suggestions-'),
  );
  assert.equal(plans.length, 1);
  const content = readFileSync(join(f.root, 'docs/plans', plans[0]), 'utf8');
  assert.match(content, /title: Plan - Feature: Smart Shortcut Suggestions/);
  assert.match(content, /priority: high/);
  assert.match(content, /# Smart Shortcut Suggestions/);
  assert.match(content, /## Acceptance criteria/);
});

test('prime command outputs compact session context with open criteria and steps', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: local://FO:FO-Plan-Test\nbranch: feat/test\n',
  );
  f.git('init', '-b', 'feat/test');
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
  const r = f.run('prime', [], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /# Session Context:/);
  assert.match(r.stdout, /Plan: docs\/plans\/FO-Plan-Test\.plan\.md/);
  assert.match(r.stdout, /Status: in-progress/);
  assert.match(r.stdout, /Branch: feat\/test/);
  assert.match(r.stdout, /## Open Acceptance Criteria/);
  assert.match(r.stdout, /## Next Steps/);
});

test('tick and defer commands update plan checkboxes without manual markdown edits', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: https://www.notion.so/test\nbranch: feat/test\n',
  );

  const planPath = f.plan;
  writeFileSync(
    planPath,
    `---
title: Plan - Feature: Tick Test
ticket: https://www.notion.so/test
status: in-progress
branch: feat/test
---
# Tick Test

## Summary
Testing tick and defer.

## Acceptance criteria
- [ ] Criterion 1
- [ ] Criterion 2

## Steps
- [ ] Step 1
- [ ] Step 2
`,
  );

  const rFail = f.run('tick', ['1'], [], { omitPlan: true });
  assert.equal(rFail.status, 1);
  assert.match(rFail.stderr, /requires verified evidence/i);

  const rTick1 = f.run('tick', ['1', '--verified', 'tested manually'], [], {
    omitPlan: true,
  });
  assert.equal(rTick1.status, 0, rTick1.stderr);
  assert.match(rTick1.stdout, /Ticked \[1\]/);

  const rDefer = f.run('defer', ['Step 2', '--reason', 'out of scope'], [], {
    omitPlan: true,
  });
  assert.equal(rDefer.status, 0, rDefer.stderr);
  assert.match(rDefer.stdout, /Deferred/);

  const updated = readFileSync(planPath, 'utf8');
  assert.match(updated, /- \[x\] Criterion 1 verified: tested manually/);
  assert.match(updated, /- \[ \] Step 2 deferred: out of scope/);
});

test('prime command numbers open checkboxes sequentially', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: https://www.notion.so/test\nbranch: feat/prime-test\n',
  );
  writeFileSync(
    f.plan,
    `---
title: Plan - Process: Test
status: in-progress
ticket: https://www.notion.so/test
branch: feat/prime-test
---
# Test

## Summary
Test fixture

## Acceptance criteria
- [ ] Works

## Steps
- [ ] Implement
`,
  );
  const r = f.run('prime', [], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\[1\] - \[ \] Works/);
  assert.match(r.stdout, /Tip: Run `node scripts\/ticket\.mjs tick <#>`/);
});

test('new command with --summary, --criteria, --steps, and --create scaffolds and tickets in one shot', (t) => {
  const f = fixture(t, 'status: draft\n', [], { tracker: 'local' });
  const r = f.run(
    'new',
    [
      '"Fast Feature"',
      '--summary',
      '"Fast summary text"',
      '--criteria',
      '"C1, with comma|C2"',
      '--steps',
      '"S1, with comma|S2"',
      '--create',
      '--agent',
      'Gemini',
    ],
    [],
    { omitPlan: true },
  );
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Created plan: docs\/plans\/FO-Plan-Fast-Feature/);
  assert.match(r.stdout, /Ticket created/);

  const month = new Date().toISOString().slice(0, 7);
  const planPath = join(
    f.root,
    `docs/plans/FO-Plan-Fast-Feature-${month}.plan.md`,
  );
  assert.equal(existsSync(planPath), true);
  const content = readFileSync(planPath, 'utf8');
  assert.match(content, /Fast summary text/);
  assert.match(content, /- \[ \] C1, with comma\r?\n- \[ \] C2/);
  assert.match(content, /- \[ \] S1, with comma\r?\n- \[ \] S2/);
});

test('recall command searches across ADRs and plans', (t) => {
  const f = fixture(
    t,
    'status: in-progress\nticket: https://www.notion.so/test\n',
  );
  f.run('adr', ['"Use SQLite for Cache"'], [], { omitPlan: true });

  const r = f.run('recall', ['SQLite'], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /=== Recall: "SQLite"/);
  assert.match(r.stdout, /ADR-001-use-sqlite-for-cache\.md/);
});

test('archive command safely moves completed plans into archive folder', (t) => {
  const f = fixture(
    t,
    'status: done\nticket: https://www.notion.so/test\ncompletedAt: 2026-11-01\n',
  );
  const r = f.run('archive', [], [], { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(
    r.stdout,
    /Archived: docs\/plans\/FO-Plan-Test\.plan\.md -> docs\/plans\/archive\/2026-11\/FO-Plan-Test\.plan\.md/,
  );

  const archivePath = join(
    f.root,
    'docs/plans/archive/2026-11/FO-Plan-Test.plan.md',
  );
  assert.equal(existsSync(archivePath), true);
});

test('split command partitions plan into Part 1 and Part 2 with deferred items and traceability', (t) => {
  const f = fixture(t);
  const planPath = f.plan;
  const multiPlanContent = `---
title: Plan - Feature: Mega Refactor
ticket: local://FO:Mega-Refactor
status: in-progress
priority: high
state: flow
due: 2026-12-01
---
# Mega Refactor

## Summary

Mega refactor across multiple areas.

## Acceptance criteria

- [x] Phase 1 core model verified: manual
- [ ] Phase 2 API endpoints
- [ ] Phase 3 Frontend view

## Steps

- [x] Implement core model
- [ ] Implement API endpoints
- [ ] Implement frontend view

## Notes

Initial scope.
`;
  writeFileSync(planPath, multiPlanContent);

  // Split after item 1
  const rSplit = f.run('split', [planPath, '--after', '1'], [], {
    omitPlan: true,
  });
  assert.equal(rSplit.status, 0, rSplit.stderr);
  assert.match(rSplit.stdout, /Plan split successfully/);

  // Verify Part 1 contents
  const part1Updated = readFileSync(planPath, 'utf8');
  assert.match(part1Updated, /title: Plan - Feature: Mega Refactor \(Part 1\)/);
  assert.match(
    part1Updated,
    /- \[ \] Phase 2 API endpoints deferred: moved to Part 2/,
  );
  assert.match(
    part1Updated,
    /- \[ \] Phase 3 Frontend view deferred: moved to Part 2/,
  );
  assert.match(
    part1Updated,
    /Split into Part 2: \[Part 2\]\(docs\/plans\/FO-Plan-Test-Part-2\.plan\.md\)/,
  );

  // Verify Part 2 was created
  const part2Path = join(f.root, 'docs/plans/FO-Plan-Test-Part-2.plan.md');
  assert.equal(existsSync(part2Path), true, 'Part 2 plan should exist');

  const part2Content = readFileSync(part2Path, 'utf8');
  assert.match(part2Content, /title: Plan - Feature: Mega Refactor \(Part 2\)/);
  assert.match(part2Content, /status: draft/);
  assert.match(part2Content, /priority: high/);
  assert.match(part2Content, /- \[ \] Phase 2 API endpoints/);
  assert.match(part2Content, /- \[ \] Phase 3 Frontend view/);
  assert.match(part2Content, /- \[ \] Implement API endpoints/);
  assert.match(part2Content, /- \[ \] Implement frontend view/);
  assert.match(
    part2Content,
    /Part 1 plan: \[Part 1\]\(docs\/plans\/FO-Plan-Test\.plan\.md\)/,
  );
});

test('enhanced recall searches across multiple words with line citations', (t) => {
  const f = fixture(t);
  mkdirSync(join(f.root, 'docs/decisions'), { recursive: true });
  writeFileSync(
    join(f.root, 'docs/decisions/001-architecture.md'),
    '# Architecture Core\n\nWe decided to use native child processes.\nLine three with extra details.\n',
  );

  const rRecall = f.run('recall', ['Architecture Core'], [], {
    omitPlan: true,
  });
  assert.equal(rRecall.status, 0, rRecall.stderr);
  assert.match(rRecall.stdout, /=== Recall: "Architecture Core"/);
  assert.match(
    rRecall.stdout,
    /\[ADR\] docs\/decisions\/001-architecture\.md — Architecture Core/,
  );
  assert.match(rRecall.stdout, /L1: # Architecture Core/);
});

test('new --type Bug adds reproduction, root cause, and regression sections with or without a template', (t) => {
  const f = fixture(t, '', [], { tracker: 'local' });
  for (const [topic, hasTemplate] of [['Bug-Fallback', false], ['Bug-Template', true]]) {
    if (hasTemplate) {
      copyFileSync(join(scripts, '../docs/plans/_template.plan.md'), join(f.root, 'docs/plans/_template.plan.md'));
    }
    const result = f.run('new', [topic, '--type', 'Bug'], [], { omitPlan: true });
    assert.equal(result.status, 0, result.stderr);
    const path = result.stdout.trim().replace(/^Created plan: /, '');
    const plan = readFileSync(join(f.root, path), 'utf8');
    assert.match(plan, /^## Reproduction \(Red Command\)$/m);
    assert.match(plan, /^## Root Cause$/m);
    assert.match(plan, /^## Regression Test$/m);
  }
});

test('architecture blueprints: scaffold, list, new --blueprint, prime/step/pack surfacing, lint validation, and recall indexing', (t) => {
  const f = fixture(
    t,
    'ticket: local://FO:FO-Plan-Test\nagent: Gemini\n',
    [],
    {
      tracker: 'local',
      agentic: { models: { planner: 'gemini-4-neon-medium', builder: 'gemini-4-hydrogen-medium', reviewer: 'gemini-4-neon-low', fixer: 'gemini-4-hydrogen-medium' } },
      verify: { test: 'node -e "process.exit(0)"' },
    },
  );
  f.git('init', '-b', 'feat/blueprint-test');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  // 1. Empty blueprint list prints helpful message
  const emptyList = f.run('blueprint', [], [], { omitPlan: true });
  assert.equal(emptyList.status, 0, emptyList.stderr);
  assert.match(emptyList.stdout, /No architecture blueprints found/);

  // 2. Scaffold blueprint with --version and plannerModel
  const createBp = f.run('blueprint', ['Auth Architecture', '--version', '1.2.0'], [], { omitPlan: true });
  assert.equal(createBp.status, 0, createBp.stderr);
  const bpRel = 'docs/architecture/FO-Blueprint-Auth-Architecture.md';
  const bpFull = join(f.root, bpRel);
  assert.ok(existsSync(bpFull), 'blueprint file should exist');
  const bpText = readFileSync(bpFull, 'utf8');
  assert.match(bpText, /^title: Blueprint: Auth Architecture$/m);
  assert.match(bpText, /^status: active$/m);
  assert.match(bpText, /^version: 1\.2\.0$/m);
  assert.match(bpText, /^plannerModel: gemini-4-neon-medium$/m);
  assert.match(bpText, /^created: \d{4}-\d{2}-\d{2}$/m);
  for (const heading of [
    '## Goal & Non-Goals',
    '## Architecture & Boundaries',
    '## Contracts & Invariants',
    '## PR Slice Breakdown',
    '## Living Updates & ADRs',
  ]) {
    assert.ok(bpText.includes(heading), `missing section ${heading}`);
  }

  // 3. Duplicate guard and --force overwrite
  const dupBp = f.run('blueprint', ['Auth Architecture'], [], { omitPlan: true });
  assert.notEqual(dupBp.status, 0);
  assert.match(dupBp.stderr, /already exists/);

  const forceBp = f.run('blueprint', ['Auth Architecture', '--version', '1.3.0', '--force'], [], { omitPlan: true });
  assert.equal(forceBp.status, 0, forceBp.stderr);
  assert.match(readFileSync(bpFull, 'utf8'), /^version: 1\.3\.0$/m);

  // 4. List blueprints (no args and explicit 'list', ignoring _ files)
  writeFileSync(join(f.root, 'docs/architecture/_template.md'), '# Ignore\n');
  for (const args of [[], ['list']]) {
    const listRes = f.run('blueprint', args, [], { omitPlan: true });
    assert.equal(listRes.status, 0, listRes.stderr);
    assert.match(listRes.stdout, /FO-Blueprint-Auth-Architecture\.md/);
    assert.match(listRes.stdout, /status: active/);
    assert.match(listRes.stdout, /version: 1\.3\.0/);
    assert.match(listRes.stdout, /Blueprint: Auth Architecture/);
    assert.doesNotMatch(listRes.stdout, /_template\.md/);
  }

  // 5. new --blueprint (valid, custom --context, missing error, standalone unchanged)
  const badNew = f.run('new', ['Bad Slice', '--blueprint', 'docs/architecture/missing.md'], [], { omitPlan: true });
  assert.notEqual(badNew.status, 0);
  assert.match(badNew.stderr, /blueprint not found/);

  const childRes = f.run('new', ['Auth Slice', '--blueprint', bpRel], [], { omitPlan: true });
  assert.equal(childRes.status, 0, childRes.stderr);
  const childPlanFile = readdirSync(join(f.root, 'docs/plans')).find((n) => n.includes('Auth-Slice'));
  assert.ok(childPlanFile, 'child plan should be created');
  const childRel = `docs/plans/${childPlanFile}`;
  const childText = readFileSync(join(f.root, childRel), 'utf8');
  assert.match(childText, new RegExp(`^blueprint: ${bpRel}$`, 'm'));
  assert.match(childText, new RegExp(`See architecture blueprint: \`${bpRel}\``));

  const standaloneRes = f.run('new', ['Standalone Slice'], [], { omitPlan: true });
  assert.equal(standaloneRes.status, 0, standaloneRes.stderr);
  const standaloneFile = readdirSync(join(f.root, 'docs/plans')).find((n) => n.includes('Standalone-Slice'));
  const standaloneText = readFileSync(join(f.root, 'docs/plans', standaloneFile), 'utf8');
  assert.doesNotMatch(standaloneText, /^blueprint:/m);

  // Remove extra plans so onePlan() resolves cleanly to a blueprint-linked plan
  rmSync(join(f.root, 'docs/plans/FO-Plan-Test.plan.md'));
  rmSync(join(f.root, 'docs/plans', standaloneFile));
  // Fill required sections in child plan so lint passes
  const filledChild = childText
    .replace(/<2-3 sentences:[^>]*>/, 'Implement auth slice 1.')
    .replace(/<Unresolved assumptions[^>]*>/, 'None')
    .replace(/<Pre-mortem:[^>]*>/, 'None noted.')
    .replace(/<What this plan deliberately[^>]*>/, 'None noted.')
    .replace(/- \[ \] AC1: <Observable outcome>/, '- [ ] AC1: WHEN auth runs THE SYSTEM SHALL succeed')
    .replace(/- \[ \] <Step> \(AC1\)/, '- [ ] Add auth handler (AC1)');
  writeFileSync(join(f.root, childRel), filledChild);

  // 6. prime, step (all roles + --json), and pack surface Blueprint:
  const primeRes = f.run('prime', [], [], { omitPlan: true });
  assert.equal(primeRes.status, 0, primeRes.stderr);
  assert.match(primeRes.stdout, new RegExp(`^Blueprint: ${bpRel}$`, 'm'));

  for (const role of ['planner', 'builder', 'fixer', 'reviewer']) {
    const stepRes = f.run('step', ['--role', role], [], { omitPlan: true });
    assert.equal(stepRes.status, 0, stepRes.stderr);
    assert.match(stepRes.stdout, new RegExp(`^Blueprint: ${bpRel}$`, 'm'));
    if (['builder', 'fixer', 'reviewer'].includes(role)) {
      assert.match(stepRes.stdout, /contracts and invariants/i);
    }
  }
  const stepJsonRes = f.run('step', ['--role', 'builder', '--json'], [], { omitPlan: true });
  assert.equal(stepJsonRes.status, 0, stepJsonRes.stderr);
  assert.equal(JSON.parse(stepJsonRes.stdout).blueprint, bpRel);

  const packRes = f.run('pack', [], [], { omitPlan: true });
  assert.equal(packRes.status, 0, packRes.stderr);
  assert.match(packRes.stdout, new RegExp(`^Blueprint: ${bpRel}$`, 'm'));

  // 7. lint passes with valid blueprint and fails on missing blueprint
  const lintOk = f.run('lint', [childRel], [], { omitPlan: true });
  assert.equal(lintOk.status, 0, lintOk.stderr);

  writeFileSync(join(f.root, childRel), filledChild.replace(bpRel, 'docs/architecture/missing.md'));
  const lintMissing = f.run('lint', [childRel], [], { omitPlan: true });
  assert.notEqual(lintMissing.status, 0);
  assert.match(lintMissing.stdout + lintMissing.stderr, /missing\.md/);

  // 8. recall indexes docs/architecture/*.md as [Blueprint]
  writeFileSync(bpFull, bpText + '\nUniqueBlueprintTokenForRecall\n');
  const recallRes = f.run('recall', ['UniqueBlueprintTokenForRecall'], [], { omitPlan: true });
  assert.equal(recallRes.status, 0, recallRes.stderr);
  assert.match(recallRes.stdout, /\[Blueprint\] docs\/architecture\/FO-Blueprint-Auth-Architecture\.md/);
});

test('J1: Spike plan type scaffolding, timebox/appetite defaults, Hypothesis lint, and stats classification', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  rmSync(f.plan);

  // 1. new --type Spike --timebox 4h defaults appetite to S and adds Hypothesis + Findings sections
  const spikeNew = f.run(
    'new',
    ['Eval Cache', '--type', 'Spike', '--timebox', '4h'],
    [],
    { omitPlan: true },
  );
  assert.equal(spikeNew.status, 0, spikeNew.stderr);
  const createdFile = readdirSync(join(f.root, 'docs/plans')).find((n) =>
    n.includes('Eval-Cache'),
  );
  assert.ok(createdFile, 'expected Spike plan file');
  const relPath = `docs/plans/${createdFile}`;
  const fullPath = join(f.root, relPath);
  const spikeText = readFileSync(fullPath, 'utf8');
  assert.match(spikeText, /^title: Plan - Spike: Eval Cache$/m);
  assert.match(spikeText, /^appetite: S$/m);
  assert.match(spikeText, /^timebox: 4h$/m);
  assert.match(spikeText, /^## Hypothesis$/m);
  assert.match(spikeText, /^## Findings & Recommendation$/m);
  assert.match(spikeText, /within 4h budget/);
  assert.match(spikeText, /Documented answer and go\/no-go recommendation/);

  // 2. lint rejects placeholder Hypothesis and warns when appetite is L
  const lintFail = f.run('lint', [relPath], [], { omitPlan: true });
  assert.notEqual(lintFail.status, 0);
  assert.match(lintFail.stderr + lintFail.stdout, /Hypothesis.*placeholder/);

  const populated = spikeText
    .replace('appetite: S', 'appetite: L')
    .replace(/<2-3 sentences:[^>]*>/, 'Evaluate cache latency vs memory.')
    .replace(/<Compacted research:[^>]*>/, 'Benchmarked local LRU.')
    .replace(/<Unresolved assumptions[^>]*>/, 'None')
    .replace(/<Hypothesis:[^>]*>/, 'LRU cache reduces repeat reads below 5ms.')
    .replace(/<Pre-mortem:[^>]*>/, 'Prototype discarded if p95 exceeds 10ms.')
    .replace(/<What this plan deliberately[^>]*>/, 'Production rollout.');
  writeFileSync(fullPath, populated);

  const lintWarn = f.run('lint', [relPath, '--json'], [], { omitPlan: true });
  assert.equal(lintWarn.status, 0, lintWarn.stderr);
  const warnParsed = JSON.parse(lintWarn.stdout);
  assert.ok(
    warnParsed.warnings.some((w) => /Spike plans should be time-boxed with appetite S or M/.test(w)),
    `Expected Spike appetite warning, got: ${JSON.stringify(warnParsed.warnings)}`,
  );

  // Fixing appetite -> lint --strict passes cleanly
  writeFileSync(fullPath, populated.replace('appetite: L', 'appetite: S'));
  const lintClean = f.run('lint', [relPath, '--strict'], [], { omitPlan: true });
  assert.equal(lintClean.status, 0, lintClean.stderr);

  // 3. stats classifies Spike under byType.Spike
  const statsRes = f.run('stats', ['--json'], [], { omitPlan: true });
  assert.equal(statsRes.status, 0, statsRes.stderr);
  const stats = JSON.parse(statsRes.stdout);
  assert.equal(stats.byType.Spike, 1);
  assert.equal(stats.escapedDefects.length, 0);
});

test('getKnownRepoDirs / doctor reads knownRepos from gitignored ticket.config.local.json', (t) => {
  const f = fixture(t);
  const siblingDir = join(dirname(f.root), 'local-sibling-repo');
  mkdirSync(siblingDir, { recursive: true });
  writeFileSync(
    join(f.root, 'scripts', 'ticket.config.local.json'),
    JSON.stringify({ knownRepos: ['local-sibling-repo'] }, null, 2),
  );
  const r = f.run('doctor', ['--fleet'], undefined, { omitPlan: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /local-sibling-repo/);
});
