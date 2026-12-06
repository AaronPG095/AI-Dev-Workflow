import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { scripts, url, defaultNotionConfig, fixture, empty, created, repository, planFilename, changedPlan, mergedPull, taskPage, completionState, doneGitHubFixture } from './helpers.mjs';


test('create stamps development fields, optional fields and canonical provenance', (t) => {
  const f = fixture(t, 'priority: high\nstate: flow\ndue: 2026-11-15\n', [
    empty,
    created,
  ]);
  const r = f.run('create', ['--agent', 'Codex']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.calls[0].body.filter.rich_text.equals, 'FO:FO-Plan-Test');
  const p = r.calls[1].body.properties;
  assert.equal(p.Status.status.name, 'To Do');
  assert.equal(p['Task Lane'].select.name, 'Development');
  assert.equal(
    p['Dev Ticket Key'].rich_text[0].text.content,
    'FO:FO-Plan-Test',
  );
  assert.equal(p['Capture Source'].select.name, 'Codex');
  assert.equal(p['Capture State'].select.name, 'Pending');
  assert.equal(p.Priority.select.name, '⭐ High');
  assert.equal(p.State.select.name, '🌊Flow');
  assert.equal(p['Due Date'].date.start, '2026-11-15');
  assert.equal(p['Life Area'].relation.length, 1);
  assert.equal(p.Project.relation.length, 1);
  for (const key of ['Date', 'Focus Slot', 'Started At'])
    assert.equal(p[key], undefined);
  assert.match(r.plan, /devTicketKey: FO:FO-Plan-Test/);
  assert.match(r.plan, /ticket: https:\/\/www.notion.so/);
  const again = f.run('create', ['--agent', 'Codex'], []);
  assert.notEqual(again.status, 0);
  assert.equal(
    again.calls.length,
    2,
    'recorded URL prevents additional API calls',
  );
});

test('default create has no due date and does not read generic status setting', (t) => {
  const r = fixture(t, '', [empty, created]).run('create', [
    '--agent',
    'Codex',
  ]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.calls.length, 2);
  assert.ok(r.calls.every((c) => c.method === 'POST'));
  assert.equal(r.calls[1].body.properties['Due Date'], undefined);
});

test('create preserves the canonical plan path in a long Task description', (t) => {
  const f = fixture(t, '', [empty, created]);
  writeFileSync(f.plan, readFileSync(f.plan, 'utf8').replace('Test fixture', 'A'.repeat(2500)));
  const result = f.run('create', ['--agent', 'Codex']);
  assert.equal(result.status, 0, result.stderr);
  const description = result.calls[1].body.properties.Description.rich_text[0].text.content;
  assert.ok(description.length < 1990);
  assert.equal(description.split('\n').at(-1), `Plan: ${planFilename}`);
});

test('lost local URL recovers by persisted key without modifying existing Task', (t) => {
  const r = fixture(t, 'devTicketKey: FO:original-plan\n', [
    { body: { results: [{ url }], has_more: false } },
  ]).run('create', ['--agent', 'Codex']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0].body.filter.rich_text.equals, 'FO:original-plan');
  assert.match(r.plan, /ticket: https:\/\/www.notion.so/);
  assert.match(r.plan, /status: draft/);
  assert.doesNotMatch(r.plan, /agent:/);
});

test('ambiguous existing key stops creation', (t) => {
  const r = fixture(t, '', [
    { body: { results: [{ url }, { url }], has_more: false } },
  ]).run('create', ['--agent', 'Codex']);
  assert.notEqual(r.status, 0);
  assert.equal(r.calls.length, 1);
  assert.doesNotMatch(r.plan, /ticket:/);
});

for (const [name, front, options] of [
  ['priority', 'priority: urgent\n', []],
  ['inherited option name', 'priority: constructor\n', []],
  ['state', 'state: hard\n', []],
  ['date format', 'due: 15.11.2026\n', []],
  ['impossible date', 'due: 2026-02-30\n', []],
  ['status override', '', ['--status', 'Doing']],
])
  test(`invalid ${name} is rejected before API calls`, (t) => {
    const r = fixture(t, front).run('create', ['--agent', 'Codex', ...options]);
    assert.notEqual(r.status, 0);
    assert.equal(r.calls.length, 0);
  });

test('invalid title fails both create and check before API calls', (t) => {
  const f = fixture(t);
  writeFileSync(
    f.plan,
    readFileSync(f.plan, 'utf8').replace('Plan - Process: Test', 'Fix this'),
  );
  for (const command of ['create', 'check']) {
    const r = f.run(command, ['--agent', 'Codex']);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /title must read/);
    assert.equal(r.calls.length, 0);
  }
});

test('known Life Area refusal retries once while keeping development fields', (t) => {
  const r = fixture(t, '', [
    empty,
    {
      status: 404,
      body: { code: 'object_not_found', message: 'Life Area unavailable' },
    },
    created,
  ]).run('create', ['--agent', 'Codex']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /share the Life Areas database/);
  assert.equal(r.calls.length, 3);
  assert.equal(r.calls[2].body.properties['Life Area'], undefined);
  assert.equal(
    r.calls[2].body.properties['Task Lane'].select.name,
    'Development',
  );
});

for (const error of [
  { throw: 'network response lost' },
  { status: 500, body: { message: 'internal error' } },
  {
    status: 400,
    body: { code: 'validation_error', message: 'Task Lane missing' },
  },
]) {
  test(`uncertain or unrelated creation failure never retries: ${JSON.stringify(error)}`, (t) => {
    const r = fixture(t, '', [empty, error]).run('create', [
      '--agent',
      'Codex',
    ]);
    assert.notEqual(r.status, 0);
    assert.equal(r.calls.length, 2);
    assert.doesNotMatch(r.plan, /ticket:/);
  });
}

for (const started of [null, '2026-10-31'])
  test(`start preserves existing date (${started})`, (t) => {
    const f = fixture(t, `ticket: ${url}\n`, [
      taskPage({ 'Started At': { date: started ? { start: started } : null } }),
      { body: {} },
    ]);
    f.git('init', '-b', 'test-ticket');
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
    const r = f.run('start');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.calls[1].body.properties.Status.status.name, 'Doing');
    if (started)
      assert.equal(r.calls[1].body.properties['Started At'], undefined);
    else
      assert.match(
        r.calls[1].body.properties['Started At'].date.start,
        /^\d{4}-\d{2}-\d{2}$/,
      );
  });

test('ship refuses to write to a Task with mismatched identity', (t) => {
  const f = fixture(t, `ticket: ${url}\n`);
  const valid = taskPage().body;
  for (const [index, body] of [
    { ...valid, parent: { ...valid.parent, data_source_id: defaultNotionConfig.projectPageId } },
    ...Object.entries({
      'Dev Ticket Key': { rich_text: [{ plain_text: 'FO:Other-Plan' }] },
      'Task Lane': { select: { name: 'Engineering' } },
      Project: { relation: [] },
      Description: { rich_text: [{ plain_text: `ADW plan: ${planFilename}\n\nPlan: docs/plans/FO-Plan-Other.plan.md` }] },
    }).map(([key, value]) => ({ ...valid, properties: { ...valid.properties, [key]: value } })),
  ].entries()) {
    const r = f.run('ship', ['--pr', `${repository.url}/pull/1`], [{ body }]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Notion Task does not match this plan/);
    assert.equal(r.calls.length, index + 1);
    assert.ok(r.calls.every((call) => call.method === 'GET'));
  }
});

test('done writes Done and Completed At together', (t) => {
  const f = fixture(t, `ticket: ${url}\npr: ${repository.url}/pull/1\n`, [completionState(), { body: {} }]);
  const r = f.run('done', [], undefined, { github: doneGitHubFixture(readFileSync(f.plan, 'utf8')) });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.calls[0].method, 'GET');
  assert.equal(r.calls[1].body.properties.Status.status.name, 'Done');
  assert.match(
    r.calls[1].body.properties['Completed At'].date.start,
    /^\d{4}-\d{2}-\d{2}$/,
  );
});

test('done preserves existing completion and skips a redundant update', (t) => {
  const pending = fixture(t, `ticket: ${url}\npr: ${repository.url}/pull/1\n`, [
    completionState(),
  ]);
  const unmerged = pending.run('done', [], undefined, {
    github: doneGitHubFixture('', { merged: false, state: 'open' }),
  });
  assert.match(unmerged.stderr, /GitHub has not confirmed/);
  assert.equal(unmerged.calls.length, 0);

  const openFixture = fixture(t, `ticket: ${url}\npr: ${repository.url}/pull/1\n`, [
    completionState('Doing', '2025-10-20'),
    { body: {} },
  ]);
  const open = openFixture.run('done', [], undefined, {
    github: doneGitHubFixture(readFileSync(openFixture.plan, 'utf8')),
  });
  assert.equal(open.status, 0, open.stderr);
  assert.deepEqual(open.calls[1].body.properties, { Status: { status: { name: 'Done' } } });
  const closedFixture = fixture(t, `ticket: ${url}\npr: ${repository.url}/pull/1\n`, [
    completionState('Done', '2025-10-20'),
  ]);
  const closed = closedFixture.run('done', [], undefined, {
    github: doneGitHubFixture(readFileSync(closedFixture.plan, 'utf8')),
  });
  assert.equal(closed.status, 0, closed.stderr);
  assert.deepEqual(closed.calls.map((call) => call.method), ['GET']);
});

test('ci-done reads the full PR file list and the committed plan after a linear merge', (t) => {
  const pr = 'https://github.com/example/repo/pull/1';
  const f = fixture(t, `ticket: ${url}\npr: ${pr}\n`, [completionState(), { body: {} }]);
  f.git('init', '-b', 'test-ticket');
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
  f.git('add', 'docs/plans');
  f.git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    'commit',
    '-m',
    'plan',
  );
  f.git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '--allow-empty', '-m', 'last rebased commit does not touch plan');
  writeFileSync(f.plan, 'This dirty checkout is not the merged plan.');
  const files = [
    [changedPlan],
    [{ filename: 'README.md', status: 'modified' }],
  ];
  const sha = f.git('rev-parse', 'HEAD');
  const args = ['--pr-number', '1'];
  const github = [repository, mergedPull(1, sha, { changed_files: 2 }), files];
  const r = f.run('ci-done', args, undefined, {
    omitPlan: true,
    github: github.slice(1),
    envOverrides: {
      GITHUB_ACTIONS: 'true',
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_REPOSITORY: 'example/repo',
    },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.calls[1].body.properties.Status.status.name, 'Done');
  assert.equal(r.calls[1].body.properties['Completed At'].date.start, '2025-10-21');
  const truncated = f.run('ci-done', args, undefined, {
    omitPlan: true, github: [repository, mergedPull(1, sha, { changed_files: 3 }), files],
  });
  assert.notEqual(truncated.status, 0);
  assert.match(truncated.stderr, /incomplete GitHub pull request file list/);
  assert.equal(truncated.calls.length, r.calls.length);
  for (const [pull, error] of [
    [mergedPull(1, sha, { merged: false }), /GitHub has not confirmed/],
    [mergedPull(1, sha, { base: { ref: 'feature', repo: { full_name: 'example/repo' } } }),
      /does not target a protected branch/],
  ]) {
    const rejected = f.run('ci-done', args, undefined, { omitPlan: true, github: [repository, pull] });
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stderr, error);
    assert.equal(rejected.calls.length, r.calls.length);
  }
  const missingSecret = f.run('ci-done', args, undefined, {
    omitPlan: true, github,
    envOverrides: { NOTION_TOKEN: '' },
  });
  assert.notEqual(missingSecret.status, 0);
  assert.match(missingSecret.stderr, /NOTION_TOKEN is not set/);
});

test('explicit Notion mode fails before making a local ticket without a data source', (t) => {
  const f = fixture(t, '', [], { tracker: 'notion', dataSourceId: '' });
  const r = f.run('create', ['--agent', 'Codex']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Notion tracker requires dataSourceId/);
  assert.equal(r.calls.length, 0);
  assert.doesNotMatch(r.plan, /local:\/\//);
});

for (const method of ['merge commit', 'squash']) {
  test(`ci-done reads the committed plan after a ${method} merge`, (t) => {
    const pr = 'https://github.com/example/repo/pull/2';
    const f = fixture(t, `ticket: ${url}\npr: ${pr}\n`, [
      completionState(),
      { body: {} },
    ]);
    f.git('init', '-b', 'main');
    f.git('config', 'user.name', 'Test');
    f.git('config', 'user.email', 'test@example.invalid');
    f.git('commit', '--allow-empty', '-m', 'base');
    f.git('switch', '-c', 'feature');
    f.git('add', 'docs/plans');
    f.git('commit', '-m', 'plan');
    f.git('commit', '--allow-empty', '-m', 'follow-up');
    f.git('switch', 'main');
    if (method === 'squash') {
      f.git('merge', '--squash', 'feature');
      f.git('commit', '-m', 'squash merge');
    } else {
      f.git('merge', '--no-ff', '-m', 'merge commit', 'feature');
    }
    const github = [repository, mergedPull(2, f.git('rev-parse', 'HEAD'), {
      merged_at: '2025-10-20T12:30:00Z',
    }), [[changedPlan]]];
    const r = f.run('ci-done', ['--pr-number', '2'], undefined, { omitPlan: true, github });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.calls[1].body.properties['Completed At'].date.start, '2025-10-20');
  });
}

test('local plan status is derived from the protected branch without rewriting the plan', (t) => {
  const f = fixture(t, 'status: in-progress\nticket: local://FO:FO-Plan-Test\n', [], {
    tracker: 'local',
  });
  f.git('init', '-b', 'main');
  f.git('add', '.');
  f.git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-m', 'merged plan');
  const r = f.run('prime');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Status: done/);
  assert.match(r.plan, /status: in-progress/);
  assert.equal(r.calls.length, 0);
});

test('malformed lookup response fails closed before creating a Task', (t) => {
  const r = fixture(t, '', [{ body: {} }]).run('create', ['--agent', 'Codex']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /no query results/);
  assert.equal(r.calls.length, 1);
});

test('dry-run prints lookup and creation without persisting the ticket', (t) => {
  const r = fixture(t).run('create', ['--agent', 'Codex', '--dry-run']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.calls.length, 0);
  assert.match(r.stdout, /data_sources\/.*\/query/);
  assert.match(r.stdout, /Development/);
  assert.doesNotMatch(r.plan, /ticket:/);
});

test('local tracker mode supports full lifecycle without Notion API calls', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', dataSourceId: '' });
  f.git('init', '-b', 'feat/local-test');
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

  const c = f.run('create', ['--agent', 'Gemini']);
  assert.equal(c.status, 0, c.stderr);
  assert.equal(c.calls.length, 0);
  assert.match(c.plan, /ticket: local:\/\/FO:FO-Plan-Test/);
  assert.match(c.plan, /status: planned/);

  const s = f.run('start');
  assert.equal(s.status, 0, s.stderr);
  assert.match(s.plan, /status: in-progress/);
  assert.match(s.plan, /branch: feat\/local-test/);
  assert.match(s.plan, /startedAt: \d{4}-\d{2}-\d{2}/);

  const chk = f.run('check');
  assert.equal(chk.status, 0, chk.stderr);

  const shp = f.run('ship', ['--pr', 'https://github.com/example/repo/pull/1']);
  assert.equal(shp.status, 0, shp.stderr);
  assert.match(shp.plan, /status: shipped/);
  assert.match(shp.plan, /pr: https:\/\/github\.com\/example\/repo\/pull\/1/);

  const dn = f.run('done');
  assert.equal(dn.status, 0, dn.stderr);
  assert.match(dn.plan, /status: done/);
  assert.match(dn.plan, /completedAt: \d{4}-\d{2}-\d{2}/);
});

test('pr pins its verified base and head and retains the review when shipping a retrospective', (t) => {
  const f = fixture(t, 'ticket: local://FO:FO-Plan-Test\nagent: Gemini\n', [], {
    tracker: 'local',
    requireReview: true,
    verifyCommand: 'node -e "console.log(\'verified fixture\')"',
  });
  const remote = mkdtempSync(join(tmpdir(), 'ticket-pr-remote-'));
  const mock = mkdtempSync(join(tmpdir(), 'ticket-pr-mock-'));
  t.after(() => rmSync(remote, { recursive: true, force: true }));
  t.after(() => rmSync(mock, { recursive: true, force: true }));
  const preload = join(mock, 'mock.cjs');
  const log = join(mock, 'calls.jsonl');
  const url = 'https://github.com/example/repo/pull/1';
  writeFileSync(preload, `
    const child = require('node:child_process');
    const fs = require('node:fs');
    const real = child.execFileSync;
    child.execFileSync = (bin, args, options) => {
      if (bin !== 'gh') return real(bin, args, options);
      const calls = fs.existsSync(process.env.PR_MOCK_LOG)
        ? fs.readFileSync(process.env.PR_MOCK_LOG, 'utf8') : '';
      fs.appendFileSync(process.env.PR_MOCK_LOG, JSON.stringify({args, body: options.input}) + '\\n');
      if (args[1] === 'list') return calls.includes('"create"')
        ? '[{"url":"${url}","isCrossRepository":false,"baseRefName":"develop"}]' : '[]';
      if (args[1] === 'create') return '${url}';
      throw Error('unexpected gh command');
    };
    require('node:module').syncBuiltinESMExports();
  `);
  const runPr = () => f.run('pr', ['--verify', '--retro', 'Keep the final head verified'], [], {
    omitPlan: true,
    envOverrides: { NODE_OPTIONS: `--import=${pathToFileURL(preload).href}`, PR_MOCK_LOG: log },
  });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', 'scripts', 'mock.mjs');
  f.git('commit', '-m', 'main baseline');
  f.git('switch', '-c', 'develop');
  writeFileSync(join(f.root, 'develop.txt'), 'develop baseline\n');
  f.git('add', 'develop.txt');
  f.git('commit', '-m', 'develop baseline');
  const develop = f.git('rev-parse', 'HEAD');
  f.git('switch', '-c', 'feat/pr-test');
  f.git('add', 'docs/plans');
  f.git('commit', '-m', 'initial plan');

  writeFileSync(join(f.root, 'staged.txt'), 'staged\n');
  f.git('add', 'staged.txt');
  const dirty = runPr();
  assert.notEqual(dirty.status, 0);
  assert.match(dirty.stderr, /requires a clean committed snapshot/);
  assert.equal(existsSync(log), false);
  f.git('commit', '-m', 'include staged work deliberately');
  const review = f.run('review', ['--base', 'develop', '--agent', 'Codex',
    '--verdict', 'pass', '--summary', 'fixture review']);
  assert.equal(review.status, 0, review.stderr);
  assert.match(review.plan, /baseBranch: develop/);
  const packed = f.run('pack');
  assert.match(packed.stdout, new RegExp(develop.slice(0, 10)));
  assert.equal(f.run('check').status, 0);
  f.git('add', 'docs/plans');
  f.git('commit', '-m', 'record review for develop');
  const verifiedHead = f.git('rev-parse', 'HEAD');

  const failedPush = runPr();
  assert.notEqual(failedPush.status, 0);
  assert.match(failedPush.stderr, /could not push PR commit/);
  assert.doesNotMatch(readFileSync(log, 'utf8'), /"create"/);
  rmSync(log);

  f.git('init', '--bare', remote);
  f.git('remote', 'add', 'origin', remote);
  writeFileSync(join(mock, 'pre-commit'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  f.git('config', 'core.hooksPath', mock);
  const original = readFileSync(f.plan, 'utf8');
  const rejectedLink = runPr();
  assert.notEqual(rejectedLink.status, 0);
  assert.match(rejectedLink.stderr, /could not commit PR link; retry to reuse/);
  assert.equal(f.git('rev-parse', 'HEAD'), verifiedHead);
  assert.match(f.git('ls-remote', 'origin', 'refs/heads/feat/pr-test'), new RegExp(verifiedHead));
  assert.equal(readFileSync(f.plan, 'utf8'), original);
  assert.equal(f.git('status', '--porcelain'), '');

  f.git('config', '--unset', 'core.hooksPath');
  const retry = runPr();
  assert.equal(retry.status, 0, retry.stderr);
  assert.match(retry.stdout, /Reusing pull request/);
  assert.match(retry.plan, /status: shipped/);
  assert.match(retry.plan, /Retrospective \(retro\): Keep the final head verified/);
  assert.equal(existsSync(join(f.root, 'docs/lessons.md')), false);
  assert.equal(f.git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD'),
    'docs/plans/FO-Plan-Test.plan.md');
  const linkedHead = f.git('rev-parse', 'HEAD');
  assert.match(retry.stdout, new RegExp(`Running verification on ${linkedHead.slice(0, 10)}`));
  const check = f.run('ci-check', ['--base', develop, '--head', linkedHead], [], { omitPlan: true });
  assert.equal(check.status, 0, check.stderr);
  const wrongBase = f.run('ci-check', ['--base', 'main', '--head', linkedHead], [], { omitPlan: true });
  assert.match(wrongBase.stderr, /review does not cover this change/);
  assert.match(f.git('ls-remote', 'origin', 'refs/heads/feat/pr-test'), new RegExp(linkedHead));
  assert.equal(f.git('rev-parse', '--abbrev-ref', '@{upstream}'), 'origin/feat/pr-test');
  const calls = readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(calls.map(({ args }) => args[1]), ['list', 'create', 'list']);
  assert.deepEqual(calls[1].args.slice(-2), ['--base', 'develop']);
  assert.match(calls[1].body, /passed on commit/);
  assert.match(calls[1].body, new RegExp(verifiedHead.slice(0, 10)));
});

test('T3.2: create stamps Target Version on Notion Tasks and retries gracefully if Target Version is unsupported', (t) => {
  // 1. Stamps Target Version when version is set (e.g. 1.2.0)
  const f1 = fixture(t, 'version: 1.2.0\nimpact: minor\n', [empty, created]);
  const r1 = f1.run('create', ['--agent', 'Gemini']);
  assert.equal(r1.status, 0, r1.stderr);
  assert.equal(
    r1.calls[1].body.properties['Target Version'].rich_text[0].text.content,
    '1.2.0',
  );

  // 2. Does not stamp Target Version when version is "none"
  const f2 = fixture(t, 'version: none\nimpact: none\n', [empty, created]);
  const r2 = f2.run('create', ['--agent', 'Gemini']);
  assert.equal(r2.status, 0, r2.stderr);
  assert.equal(r2.calls[1].body.properties['Target Version'], undefined);

  // 3. Soft fallback retries without Target Version if Notion returns validation_error on Target Version
  const f3 = fixture(t, 'version: 1.2.0\nimpact: minor\n', [
    empty,
    {
      status: 400,
      body: {
        code: 'validation_error',
        message: 'Target Version is not a property that exists.',
      },
    },
    created,
  ]);
  const r3 = f3.run('create', ['--agent', 'Gemini']);
  assert.equal(r3.status, 0, r3.stderr);
  assert.equal(r3.calls.length, 3);
  assert.ok(r3.calls[1].body.properties['Target Version']);
  assert.equal(r3.calls[2].body.properties['Target Version'], undefined);
});
