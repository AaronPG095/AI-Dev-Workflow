export async function init(ctx) {
  const { opts, rest, fail, git, process, resolve, basename, join, existsSync, readFileSync, homedir, dirname, statSync, lstatSync, workflowRoot, spawnSync, mkdirSync, writeFileSync, renderRoadmap, here } = ctx;
  const catalog = [
    { slug: 'context-gatekeeper', label: 'Context-Gatekeeper-MCP', aliases: [] },
    { slug: 'local-llm-router', label: 'Local-LLM-Router-Proxy', aliases: ['llm-router'] },
    { slug: 'mcp-audit', label: 'MCP-Audit', aliases: [] },
    { slug: 'durable-workflow-engine', label: 'Durable-Workflow-Engine', aliases: [] },
    { slug: 'adw-mcp', label: 'adw-mcp', aliases: [] },
  ];
  for (const [flag, value] of [['--prefix', opts.prefix], ['--tools', opts.tools]]) {
    if (rest.includes(flag) && (!value || value.startsWith('--'))) fail(`${flag} requires a value`);
    if (rest.filter((arg) => arg === flag).length > 1) fail(`${flag} may be supplied once`);
  }
  const unknown = rest.find((arg) => arg.startsWith('--') && !['--prefix', '--tools', '--non-interactive'].includes(arg));
  if (unknown) fail(`unknown init option ${unknown}`);
  if (opts.files.length) fail(`unexpected init argument ${opts.files[0]}`);
  const requestedRoot = process.env.ADW_REPO_ROOT || process.cwd();
  const gitRoot = git(['rev-parse', '--show-toplevel'], { cwd: requestedRoot, allowFail: true });
  if (!gitRoot) fail('init must run inside a Git repository');
  const root = resolve(gitRoot);
  const configFile = join(root, 'scripts', 'ticket.config.json');
  const prior = existsSync(configFile) ? JSON.parse(readFileSync(configFile, 'utf8')) : null;
  const folderSlug = basename(root).normalize('NFKD').replace(/[^a-z0-9]/gi, '').toUpperCase();
  const defaultPrefix = folderSlug || 'PROJ';
  const prefix = opts.prefix === undefined ? (prior?.prefix || defaultPrefix) : String(opts.prefix).trim().toUpperCase();
  if ((opts.prefix !== undefined || !prior) && !/^[A-Z0-9]+$/.test(prefix)) fail('--prefix must contain only uppercase letters or digits');
  const normalizeName = (name) => name.toLowerCase().replace(/[\s_]+/g, '-');
  const aliases = new Map(catalog.flatMap((tool) =>
    [tool.slug, tool.label, ...tool.aliases].map((name) => [normalizeName(name), tool.slug]),
  ));
  const normalizeTools = (value) => {
    if (value === 'all') return catalog.map((tool) => tool.slug);
    if (value === 'none') return [];
    const entries = String(value).split(',').map((entry) => entry.trim());
    const chosen = entries.map((entry) => aliases.get(normalizeName(entry)));
    if (!entries.length || entries.some((entry) => !entry) || chosen.some((slug) => !slug) || new Set(chosen).size !== chosen.length) {
      fail(`--tools must be all, none, or a comma-separated selection of: ${catalog.map((tool) => tool.slug).join(', ')}`);
    }
    return chosen;
  };
  const existingTools = Array.isArray(prior?.adjacentTools) ? prior.adjacentTools : [];
  const codexHome = process.env.CODEX_HOME || join(homedir(), '.codex');
  const geminiHome = join(homedir(), '.gemini');
  const globalConfigs = [join(geminiHome, 'config', 'mcp_config.json'), join(geminiHome, 'settings.json'), join(codexHome, 'config.toml')]
    .map((path) => {
      try { return normalizeName(readFileSync(path, 'utf8')); }
      catch { return ''; }
    });
  const detected = new Set(catalog.filter(({ label, slug, aliases: toolAliases }) =>
    statSync(join(dirname(root), label), { throwIfNoEntry: false })?.isDirectory() ||
    [label, slug, ...toolAliases].some((name) => globalConfigs.some((text) => text.includes(normalizeName(name)))),
  ).map(({ slug }) => slug));
  let selected = opts.tools === undefined ? null : normalizeTools(String(opts.tools).trim().toLowerCase());
  if (selected === null) {
    const rows = catalog.map((tool) => `| ${tool.label} | ${tool.slug} | ${detected.has(tool.slug) ? 'Detected' : 'Not detected'} | \`adw init --tools ${tool.slug}\` |`);
    console.log(['| Tool | Slug | Detection | Command |', '|---|---|---|---|', ...rows].join('\n'));
    console.log(`Choose all with: adw init --tools all`);
    console.log('Choose none with: adw init --tools none');
  }
  if (selected === null && !opts.nonInteractive && process.stdin.isTTY && !process.stdin.destroyed && !process.stdin.readableEnded) {
    const { createInterface } = await import('node:readline/promises');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const answer = await rl.question(`Optional tools [${existingTools.join(', ')}] (${catalog.map((tool) => tool.slug).join(', ')}, all, or none): `);
      if (answer.trim()) selected = normalizeTools(answer.trim().toLowerCase());
    } finally { rl.close(); }
  }
  const docs = join(root, 'docs');
  const roadmapPath = join(docs, 'ROADMAP.md');
  const hasRoadmap = lstatSync(roadmapPath, { throwIfNoEntry: false });
  let template;
  if (!hasRoadmap) {
    const docsEntry = lstatSync(docs, { throwIfNoEntry: false });
    if (docsEntry && !docsEntry.isDirectory()) fail('init needs a local docs directory for docs/ROADMAP.md');
    const localTemplate = join(docs, '_ROADMAP.template.md');
    template = readFileSync(existsSync(localTemplate) ? localTemplate : join(workflowRoot, 'docs', '_ROADMAP.template.md'), 'utf8');
  }
  const syncPath = join(workflowRoot, 'scripts', 'sync.mjs');
  const syncArgs = [syncPath, root, '--universal', '--ensure-bridges', '--bootstrap', '--init-prefix', prefix];
  const syncResult = spawnSync(process.execPath, syncArgs, { cwd: root, stdio: 'inherit' });
  if (syncResult.status !== 0) fail(`sync failed: ${syncResult.error?.message || `exit ${syncResult.status}`}`);
  const cfg = JSON.parse(readFileSync(configFile, 'utf8'));
  if (selected !== null && (!Array.isArray(cfg.adjacentTools) || JSON.stringify(cfg.adjacentTools) !== JSON.stringify(selected))) {
    cfg.adjacentTools = selected;
    writeFileSync(configFile, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  }
  if (template !== undefined) {
    mkdirSync(docs, { recursive: true });
    const text = renderRoadmap(template, cfg.prefix, cfg.versioning)
      .replaceAll('node scripts/ticket.mjs release closeout', 'adw release closeout');
    try { writeFileSync(roadmapPath, text, { encoding: 'utf8', flag: 'wx' }); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  const hook = spawnSync(process.execPath, [join(here, 'ticket.mjs'), 'hook', 'install', '--preserve-existing'], {
    cwd: root, env: { ...process.env, ADW_REPO_ROOT: root }, stdio: 'inherit',
  });
  if (hook.status !== 0) fail(`hook install failed: ${hook.error?.message || `exit ${hook.status}`}`);
  const normDir = (p) => (process.platform === 'win32' ? resolve(p).toLowerCase() : resolve(p));
  const localCfgPath = join(workflowRoot, 'scripts', 'ticket.config.local.json');
  const repoName = basename(root);
  if (
    existsSync(localCfgPath) &&
    normDir(dirname(root)) === normDir(dirname(workflowRoot)) &&
    normDir(root) !== normDir(workflowRoot)
  ) {
    try {
      const localCfg = JSON.parse(readFileSync(localCfgPath, 'utf8'));
      const known = Array.isArray(localCfg.knownRepos) ? localCfg.knownRepos : [];
      if (!known.includes(repoName)) {
        localCfg.knownRepos = [...known, repoName];
        writeFileSync(localCfgPath, `${JSON.stringify(localCfg, null, 2)}\n`, 'utf8');
        console.log(`Registered ${repoName} in workflow knownRepos.`);
      }
    } catch {}
  }
  console.log(`Initialized ${repoName} (prefix ${cfg.prefix}); docs/ROADMAP.md ready.`);
  if (selected !== null) {
    console.log(`Optional tools selected: ${selected.length ? selected.join(', ') : 'none'}.`);
    console.log(`Detected tools: ${catalog.filter((tool) => detected.has(tool.slug)).map((tool) => tool.slug).join(', ') || 'none'}.`);
  }
}
