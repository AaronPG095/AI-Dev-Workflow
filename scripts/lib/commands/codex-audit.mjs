import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, lstatSync, realpathSync, statSync, linkSync, renameSync } from 'node:fs';
import { join, basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { isUtf8 } from 'node:buffer';
import { homedir } from 'node:os';

const CORE_CODEX_PLUGINS = new Set([
  'github@openai-curated',
  'notion@openai-curated',
  'vercel@openai-curated',
  'codex-app-tools@openai-bundled',
]);

function codexTomlString(token) {
  if (token.startsWith('"')) {
    const normalized = token.replace(/\\U([0-9a-fA-F]{8})/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
    return JSON.parse(normalized);
  }
  return token.startsWith("'") ? token.slice(1, -1) : token;
}

const CODEX_TOML_KEY = /"(?:\\.|[^"\\])*"|'[^']*'|[\w-]+/;
const CODEX_TOML_SEGMENT = '(?:' + CODEX_TOML_KEY.source + ')';
const CODEX_TOML_PATH = CODEX_TOML_SEGMENT + '(?:\\s*\\.\\s*' + CODEX_TOML_SEGMENT + ')*';
const CODEX_TOML_TABLE = new RegExp('^\\s*(?:\\[\\s*(' + CODEX_TOML_PATH + ')\\s*\\]|\\[\\[\\s*(' + CODEX_TOML_PATH + ')\\s*\\]\\])\\s*(?:#.*)?$');
const CODEX_TOML_ASSIGNMENT = new RegExp('^\\s*(' + CODEX_TOML_PATH + ')[\\t ]*=[\\t ]*');

function inspectCodexToml(source, lean = false) {
  const lines = source.match(/[^\n]*\n|[^\n]+$/g) || [];
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const settings = { model: null, model_reasoning_effort: null };
  const plugins = new Map();
  const mcpServers = new Map();
  const unsupported = new Set();
  const parseKeys = (path) => path.match(new RegExp(CODEX_TOML_KEY, 'g')).map(codexTomlString);
  let table = [];
  let multiline;
  let depth = 0;

  for (const [index, rawLine] of lines.entries()) {
    const line = rawLine.replace(/\r?\n$/, '');
    if (!multiline && depth === 0) {
      const header = line.match(CODEX_TOML_TABLE);
      if (header) {
        table = parseKeys(header[1] ?? header[2]);
        const [group, name] = table;
        if (group === 'plugins' && name !== undefined) {
          if (!plugins.has(name)) plugins.set(name, { enabled: true });
          if (header[1] && table.length === 2) plugins.get(name).sectionIndex = index;
        }
        if (group === 'mcp_servers' && name !== undefined && !mcpServers.has(name)) mcpServers.set(name, { enabled: true });
        continue;
      }

      const assignment = line.match(CODEX_TOML_ASSIGNMENT);
      if (assignment) {
        const keys = [...table, ...parseKeys(assignment[1])];
        const [group, name, key] = keys;
        const value = line.slice(assignment[0].length);
        if (keys.length === 1 && Object.hasOwn(settings, group)) {
          const valueToken = value.match(/^("(?:\\.|[^"\\])*"|'[^']*')\s*(?:#.*)?$/)?.[1];
          if (valueToken) settings[group] = codexTomlString(valueToken);
        }
        if (group === 'mcp_servers' && name !== undefined) {
          if (!mcpServers.has(name)) mcpServers.set(name, { enabled: true });
          if (keys.length === 3 && key === 'enabled') {
            const bool = value.match(/^(true|false)\s*(?:#.*)?$/)?.[1];
            if (bool) mcpServers.get(name).enabled = bool === 'true';
          }
        }
        if ((group === 'plugins' && keys.length <= 2) || (group === 'mcp_servers' && keys.length === 1)) {
          unsupported.add(group);
        }
        if (group === 'plugins' && keys.length >= 3) {
          if (!plugins.has(name)) plugins.set(name, { enabled: true });
          if (keys.length === 3 && key === 'enabled') {
            const bool = value.match(/^(true|false)\s*(?:#.*)?$/)?.[1];
            if (bool) {
              const plugin = plugins.get(name);
              plugin.enabled = bool === 'true';
              plugin.flag = { index, offset: assignment[0].length, length: bool.length };
            } else {
              unsupported.add(group);
            }
          }
        }
      }
    }

    // Ignore header-like lines inside multiline strings, arrays, and inline tables.
    let remaining = line;
    while (remaining) {
      const tokens = multiline === '"""' ? /\\.|"{3,5}/
        : multiline === "'''" ? /'{3,5}/
        : /"""|'''|"(?:\\.|[^"\\])*"|'[^']*'|[#[\]{}]/;
      const match = tokens.exec(remaining);
      if (!match) break;
      const [token] = match;
      remaining = remaining.slice(match.index + token.length);
      if (multiline) {
        if (token.startsWith(multiline)) multiline = undefined;
      } else if (token === '#') {
        break;
      } else if (token === '"""' || token === "'''") {
        multiline = token;
      } else if (token === '[' || token === '{') {
        depth++;
      } else if (token === ']' || token === '}') {
        depth--;
      }
    }
  }

  const enabledPlugins = [];
  let disabledPluginCount = 0;
  for (const [name, entry] of plugins) {
    if (lean && entry.enabled && !CORE_CODEX_PLUGINS.has(name)) {
      if (entry.flag) {
        const { index, offset, length } = entry.flag;
        lines[index] = lines[index].slice(0, offset) + 'false' + lines[index].slice(offset + length);
      } else if (entry.sectionIndex !== undefined) {
        const header = lines[entry.sectionIndex];
        lines[entry.sectionIndex] = header.endsWith('\n')
          ? header + 'enabled = false' + (header.endsWith('\r\n') ? '\r\n' : '\n')
          : header + newline + 'enabled = false';
      } else {
        unsupported.add('plugins');
        continue;
      }
      entry.enabled = false;
    }
    if (entry.enabled) enabledPlugins.push(name);
    else disabledPluginCount++;
  }

  return {
    source: lines.join(''),
    unsupported,
    report: {
      ...settings,
      enabledPluginCount: enabledPlugins.length,
      enabledPlugins,
      disabledPluginCount,
      mcpServerCount: [...mcpServers.values()].filter((s) => s.enabled).length,
      mcpServers: [...mcpServers.entries()].filter(([, s]) => s.enabled).map(([name]) => name),
    },
  };
}

function countCodexSkills(root) {
  const visited = new Set();
  function count(dir) {
    if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return 0;
    const realDir = realpathSync(dir);
    if (visited.has(realDir)) return 0;
    visited.add(realDir);
    if (statSync(join(dir, 'SKILL.md'), { throwIfNoEntry: false })?.isFile()) return 1;
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => (entry.isDirectory() || entry.isSymbolicLink())
        && (!entry.name.startsWith('.') || entry.name === '.system'))
      .reduce((total, entry) => total + count(join(dir, entry.name)), 0);
  }
  return count(root);
}

function directSkillDirectories(root) {
  try {
    return new Set(readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== '.system')
      .map((entry) => entry.name));
  } catch {
    return new Set();
  }
}

function measureSkillMdBytes(root) {
  const visited = new Set();
  function measure(dir) {
    try {
      if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return 0;
      const realDir = realpathSync(dir);
      if (visited.has(realDir)) return 0;
      visited.add(realDir);
      const skillStat = statSync(join(dir, 'SKILL.md'), { throwIfNoEntry: false });
      if (skillStat?.isFile()) return skillStat.size;
      return readdirSync(dir, { withFileTypes: true })
        .filter((entry) => (entry.isDirectory() || entry.isSymbolicLink())
          && (!entry.name.startsWith('.') || entry.name === '.system'))
        .reduce((total, entry) => total + measure(join(dir, entry.name)), 0);
    } catch {
      return 0;
    }
  }
  return measure(root);
}

function codexDuplicateSkills(codexSkills, agentSkills) {
  const codexNames = directSkillDirectories(codexSkills);
  const agentNames = directSkillDirectories(agentSkills);
  return [...codexNames].filter((name) => agentNames.has(name)).sort((a, b) => a.localeCompare(b));
}

function writeCodexConfig(path, contents, mode, backup = false) {
  const staged = path + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(staged, contents, { flag: 'wx', mode });
    if (backup) linkSync(staged, path);
    else renameSync(staged, path);
  } finally {
    rmSync(staged, { force: true });
  }
}



export async function codexAudit(ctx) {
  const { opts, rest, fail } = ctx;
  const usage = 'usage: adw codex-audit [--apply --profile <lean|restore>] [--dedupe-skills] [--json]';
  const profileAt = rest.indexOf('--profile');
  const flags = rest.filter((_, index) => profileAt === -1 || index !== profileAt + 1);
  if (flags.some((flag) => !['--apply', '--profile', '--json', '--dedupe-skills'].includes(flag))
    || new Set(flags).size !== flags.length
    || (opts.apply ? !['lean', 'restore'].includes(opts.profile) : profileAt !== -1)) {
    fail(usage);
  }
  
  const home = process.env.HOME || process.env.USERPROFILE || homedir();
  const codexHome = process.env.CODEX_HOME || join(home, '.codex');
  const target = join(codexHome, 'config.toml');
  const backup = target + '.bak';
  const restore = opts.profile === 'restore';
  const sourcePath = restore ? backup : target;
  try {
    const original = readFileSync(sourcePath);
    if (!isUtf8(original)) fail('codex-audit requires a UTF-8 ' + basename(sourcePath));
    const { source, report, unsupported } = inspectCodexToml(original.toString('utf8'), opts.profile === 'lean');
    if (opts.profile === 'lean' && unsupported.has('plugins')) {
      fail('codex-audit: lean requires plugin sections or dotted enabled settings');
    }
    report.globalSkillCount = countCodexSkills(join(codexHome, 'skills'))
      + countCodexSkills(join(home, '.agents', 'skills'));
    const codexSkills = join(codexHome, 'skills');
    const agentSkills = join(home, '.agents', 'skills');
    report.duplicateSkills = codexDuplicateSkills(codexSkills, agentSkills);
    report.removedDuplicateSkills = [];
    if (opts.dedupeSkills) {
      for (const name of report.duplicateSkills) {
        const targetSkill = join(codexSkills, name);
        if (lstatSync(targetSkill, { throwIfNoEntry: false })?.isDirectory()) {
          rmSync(targetSkill, { recursive: true });
          report.removedDuplicateSkills.push(name);
        }
      }
      report.globalSkillCount = countCodexSkills(codexSkills) + countCodexSkills(agentSkills);
    }
    const globalSkillMdBytes = measureSkillMdBytes(codexSkills) + measureSkillMdBytes(agentSkills);
    const agentsMdPath = join(codexHome, 'AGENTS.md');
    report.agentsMdBytes = statSync(agentsMdPath, { throwIfNoEntry: false })?.size ?? 0;
    report.agentsMdLines = existsSync(agentsMdPath)
      ? readFileSync(agentsMdPath, 'utf8').split(/\r?\n/).length
      : 0;
    report.contextDiagnostic = {
      estimatedConfigBytes: {
        agentsMdBytes: report.agentsMdBytes,
        globalSkillMdBytes,
        totalEstimatedBytes: report.agentsMdBytes + globalSkillMdBytes,
      },
      mcpServerCount: report.mcpServerCount,
      observedInjectedTokens: 'UNKNOWN',
      basis: 'config-estimate-only',
    };
    report.warnings = [];
    for (const group of unsupported) report.warnings.push('Audit could not read some ' + group + ' settings in config.toml.');
    if (report.enabledPluginCount > 8) report.warnings.push('Turn-1 bloat: more than 8 enabled plugins.');
    if (report.globalSkillCount > 30) report.warnings.push('Diagnostic: more than 30 global skills (config count only; observed injected tokens UNKNOWN).');
    if (report.agentsMdLines > 60 || report.agentsMdBytes > 6144) {
      report.warnings.push('Turn-1 bloat: global AGENTS.md exceeds 60 lines / 6 KB.');
    }
  
    if (opts.apply) {
      const { mode } = statSync(sourcePath);
      const writeTarget = lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink()
        ? realpathSync(target)
        : target;
      if (restore) {
        writeCodexConfig(writeTarget, original, mode);
      } else {
        try {
          writeCodexConfig(backup, original, mode, true);
        } catch (error) {
          if (error.code !== 'EEXIST') throw error;
          if (!lstatSync(backup, { throwIfNoEntry: false })?.isFile()) {
            fail('codex-audit: config.toml.bak must be a regular file');
          }
        }
        if (source !== original.toString('utf8')) writeCodexConfig(writeTarget, source, mode);
      }
      report.appliedProfile = opts.profile;
    }
  
    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
      return;
    }
    if (report.appliedProfile) console.log('Applied profile: ' + report.appliedProfile);
    console.log('Model: ' + (report.model ?? '(unset)'));
    console.log('Model reasoning effort: ' + (report.model_reasoning_effort ?? '(unset)'));
    console.log('Enabled plugins (' + report.enabledPluginCount + '): ' + (report.enabledPlugins.join(', ') || '(none)'));
    console.log('Disabled plugins: ' + report.disabledPluginCount);
    console.log('MCP servers (' + report.mcpServerCount + '): ' + (report.mcpServers.join(', ') || '(none)'));
    console.log('Global skills: ' + report.globalSkillCount);
    console.log('Config estimate: ' + report.contextDiagnostic.estimatedConfigBytes.totalEstimatedBytes + ' bytes (observed injected tokens: UNKNOWN)');
    console.log('Duplicate skills: ' + (report.duplicateSkills.join(', ') || '(none)'));
    if (opts.dedupeSkills) console.log('Removed duplicate skills: ' + (report.removedDuplicateSkills.join(', ') || '(none)'));
    console.log('AGENTS.md bytes: ' + report.agentsMdBytes);
    for (const warning of report.warnings) console.log(warning);
  } catch (error) {
    if (error.code === 'ENOENT' && error.path === sourcePath) {
      fail('codex-audit: ' + (restore ? 'backup ' : '') + basename(sourcePath) + ' is missing');
    }
    fail('codex-audit failed (' + (error.code || 'could not parse config.toml') + ')');
  }
}
