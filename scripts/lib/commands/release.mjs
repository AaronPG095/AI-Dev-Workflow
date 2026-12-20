import fs from 'node:fs';

/**
 * Idempotently update the `**Release status:**` line in README.md when a milestone ships.
 */
export function updateReadmeMilestone({ readmePath, version, goal = '' } = {}) {
  if (!readmePath || !version || !fs.existsSync(readmePath)) return { updated: false };
  const raw = fs.readFileSync(readmePath, 'utf8');
  const nextLine = `**Release status:** \`${version}\` is shipped${goal ? ` — ${goal}` : '.'}`;
  const updated = /\*\*Release status:\*\*[^\r\n]*/.test(raw)
    ? raw.replace(/\*\*Release status:\*\*[^\r\n]*/, nextLine)
    : `${raw.trimEnd()}\n\n${nextLine}\n`;
  if (updated !== raw) {
    fs.writeFileSync(readmePath, updated, 'utf8');
    return { updated: true, line: nextLine };
  }
  return { updated: false, line: nextLine };
}

export async function release(ctx) {
  const { opts, config, repoRoot, today, existsSync, fail, readFileSync, writeFileSync, mkdirSync, dirname, join, renderRoadmap, openInEditor, scanPlansIncludingArchive, git, findCheckboxes, parsePlanTypeFromMeta, section, basename } = ctx;
  const rawSub = (opts.files[0] || '').trim().toLowerCase();
  const isKnownSub = ['status', 'notes', 'closeout', 'init'].includes(rawSub);
  const sub = isKnownSub ? rawSub : 'status';
  const verArg = isKnownSub
    ? opts.files[1] || opts.version || ''
    : opts.files[0] || opts.version || '';
  
  const verCfg = config.versioning || {};
  const tagPrefix = verCfg.tagPrefix ?? 'v';
  const roadmapRel = (verCfg.roadmapPath || 'docs/ROADMAP.md').replace(/\\/g, '/');
  const roadmapFull = join(repoRoot, roadmapRel);
  const changelogRel = (verCfg.changelogPath || 'CHANGELOG.md').replace(/\\/g, '/');
  const changelogFull = join(repoRoot, changelogRel);
  
  const normalizeVer = (v) =>
    String(v || '')
      .trim()
      .replace(/^v(?=\d)/i, '');
  
  if (sub === 'init') {
    if (existsSync(roadmapFull) && !opts.force) {
      fail(`${roadmapRel} already exists (pass --force to overwrite)`);
    }
    const templatePath = join(repoRoot, 'docs', '_ROADMAP.template.md');
    const rawTemplate = existsSync(templatePath)
      ? readFileSync(templatePath, 'utf8')
      : [
          '# <PREFIX> Product & Release Roadmap',
          '',
          '## Current Status',
          '',
          '- **Latest shipped:** <CURRENT_VERSION>',
          '- **Active milestone:** <ACTIVE_TRAIN>',
          '',
          '## Active Milestone',
          '',
          '### <ACTIVE_TRAIN> — <Milestone Title>',
          '- **Status:** In Progress',
          '- **Goal:** <1-sentence outcome>',
          '- **Done when:** <observable completion condition>',
          '- [ ] Milestone verification & release closeout (`node scripts/ticket.mjs release closeout <ACTIVE_TRAIN>`)',
          '',
          '## Upcoming Milestones',
          '',
          '### <NEXT_MINOR> — <Milestone Title>',
          '- **Status:** Planned',
          '- **Goal:** <1-sentence outcome>',
          '- **Depends on:** <milestone or None>',
          '- **Done when:** <observable completion condition>',
          '',
          '## Recently Shipped',
          '',
          '### <CURRENT_VERSION> — <Milestone Title>',
          '- **Status:** Shipped',
          '',
          '## Backlog (Unassigned)',
          '',
          '- [ ] <Candidate idea awaiting milestone assignment>',
          '',
          '## Standing Principles',
          '',
          '- <Stable policy or ownership rule>',
          '',
        ].join('\n');
    const roadmapTemplate = renderRoadmap(rawTemplate, config.prefix || basename(repoRoot), verCfg);
    mkdirSync(dirname(roadmapFull), { recursive: true });
    writeFileSync(roadmapFull, roadmapTemplate, 'utf8');
    console.log(`Initialized canonical roadmap: ${roadmapRel}`);
    openInEditor([roadmapFull]);
    return;
  }
  
  const allFound = scanPlansIncludingArchive(repoRoot);
  const impactRank = { none: 0, patch: 1, minor: 2, major: 3 };
  const rankToImpact = ['none', 'patch', 'minor', 'major'];
  
  const existingTags = new Set(
    git(['tag', '-l'], { allowFail: true })
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean),
  );
  
  const isVersionTagged = (ver) =>
    existingTags.has(`${tagPrefix}${ver}`) || existingTags.has(ver);
  
  const classifyPlan = (p) => {
    const st = (p.meta.status || 'draft').toLowerCase();
    const ver = normalizeVer(p.meta.version);
    const tagged = ver ? isVersionTagged(ver) : false;
    const openCheckboxes = findCheckboxes(p.body).items.filter(
      (it) => it.openIndex !== null,
    ).length;
    const isClosedOut =
      st === 'done' ||
      st === 'shipped' ||
      st === 'merged' ||
      (openCheckboxes === 0 && Boolean(p.meta.pr || p.meta.reviewedBy));
    const title = p.meta.title || basename(p.rel, '.plan.md');
    const isCloseout =
      /^(?:Plan\s*-\s*Process:\s*)?Release Closeout\b/i.test(title) ||
      /(?:^|\/)[^/]*-Plan-Release-Closeout-/i.test(p.rel);
  
    let releaseState = 'planned';
    if (isClosedOut) {
      releaseState = tagged ? 'shipped' : 'ready';
    } else if (st === 'in-progress') {
      releaseState = 'in-progress';
    }
    return {
      rel: p.rel,
      title,
      shortTitle: title
        .replace(/^(?:Plan|Debug|Ask)\s*-\s*[^:]+:\s*/i, '')
        .trim(),
      type: parsePlanTypeFromMeta(p.meta),
      status: st,
      releaseState,
      version: ver,
      impact: (p.meta.impact || 'none').toLowerCase(),
      isCloseout,
      pr: p.meta.pr || '',
      ticket: p.meta.ticket || '',
      summary: section(p.body, 'Summary') || '',
      openCheckboxes,
    };
  };
  
  const parsedRoadmapTrains = new Set();
  if (existsSync(roadmapFull)) {
    const rmText = readFileSync(roadmapFull, 'utf8');
    for (const m of rmText.matchAll(/^#{2,3}\s+\[?v?(\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?)\]?/gm)) {
      parsedRoadmapTrains.add(normalizeVer(m[1]));
    }
  }
  
  if (sub === 'notes') {
    const targetVer = normalizeVer(verArg || verCfg.activeTrain);
    if (!targetVer) {
      fail(
        'usage: node scripts/ticket.mjs release notes <version> [--write] [--all]',
      );
    }
    const allForVer = allFound
      .map(classifyPlan)
      .filter((p) => p.version === targetVer && !p.isCloseout);
    const closedForVer = allForVer.filter((p) =>
      ['ready', 'shipped'].includes(p.releaseState),
    );
    const openForVer = allForVer.filter(
      (p) => !['ready', 'shipped'].includes(p.releaseState),
    );
    const matching = opts.all ? allForVer : closedForVer;
    if (!matching.length) {
      if (!opts.all && openForVer.length) {
        fail(
          `no closed-out plans found targeting version "${targetVer}" (${openForVer.length} still open; close them out or pass --all to preview)`,
        );
      }
      fail(`no plans found targeting version "${targetVer}"`);
    }
    if (!opts.all && openForVer.length) {
      console.warn(
        `Warning: skipping ${openForVer.length} unclosed plan(s) for ${targetVer} (${openForVer.map((p) => basename(p.rel)).join(', ')}); pass --all to include.`,
      );
    }
  
    const added = [];
    const changed = [];
    const fixed = [];
  
    for (const p of matching) {
      const firstSentence = (p.summary.split(/\r?\n/)[0] || p.shortTitle)
        .replace(/\s+/g, ' ')
        .trim();
      let prRef = '';
      if (p.pr) {
        const prNumMatch = p.pr.match(/\/pull\/(\d+)/);
        prRef = prNumMatch ? ` ([#$1](${p.pr}))`.replace('$1', prNumMatch[1]) : ` (${p.pr})`;
      }
      const bullet = `- **${p.shortTitle}**: ${firstSentence}${prRef}`;
      const tLower = p.type.toLowerCase();
      if (tLower === 'bug' || tLower === 'debug') {
        fixed.push(bullet);
      } else if (tLower === 'feature') {
        added.push(bullet);
      } else {
        changed.push(bullet);
      }
    }
  
    const noteLines = [`## [${targetVer}] - ${today()}`];
    if (added.length) {
      noteLines.push('', '### Added', ...added);
    }
    if (changed.length) {
      noteLines.push('', '### Changed', ...changed);
    }
    if (fixed.length) {
      noteLines.push('', '### Fixed', ...fixed);
    }
    const notesBlock = noteLines.join('\n');
  
    if (opts.write) {
      mkdirSync(dirname(changelogFull), { recursive: true });
      if (!existsSync(changelogFull)) {
        const initCl = [
          '# Changelog',
          '',
          'All notable changes to this project will be documented in this file.',
          '',
          notesBlock,
          '',
        ].join('\n');
        writeFileSync(changelogFull, initCl, 'utf8');
      } else {
        const existingCl = readFileSync(changelogFull, 'utf8').replace(/\r\n/g, '\n');
        const verHeaderRe = new RegExp(
          `^## \\[${targetVer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\][^\\n]*\\n[\\s\\S]*?(?=^## \\[|$)`,
          'm',
        );
        let updatedCl;
        if (verHeaderRe.test(existingCl)) {
          updatedCl = existingCl.replace(verHeaderRe, `${notesBlock}\n\n`);
        } else {
          const firstReleaseIdx = existingCl.search(/^## \[/m);
          if (firstReleaseIdx >= 0) {
            updatedCl = `${existingCl.slice(0, firstReleaseIdx)}${notesBlock}\n\n${existingCl.slice(firstReleaseIdx)}`;
          } else {
            updatedCl = `${existingCl.trimEnd()}\n\n${notesBlock}\n`;
          }
        }
        writeFileSync(changelogFull, `${updatedCl.trimEnd()}\n`, 'utf8');
      }
      console.log(`Updated ${changelogRel} for release ${targetVer}.`);
      return;
    }
  
    console.log(notesBlock);
    return;
  }
  
  if (sub === 'closeout') {
    const targetVer = normalizeVer(verArg || verCfg.activeTrain);
    if (!targetVer) {
      fail(
        'usage: node scripts/ticket.mjs release closeout <version> [--branch]',
      );
    }
    const matching = allFound
      .map(classifyPlan)
      .filter((p) => p.version === targetVer && !p.isCloseout);
    const openPlans = matching.filter(
      (p) => p.releaseState !== 'ready' && p.releaseState !== 'shipped',
    );
  
    const kebabVer = targetVer.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const month = today().slice(0, 7);
    const filename = `${config.prefix}-Plan-Release-Closeout-${kebabVer}-${month}.plan.md`;
    const relPath = join(config.plansDir, filename).replace(/\\/g, '/');
    const fullPath = join(repoRoot, relPath);
  
    if (existsSync(fullPath)) {
      fail(`release closeout plan already exists: ${relPath}`);
    }
  
    const trainListLines = matching.length
      ? matching.map(
          (p) =>
            `- \`${p.rel}\` (${p.releaseState}, impact: ${p.impact}) — ${p.title}`,
        )
      : [`- (no plans currently tagged with version: ${targetVer})`];
  
    const closeoutContent = [
      '---',
      `title: Plan - Process: Release Closeout ${targetVer}`,
      'ticket:',
      'status: draft',
      'priority: high',
      'state: flow',
      'due:',
      'appetite: S',
      `version: ${targetVer}`,
      'impact: none',
      '---',
      `# Release Closeout ${targetVer}`,
      '',
      '## Summary',
      '',
      `Close out release train ${targetVer}, reconcile ${roadmapRel} and ${changelogRel}, update currentVersion in scripts/ticket.config.json, and verify all release gates.`,
      '',
      '## Context',
      '',
      `Plans in release train ${targetVer} (${matching.length} total, ${openPlans.length} still open):`,
      ...trainListLines,
      '',
      '## Open questions',
      '',
      'None',
      '',
      '## Acceptance criteria',
      '',
      `- [ ] AC1: All plans targeting version \`${targetVer}\` are closed out and \`node scripts/ticket.mjs release status ${targetVer}\` reports 0 open/in-progress plans.`,
      `- [ ] AC2: \`${changelogRel}\` contains the generated \`## [${targetVer}]\` section via \`node scripts/ticket.mjs release notes ${targetVer} --write\`.`,
      `- [ ] AC3: \`${roadmapRel}\` marks \`${targetVer}\` as Shipped and \`scripts/ticket.config.json\` updates \`versioning.currentVersion\` to \`${targetVer}\`.`,
      `- [ ] AC4: Full verification (\`node scripts/ticket.mjs verify --all\`) passes cleanly on the release closeout branch.`,
      '',
      '## Steps',
      '',
      `- [ ] Verify all train plans for ${targetVer} are closed out with \`node scripts/ticket.mjs release status ${targetVer}\` (AC1)`,
      `- [ ] Generate and write release notes to ${changelogRel} with \`node scripts/ticket.mjs release notes ${targetVer} --write\` (AC2)`,
      `- [ ] Update ${roadmapRel} and set \`versioning.currentVersion\` to \`${targetVer}\` in \`scripts/ticket.config.json\` (AC3)`,
      '- [ ] Run `node scripts/ticket.mjs verify --all` and record verification evidence (AC4)',
      '',
      '## Risks',
      '',
      'Shipping a release while a train plan is still in-progress or unverified — mitigated by checking `release status` in AC1 before writing release notes.',
      '',
      '## Out of scope',
      '',
      'Features assigned to subsequent release trains.',
      '',
      '## Notes',
      '',
      `Scaffolded via \`node scripts/ticket.mjs release closeout ${targetVer}\`.`,
      '',
      '## Progress log',
      '',
      '<!-- One line per session/review, added with `ticket.mjs log` or `ticket.mjs review` -->',
      '',
    ].join('\n');
  
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, closeoutContent, 'utf8');
    console.log(`Created release closeout plan: ${relPath}`);
    if (openPlans.length) {
      console.warn(
        `Warning: ${openPlans.length} plan(s) targeting ${targetVer} are still open (${openPlans.map((p) => basename(p.rel)).join(', ')}).`,
      );
    }
  
    if (opts.branch) {
      const agent = (opts.agent || process.env.AI_CLIENT || 'feat').toLowerCase();
      const branchName = `${agent}/release-closeout-${kebabVer.toLowerCase()}`;
      try {
        git(['checkout', '-b', branchName]);
        console.log(`Checked out branch: ${branchName}`);
      } catch (err) {
        console.warn(`Could not checkout branch ${branchName}: ${err.message}`);
      }
    }
    return;
  }
  
  // Default sub === 'status'
  const filterVer = normalizeVer(verArg);
  const classified = allFound
    .map(classifyPlan)
    .filter((p) => {
      if (!p.version || p.isCloseout) return false;
      if (!opts.all && ['none', 'internal'].includes(p.version.toLowerCase())) {
        return false;
      }
      return !filterVer || p.version === filterVer;
    });
  
  const trainsMap = new Map();
  if (filterVer) {
    trainsMap.set(filterVer, []);
  } else if (verCfg.activeTrain) {
    trainsMap.set(normalizeVer(verCfg.activeTrain), []);
  }
  for (const p of classified) {
    if (!trainsMap.has(p.version)) trainsMap.set(p.version, []);
    trainsMap.get(p.version).push(p);
  }
  
  const trains = [];
  for (const [ver, list] of trainsMap.entries()) {
    let maxRank = 0;
    const counts = { shipped: 0, ready: 0, 'in-progress': 0, planned: 0 };
    for (const item of list) {
      counts[item.releaseState] = (counts[item.releaseState] || 0) + 1;
      const r = impactRank[item.impact] ?? 0;
      if (r > maxRank) maxRank = r;
    }
    const tagged = isVersionTagged(ver);
    const inRoadmap = parsedRoadmapTrains.has(ver);
    trains.push({
      version: ver,
      tag: `${tagPrefix}${ver}`,
      tagged,
      inRoadmap,
      highestImpact: rankToImpact[maxRank] || 'none',
      totalPlans: list.length,
      counts,
      plans: list,
    });
  }
  
  const statusPayload = {
    repo: basename(repoRoot),
    versioningEnabled: Boolean(verCfg.enabled),
    currentVersion: verCfg.currentVersion || null,
    activeTrain: verCfg.activeTrain || null,
    roadmapPath: roadmapRel,
    roadmapExists: existsSync(roadmapFull),
    changelogPath: changelogRel,
    changelogExists: existsSync(changelogFull),
    trains,
  };
  
  if (opts.json) {
    console.log(JSON.stringify(statusPayload, null, 2));
    return;
  }
  
  console.log(
    `=== Release Train Status: ${statusPayload.repo}${filterVer ? ` (${filterVer})` : ''} ===`,
  );
  console.log(
    `Current Version: ${statusPayload.currentVersion || 'unset'} | Active Train: ${statusPayload.activeTrain || 'unset'} | Versioning: ${statusPayload.versioningEnabled ? 'enabled' : 'opt-in (disabled)'}`,
  );
  console.log(
    `Roadmap: ${roadmapRel} (${statusPayload.roadmapExists ? 'present' : 'missing'}) | Changelog: ${changelogRel} (${statusPayload.changelogExists ? 'present' : 'missing'})`,
  );
  
  if (!trains.length) {
    console.log('\nNo versioned plans found.');
    return;
  }
  
  for (const t of trains) {
    console.log(
      `\nTrain ${t.version} [tag: ${t.tag} (${t.tagged ? 'tagged' : 'unreleased'}), impact: ${t.highestImpact}, roadmap: ${t.inRoadmap ? 'listed' : 'unlisted'}] — ${t.totalPlans} plan(s) (shipped: ${t.counts.shipped}, ready: ${t.counts.ready}, in-progress: ${t.counts['in-progress']}, planned: ${t.counts.planned})`,
    );
    for (const p of t.plans) {
      console.log(
        `  • [${p.releaseState}] ${p.rel} (${p.type}, impact: ${p.impact}) — ${p.shortTitle}`,
      );
    }
  }
}
