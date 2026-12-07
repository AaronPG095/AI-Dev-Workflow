import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_KNOWN_COMMANDS = new Set([
  'new', 'create', 'start', 'prime', 'resume', 'tick', 'defer', 'pack',
  'review', 'check', 'pr', 'ship', 'merge', 'done', 'ci-done', 'status',
  'handoff', 'route', 'codex-audit', 'audit', 'improve', 'loop', 'stats',
  'recall', 'roadmap', 'eval', 'hook', 'sync', 'help', 'map', 'blueprint',
  'ready', 'lint', 'overview', 'open', 'adr', 'lesson', 'release', 'archive',
  'wt', 'doctor', 'takeover', 'exec', 'init', 'step'
]);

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

  const dirs = skillName
    ? [skillName]
    : fs.readdirSync(skillsRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();

  const results = dirs.map((name) =>
    evaluateSkillFile(path.join(skillsRoot, name, 'SKILL.md'), { knownCommands })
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
