import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { scripts, url, emptyGitRepo, fixture, repository, changedPlan, mergedPull, completionState } from './helpers.mjs';


test('adw init bootstraps Universal repositories idempotently and keeps explicit tool selection', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adw-init-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, 'long-repo-name');
  const subdir = join(root, 'src');
  const home = join(dir, 'home');
  emptyGitRepo(root);
  mkdirSync(subdir);
  mkdirSync(join(home, '.gemini', 'config'), { recursive: true });
  mkdirSync(join(home, '.codex'));
  writeFileSync(join(home, '.gemini/config/mcp_config.json'), '{"mcpServers":{"context-gatekeeper":{}}}');
  writeFileSync(join(home, '.codex/config.toml'), '[mcp_servers.mcp-audit]\ncommand = "mcp-audit"\n');
  mkdirSync(join(dir, 'Local-LLM-Router-Proxy'));
  const run = (args = [], launcher = 'adw.mjs') => spawnSync(
    process.execPath, [join(scripts, launcher), 'init', ...args], {
      cwd: subdir, encoding: 'utf8',
      env: { ...process.env, ADW_GLOBAL: '', ADW_REPO_ROOT: '', HOME: home, USERPROFILE: home, CODEX_HOME: '' },
    },
  );
  const first = run(['--prefix', 'TEST', '--tools', 'MCP-Audit,adw-mcp']);
  assert.equal(first.status, 0, first.stderr);
  const read = (file) => readFileSync(join(root, file), 'utf8');
  const configFile = 'scripts/ticket.config.json';
  const config = JSON.parse(read(configFile));
  assert.equal(config.prefix, 'TEST');
  assert.equal(config.mode, 'universal');
  assert.deepEqual(config.adjacentTools, ['mcp-audit', 'adw-mcp']);
  assert.match(read('AGENTS.md'), /TEST-Plan-/);
  assert.match(read('CLAUDE.md'), /^@AGENTS\.md/);
  assert.match(read('.cursor/rules/adw-workflow.mdc'), /AGENTS\.md/);
  assert.match(read('.github/copilot-instructions.md'), /AGENTS\.md/);
  assert.match(read('docs/ROADMAP.md'), /^# TEST Product & Release Roadmap/);
  assert.match(read('docs/ROADMAP.md'), /## Active Milestone/);
  assert.match(read('.git/hooks/pre-commit'), /AI-Dev-Workflow pre-commit hook/);
  assert.match(read('.git/hooks/pre-push'), /adw verify --pre-push/);
  const trackedOutputs = ['AGENTS.md', 'CLAUDE.md', configFile, '.git/hooks/pre-commit', '.git/hooks/pre-push'];
  writeFileSync(join(root, '.git/hooks/pre-commit'), '#!/bin/sh\n# Repo-owned hook\n');
  mkdirSync(join(root, 'scripts/lib'));
  writeFileSync(join(root, 'scripts/lib/repo-module.mjs'), '// Repo-owned library\n');
  writeFileSync(join(root, '.github/workflows/plan-check.yml'), 'name: Repo-owned workflow\n');
  writeFileSync(join(root, '.cursor/rules/adw-workflow.mdc'), 'Repo-owned cursor instructions\n');
  const original = trackedOutputs.map(read);
  writeFileSync(join(root, 'docs/ROADMAP.md'), '# Custom roadmap\n');
  const second = run(['--non-interactive']);
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(trackedOutputs.map(read), original);
  assert.equal(read('docs/ROADMAP.md'), '# Custom roadmap\n');
  assert.equal(read('scripts/lib/repo-module.mjs'), '// Repo-owned library\n');
  assert.equal(read('.github/workflows/plan-check.yml'), 'name: Repo-owned workflow\n');
  assert.match(read('.cursor/rules/adw-workflow.mdc'), /^Repo-owned cursor instructions[\s\S]+AGENTS\.md/);
  assert.ok(!existsSync(join(root, '.agents')));
  assert.ok(!existsSync(join(root, '.claude')));
  for (const name of ['Context-Gatekeeper-MCP', 'Local-LLM-Router-Proxy', 'MCP-Audit']) {
    assert.match(second.stdout, new RegExp(`${name}[^\\r\\n]+\\bdetected\\b`, 'i'));
    assert.doesNotMatch(second.stdout, new RegExp(`${name}[^\\r\\n]+not detected`, 'i'));
  }
  assert.match(second.stdout, /Durable-Workflow-Engine[^\r\n]+not detected/i);
  assert.match(second.stdout, /adw init --tools context-gatekeeper/);
  const none = run(['--prefix', 'NEW', '--tools', 'none'], 'ticket.mjs');
  assert.equal(none.status, 0, none.stderr);
  assert.deepEqual(JSON.parse(read(configFile)).adjacentTools, []);
  assert.match(read('AGENTS.md'), /NEW-Plan-/);
  assert.equal(read('docs/ROADMAP.md'), '# Custom roadmap\n');
  const all = run(['--tools', 'all']);
  assert.equal(all.status, 0, all.stderr);
  assert.equal(JSON.parse(read(configFile)).adjacentTools.length, 5);
});

test('adw init derives a prefix and offers the picker without persisting an unanswered selection', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'adw-init-prefix-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, 'demo');
  emptyGitRepo(root);
  const result = spawnSync(process.execPath, [join(scripts, 'adw.mjs'), 'init'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /adw init --tools none/);
  const config = JSON.parse(readFileSync(join(root, 'scripts/ticket.config.json'), 'utf8'));
  assert.equal(config.prefix, 'DEMO');
  assert.equal(config.adjacentTools, undefined);
});

test('session-start shows bootstrap notice only for unconfigured git repositories without Development process', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'adw-bootstrap-notice-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = () => spawnSync(process.execPath, [join(scripts, 'hooks/adw-hook.mjs'), 'session-start'], { cwd: root, encoding: 'utf8' });
  const outsideGit = run();
  assert.equal(outsideGit.status, 0);
  assert.equal(outsideGit.stdout, '');
  emptyGitRepo(root);
  const hook = run();
  assert.equal(hook.status, 0, hook.stderr);
  assert.match(hook.stdout, /ADW Bootstrap Notice/);
  assert.match(hook.stdout, /adw init/);
  for (const name of ['Context-Gatekeeper-MCP', 'Local-LLM-Router-Proxy', 'MCP-Audit', 'Durable-Workflow-Engine', 'adw-mcp']) {
    assert.ok(hook.stdout.includes(name), name);
  }
  writeFileSync(join(root, 'AGENTS.md'), '## Development process\nConfigured\n');
  const bridged = run();
  assert.equal(bridged.status, 0);
  assert.equal(bridged.stdout, '');
  rmSync(join(root, 'AGENTS.md'));
  mkdirSync(join(root, 'scripts'));
  writeFileSync(join(root, 'scripts/ticket.config.json'), '{"tracker":"local"}');
  const configured = run();
  assert.equal(configured.status, 0);
  assert.match(configured.stdout, /Active plan:/);
  assert.doesNotMatch(configured.stdout, /ADW Bootstrap Notice/);
});

test('sync.mjs patches AGENTS.md Development process section while preserving surrounding blocks', async (t) => {
  if (!existsSync(join(scripts, 'sync.mjs')))
    return t.skip('sync.mjs only present in upstream AI-Dev-Workflow repo');
  const { patchAgentsMd, patchClaudeMd } = await import('../sync.mjs');
  const original = `# Example Web App\n\nIntro line.\n\n## Development process (every AI: Claude, Codex, Gemini/Antigravity, Cursor)\n\nOld 5-step text.\n\n<!-- BEGIN:nextjs-agent-rules -->\n## Next.js rules\nKeep this block.\n<!-- END:nextjs-agent-rules -->\n`;
  const updated = patchAgentsMd(original, 'example-web-app', {
    prefix: 'FS',
    noNewFilesUnder: ['src'],
    maxChangedLines: 40,
  });
  assert.match(updated, /# Example Web App/);
  assert.match(updated, /Non-trivial changes follow these six steps/);
  assert.match(updated, /FS-Plan-<Topic>-<YYYY-MM>\.plan\.md/);
  assert.match(updated, /node scripts\/ticket\.mjs pack/);
  assert.match(
    updated,
    /<!-- BEGIN:nextjs-agent-rules -->\n## Next\.js rules\nKeep this block\.\n<!-- END:nextjs-agent-rules -->/,
  );
  assert.doesNotMatch(updated, /Old 5-step text/);
  assert.equal(patchClaudeMd(''), '@AGENTS.md\n');
});

test('hook install, status, and uninstall manages pre-push guardrail script', (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  const rInstall = f.run('hook', ['install'], [], { omitPlan: true });
  assert.equal(rInstall.status, 0, rInstall.stderr);

  const hookPath = join(f.root, '.git', 'hooks', 'pre-push');
  assert.equal(existsSync(hookPath), true);
  const content = readFileSync(hookPath, 'utf8');
  assert.match(content, /AI-Dev-Workflow pre-push hook/);

  const rStatus = f.run('hook', ['status'], [], { omitPlan: true });
  assert.match(rStatus.stdout, /Pre-push hook is installed/);

  const rUninstall = f.run('hook', ['uninstall'], [], { omitPlan: true });
  assert.equal(rUninstall.status, 0, rUninstall.stderr);
  assert.equal(existsSync(hookPath), false);
});

test('adw-mcp serves workflow resources and delegates commands over stdio', (t) => {
  const f = fixture(t, '', [], { tracker: 'local' });
  const universalRepo = join(f.root, 'universal-repo');
  mkdirSync(join(universalRepo, 'scripts'), { recursive: true });
  writeFileSync(join(universalRepo, 'scripts', 'ticket.config.json'), '{"tracker":"local"}');

  const roadmapUri = 'adw://templates/roadmap';
  const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
  const doctor = (id, cwd) => request(id, 'tools/call', {
    name: 'adw_status',
    arguments: { action: 'doctor', cwd, args: ['--compact'] },
  });
  const messages = [
    request(1, 'initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0.0' },
    }),
    request(undefined, 'notifications/initialized'),
    request(2, 'ping'),
    request(3, 'tools/list'),
    request(4, 'resources/list'),
    request(5, 'resources/read', { uri: roadmapUri }),
    doctor(6, f.root),
    doctor(7),
    doctor(8, join(f.root, 'missing')),
  ];
  const result = spawnSync(process.execPath, [join(scripts, 'mcp', 'adw-mcp.mjs')], {
    cwd: universalRepo,
    env: { ...process.env, ADW_REPO_ROOT: join(f.root, 'missing') },
    input: `\r\n${messages.map((message) => JSON.stringify(message)).join('\r\n')}\r\n`,
    encoding: 'utf8',
    timeout: 15_000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const responses = result.stdout.trim().split(/\r?\n/).map((line) => JSON.parse(line));
  assert.deepEqual(responses.map(({ id }) => id).sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(responses.every(({ jsonrpc }) => jsonrpc === '2.0'));
  assert.ok(responses.every(({ error }) => !error), result.stdout);
  const byId = new Map(responses.map(({ id, result }) => [id, result]));
  assert.deepEqual(byId.get(1), {
    protocolVersion: '2024-11-05',
    capabilities: { tools: {}, resources: {}, prompts: {} },
    serverInfo: { name: 'adw-mcp', version: '1.0.0' },
  });
  assert.deepEqual(byId.get(2), {});
  assert.deepEqual(byId.get(3).tools.map(({ name }) => name).sort(),
    ['adw_plan', 'adw_review', 'adw_roadmap', 'adw_ship', 'adw_status', 'adw_tick']);
  assert.deepEqual(byId.get(4).resources.map(({ uri }) => uri).sort(), [
    'adw://rules/response-style', 'adw://rules/workflow', 'adw://state/active-plan',
    'adw://state/roadmap', 'adw://templates/plan', roadmapUri,
  ]);
  assert.deepEqual(byId.get(5).contents, [{
    uri: roadmapUri,
    mimeType: 'text/markdown',
    text: readFileSync(join(scripts, '..', 'docs', '_ROADMAP.template.md'), 'utf8'),
  }]);
  for (const [id, repo] of [[6, f.root], [7, universalRepo]]) {
    const { content, isError } = byId.get(id);
    assert.equal(isError, false);
    assert.equal(content[0].type, 'text');
    assert.ok(content[0].text.includes(basename(repo)), content[0].text);
    assert.match(content[0].text, /=== AI-Dev-Workflow Doctor/);
    assert.match(content[0].text, /no-git/);
  }
  assert.equal(byId.get(8).isError, true);
});

test('public distribution and installer files integrity', () => {
  const repoRoot = join(scripts, '..');

  // 1. Verify installer scripts exist
  const ps1Path = join(repoRoot, 'scripts', 'install.ps1');
  const shPath = join(repoRoot, 'scripts', 'install.sh');
  assert.equal(existsSync(ps1Path), true, 'install.ps1 should exist');
  assert.equal(existsSync(shPath), true, 'install.sh should exist');

  const shContent = readFileSync(shPath, 'utf8');
  assert.match(shContent, /AI-Dev-Workflow Installer/);
  assert.match(shContent, /PREFIX=/);

  // 2. Verify ticket.config.example.json is sanitized if present (upstream repo)
  const examplePath = join(repoRoot, 'ticket.config.example.json');
  if (existsSync(examplePath)) {
    const exampleCfg = JSON.parse(readFileSync(examplePath, 'utf8'));
    assert.deepEqual(exampleCfg.knownRepos, [
      'my-backend',
      'my-frontend',
      'my-shared-lib',
    ]);
  }

  // 3. Verify scripts/ticket.mjs WORKFLOW_FILES includes install.sh
  const ticketMjsContent = readFileSync(
    join(repoRoot, 'scripts', 'ticket.mjs'),
    'utf8',
  );
  assert.match(ticketMjsContent, /['"]scripts\/install\.sh['"]/);
  assert.match(ticketMjsContent, /['"]scripts\/install\.ps1['"]/);
});

test('the pinned workflow bundle installs and upgrades without replacing target config', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'workflow-distribution-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const target = join(root, 'target');
  mkdirSync(target);
  const preload = join(root, 'fetch.mjs');
  const release = 'a'.repeat(40);
  writeFileSync(preload, `
    import { readFileSync } from 'node:fs';
    import { join } from 'node:path';
    globalThis.fetch = async (url) => {
      if (url === 'https://api.github.com/repos/example/workflow/commits/main')
        return Response.json({ sha: '${release}' });
      const pinned = 'https://raw.githubusercontent.com/example/workflow/${release}/';
      if (!url.startsWith(pinned)) throw new Error('unversioned file request ' + url);
      const path = url.slice(pinned.length);
      if (path === process.env.MISSING_BUNDLE_FILE) return new Response('', { status: 404 });
      return new Response(readFileSync(join(process.env.BUNDLE_ROOT, path), 'utf8'));
    };
  `);
  const run = (flags = [], extraEnv = {}) => spawnSync(process.execPath, [
    '--import', pathToFileURL(preload).href, join(scripts, 'sync.mjs'),
    '--remote', '--upstream', 'example/workflow', target, ...flags,
  ], {
    encoding: 'utf8',
    env: { ...process.env, BUNDLE_ROOT: join(scripts, '..'), ...extraEnv },
  });

  const incomplete = run(['--init-prefix', 'DEMO'], {
    MISSING_BUNDLE_FILE: '.github/workflows/ticket-done.yml',
  });
  assert.equal(incomplete.status, 2, incomplete.stderr);
  assert.deepEqual(readdirSync(target), []);
  const missingConfig = run(['--check']);
  assert.equal(missingConfig.status, 2, missingConfig.stderr);
  assert.match(missingConfig.stderr, /missing scripts\/ticket.config.json/);

  const installed = run(['--init-prefix', 'DEMO']);
  assert.equal(installed.status, 0, installed.stderr);
  assert.match(installed.stdout, new RegExp(release));
  assert.ok(existsSync(join(target, 'scripts/adw.mjs')));
  assert.match(readFileSync(join(target, '.agents/skills/dev-workflow/SKILL.md'), 'utf8'), /DEMO-Plan-/);
  assert.equal(run(['--check']).status, 0);

  const configPath = join(target, 'scripts/ticket.config.json');
  const custom = JSON.stringify({ prefix: 'APP', tracker: 'local', protectedBranches: ['release'] });
  writeFileSync(configPath, custom);
  const updater = join(target, 'scripts/sync.mjs');
  writeFileSync(updater, '// Previous installer placed this older updater.\n');
  const drift = run(['--check']);
  assert.equal(drift.status, 1, drift.stderr);
  assert.match(drift.stdout, /\[DRIFT\].*scripts\/sync.mjs/);
  assert.equal(run().status, 0);
  assert.equal(readFileSync(configPath, 'utf8'), custom);
  assert.match(readFileSync(updater, 'utf8'), /workflow-manifest\.json/);
  assert.match(readFileSync(join(target, '.github/workflows/plan-check.yml'), 'utf8'), /branches: \["release"\]/);
  assert.equal(run(['--check']).status, 0);
});

test('ci-check requires a plan for a legitimate workflow sync', (t) => {
  const f = fixture(t);
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');
  const baseSha = f.git('rev-parse', 'HEAD');

  f.git('checkout', '-b', 'chore/verified-sync', baseSha);
  copyFileSync(join(process.cwd(), 'scripts/sync.mjs'), join(f.root, 'scripts/sync.mjs'));
  execFileSync(
    process.execPath,
    [join(f.root, 'scripts/sync.mjs'), f.root, '--remote'],
    { env: { ...process.env, ADW_TEST_SYNC_SOURCE: process.cwd() }, encoding: 'utf8' },
  );
  f.git('add', '.');
  f.git('commit', '-m', 'chore: verified workflow sync');
  const syncHead = f.git('rev-parse', 'HEAD');

  const rejected = f.run('ci-check', ['--base', baseSha, '--head', syncHead], [], {
    omitPlan: true,
    envOverrides: { NO_PLAN: '1' },
  });
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stderr, /no workflow policy changes/);
});

test('T1.4: template v5 scaffolding, prime open-question count, start --strict, and v4 compatibility', (t) => {
  const f = fixture(t, '', [], { tracker: 'local', requireReview: false });
  f.git('init', '-b', 'main');
  f.git('config', 'user.name', 'Test');
  f.git('config', 'user.email', 'test@example.invalid');
  f.git('add', '.');
  f.git('commit', '-m', 'init');

  // v4 plan without Context/Open questions/appetite still passes check
  const v4Path = join(f.root, 'docs/plans/FO-Plan-Test.plan.md');
  writeFileSync(
    v4Path,
    '---\ntitle: Plan - Process: Legacy\nticket: local://FO:FO-Plan-Test\nstatus: in-progress\n---\n# Legacy\n\n## Summary\nOld plan.\n\n## Acceptance criteria\n- [x] Works verified: ok\n\n## Steps\n- [x] Done\n',
  );
  const v4Check = f.run('check');
  assert.equal(v4Check.status, 0, v4Check.stderr);

  // Scaffold v5 plan with --appetite and --context
  const newRes = f.run(
    'new',
    ['V5 Feature', '--appetite', 'M', '--context', 'scripts/ticket.mjs:10'],
    [],
    { omitPlan: true },
  );
  assert.equal(newRes.status, 0, newRes.stderr);
  const createdFile = readdirSync(join(f.root, 'docs/plans')).find((n) =>
    n.includes('V5-Feature'),
  );
  assert.ok(createdFile, 'expected v5 plan file');
  const createdRel = `docs/plans/${createdFile}`;
  const createdText = readFileSync(join(f.root, createdRel), 'utf8');
  assert.match(createdText, /appetite: M/);
  assert.match(createdText, /## Context[\s\S]*scripts\/ticket\.mjs:10/);
  assert.match(createdText, /## Open questions/);
  assert.match(createdText, /AC1: <Observable outcome>/);

  // Fill required sections so create lint passes, then add open question to test prime + start --strict
  const readyText = createdText
    .replace(/<2-3 sentences:[^>]*>/, 'Verify v5 scaffolding and start --strict.')
    .replace(/<Unresolved assumptions[^>]*>/, 'None')
    .replace(/AC1: <Observable outcome>/, 'AC1: Cache returns stored value')
    .replace(/<Step>/, 'Add cache')
    .replace(/<Pre-mortem:[^>]*>/, 'None noted.')
    .replace(/<What this plan deliberately[^>]*>/, 'None noted.');
  writeFileSync(join(f.root, createdRel), readyText);
  f.git('checkout', '-b', 'feat/v5-test');
  const createTicket = f.run('create', [createdRel, '--agent', 'Gemini'], [], {
    omitPlan: true,
  });
  assert.equal(createTicket.status, 0, createTicket.stderr);

  const ticketedText = readFileSync(join(f.root, createdRel), 'utf8');
  writeFileSync(
    join(f.root, createdRel),
    ticketedText.replace(
      /## Open questions\n\nNone/,
      '## Open questions\n\n- [ ] Should cache expire after 5m?',
    ),
  );

  const primeRes = f.run('prime', [createdRel], [], { omitPlan: true });
  assert.equal(primeRes.status, 0, primeRes.stderr);
  assert.match(primeRes.stdout, /Appetite: M/);
  assert.match(primeRes.stdout, /Open questions: 1/);

  const startStrict = f.run('start', [createdRel, '--strict'], [], {
    omitPlan: true,
  });
  assert.notEqual(startStrict.status, 0);
  assert.match(startStrict.stderr, /unresolved item\(s\) under "## Open questions"/);
});

test('managed blueprint and ADR templates are bundled and scaffold with substituted values', (t) => {
  const f = fixture(t, '', [], { tracker: 'local' });
  const manifest = JSON.parse(readFileSync(join(scripts, 'workflow-manifest.json'), 'utf8'));
  for (const path of ['docs/architecture/_BLUEPRINT.template.md', 'docs/decisions/_ADR.template.md']) {
    assert.ok(manifest.copy.includes(path));
    mkdirSync(dirname(join(f.root, path)), { recursive: true });
    copyFileSync(join(scripts, '..', path), join(f.root, path));
  }
  const blueprint = f.run('blueprint', ['Template Architecture', '--version', '2.0.0'], [], { omitPlan: true });
  assert.equal(blueprint.status, 0, blueprint.stderr);
  const bpPath = 'docs/architecture/FO-Blueprint-Template-Architecture.md';
  const bpText = readFileSync(join(f.root, bpPath), 'utf8');
  assert.match(bpText, /^title: Blueprint: Template Architecture$/m);
  assert.match(bpText, /^version: 2\.0\.0$/m);
  assert.match(bpText, /flowchart LR/);
  assert.match(bpText, /^\| Slice \| Scope \| Dependencies \| Plan \|$/m);
  assert.ok(bpText.includes(`--blueprint ${bpPath}`));
  assert.doesNotMatch(bpText, /\{\{/);
  const adr = f.run('adr', ['Template Decision', '--agent', 'Codex'], [], { omitPlan: true });
  assert.equal(adr.status, 0, adr.stderr);
  const adrText = readFileSync(join(f.root, 'docs/decisions/ADR-001-template-decision.md'), 'utf8');
  assert.match(adrText, /^# ADR 001: Template Decision$/m);
  assert.match(adrText, /\*\*Author:\*\* Codex/);
  assert.match(adrText, /^## Options$/m);
  assert.doesNotMatch(adrText, /\{\{/);
});

test('takeover skill is bundled and byte-identical across clients', () => {
  const manifest = JSON.parse(readFileSync(join(scripts, 'workflow-manifest.json'), 'utf8'));
  const paths = ['.agents/skills/takeover/SKILL.md', '.claude/skills/takeover/SKILL.md'];
  for (const path of paths) assert.ok(manifest.copy.includes(path));
  const [agents, claude] = paths.map((path) => readFileSync(join(scripts, '..', path)));
  assert.deepEqual(agents, claude);
});

test('I1: characterization of scripts/lib/* ESM modules, command surface parity, and sync --check --bundle-only', async (t) => {
  const mdLib = await import('../lib/markdown-plan.mjs');
  const invLib = await import('../lib/invariants-lint.mjs');
  const statsLib = await import('../lib/stats-lessons.mjs');
  const symLib = await import('../lib/symbols-map.mjs');

  // 1. markdown-plan.mjs exports & behavior
  const sampleDoc = '---\ntitle: Plan - Feature: Lib\n---\n# Lib\n\n## Summary\nHello lib.\n\n## Open questions\n- [ ] Question 1?\n\n## Acceptance criteria\n- [ ] AC1: First\n- [x] AC2: Second verified: ok\n';
  const body = mdLib.bodyOf(sampleDoc);
  assert.equal(mdLib.section(body, 'Summary'), 'Hello lib.');
  assert.equal(mdLib.countOpenQuestions(body), 1);
  const appended = mdLib.appendToSection(body, 'Summary', 'More text.');
  assert.match(mdLib.section(appended, 'Summary'), /Hello lib\.[\s\S]*More text\./);
  const cbs = mdLib.findCheckboxes(body);
  assert.equal(cbs.items.length, 3);
  assert.equal(mdLib.missingCheckboxes(body, body).length, 0);

  // 2. invariants-lint.mjs exports & behavior
  assert.equal(invLib.isTestFile('scripts/ticket.test.mjs'), true);
  assert.equal(invLib.isTestFile('scripts/ticket.mjs'), false);
  assert.equal(invLib.isIgnoredDiffPath('pnpm-lock.yaml', ['pnpm-lock.yaml', '*.min.js']), true);
  assert.equal(invLib.isIgnoredDiffPath('bundle.min.js', ['pnpm-lock.yaml', '*.min.js']), true);
  assert.equal(invLib.tailLines('a\nb\nc\n', 2), 'b\nc');
  assert.equal(invLib.percentile([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(invLib.round1(1.26), 1.3);

  // 3. stats-lessons.mjs exports & behavior
  assert.equal(statsLib.parsePlanTypeFromMeta({ title: 'Plan - Refactor: Clean' }), 'Refactor');
  assert.equal(statsLib.parsePlanTypeFromMeta({ title: 'Debug - Bug: Crash' }), 'Bug');
  assert.ok(Number.isFinite(statsLib.parseIsoDayOrMs('2026-11-23')));
  assert.equal(statsLib.isNoiseFileForDefects('README.md'), true);
  assert.equal(statsLib.isNoiseFileForDefects('Strings.resw'), true);
  assert.equal(statsLib.isNoiseFileForDefects('src/core.js'), false);
  assert.equal(statsLib.rangesOverlap([[10, 20]], [[15, 25]]), true);
  assert.equal(statsLib.rangesOverlap([[10, 12]], [[20, 25]]), false);

  // 4. symbols-map.mjs exports & behavior
  assert.deepEqual(
    symLib.parseDependsOn({ meta: { dependsOn: 'PlanA.plan.md, PlanB.plan.md | ADW:KeyC' } }),
    ['PlanA.plan.md', 'PlanB.plan.md', 'ADW:KeyC'],
  );
  const symbolRoot = mkdtempSync(join(tmpdir(), 'adw-symbol-map-'));
  t.after(() => rmSync(symbolRoot, { recursive: true, force: true }));
  cpSync(join(scripts, 'lib'), join(symbolRoot, 'scripts/lib'), { recursive: true });
  const libMap = symLib.collectRepoSymbolMap(symbolRoot, { filter: 'scripts/lib/', maxFiles: 100 });
  assert.equal(libMap.shownFiles, 51);

  // 5. workflow-manifest.json and sync.mjs --check --bundle-only .
  const manifest = JSON.parse(readFileSync(join(scripts, 'workflow-manifest.json'), 'utf8'));
  for (const modPath of [
    'scripts/lib/markdown-plan.mjs',
    'scripts/lib/invariants-lint.mjs',
    'scripts/lib/stats-lessons.mjs',
    'scripts/lib/codex-support-routing.mjs',
    'scripts/lib/codex-routing.mjs',
    'scripts/lib/symbols-map.mjs',
  ]) {
    assert.ok(manifest.copy.includes(modPath), `manifest.copy missing ${modPath}`);
  }

  const syncRes = spawnSync(
    process.execPath,
    [join(scripts, 'sync.mjs'), dirname(scripts), '--check', '--bundle-only'],
    { encoding: 'utf8' },
  );
  assert.equal(syncRes.status, 0, syncRes.stdout + syncRes.stderr);
});

test('workflow skills are byte-identical across clients and registered for distribution', () => {
  const root = dirname(scripts);
  const manifest = JSON.parse(readFileSync(join(scripts, 'workflow-manifest.json'), 'utf8'));
  const installer = readFileSync(join(scripts, 'install-global.mjs'), 'utf8');
  const registeredSkills = installer.match(/\bconst WORKFLOW_SKILLS = \[([^\]]+)\]/)?.[1];
  assert.ok(registeredSkills, 'Expected a WORKFLOW_SKILLS registration list');
  for (const skill of [
    'dev-workflow', 'quick-review', 'agentic-workflow', 'response-style',
    'takeover', 'fleet-rollout', 'milestone-planner', 'recursive-improve', 'era-architect', 'portfolio-compass', 'repo-health', 'system-radar',
  ]) {
    const agentsPath = `.agents/skills/${skill}/SKILL.md`;
    const claudePath = `.claude/skills/${skill}/SKILL.md`;
    assert.deepEqual(readFileSync(join(root, agentsPath)), readFileSync(join(root, claudePath)), skill);
    const entries = skill === 'dev-workflow' ? manifest.prefix : manifest.copy;
    assert.ok(entries.includes(agentsPath), agentsPath);
    assert.ok(entries.includes(claudePath), claudePath);
    assert.ok(registeredSkills.includes(`'${skill}'`), skill);
  }
  assert.deepEqual(
    readFileSync(join(root, '.agents/skills/portfolio-compass/REFERENCE.md')),
    readFileSync(join(root, '.claude/skills/portfolio-compass/REFERENCE.md')),
    'portfolio-compass REFERENCE.md parity',
  );
  assert.deepEqual(
    readFileSync(join(root, '.agents/skills/system-radar/REFERENCE.md')),
    readFileSync(join(root, '.claude/skills/system-radar/REFERENCE.md')),
    'system-radar REFERENCE.md parity',
  );
  const workflow = readFileSync(join(root, '.agents/skills/dev-workflow/SKILL.md'), 'utf8');
  assert.match(workflow, /Approval Shorthand/i);
  for (const approval of ['Approved', 'Approved + merge', 'Approved + fleet']) {
    assert.ok(workflow.includes(`\`${approval}\``), approval);
  }
  assert.match(workflow, /sync\.mjs --all-known --check/);
  const style = readFileSync(join(root, '.agents/skills/response-style/SKILL.md'), 'utf8');
  assert.match(style, /Visual Decision Cards/i);
  for (const term of ['Mermaid', '#1', '#2', 'file:///', 'path:line']) assert.ok(style.includes(term), term);
});

test('sync --ensure-bridges writes Cursor and Copilot pointers, preserves Copilot instructions, and detects drift', (t) => {
  const target = mkdtempSync(join(tmpdir(), 'adw-bridges-'));
  t.after(() => rmSync(target, { recursive: true, force: true }));
  mkdirSync(join(target, 'scripts'), { recursive: true });
  writeFileSync(join(target, 'scripts/ticket.config.json'), JSON.stringify({ prefix: 'FO' }));
  mkdirSync(join(target, '.github'), { recursive: true });
  const cursor = '.cursor/rules/adw-workflow.mdc';
  const copilot = '.github/copilot-instructions.md';
  const custom = '# Project instructions\n\nUse the project formatter.\n';
  writeFileSync(join(target, copilot), custom);
  const sync = (...flags) => spawnSync(process.execPath, [join(scripts, 'sync.mjs'), ...flags], {
    cwd: target,
    encoding: 'utf8',
  });

  const dryRun = sync('--ensure-bridges', '--dry-run');
  assert.equal(dryRun.status, 0, dryRun.stderr);
  assert.match(dryRun.stdout, /adw-workflow\.mdc/);
  assert.ok(!existsSync(join(target, cursor)));
  assert.equal(readFileSync(join(target, copilot), 'utf8'), custom);

  const write = sync('--ensure-bridges');
  assert.equal(write.status, 0, write.stderr || write.stdout);
  const cursorText = readFileSync(join(target, cursor), 'utf8');
  assert.match(cursorText, /^---\nalwaysApply: true\n---\n/);
  assert.match(cursorText, /\[AGENTS\.md\]\(\.\.\/\.\.\/AGENTS\.md\)/);
  assert.equal(readFileSync(join(target, copilot), 'utf8'),
    `${custom}\nFollow the repository instructions in [AGENTS.md](../AGENTS.md).\n`);
  const current = sync('--ensure-bridges', '--check');
  assert.equal(current.status, 0, current.stderr || current.stdout);

  writeFileSync(join(target, cursor), cursorText.replace('alwaysApply: true', 'alwaysApply: false'));
  assert.equal(sync(target, '--check', '--bundle-only').status, 0);
  const drift = sync('--ensure-bridges', '--check', '--bundle-only');
  assert.equal(drift.status, 1, drift.stderr || drift.stdout);
  assert.match(drift.stdout, /\[DRIFT\].*adw-workflow\.mdc/);
  assert.match(readFileSync(join(target, cursor), 'utf8'), /alwaysApply: false/);
  const repair = sync(target);
  assert.equal(repair.status, 0, repair.stderr || repair.stdout);
  assert.equal(readFileSync(join(target, cursor), 'utf8'), cursorText);
});

test('M1: universal adw CLI (ADW_REPO_ROOT/ADW_GLOBAL), doctor universal mode, and sync --universal migration', async (t) => {
  const rootDir = dirname(scripts);
  const targetDir = mkdtempSync(join(tmpdir(), 'adw-universal-'));
  t.after(() => rmSync(targetDir, { recursive: true, force: true }));

  mkdirSync(join(targetDir, 'scripts', 'lib'), { recursive: true });
  mkdirSync(join(targetDir, '.agents', 'skills', 'dev-workflow'), { recursive: true });
  mkdirSync(join(targetDir, '.agents', 'skills', 'custom-skill'), { recursive: true });
  mkdirSync(join(targetDir, '.claude', 'skills', 'quick-review'), { recursive: true });
  writeFileSync(
    join(targetDir, 'scripts', 'ticket.config.json'),
    JSON.stringify(
      {
        prefix: 'UNI',
        tracker: 'local',
        protectedBranches: ['main'],
        invariants: { mirrorDirs: [['.agents/skills', '.claude/skills']] },
      },
      null,
      2,
    ),
  );
  writeFileSync(join(targetDir, 'scripts', 'ticket.mjs'), '// vendored\n');
  writeFileSync(
    join(targetDir, 'scripts', 'adw.mjs'),
    readFileSync(join(rootDir, 'scripts', 'adw.mjs'), 'utf8'),
  );
  writeFileSync(join(targetDir, 'scripts', 'lib', 'dummy.mjs'), '// vendored lib\n');
  writeFileSync(join(targetDir, '.agents', 'skills', 'dev-workflow', 'SKILL.md'), '# vendored\n');
  writeFileSync(join(targetDir, '.agents', 'skills', 'custom-skill', 'SKILL.md'), '# custom\n');
  writeFileSync(join(targetDir, '.claude', 'skills', 'quick-review', 'SKILL.md'), '# vendored\n');
  const newSkillPaths = ['.agents', '.claude'].flatMap((base) =>
    ['fleet-rollout', 'milestone-planner', 'recursive-improve', 'era-architect', 'portfolio-compass', 'repo-health', 'system-radar'].map((skill) => join(targetDir, base, 'skills', skill)));
  for (const path of newSkillPaths) {
    mkdirSync(path, { recursive: true });
    writeFileSync(join(path, 'SKILL.md'), '# vendored\n');
  }

  const syncRes = spawnSync(
    process.execPath,
    [join(rootDir, 'scripts', 'sync.mjs'), targetDir, '--universal'],
    { cwd: rootDir, encoding: 'utf8' },
  );
  assert.equal(syncRes.status, 0, syncRes.stderr || syncRes.stdout);

  const cfgAfter = JSON.parse(readFileSync(join(targetDir, 'scripts', 'ticket.config.json'), 'utf8'));
  assert.equal(cfgAfter.mode, 'universal');
  assert.deepEqual(cfgAfter.invariants.mirrorDirs, []);
  assert.ok(!existsSync(join(targetDir, 'scripts', 'ticket.mjs')));
  assert.ok(!existsSync(join(targetDir, 'scripts', 'adw.mjs')));
  assert.ok(!existsSync(join(targetDir, 'scripts', 'lib')));
  assert.ok(!existsSync(join(targetDir, '.agents', 'skills', 'dev-workflow')));
  assert.ok(!existsSync(join(targetDir, '.claude', 'skills', 'quick-review')));
  for (const path of newSkillPaths) assert.ok(!existsSync(path), path);
  assert.match(readFileSync(join(targetDir, '.cursor/rules/adw-workflow.mdc'), 'utf8'), /alwaysApply: true/);
  assert.match(readFileSync(join(targetDir, '.github/copilot-instructions.md'), 'utf8'), /AGENTS\.md/);
  assert.ok(existsSync(join(targetDir, '.agents', 'skills', 'custom-skill', 'SKILL.md')));

  const customLauncher = '// repository-owned launcher\n';
  writeFileSync(join(targetDir, 'scripts', 'adw.mjs'), customLauncher);
  const customMigration = spawnSync(
    process.execPath,
    [join(rootDir, 'scripts', 'sync.mjs'), targetDir, '--universal'],
    { cwd: rootDir, encoding: 'utf8' },
  );
  assert.equal(customMigration.status, 0, customMigration.stderr || customMigration.stdout);
  assert.equal(readFileSync(join(targetDir, 'scripts', 'adw.mjs'), 'utf8'), customLauncher);
  assert.ok(existsSync(join(targetDir, '.agents', 'skills', 'custom-skill', 'SKILL.md')));

  const wfText = readFileSync(join(targetDir, '.github', 'workflows', 'plan-check.yml'), 'utf8');
  assert.match(wfText, /reusable-plan-check\.yml@main/);
  const agentsText = readFileSync(join(targetDir, 'AGENTS.md'), 'utf8');
  assert.match(agentsText, /adw create <plan>/);

  const adwDoc = spawnSync(
    process.execPath,
    [join(rootDir, 'scripts', 'adw.mjs'), 'doctor', '--compact'],
    {
      cwd: targetDir,
      env: { ...process.env, ADW_REPO_ROOT: targetDir },
      encoding: 'utf8',
    },
  );
  assert.equal(adwDoc.status, 0, adwDoc.stderr || adwDoc.stdout);
  assert.match(adwDoc.stdout, /universal/);
});

test('universal sync migrates ticket-done.yml, removes obsolete scripts, and flags stale callers', async (t) => {
  const { findStaleTicketCliCallers, isValidPinRef } = await import('../sync.mjs');
  const rootDir = join(scripts, '..');
  const dir = mkdtempSync(join(tmpdir(), 'adw-univ-10-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '.github', 'workflows'), { recursive: true });
  mkdirSync(join(dir, 'scripts', 'hooks'), { recursive: true });
  writeFileSync(join(dir, 'scripts', 'ticket.config.json'), JSON.stringify({ prefix: 'TST', protectedBranches: ['main'], tracker: 'local' }));
  writeFileSync(join(dir, '.github', 'workflows', 'ticket-done.yml'), 'name: Old\nsteps:\n  - run: node scripts/ticket.mjs ci-done\n');
  writeFileSync(join(dir, 'scripts', 'hooks', 'adw-hook.mjs'), '// node scripts/ticket.mjs\n');
  writeFileSync(join(dir, 'scripts', 'install.ps1'), 'node scripts/ticket.mjs hook install\n');
  writeFileSync(join(dir, 'scripts', 'install.sh'), 'node scripts/ticket.mjs hook install\n');
  writeFileSync(join(dir, 'scripts', 'custom-caller.ps1'), 'node scripts/ticket.mjs status\n');

  assert.ok(findStaleTicketCliCallers(dir).includes('scripts/custom-caller.ps1'));
  const checkRes = spawnSync(process.execPath, [join(rootDir, 'scripts', 'sync.mjs'), dir, '--universal', '--check'], { encoding: 'utf8' });
  assert.equal(checkRes.status, 1);
  assert.match(checkRes.stdout, /\[STALE-CALLER\] .*scripts\/custom-caller\.ps1/);

  const applyRes = spawnSync(process.execPath, [join(rootDir, 'scripts', 'sync.mjs'), dir, '--universal'], { encoding: 'utf8' });
  assert.equal(applyRes.status, 0, applyRes.stderr || applyRes.stdout);
  assert.match(readFileSync(join(dir, '.github', 'workflows', 'ticket-done.yml'), 'utf8'), /reusable-ticket-done\.yml@main/);
  assert.ok(!existsSync(join(dir, 'scripts', 'hooks', 'adw-hook.mjs')));
  assert.ok(!existsSync(join(dir, 'scripts', 'install.ps1')));
  assert.ok(!existsSync(join(dir, 'scripts', 'install.sh')));
  assert.deepEqual(findStaleTicketCliCallers(dir), ['scripts/custom-caller.ps1']);

  const pinRes = spawnSync(process.execPath, [join(rootDir, 'scripts', 'sync.mjs'), dir, '--universal', '--pin', 'v10.0.0'], { encoding: 'utf8' });
  assert.equal(pinRes.status, 0, pinRes.stderr || pinRes.stdout);
  const pinnedPlanCheck = readFileSync(join(dir, '.github', 'workflows', 'plan-check.yml'), 'utf8');
  const pinnedTicketDone = readFileSync(join(dir, '.github', 'workflows', 'ticket-done.yml'), 'utf8');
  assert.match(pinnedPlanCheck, /reusable-plan-check\.yml@v10\.0\.0/);
  assert.match(pinnedPlanCheck, /with:\n      workflow-ref: 'v10\.0\.0'/);
  assert.match(pinnedTicketDone, /reusable-ticket-done\.yml@v10\.0\.0/);
  assert.match(pinnedTicketDone, /with:\n      workflow-ref: 'v10\.0\.0'/);
  for (const ref of ['null', 'true', '00123']) {
    assert.equal(isValidPinRef(ref), true);
    const scalarPinRes = spawnSync(process.execPath, [join(rootDir, 'scripts', 'sync.mjs'), dir, '--universal', '--pin', ref], { encoding: 'utf8' });
    assert.equal(scalarPinRes.status, 0, scalarPinRes.stderr || scalarPinRes.stdout);
    assert.match(readFileSync(join(dir, '.github', 'workflows', 'plan-check.yml'), 'utf8'), new RegExp(`workflow-ref: '${ref}'`));
    assert.match(readFileSync(join(dir, '.github', 'workflows', 'ticket-done.yml'), 'utf8'), new RegExp(`workflow-ref: '${ref}'`));
  }
  assert.equal(isValidPinRef('release./v1'), true);
  assert.equal(isValidPinRef(null), false);
  assert.equal(isValidPinRef(true), false);
  for (const ref of ['../bad', 'release//bad', '/leading', 'trailing/', 'foo.lock', '.hidden', 'a/.hidden', 'a/b.lock']) {
    assert.equal(isValidPinRef(ref), false, `expected invalid pin ref: ${ref}`);
    const badPinRes = spawnSync(process.execPath, [join(rootDir, 'scripts', 'sync.mjs'), dir, '--universal', '--pin', ref], { encoding: 'utf8' });
    assert.notEqual(badPinRes.status, 0, `expected CLI rejection for: ${ref}`);
  }
});
