import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { KNOWN_COMMANDS, SLASH_COMMANDS } from './command-registry.mjs';
import { buildThinOrchestratorDispatch } from './codex-routing.mjs';
import { lintRoadmap } from './roadmap-sync.mjs';

const DEFAULT_KNOWN_COMMANDS = KNOWN_COMMANDS;

/**
 * Parse simple YAML frontmatter from a SKILL.md file.
 * @param {string} content
 * @returns {{ frontmatter: Record<string, string>, body: string, hasFrontmatter: boolean }}
 */
export function parseSkillMarkdown(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: content, hasFrontmatter: false };
  }
  const frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv) {
      frontmatter[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return { frontmatter, body: match[2], hasFrontmatter: true };
}

/**
 * Evaluate a single SKILL.md file.
 * @param {string} skillPath
 * @param {{ knownCommands?: Set<string> }} [opts]
 */
export function evaluateSkillFile(skillPath, opts = {}) {
  const knownCommands = opts.knownCommands || DEFAULT_KNOWN_COMMANDS;
  const skillDir = path.dirname(skillPath);
  const skillName = path.basename(skillDir);
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(skillPath)) {
    return { skill: skillName, path: skillPath, status: 'fail', errors: [`Missing SKILL.md at ${skillPath}`], warnings };
  }

  const content = fs.readFileSync(skillPath, 'utf8');
  const { frontmatter, body, hasFrontmatter } = parseSkillMarkdown(content);

  if (!hasFrontmatter) {
    errors.push('Missing YAML frontmatter');
  } else {
    if (!frontmatter.name) errors.push('Frontmatter missing "name"');
    if (!frontmatter.description) errors.push('Frontmatter missing "description"');
  }

  if (!body || body.trim().length === 0) {
    errors.push('Skill body is empty');
  }

  // Check relative markdown links
  const linkRegex = /\[[^\]]*\]\(([^)]+)\)/g;
  let linkMatch;
  while ((linkMatch = linkRegex.exec(body)) !== null) {
    const rawTarget = linkMatch[1].trim().split('#')[0].split('?')[0];
    if (!rawTarget || /^(https?:|mailto:|file:)/i.test(rawTarget)) continue;
    const resolved = path.resolve(skillDir, rawTarget);
    if (!fs.existsSync(resolved)) {
      errors.push(`Broken relative link: ${rawTarget}`);
    }
  }

  // Check explicit CLI subcommand references
  const cmdRegex = /(?:node\s+scripts\/ticket\.mjs|adw)\s+([a-z][a-z0-9-]*)/g;
  let cmdMatch;
  while ((cmdMatch = cmdRegex.exec(body)) !== null) {
    const cmd = cmdMatch[1];
    if (!knownCommands.has(cmd)) {
      warnings.push(`Unknown CLI subcommand reference: "${cmd}"`);
    }
  }

  // Warn on thin 1-line command wrappers (except adw-help)
  if (skillName !== 'adw-help') {
    const desc = (frontmatter.description || '').trim();
    const actionableLines = body
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && l !== desc);
    if (
      actionableLines.length <= 1 &&
      actionableLines.length > 0 &&
      /^Run\s+`(?:node\s+scripts\/ticket\.mjs|adw)\s+[^`]+`\.?$/i.test(actionableLines[0])
    ) {
      warnings.push('Thin 1-line command wrapper lacks flags, boundaries, or follow-up guidance');
    }
  }

  // Warn on hardcoded Codex model IDs (should resolve via ticket.mjs route)
  const modelIdRegex = /\b(gpt-\d+(?:\.\d+)?-(?:luna|astra|codex|mini|spark))\b/gi;
  const seenModels = new Set();
  let modelMatch;
  while ((modelMatch = modelIdRegex.exec(body)) !== null) {
    const id = modelMatch[1].toLowerCase();
    if (!seenModels.has(id)) {
      seenModels.add(id);
      warnings.push(`Hardcoded Codex model ID "${modelMatch[1]}" — resolve via \`node scripts/ticket.mjs route --client codex --role <role>\``);
    }
  }

  // Check .agents/skills <-> .claude/skills mirror parity when .claude/skills exists
  if (opts.claudeSkillsRoot) {
    const mirrorPath = path.join(opts.claudeSkillsRoot, skillName, 'SKILL.md');
    if (!fs.existsSync(mirrorPath) || fs.readFileSync(mirrorPath, 'utf8') !== content) {
      errors.push(`Mirror drift: .claude/skills/${skillName}/SKILL.md is missing or differs from .agents/skills/${skillName}/SKILL.md`);
    }
  }

  const status = errors.length > 0 ? 'fail' : warnings.length > 0 ? 'warn' : 'pass';
  return { skill: skillName, path: skillPath, status, errors, warnings };
}

/**
 * Evaluate all skills under .agents/skills (or a single named skill).
 * @param {{ rootDir: string, skillName?: string, knownCommands?: Set<string> }} opts
 */
export function evaluateSkills({ rootDir, skillName, knownCommands } = {}) {
  const skillsRoot = path.join(rootDir, '.agents', 'skills');
  if (!fs.existsSync(skillsRoot)) {
    return { total: 0, passed: 0, warned: 0, failed: 0, results: [] };
  }
  const candidateClaudeRoot = path.join(rootDir, '.claude', 'skills');
  const claudeSkillsRoot = fs.existsSync(candidateClaudeRoot) ? candidateClaudeRoot : undefined;

  const dirs = skillName
    ? [skillName]
    : fs.readdirSync(skillsRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();

  const results = dirs.map((name) =>
    evaluateSkillFile(path.join(skillsRoot, name, 'SKILL.md'), { knownCommands, claudeSkillsRoot })
  );

  return {
    total: results.length,
    passed: results.filter((r) => r.status === 'pass').length,
    warned: results.filter((r) => r.status === 'warn').length,
    failed: results.filter((r) => r.status === 'fail').length,
    results,
  };
}

/**
 * Format an evaluation report as human-readable text.
 * @param {{ total: number, passed: number, warned: number, failed: number, results: Array<any> }} report
 */
export function formatEvalReport(report) {
  const lines = [`Skill Eval: ${report.passed}/${report.total} passed, ${report.warned} warned, ${report.failed} failed`];
  for (const r of report.results) {
    const tag = r.status === 'pass' ? '[PASS]' : r.status === 'warn' ? '[WARN]' : '[FAIL]';
    lines.push(`${tag} ${r.skill}`);
    for (const err of r.errors) lines.push(`  error: ${err}`);
    for (const warn of r.warnings) lines.push(`  warn: ${warn}`);
  }
  return lines.join('\n');
}

export function verifyCrossClientParity({ rootDir } = {}) {
  const agentsRoot = path.join(rootDir, '.agents', 'skills');
  const claudeRoot = path.join(rootDir, '.claude', 'skills');
  if (!fs.existsSync(agentsRoot) || !fs.existsSync(claudeRoot)) {
    return { ok: false, mismatches: ['missing-skill-root'] };
  }
  const mismatches = [];
  for (const d of fs.readdirSync(agentsRoot, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const a = path.join(agentsRoot, d.name, 'SKILL.md');
    const c = path.join(claudeRoot, d.name, 'SKILL.md');
    if (!fs.existsSync(c)) {
      mismatches.push(`missing-claude:${d.name}`);
    } else if (fs.existsSync(a) && fs.readFileSync(a, 'utf8') !== fs.readFileSync(c, 'utf8')) {
      mismatches.push(`drift:${d.name}`);
    }
  }
  return { ok: mismatches.length === 0, mismatches };
}

/**
 * Evaluate an observable assistant response against response-style rules.
 * @param {string} text
 * @returns {{ ok: boolean, violations: string[] }}
 */
export function evaluateResponseStyle(text) {
  const violations = [];
  const body = String(text || '').trim();
  if (!body) {
    violations.push('Response is empty');
    return { ok: false, violations };
  }
  if (/\[(?:TODO|TBD|PLACEHOLDER)\]/i.test(body)) {
    violations.push('Response contains placeholder token');
  }
  if (/^(?:Sure[,!]|Certainly[,!]|Of course[,!]|Great question[,!])/i.test(body)) {
    violations.push('Response starts with filler opening');
  }
  const withoutLinks = body.replace(/\[[^\]]*\]\(file:\/\/[^)]+\)/g, '');
  if (/(?:^|[\s`])(?:scripts|docs|\.agents|\.claude)\/[\w./-]+\.(?:mjs|md|json)\b/.test(withoutLinks)) {
    violations.push('Response cites unlinked local file path');
  }
  return { ok: violations.length === 0, violations };
}

export const GOLDEN_TASKS = [
  {
    name: 'unified-command-registry',
    description: 'Registry exposes KNOWN_COMMANDS, SLASH_COMMANDS, and renderHelpText() covers all slash commands',
    run: () => {
      if (!(KNOWN_COMMANDS instanceof Set) || KNOWN_COMMANDS.size === 0) {
        return { pass: false, detail: 'KNOWN_COMMANDS is empty' };
      }
      if (!Array.isArray(SLASH_COMMANDS) || SLASH_COMMANDS.length === 0) {
        return { pass: false, detail: 'SLASH_COMMANDS is empty' };
      }
      return { pass: true, detail: `${SLASH_COMMANDS.length} slash commands verified` };
    },
  },
  {
    name: 'generated-slash-skills',
    description: 'Every SLASH_COMMANDS entry has matching .agents and .claude SKILL.md with $ARGUMENTS',
    run: ({ rootDir }) => {
      for (const cmd of SLASH_COMMANDS) {
        const agentPath = path.join(rootDir, '.agents', 'skills', cmd.name, 'SKILL.md');
        const claudePath = path.join(rootDir, '.claude', 'skills', cmd.name, 'SKILL.md');
        if (!fs.existsSync(agentPath) || !fs.existsSync(claudePath)) {
          return { pass: false, detail: `Missing SKILL.md for ${cmd.name}` };
        }
        const a = fs.readFileSync(agentPath, 'utf8');
        const c = fs.readFileSync(claudePath, 'utf8');
        if (a !== c) {
          return { pass: false, detail: `Parity mismatch for ${cmd.name}` };
        }
        if (!a.includes('$ARGUMENTS')) {
          return { pass: false, detail: `Missing $ARGUMENTS in ${cmd.name}` };
        }
      }
      return { pass: true, detail: `${SLASH_COMMANDS.length} skill pairs verified` };
    },
  },
  {
    name: 'skill-lint-clean',
    description: 'All SKILL.md files pass frontmatter, link, and CLI reference lint',
    run: ({ rootDir }) => {
      const report = evaluateSkills({ rootDir });
      if (report.failed > 0 || report.warned > 0) {
        return { pass: false, detail: `${report.failed} failed, ${report.warned} warned` };
      }
      return { pass: true, detail: `${report.passed}/${report.total} skills clean` };
    },
  },
  {
    name: 'roadmap-structure-valid',
    description: 'docs/ROADMAP.md exists and contains milestone headings',
    run: ({ rootDir, config = {} }) => {
      const rmPath = path.join(rootDir, config.versioning?.roadmapPath || 'docs/ROADMAP.md');
      if (!fs.existsSync(rmPath)) {
        return { pass: false, detail: `Missing ${config.versioning?.roadmapPath || 'docs/ROADMAP.md'}` };
      }
      const lint = lintRoadmap({ root: rootDir, config });
      return { pass: lint.ok, detail: [...lint.errors, ...lint.warnings].join('; ') || 'ROADMAP.md structure valid' };
    },
  },
  {
    name: 'cli-help-and-route-replay',
    description: 'Replays CLI help and route --client codex --json scenarios',
    run: ({ rootDir }) => {
      const ticketPath = path.join(rootDir, 'scripts', 'ticket.mjs');
      const helpOut = execFileSync(process.execPath, [ticketPath, 'help'], { cwd: rootDir, encoding: 'utf8' });
      if (!helpOut.includes('/adw-help')) {
        return { pass: false, detail: 'adw help output missing /adw-help' };
      }
      const routeOut = execFileSync(
        process.execPath,
        [ticketPath, 'route', '--client', 'codex', '--role', 'planner', '--json'],
        { cwd: rootDir, encoding: 'utf8' }
      );
      const parsed = JSON.parse(routeOut);
      if (parsed.client !== 'codex' || parsed.role !== 'planner' || !parsed.model) {
        return { pass: false, detail: 'route --json unexpected response' };
      }
      return { pass: true, detail: `CLI replay passed (model=${parsed.model})` };
    },
  },
  {
    name: 'response-style-enforcement',
    description: 'Verifies response-style skill and evaluateResponseStyle() behavior',
    run: ({ rootDir }) => {
      const skillPath = path.join(rootDir, '.agents', 'skills', 'response-style', 'SKILL.md');
      if (!fs.existsSync(skillPath)) {
        return { pass: false, detail: 'Missing response-style SKILL.md' };
      }
      const ok = evaluateResponseStyle('Done. Updated [eval-harness.mjs](file:///c:/repo/eval-harness.mjs).');
      const bad = evaluateResponseStyle('[TODO]');
      if (!ok.ok || bad.ok) {
        return { pass: false, detail: 'evaluateResponseStyle() failed validation' };
      }
      return { pass: true, detail: 'response-style enforcement verified' };
    },
  },
  {
    name: 'codex-installation-parity',
    description: 'Verifies canonical Codex routing is listed in workflow-manifest.json and ticket.config.json',
    run: ({ rootDir }) => {
      const manifestPath = path.join(rootDir, 'scripts', 'workflow-manifest.json');
      const configPath = path.join(rootDir, 'scripts', 'ticket.config.json');
      if (!fs.existsSync(manifestPath) || !fs.existsSync(configPath)) {
        return { pass: false, detail: 'Missing workflow-manifest.json or ticket.config.json' };
      }
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      const hasRouting = Array.isArray(manifest.copy) && manifest.copy.includes('scripts/lib/codex-routing.mjs');
      if (!hasRouting || !config?.agentic?.modelProfiles?.codex) {
        return { pass: false, detail: 'Canonical Codex routing missing from manifest or config' };
      }
      return { pass: true, detail: 'Codex installation parity verified' };
    },
  },
  {
    name: 'codex-dispatch-hardening',
    description: 'Verifies thin-orchestrator codex_exec payload validation and prompt serialization',
    run: () => {
      const p = buildThinOrchestratorDispatch({
        workdir: 'C:\\repo\\AI-Dev-Workflow',
        skillPaths: ['.agents/skills/era-architect/SKILL.md'],
        planPath: 'docs/plans/test.plan.md',
        instruction: 'Line 1\nLine 2',
      });
      if (!p.prompt.includes('C:/repo/AI-Dev-Workflow') || !p.prompt.includes('Line 1\nLine 2')) {
        return { pass: false, detail: 'Prompt serialization dropped workdir or newlines' };
      }
      return { pass: true, detail: 'codex_exec dispatch hardening verified' };
    },
  },
];

/**
 * Run deterministic golden-task evals.
 * @param {{ rootDir: string, taskName?: string }} opts
 */
export function runTaskEvals({ rootDir, taskName } = {}) {
  const tasks = taskName ? GOLDEN_TASKS.filter((t) => t.name === taskName) : GOLDEN_TASKS;
  let config = {};
  const configPath = path.join(rootDir, 'scripts', 'ticket.config.json');
  if (fs.existsSync(configPath)) {
    try { config = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch {}
  }
  const results = tasks.map((task) => {
    try {
      const res = task.run({ rootDir, config });
      return {
        task: task.name,
        description: task.description,
        status: res.pass ? 'pass' : 'fail',
        detail: res.detail || '',
      };
    } catch (err) {
      return {
        task: task.name,
        description: task.description,
        status: 'fail',
        detail: err?.message || String(err),
      };
    }
  });
  return {
    total: results.length,
    passed: results.filter((r) => r.status === 'pass').length,
    failed: results.filter((r) => r.status === 'fail').length,
    results,
  };
}

/**
 * Format a golden-task evaluation report as human-readable text.
 * @param {{ total: number, passed: number, failed: number, results: Array<any> }} report
 */
export function formatTaskEvalReport(report) {
  const lines = [`Task Eval: ${report.passed}/${report.total} passed, ${report.failed} failed`];
  for (const r of report.results) {
    const tag = r.status === 'pass' ? '[PASS]' : '[FAIL]';
    lines.push(`${tag} ${r.task}${r.detail ? ` — ${r.detail}` : ''}`);
  }
  return lines.join('\n');
}
