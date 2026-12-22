import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { listFilesRel } from './invariants-lint.mjs';
import { section, findCheckboxes, countOpenQuestions } from './markdown-plan.mjs';

/**
 * Create plan quality-gate helpers (`checkAppetite`, `runInvariants`, `lintPlan`)
 * extracted from `scripts/ticket.mjs`.
 */
export function createPlanQuality({
  repoRoot,
  config,
  git,
  defaultAppetite,
  impacts,
  parseDependsOn,
  resolveDependencyState,
  getCommands,
}) {
  function checkAppetite(plan, base, head, dir = repoRoot) {
    const level = (plan.meta.appetite || '').trim().toUpperCase();
    if (!level || !Object.hasOwn(defaultAppetite, level)) return null;
    const limits = {
      ...defaultAppetite[level],
      ...(config.appetite?.[level] || {}),
    };
    if (!base) {
      return {
        appetite: level,
        files: 0,
        lines: 0,
        maxFiles: limits.maxFiles,
        maxLines: limits.maxLines,
        exceeded: false,
      };
    }
    const numstat = git(
      [
        'diff',
        '--numstat',
        '--no-renames',
        base,
        ...(head ? [head] : []),
        '--',
        '.',
        `:(exclude)${config.plansDir}`,
      ],
      { allowFail: true, cwd: dir },
    );
    let files = 0;
    let lines = 0;
    for (const row of numstat.split('\n').filter(Boolean)) {
      const [added, deleted] = row.split('\t');
      files++;
      if (added !== '-' && deleted !== '-') {
        lines += Number(added) + Number(deleted);
      }
    }
    return {
      appetite: level,
      files,
      lines,
      maxFiles: limits.maxFiles,
      maxLines: limits.maxLines,
      exceeded: files > limits.maxFiles || lines > limits.maxLines,
    };
  }

  function runInvariants(cfg = config, dir = repoRoot, tree) {
    const inv = cfg.invariants;
    if (!inv || typeof inv !== 'object') {
      return { total: 0, passed: true, failures: [] };
    }
    let total = 0;
    const failures = [];
    const blobs = tree && new Map(git(['ls-tree', '-r', '-l', '-z', tree], {
      cwd: dir, maxBuffer: 64 * 1024 * 1024,
    }).split('\0').flatMap((entry) => {
      const match = entry.match(/^100(?:644|755) blob [\da-f]+\s+(\d+)\t([\s\S]+)$/);
      return match ? [[match[2], Number(match[1])]] : [];
    }));
    const treeFiles = blobs && [...blobs.keys()];
    const hasFile = (path) => blobs ? blobs.has(path) : existsSync(join(dir, path));
    const readText = (path) => tree
      ? git(['show', `${tree}:${path}`], {
        cwd: dir, trim: false, maxBuffer: Math.max(1024 * 1024, blobs.get(path) + 64),
      })
      : readFileSync(join(dir, path), 'utf8');
    const filesUnder = (path) => {
      if (!treeFiles) return listFilesRel(join(dir, path));
      return treeFiles.filter((file) => file.startsWith(path)).map((file) => file.slice(path.length));
    };

    if (Array.isArray(inv.mirrorDirs)) {
      for (const pair of inv.mirrorDirs) {
        if (!Array.isArray(pair) || pair.length !== 2) continue;
        total++;
        const [dirA, dirB] = pair;
        const [prefixA, prefixB] = pair.map((path) => {
          const relativeDir = relative(dir, join(dir, path)).replace(/\\/g, '/');
          return relativeDir ? `${relativeDir}/` : '';
        });
        const filesA = filesUnder(prefixA);
        const filesB = filesUnder(prefixB);
        const all = new Set([...filesA, ...filesB]);
        for (const rel of all) {
          const pA = prefixA + rel;
          const pB = prefixB + rel;
          if (!hasFile(pA)) {
            failures.push(`mirrorDirs (${dirA} <-> ${dirB}): missing in ${dirA}: ${rel}`);
          } else if (!hasFile(pB)) {
            failures.push(`mirrorDirs (${dirA} <-> ${dirB}): missing in ${dirB}: ${rel}`);
          } else {
            const a = readText(pA).replace(/\r\n/g, '\n');
            const b = readText(pB).replace(/\r\n/g, '\n');
            if (a !== b) {
              failures.push(`mirrorDirs (${dirA} <-> ${dirB}): content differs for ${rel}`);
            }
          }
        }
      }
    }

    if (inv.readmeCliSync) {
      total++;
      if (!hasFile('README.md')) {
        failures.push('readmeCliSync: README.md is missing');
      } else {
        const readme = readText('README.md');
        const excluded = new Set([
          'ci-check',
          'ci-done',
          ...(Array.isArray(inv.readmeCliExclude) ? inv.readmeCliExclude : []),
        ]);
        for (const cmd of Object.keys(getCommands())) {
          if (excluded.has(cmd)) continue;
          if (!new RegExp(`\\b${cmd}\\b`).test(readme)) {
            failures.push(`readmeCliSync: CLI command "${cmd}" is not documented in README.md`);
          }
        }
      }
    }

    if (inv.zeroDependencies) {
      total++;
      if (hasFile('package.json')) {
        try {
          const pkg = JSON.parse(readText('package.json'));
          const deps = Object.keys(pkg.dependencies || {});
          const devDeps = Object.keys(pkg.devDependencies || {});
          if (deps.length || devDeps.length) {
            failures.push(
              `zeroDependencies: package.json declares dependencies (${[...deps, ...devDeps].join(', ')})`,
            );
          }
        } catch (err) {
          failures.push(`zeroDependencies: invalid package.json (${err.message})`);
        }
      }
    }

    if (Array.isArray(inv.noSecretsPatterns) && inv.noSecretsPatterns.length) {
      total++;
      const exclude = new Set(Array.isArray(inv.excludePaths) ? inv.excludePaths : []);
      const tracked = treeFiles || git(['ls-files', '-z'], { allowFail: true, cwd: dir })
        .split('\0').filter(Boolean);
      const regexes = inv.noSecretsPatterns.map((p) => new RegExp(p));
      for (const file of tracked) {
        if (exclude.has(file.replace(/\\/g, '/')) || !hasFile(file)) continue;
        let textContent = '';
        try {
          textContent = readText(file);
        } catch (error) {
          if (tree) failures.push(`noSecretsPatterns: could not inspect committed file ${file}: ${error.code || 'read failure'}`);
          continue;
        }
        const lines = textContent.split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes('invariant-ignore')) continue;
          for (const re of regexes) {
            if (re.test(lines[i])) {
              failures.push(`noSecretsPatterns: potential secret in ${file}:${i + 1}`);
              break;
            }
          }
        }
      }
    }

    if (Array.isArray(inv.customChecks)) {
      for (const checkItem of inv.customChecks) {
        if (!checkItem || !checkItem.cmd) continue;
        total++;
        const res = spawnSync(checkItem.cmd, {
          cwd: dir,
          shell: true,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        if (res.status !== 0) {
          failures.push(
            `customCheck "${checkItem.name || checkItem.cmd}" failed (exit ${res.status ?? 1})`,
          );
        }
      }
    }

    return { total, passed: failures.length === 0, failures };
  }

  function lintPlan(plan) {
    const errors = [];
    const warnings = [];
    const cleanBody = plan.body.replace(/<!--[\s\S]*?-->/g, '');
    const placeholderRe = /<(?:2-3 sentences:[^>]*|Compacted research:[^>]*|Unresolved assumptions[^>]*|Observable outcome|Checkable outcome|Step|Pre-mortem:[^>]*|What could go wrong[^>]*|What this plan deliberately[^>]*|Hypothesis:[^>]*|Time-boxed findings[^>]*)>/i;
    const hasPlaceholder = (textVal) =>
      placeholderRe.test(
        String(textVal || '').replace(/```[\s\S]*?```|`[^`\n]*`/g, ''),
      );

    for (const heading of ['Summary', 'Acceptance criteria', 'Steps']) {
      const content = section(cleanBody, heading);
      if (!content) {
        errors.push(`Section "## ${heading}" is empty or missing.`);
      } else if (hasPlaceholder(content)) {
        errors.push(`Section "## ${heading}" still contains template placeholder text.`);
      }
    }
    const isSpike = /^Plan\s*-\s*Spike:/i.test(plan.meta.title || '');
    if (isSpike) {
      const hyp = section(cleanBody, 'Hypothesis');
      if (!hyp) {
        errors.push('Section "## Hypothesis" is empty or missing for Spike plan.');
      } else if (hasPlaceholder(hyp)) {
        errors.push('Section "## Hypothesis" still contains template placeholder text.');
      }
      const spikeAppetite = (plan.meta.appetite || '').trim().toUpperCase();
      if (!spikeAppetite || spikeAppetite === 'L') {
        warnings.push('Spike plans should be time-boxed with appetite S or M.');
      }
    }
    for (const heading of ['Risks', 'Out of scope']) {
      const content = section(cleanBody, 'Risks' === heading ? 'Risks' : heading);
      if (!content) {
        warnings.push(`Section "## ${heading}" is empty or missing.`);
      } else if (hasPlaceholder(content)) {
        errors.push(`Section "## ${heading}" still contains template placeholder text.`);
      }
    }
    const ctxContent = section(cleanBody, 'Context');
    if (ctxContent && hasPlaceholder(ctxContent)) {
      errors.push('Section "## Context" still contains template placeholder text.');
    }

    const openQ = countOpenQuestions(plan.body);
    if (openQ > 0) {
      errors.push(`Section "## Open questions" has ${openQ} unresolved item(s).`);
    }
    const blueprintRef = (plan.meta.blueprint || '').trim();
    if (blueprintRef && !existsSync(resolve(repoRoot, blueprintRef))) {
      errors.push(`Frontmatter "blueprint" references missing file: ${blueprintRef}`);
    }
    if (parseDependsOn(plan).length > 0) {
      const depState = resolveDependencyState(plan);
      if (depState.missing.length > 0) {
        errors.push(
          `dependsOn references missing plan(s): ${depState.missing.join(', ')}`,
        );
      }
      if (depState.cycle) {
        errors.push('dependsOn contains a circular dependency.');
      }
    }
    if (
      plan.meta.impact &&
      !impacts.includes(plan.meta.impact.trim().toLowerCase())
    ) {
      errors.push(
        `Frontmatter "impact" must be one of ${impacts.join(', ')} (got "${plan.meta.impact}").`,
      );
    }
    if (config.versioning?.enabled && config.versioning?.requireVersionOnPlans) {
      if (!plan.meta.version || !plan.meta.version.trim()) {
        errors.push(
          'Frontmatter "version" is required when versioning.requireVersionOnPlans is enabled.',
        );
      }
      if (
        !plan.meta.impact ||
        !impacts.includes(plan.meta.impact.trim().toLowerCase())
      ) {
        errors.push(
          `Frontmatter "impact" is required when versioning.requireVersionOnPlans is enabled (${impacts.join(', ')}).`,
        );
      }
    }

    const { items } = findCheckboxes(cleanBody);
    const criteriaItems = items.filter(
      (it) => it.section.toLowerCase() === 'acceptance criteria',
    );
    const stepsText = section(cleanBody, 'Steps');
    const taskVerbRe = /^(?:implement|add|create|update|refactor|write|build|wire|move|delete|remove)\b/i;
    const vagueRe = /\b(?:robust|properly|cleanly|efficiently|seamlessly|all edge cases|appropriately)\b/i;

    const acIds = [];
    for (const item of criteriaItems) {
      const core = item.text
        .replace(/\s+(?:verified(?:\((?:test|cmd|manual|inspect)\))?|deferred):.*$/i, '')
        .trim();
      const idMatch = core.match(/^(AC\d+)\s*:\s*(.*)$/i);
      const id = idMatch ? idMatch[1].toUpperCase() : null;
      if (id) acIds.push(id);
      const bodyText = (idMatch ? idMatch[2] : core).trim();
      if (taskVerbRe.test(bodyText)) {
        warnings.push(
          `Acceptance criterion phrased as task verb instead of observable outcome: "${core.slice(0, 70)}"`,
        );
      }
      if (vagueRe.test(bodyText)) {
        warnings.push(
          `Acceptance criterion uses vague/unbounded wording: "${core.slice(0, 70)}"`,
        );
      }
    }

    const uncoveredAc = acIds.filter(
      (id) => !new RegExp(`\\b${id}\\b`, 'i').test(stepsText),
    );
    for (const id of uncoveredAc) {
      warnings.push(`Acceptance criterion ${id} is not referenced by any step in "## Steps".`);
    }

    return {
      ok: errors.length === 0,
      errors,
      warnings,
      uncoveredAc,
    };
  }

  return { checkAppetite, runInvariants, lintPlan };
}
