import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  cpSync,
  rmSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';

export const scripts = dirname(dirname(fileURLToPath(import.meta.url)));
export const url = 'https://www.notion.so/00000000000000000000000000000001';

export function emptyGitRepo(root) {
  mkdirSync(join(root, '.git', 'objects'), { recursive: true });
  mkdirSync(join(root, '.git', 'refs'));
  writeFileSync(join(root, '.git', 'HEAD'), 'ref: refs/heads/main\n');
}




export const defaultNotionConfig = {
  prefix: 'FO',
  dataSourceId: '00000000-0000-0000-0000-000000000001',
  projectPageId: '00000000-0000-0000-0000-000000000002',
  tag: 'Work / Fluent Studio',
  lifeAreaPageId: '00000000-0000-0000-0000-000000000003',
  timeZone: 'Europe/Berlin',
  plansDir: 'docs/plans',
  protectedBranches: ['main', 'develop'],
  captureSources: [
    'Claude',
    'Codex',
    'Gemini',
    'ChatGPT',
    'Notion AI',
    'Other',
  ],
  verifyCommand: 'npm test',
  requireReview: false,
  noPlan: {
    maxChangedLines: 40,
    noNewFilesUnder: ['src'],
  },
};

let cachedGitTemplateDir = null;
function getGitTemplateDir() {
  if (!cachedGitTemplateDir) {
    cachedGitTemplateDir = mkdtempSync(join(tmpdir(), 'ticket-git-tpl-'));
    execFileSync('git', ['init', '-b', 'main'], {
      cwd: cachedGitTemplateDir,
      stdio: 'ignore',
    });
    execFileSync('git', ['config', 'user.name', 'Test'], {
      cwd: cachedGitTemplateDir,
      stdio: 'ignore',
    });
    execFileSync('git', ['config', 'user.email', 'test@example.invalid'], {
      cwd: cachedGitTemplateDir,
      stdio: 'ignore',
    });
    process.on('exit', () => {
      try {
        rmSync(cachedGitTemplateDir, { recursive: true, force: true });
      } catch {}
    });
  }
  return cachedGitTemplateDir;
}

export function fixture(t, front = '', responses = [], configOverrides = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ticket-regression-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'docs/plans'), { recursive: true });
  copyFileSync(join(scripts, 'ticket.mjs'), join(root, 'scripts/ticket.mjs'));
  if (existsSync(join(scripts, 'lib'))) {
    cpSync(join(scripts, 'lib'), join(root, 'scripts/lib'), { recursive: true });
  }
  writeFileSync(
    join(root, 'scripts/ticket.config.json'),
    JSON.stringify({ ...defaultNotionConfig, ...configOverrides }, null, 2),
  );
  const plan = join(root, 'docs/plans/FO-Plan-Test.plan.md');
  writeFileSync(
    plan,
    `---\ntitle: Plan - Process: Test\nstatus: draft\n${front}---\n# Test\n\n## Summary\nTest fixture\n\n## Acceptance criteria\n- [x] Works verified: fixture\n\n## Steps\n- [x] Implement\n`,
  );
  const requests = join(root, 'requests.jsonl');
  const ghRequests = join(root, 'gh-requests.jsonl');
  const preload = join(root, 'mock.mjs');
  writeFileSync(
    preload,
    `import { appendFileSync } from 'node:fs';
import { createRequire, syncBuiltinESMExports } from 'node:module';
const responses = JSON.parse(process.env.MOCK_RESPONSES);
globalThis.fetch = async (url, init) => {
  appendFileSync(process.env.MOCK_REQUESTS, JSON.stringify({url, method:init.method, body: init.body ? JSON.parse(init.body) : null}) + '\\n');
  const response = responses.shift();
  if (!response) throw new Error('unexpected API request');
  if (response.throw) throw new Error(response.throw);
  return new Response(JSON.stringify(response.body), {status: response.status || 200});
};
const github = JSON.parse(process.env.MOCK_GITHUB);
if (github) {
  const cp = createRequire(import.meta.url)('node:child_process');
  const original = cp.execFileSync;
  cp.execFileSync = function (cmd, args, options) {
    if (cmd !== 'gh') return original(cmd, args, options);
    appendFileSync(process.env.MOCK_GH_REQUESTS, JSON.stringify(args) + '\\n');
    if (!github.length) throw new Error('unexpected GitHub call ' + args.join(' '));
    const result = github.shift();
    return typeof result === 'string' ? result : JSON.stringify(result);
  };
  syncBuiltinESMExports();
}`,
  );
  function run(
    command,
    options = [],
    replies = responses,
    { omitPlan = false, envOverrides = {}, cwd = root, github = null } = {},
  ) {
    const args = [
      '--import',
      pathToFileURL(preload).href,
      join(cwd, 'scripts/ticket.mjs'),
      command,
      ...(omitPlan ? [] : ['docs/plans/FO-Plan-Test.plan.md']),
      ...options,
    ];
    const result = spawnSync(process.execPath, args, {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        GITHUB_ACTIONS: '',
        NOTION_TOKEN: 'test-token',
        MOCK_RESPONSES: JSON.stringify(replies),
        MOCK_REQUESTS: requests,
        MOCK_GITHUB: JSON.stringify(github),
        MOCK_GH_REQUESTS: ghRequests,
        ...envOverrides,
      },
    });
    const calls = (() => {
      try {
        return readFileSync(requests, 'utf8')
          .trim()
          .split('\n')
          .filter(Boolean)
          .map(JSON.parse);
      } catch {
        return [];
      }
    })();
    return {
      ...result,
      calls,
      ghCalls: existsSync(ghRequests)
        ? readFileSync(ghRequests, 'utf8').trim().split('\n').map(JSON.parse) : [],
      plan: existsSync(plan) ? readFileSync(plan, 'utf8') : '',
    };
  }
  function git(...args) {
    if (args[0] === 'init' && !existsSync(join(root, '.git'))) {
      cpSync(join(getGitTemplateDir(), '.git'), join(root, '.git'), {
        recursive: true,
      });
      if (args[1] === '-b' && args[2] && args[2] !== 'main') {
        writeFileSync(
          join(root, '.git', 'HEAD'),
          `ref: refs/heads/${args[2]}\n`,
          'utf8',
        );
      }
      return '';
    }
    if (
      args[0] === 'config' &&
      ((args[1] === 'user.name' && args[2] === 'Test') ||
        (args[1] === 'user.email' && args[2] === 'test@example.invalid')) &&
      existsSync(join(root, '.git'))
    ) {
      return '';
    }
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  }
  return { root, plan, run, git };
}

export const empty = { body: { results: [], has_more: false } };
export const created = { body: { url, id: '00000000000000000000000000000001' } };
export const repository = { url: 'https://github.com/example/repo' };
export const planFilename = 'docs/plans/FO-Plan-Test.plan.md';
export const changedPlan = { filename: planFilename, status: 'added' };
export const mergedPull = (number, sha, fields = {}) => ({
  html_url: `${repository.url}/pull/${number}`,
  base: { ref: 'main', repo: { full_name: 'example/repo' }, sha },
  state: 'closed',
  merged: true,
  merged_at: '2025-10-20T22:30:00Z',
  merge_commit_sha: sha,
  changed_files: 1,
  ...fields,
});
export const taskPage = (properties = {}, id = created.body.id) => ({
  body: {
    id,
    parent: { type: 'data_source_id', data_source_id: defaultNotionConfig.dataSourceId },
    properties: {
      'Task Lane': { select: { name: 'Development' } },
      'Dev Ticket Key': { rich_text: [{ plain_text: 'FO:FO-Plan-Test' }] },
      Project: { relation: [{ id: defaultNotionConfig.projectPageId }] },
      Description: { rich_text: [{ plain_text: `Earlier summary\n\nPlan: ${planFilename}` }] },
      ...properties,
    },
  },
});
















// ---------- New tests: local tracker mode, auto-plan resolution, worktree .env, pack, review ----------

export const completionState = (status = 'Doing', start = null, id) => taskPage({
  Status: { status: { name: status } },
  'Completed At': { date: start ? { start } : null },
}, id);

export function doneGitHubFixture(plan, fields) {
  return [repository, mergedPull(1, '1'.repeat(40), fields), [[changedPlan]], plan];
}
