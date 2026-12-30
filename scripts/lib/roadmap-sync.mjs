import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';

const ROADMAP_PATH = 'docs/ROADMAP.md';
const IN_PROGRESS = ' *(in progress)*';

function normalizedPlanPath(planRelPath) {
  return String(planRelPath || '').replace(/\\/g, '/');
}

function activeMilestoneRange(lines) {
  const heading = lines.findIndex((line) => /^##\s+Active Milestone\s*$/.test(line));
  if (heading < 0) return null;
  let end = lines.length;
  for (let i = heading + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) {
      end = i;
      break;
    }
  }
  return { heading, end };
}

function parsePlanPath(line) {
  const candidates = [
    ...[...line.matchAll(/`((?:docs\/|plans\/)[^`]+)`/g)].map((match) => match[1]),
    ...[...line.matchAll(/\[[^\]]*\]\(((?:\.\.\/|\.\/)?(?:docs\/|plans\/)[^)]+)\)/g)].map((match) => match[1]),
    ...[...line.matchAll(/(?:^|[\s(])((?:docs\/|plans\/)[^\s)`]+)(?=$|[\s),])/g)].map((match) => match[1]),
  ];
  return candidates.map(canonicalRoadmapPath).find((path) => path.endsWith('.plan.md')) || null;
}

function phaseItem(line) {
  const match = line.match(/^\s*-\s*\[([ xX])\]\s*(.*?)\s*$/);
  if (!match) return null;
  const text = match[2].replace(IN_PROGRESS, '').trim();
  return {
    checked: match[1].toLowerCase() === 'x',
    inProgress: match[2].includes(IN_PROGRESS),
    text,
    planPath: parsePlanPath(match[2]),
  };
}

function activePhaseRanges(lines, active) {
  const phases = [];
  for (let i = active.heading + 1; i < active.end; i++) {
    const header = lines[i].match(/^####\s+(.+?)\s*$/);
    const match = header?.[1].match(/^Phase\s+(\d+)\s*:?\s*(.*?)\s*$/i);
    if (!match) continue;
    let end = active.end;
    for (let next = i + 1; next < active.end; next++) {
      if (/^#{1,4}\s+/.test(lines[next]) || /^\s*---\s*$/.test(lines[next])) {
        end = next;
        break;
      }
    }
    phases.push({ index: Number(match[1]), start: i + 1, end, name: match[2] || `Phase ${match[1]}` });
  }
  return phases;
}

export function parseActiveMilestonePhases(roadmapText) {
  const lines = String(roadmapText || '').split(/\r?\n/);
  const active = activeMilestoneRange(lines);
  if (!active) return { milestone: null, phases: [] };
  const milestoneLine = lines.slice(active.heading + 1, active.end)
    .find((line) => /^###\s+/.test(line));
  const milestone = milestoneLine ? milestoneLine.replace(/^###\s+/, '').trim() : null;
  const ranges = activePhaseRanges(lines, active);
  const phases = ranges.length
    ? ranges.map((phase) => ({ index: phase.index, name: phase.name, items: lines.slice(phase.start, phase.end).map(phaseItem).filter(Boolean) }))
    : [{ index: 1, name: milestone || 'Active Milestone', items: lines.slice(active.heading + 1, active.end).map(phaseItem).filter(Boolean) }];
  return { milestone, phases };
}

function roadmapData(root, textOverride, roadmapPath = ROADMAP_PATH) {
  const fullPath = join(root, roadmapPath);
  if (textOverride === undefined && !existsSync(fullPath)) return null;
  const text = textOverride === undefined ? readFileSync(fullPath, 'utf8') : String(textOverride || '');
  const lines = text.split(/\r?\n/);
  const active = activeMilestoneRange(lines);
  return active ? { fullPath, text, lines, active, eol: text.includes('\r\n') ? '\r\n' : '\n' } : null;
}

function activeChecklistLines(data) {
  if (!data) return [];
  return parseActiveMilestonePhases(data.text).phases.flatMap((phase) => phase.items);
}

function canonicalRoadmapPath(path) {
  const clean = path.split(/[?#]/, 1)[0].replace(/^\.\//, '');
  return clean.startsWith('docs/') ? posix.normalize(clean) : posix.normalize(posix.join('docs', clean));
}

function dedupePlanChecklistLines(lines) {
  const selected = new Map();
  const output = [];
  for (const line of lines) {
    const item = phaseItem(line);
    if (!item?.planPath) {
      output.push(line);
      continue;
    }
    const key = canonicalRoadmapPath(item.planPath);
    const previousIndex = selected.get(key);
    if (previousIndex === undefined) {
      selected.set(key, output.length);
      output.push(line);
    } else {
      const previous = phaseItem(output[previousIndex]);
      if (!previous.checked && item.checked) output[previousIndex] = line;
    }
  }
  return output;
}

function insertionIndex(lines, active, preferLastPhase = true) {
  if (preferLastPhase) {
    const phases = activePhaseRanges(lines, active);
    if (phases.length) return phases.at(-1).end;
  }
  // Keep the new checklist item with the first active milestone, after its heading and metadata bullets.
  for (let i = active.heading + 1; i < active.end; i++) {
    if (/^###\s+/.test(lines[i])) {
      let j = i + 1;
      while (j < active.end && /^-\s+\*\*(Status|Goal|Depends on|Done when|Repositories):\*\*/.test(lines[j])) {
        j++;
      }
      return j;
    }
  }
  return active.heading + 1;
}

function insertRoadmapItem(data, item, preferLastPhase = true) {
  let at = insertionIndex(data.lines, data.active, preferLastPhase);
  while (at > data.active.heading + 1 && data.lines[at - 1] === '') at--;
  data.lines.splice(at, 0, item);
  writeFileSync(data.fullPath, data.lines.join(data.eol));
}

export function syncRoadmapPlan(root, planRelPath, title, state, config = {}) {
  if (!['in-progress', 'done'].includes(state)) throw new Error(`Unknown roadmap state: ${state}`);
  const planPath = normalizedPlanPath(planRelPath);
  const canonicalPlan = canonicalRoadmapPath(planPath);
  const data = roadmapData(root, undefined, config.versioning?.roadmapPath || ROADMAP_PATH);
  if (!data) return { ok: true, changed: false };

  const matchingIndexes = [];
  const phaseRanges = activePhaseRanges(data.lines, data.active);
  const eligible = phaseRanges.length
    ? phaseRanges.flatMap((phase) => Array.from({ length: phase.end - phase.start }, (_, offset) => phase.start + offset))
    : Array.from({ length: data.active.end - data.active.heading - 1 }, (_, offset) => data.active.heading + offset + 1);
  for (const i of eligible) {
    const item = phaseItem(data.lines[i]);
    if (item?.planPath === canonicalPlan) matchingIndexes.push(i);
  }
  const hasActiveMilestoneHeading = data.lines
    .slice(data.active.heading + 1, data.active.end)
    .some((line) => /^###\s+/.test(line));
  if (state === 'done' && !hasActiveMilestoneHeading && matchingIndexes.length) {
    const shippedHeading = data.lines.findIndex((line) => /^##\s+Recently Shipped\s*$/.test(line));
    if (shippedHeading >= 0) {
      for (const index of matchingIndexes.sort((a, b) => b - a)) data.lines.splice(index, 1);
      const refreshedHeading = data.lines.findIndex((line) => /^##\s+Recently Shipped\s*$/.test(line));
      let shippedEnd = data.lines.length;
      for (let i = refreshedHeading + 1; i < data.lines.length; i++) {
        if (/^##\s+/.test(data.lines[i])) {
          shippedEnd = i;
          break;
        }
      }
      const alreadyShipped = data.lines.slice(refreshedHeading + 1, shippedEnd).some((line) => {
        const item = phaseItem(line);
        return Boolean(item?.checked && !item.inProgress && item.planPath === canonicalPlan);
      });
      if (!alreadyShipped) {
        data.lines.splice(refreshedHeading + 1, 0, `- [x] ${title} — \`${planPath}\``);
      }
      writeFileSync(data.fullPath, data.lines.join(data.eol));
      return { ok: true, changed: true };
    }
    return { ok: true, changed: false };
  }
  const matchIndex = matchingIndexes.find((i) => {
    const item = phaseItem(data.lines[i]);
    return state === 'done'
      ? !item.checked || item.inProgress
      : !item.checked;
  }) ?? (state === 'done' ? matchingIndexes[0] : -1);
  if (matchingIndexes.length && matchIndex < 0) return { ok: true, changed: false };
  if (matchIndex >= 0) {
    let changed = false;
    let line = data.lines[matchIndex];
    if (state === 'in-progress') {
      if (!line.includes(IN_PROGRESS)) {
        const dash = line.indexOf(' —');
        line = dash >= 0
          ? `${line.slice(0, dash)}${IN_PROGRESS}${line.slice(dash)}`
          : `${line}${IN_PROGRESS}`;
      }
    } else {
      line = line.replace(/^\s*(-\s*)\[\s\]/, '$1[x]').replaceAll(IN_PROGRESS, '');
    }
    if (line !== data.lines[matchIndex]) {
      data.lines[matchIndex] = line;
      changed = true;
    }
    for (const index of matchingIndexes.filter((i) => i !== matchIndex).sort((a, b) => b - a)) {
      data.lines.splice(index, 1);
      changed = true;
    }
    if (!changed) return { ok: true, changed: false };
    writeFileSync(data.fullPath, data.lines.join(data.eol));
    return { ok: true, changed: true };
  }

  if (state === 'done' && !hasActiveMilestoneHeading) {
    return { ok: true, changed: false };
  }
  if (state === 'done') {
    const shippedStart = data.lines.findIndex((line) => /^##\s+Recently Shipped\s*$/.test(line));
    if (shippedStart >= 0) {
      let shippedEnd = data.lines.length;
      for (let i = shippedStart + 1; i < data.lines.length; i++) {
        if (/^##\s+/.test(data.lines[i])) {
          shippedEnd = i;
          break;
        }
      }
      const alreadyShipped = data.lines
        .slice(shippedStart + 1, shippedEnd)
        .some((line) => {
          const item = phaseItem(line);
          return Boolean(item?.checked && item.planPath === canonicalRoadmapPath(planPath));
        });
      if (alreadyShipped) return { ok: true, changed: false };
    }
  }

  const checkbox = state === 'done' ? '[x]' : '[ ]';
  const marker = state === 'done' ? '' : IN_PROGRESS;
  const item = `- ${checkbox} ${title}${marker} — \`${planPath}\``;
  insertRoadmapItem(data, item, true);
  return { ok: true, changed: true };
}

/**
 * Promote the active milestone to `## Recently Shipped` when every deliverable
 * checkbox under `## Active Milestone` is checked `[x]` (none in progress).
 */
export function promoteCompletedMilestone(root, config = {}) {
  const roadmapPath = config.versioning?.roadmapPath || ROADMAP_PATH;
  const fullPath = join(root, roadmapPath);
  if (!existsSync(fullPath)) return { promoted: false, reason: 'missing-roadmap' };

  const raw = readFileSync(fullPath, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);

  const active = activeMilestoneRange(lines);
  if (!active) return { promoted: false, reason: 'no-active-section' };

  const activeBody = lines.slice(active.heading + 1, active.end);
  const milestoneIdxRel = activeBody.findIndex((line) => /^###\s+/.test(line));
  if (milestoneIdxRel < 0) return { promoted: false, reason: 'no-active-milestone' };

  const items = activeBody.map(phaseItem).filter(Boolean);
  if (!items.length || items.some((item) => !item.checked || item.inProgress)) {
    return { promoted: false, reason: 'items-open' };
  }
  if (activeBody.some((line) => /^-\s+(?:Planned|Gate):\s+/i.test(line.trim()))) {
    return { promoted: false, reason: 'planned-phases-remaining' };
  }

  const headingLine = activeBody[milestoneIdxRel];
  const headingText = headingLine.replace(/^###\s+/, '').trim();
  const idMatch = headingText.match(/^(v?\d+\.\d+(?:\.\d+)?|M\d+)\s*[—–-]?\s*(.*)$/i);
  const shippedId = idMatch ? idMatch[1] : headingText;
  const shippedTitle = idMatch && idMatch[2] ? idMatch[2].trim() : headingText;

  // Build shipped block preserving checklist summary with Status: Shipped
  const blockEndRel = activeBody.length;
  const completedLines = activeBody.slice(milestoneIdxRel, blockEndRel)
    .filter((l) => l.trim() !== '')
    .map((l) => l.replace(/^-\s+\*\*Status:\*\*.*$/i, '- **Status:** Shipped'));
  const uniqueCompletedLines = dedupePlanChecklistLines(completedLines);
  if (!uniqueCompletedLines.some((l) => /^-\s+\*\*Status:\*\*/i.test(l))) {
    uniqueCompletedLines.splice(1, 0, '- **Status:** Shipped');
  }

  // Locate Upcoming Milestones and Recently Shipped sections
  const sectionRange = (name) => {
    const start = lines.findIndex((l) => new RegExp(`^##\\s+${name}\\s*$`).test(l));
    if (start < 0) return null;
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (/^##\s+/.test(lines[i])) { end = i; break; }
    }
    return { start, end };
  };

  let nextActiveBlock = ['- None currently active.'];
  let nextStatusText = 'None currently active.';
  const upcoming = sectionRange('Upcoming Milestones');
  if (upcoming) {
    const upBody = lines.slice(upcoming.start + 1, upcoming.end);
    const firstUp = upBody.findIndex((l) => /^###\s+/.test(l));
    if (firstUp >= 0) {
      let upEnd = upBody.length;
      for (let i = firstUp + 1; i < upBody.length; i++) {
        if (/^###\s+/.test(upBody[i])) { upEnd = i; break; }
      }
      const promotedLines = upBody.slice(firstUp, upEnd)
        .filter((l, idx, arr) => !(idx === arr.length - 1 && l.trim() === ''))
        .map((l) => l.replace(/^-\s+\*\*Status:\*\*.*$/i, '- **Status:** In Progress'));
      const nextHead = promotedLines[0].replace(/^###\s+/, '').trim();
      const nextMatch = nextHead.match(/^(v?\d+\.\d+(?:\.\d+)?|M\d+)\s*[—–-]?\s*(.*)$/i);
      nextStatusText = nextMatch && nextMatch[2]
        ? `${nextMatch[1]} (${nextMatch[2].trim()}).`
        : `${nextHead}.`;
      nextActiveBlock = promotedLines;

      // Remove promoted block from Upcoming Milestones
      const remainingUp = [...upBody.slice(0, firstUp), ...upBody.slice(upEnd)]
        .join('\n').trim();
      const replacementUp = remainingUp ? ['', ...remainingUp.split('\n'), ''] : ['', '- None currently scheduled.', ''];
      lines.splice(upcoming.start + 1, upcoming.end - upcoming.start - 1, ...replacementUp);
    }
  }

  // Insert completed milestone at top of Recently Shipped
  const recent = sectionRange('Recently Shipped');
  if (recent) {
    const existing = dedupePlanChecklistLines(lines.slice(recent.start + 1, recent.end));
    lines.splice(recent.start + 1, recent.end - recent.start - 1, ...existing);
    const refreshedRecent = sectionRange('Recently Shipped');
    lines.splice(refreshedRecent.start + 1, 0, '', ...uniqueCompletedLines);
    const afterInsert = sectionRange('Recently Shipped');
    const uniqueShipped = dedupePlanChecklistLines(lines.slice(afterInsert.start + 1, afterInsert.end));
    lines.splice(afterInsert.start + 1, afterInsert.end - afterInsert.start - 1, ...uniqueShipped);
  }

  // Replace Active Milestone content
  const freshActive = activeMilestoneRange(lines);
  if (freshActive) {
    lines.splice(freshActive.heading + 1, freshActive.end - freshActive.heading - 1, '', ...nextActiveBlock, '');
  }

  // Update Current Status lines
  const statusSec = sectionRange('Current Status');
  if (statusSec) {
    for (let i = statusSec.start + 1; i < statusSec.end; i++) {
      if (/^-\s+\*\*Latest shipped:\*\*/i.test(lines[i])) {
        lines[i] = `- **Latest shipped:** ${shippedId} (${shippedTitle}).`;
      } else if (/^-\s+\*\*Active milestone:\*\*/i.test(lines[i])) {
        lines[i] = `- **Active milestone:** ${nextStatusText}`;
      }
    }
  }

  writeFileSync(fullPath, lines.join(eol));
  return { promoted: true, shipped: shippedId, nextActive: nextStatusText };
}

export function checkRoadmapPlanSynced(root, planRelPath, planType, opts = {}) {
  if (opts.noRoadmap) return { ok: true };
  const roadmapPath = opts.roadmapPath || opts.config?.versioning?.roadmapPath || ROADMAP_PATH;
  const strictHeading = Boolean(opts.strict || opts.config?.roadmap?.lint === 'strict');
  if (roadmapPath === ROADMAP_PATH && (opts.rootRoadmapPresent ?? existsSync(join(root, 'ROADMAP.md'))) && strictHeading) {
    return { ok: false, reason: 'Competing root ROADMAP.md exists; use docs/ROADMAP.md as the canonical roadmap.' };
  }
  const data = roadmapData(root, opts.roadmapText, roadmapPath);
  if (!data) {
    const candidateMissing = opts.roadmapPresent === false ||
      (opts.roadmapPresent === undefined &&
        (opts.roadmapText === null || (opts.roadmapText === undefined && !existsSync(join(root, roadmapPath)))));
    const basePresent = opts.baseRoadmapPresent === true ||
      (opts.baseRoadmapPresent === undefined && opts.baseRoadmapText != null);
    if (candidateMissing && basePresent) {
      return { ok: false, reason: 'docs/ROADMAP.md was removed from the candidate head.' };
    }
    const candidateRoadmapExists = opts.roadmapPresent === true || (opts.roadmapPresent === undefined && (opts.roadmapText !== undefined ? opts.roadmapText !== null : existsSync(join(root, roadmapPath))));
    if (strictHeading && candidateRoadmapExists && !/^##\s+Active Milestone\s*$/m.test(String(opts.roadmapText ?? readFileSync(join(root, roadmapPath), 'utf8'))))
      return { ok: false, reason: 'Strict roadmap enforcement requires ## Active Milestone.' };
    return { ok: true };
  }
  const planPath = normalizedPlanPath(planRelPath);
  const canonicalPlan = canonicalRoadmapPath(planPath);
  const matchingItems = activeChecklistLines(data).filter((item) => item.planPath === canonicalPlan);
  const normalizedType = String(planType || '').toLowerCase();
  if (!matchingItems.length && !['feature', 'refactor', 'process'].includes(normalizedType)) return { ok: true };
  if (!matchingItems.length && ['feature', 'refactor', 'process'].includes(normalizedType)) {
    const shippedHeading = data.lines.findIndex((line) => /^##\s+Recently Shipped\s*$/.test(line));
    let shippedEnd = data.lines.length;
    if (shippedHeading >= 0) {
      for (let i = shippedHeading + 1; i < data.lines.length; i++) {
        if (/^##\s+/.test(data.lines[i])) {
          shippedEnd = i;
          break;
        }
      }
    }
    const shippedChecked = shippedHeading >= 0 && data.lines.slice(shippedHeading + 1, shippedEnd).some((line) => {
      const item = phaseItem(line);
      return item?.checked && !item?.inProgress && item?.planPath === canonicalPlan;
    });
    if (shippedChecked) return { ok: true };
  }
  const checkedOff = matchingItems.length > 0 && matchingItems.every((item) => item.checked && !item.inProgress);
  if (checkedOff) return { ok: true };
  return {
    ok: false,
    reason: `${planRelPath} is not checked off in ${roadmapPath}; run adw roadmap sync ${planRelPath} --done.`,
  };
}

export function lintRoadmap({ root = process.cwd(), roadmapText, config = {}, strict = false, maxLines = 150, roadmapPath, rootRoadmapPresent } = {}) {
  const path = roadmapPath || config.versioning?.roadmapPath || ROADMAP_PATH;
  const strictHeading = Boolean(strict || config.roadmap?.lint === 'strict');
  const errors = [];
  const warnings = [];
  const add = (message, hard = false) => (hard || strictHeading ? errors : warnings).push(message);
  if (path === ROADMAP_PATH && (rootRoadmapPresent ?? existsSync(join(root, 'ROADMAP.md')))) errors.push('Competing root ROADMAP.md exists; canonical path is docs/ROADMAP.md.');
  const text = roadmapText === undefined
    ? (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '')
    : String(roadmapText || '');
  const lines = text.split(/\r?\n/);
  const lineCount = text ? lines.length : 0;
  const headings = lines.map((line, index) => ({ line, index })).filter(({ line }) => /^##\s+/.test(line));
  const required = ['Current Status', 'Active Milestone', 'Upcoming Milestones', 'Recently Shipped', 'Backlog (Unassigned)'];
  const observed = headings.map(({ line }) => line.replace(/^##\s+/, '').trim());
  let prev = -1;
  for (const name of required) {
    const at = observed.indexOf(name);
    if (at < 0 || at <= prev) add(`Missing or out-of-order heading: ## ${name}`);
    else prev = at;
  }
  const known = [...required, 'Standing Principles'];
  const orderedKnown = observed.filter((name) => known.includes(name));
  if (orderedKnown.some((name, i) => i > 0 && known.indexOf(name) <= known.indexOf(orderedKnown[i - 1]))) add('Required roadmap headings are not in canonical order.');
  const activeIdx = observed.indexOf('Active Milestone');
  const activeEnd = activeIdx < 0 ? lines.length : (headings[activeIdx + 1]?.index ?? lines.length);
  const activeLines = activeIdx < 0 ? [] : lines.slice(headings[activeIdx].index + 1, activeEnd);
  const activeHeads = activeLines.filter((line) => /^###\s+/.test(line));
  const maintenance = activeLines.some((line) => /^\s*-\s+None currently active\.\s*$/.test(line));
  if (maintenance && activeLines.some((line) => /^\s*-\s*\[[ xX]\]\s+/.test(line))) {
    add('Active Milestone cannot contain checklist items alongside - None currently active.');
  }
  let activeId = null;
  if ((maintenance && activeHeads.length > 0) || (!maintenance && activeHeads.length !== 1)) add('Active Milestone must contain exactly one milestone heading, or - None currently active.');
  if (!maintenance && activeHeads.length === 1) {
    activeId = activeHeads[0].match(/^###\s+((?:v?\d+\.\d+(?:\.\d+)?|M\d+)\b)/)?.[1] || null;
    if (!activeId) add('Active milestone heading must begin with a version or M-number ID.');
    for (const label of ['Status', 'Goal', 'Done when']) {
      const rx = new RegExp(`^- \\*\\*${label}:\\*\\*\\s*\\S`, 'im');
      if (!rx.test(activeLines.join('\n'))) add(`Active Milestone is missing - **${label}:**.`);
    }
  }
  const milestoneSectionLines = [];
  for (const section of ['Active Milestone', 'Upcoming Milestones', 'Recently Shipped']) {
    const at = observed.indexOf(section);
    if (at >= 0) {
      const end = headings[at + 1]?.index ?? lines.length;
      milestoneSectionLines.push(...lines.slice(headings[at].index + 1, end));
    }
  }
  const blocks = milestoneSectionLines.join('\n').split(/(?=^###\s+)/m);
  const ids = new Map();
  const statuses = ['Planned', 'In Progress', 'Shipped', 'Deferred', 'Baseline'];
  for (const block of blocks) {
    const heading = block.match(/^###\s+(.+)$/m)?.[1];
    if (!heading) continue;
    const id = heading.match(/^(v?\d+\.\d+(?:\.\d+)?(?:[–-]v?\d+\.\d+(?:\.\d+)?)?|M\d+)\b/i)?.[1];
    if (!id) continue;
    const norm = id.toLowerCase().replace(/^v/, '').replace(/-v?/g, '–');
    if (ids.has(norm)) errors.push(`Duplicate milestone ID: ${norm}`);
    else ids.set(norm, heading);
    const status = block.match(/^-\s+\*\*Status:\*\*\s*([^\n]*)/m)?.[1]?.trim().match(/^(Planned|In Progress|Shipped|Deferred|Baseline)(?=\s*(?:$|[—–(-]))/i)?.[1];
    if (!status || !statuses.some((s) => s.toLowerCase() === status.toLowerCase())) errors.push(`Invalid or missing status enum for milestone: ${heading}`);
  }
  if (!maintenance) {
    for (const line of activeLines) {
      if (!/^\s*-\s*\[ \]\s*/.test(line) || /release closeout|closeout|\*\(no plan yet\)\*/i.test(line)) continue;
      if (!parsePlanPath(line)) add(`Unchecked active deliverable needs a .plan.md link: ${line.trim()}`);
    }
  }
  if (lineCount > maxLines) (strict ? errors : warnings).push(`Roadmap has ${lineCount} lines; maximum is ${maxLines}.`);
  if (config.versioning?.enabled === true) {
    const current = text.match(/^[-*]\s+\*\*Latest shipped:\*\*\s*([^\s(]+)/im)?.[1];
    if (config.versioning.currentVersion && current !== config.versioning.currentVersion) add(`versioning.currentVersion (${config.versioning.currentVersion}) does not match Latest shipped (${current || 'missing'}).`);
    if (activeId && config.versioning.activeTrain && activeId.replace(/^v/, '') !== String(config.versioning.activeTrain).replace(/^v/, '')) add(`versioning.activeTrain (${config.versioning.activeTrain}) does not match active milestone (${activeId}).`);
  }
  return { ok: errors.length === 0, errors, warnings, lineCount, roadmapPath: path };
}

/**
 * Archive older Shipped `### X.Y.Z` milestone sections from ROADMAP.md into ROADMAP-ARCHIVE.md
 * when line count exceeds `maxLines`, keeping the latest `keepShipped` shipped milestones.
 */
export function compactRoadmap({ roadmapPath, archivePath, maxLines = 150, keepShipped = 2, dryRun = false } = {}) {
  if (!roadmapPath || !existsSync(roadmapPath)) return { compacted: false, reason: 'missing-roadmap' };
  const raw = readFileSync(roadmapPath, 'utf8').replace(/\r\n/g, '\n');
  const lines = raw.split('\n');
  if (lines.length <= maxLines) {
    return { compacted: false, reason: 'under-limit', lineCount: lines.length, archivedCount: 0 };
  }

  // Split into sections at any `# `, `## `, or `### ` heading so `##` sections are never swallowed by a `###` block.
  const blocks = [];
  let cur = [];
  for (const line of lines) {
    if (/^#{1,3}\s+/.test(line) && cur.length > 0) {
      blocks.push(cur);
      cur = [line];
    } else {
      cur.push(line);
    }
  }
  if (cur.length > 0) blocks.push(cur);

  const isShippedBlock = (b) =>
    /^###\s+(?:v?\d+\.\d+(?:\.\d+)?|M\d+)\b/.test(b[0]) && b.some((l) => /^-\s+\*\*Status:\*\*\s*Shipped\b/i.test(l));
  const shippedIndices = blocks.map((b, i) => (isShippedBlock(b) ? i : -1)).filter((i) => i !== -1);
  if (shippedIndices.length <= keepShipped) {
    return { compacted: false, reason: 'nothing-to-archive', lineCount: lines.length, archivedCount: 0 };
  }

  // Archive the oldest shipped milestones regardless of ascending or descending document order.
  const idTuple = (heading) => {
    const m = heading.match(/^###\s+(?:v|M)?(\d+)(?:\.(\d+))?(?:\.(\d+))?\b/i);
    return m ? [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)] : null;
  };
  const firstTuple = idTuple(blocks[shippedIndices[0]][0]);
  const lastTuple = idTuple(blocks[shippedIndices.at(-1)][0]);
  const cmpTuple = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);
  const isDescending = firstTuple && lastTuple && cmpTuple(firstTuple, lastTuple) > 0;
  const toArchive = new Set(
    isDescending
      ? shippedIndices.slice(keepShipped)
      : shippedIndices.slice(0, shippedIndices.length - keepShipped),
  );
  const archivedBlocks = blocks.filter((_, i) => toArchive.has(i));
  const keptBlocks = blocks.filter((_, i) => !toArchive.has(i));

  const nextRoadmap = keptBlocks.map((b) => b.join('\n')).join('\n').replace(/\n{3,}/g, '\n\n');
  const archiveAddition = archivedBlocks.map((b) => b.join('\n')).join('\n\n');

  if (!dryRun) {
    if (archivePath) {
      mkdirSync(dirname(archivePath), { recursive: true });
      const prev = existsSync(archivePath) ? readFileSync(archivePath, 'utf8').trimEnd() : '# ADW Roadmap Archive';
      writeFileSync(archivePath, `${prev}\n\n${archiveAddition}\n`, 'utf8');
    }
    writeFileSync(roadmapPath, `${nextRoadmap.trimEnd()}\n`, 'utf8');
  }
  return {
    compacted: true,
    archivedCount: archivedBlocks.length,
    beforeLines: lines.length,
    afterLines: nextRoadmap.split('\n').length,
  };
}
