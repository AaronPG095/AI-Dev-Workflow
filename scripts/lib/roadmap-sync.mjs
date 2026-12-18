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

function roadmapData(root, textOverride) {
  const fullPath = join(root, ROADMAP_PATH);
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

function insertionIndex(lines, active, preferLastPhase = true) {
  if (preferLastPhase) {
    const phases = activePhaseRanges(lines, active);
    if (phases.length) return phases.at(-1).end;
  }
  // Keep the new checklist item with the first active milestone, after its heading.
  for (let i = active.heading + 1; i < active.end; i++) {
    if (/^###\s+/.test(lines[i])) return i + 1;
  }
  return active.heading + 1;
}

function insertRoadmapItem(data, item, preferLastPhase = true) {
  let at = insertionIndex(data.lines, data.active, preferLastPhase);
  while (at > data.active.heading + 1 && data.lines[at - 1] === '') at--;
  data.lines.splice(at, 0, item);
  writeFileSync(data.fullPath, data.lines.join(data.eol));
}

export function syncRoadmapPlan(root, planRelPath, title, state) {
  if (!['in-progress', 'done'].includes(state)) throw new Error(`Unknown roadmap state: ${state}`);
  const planPath = normalizedPlanPath(planRelPath);
  const data = roadmapData(root);
  if (!data) return { ok: true, changed: false };

  const matchingIndexes = [];
  const phaseRanges = activePhaseRanges(data.lines, data.active);
  const eligible = phaseRanges.length
    ? phaseRanges.flatMap((phase) => Array.from({ length: phase.end - phase.start }, (_, offset) => phase.start + offset))
    : Array.from({ length: data.active.end - data.active.heading - 1 }, (_, offset) => data.active.heading + offset + 1);
  for (const i of eligible) {
    const item = phaseItem(data.lines[i]);
    if (item?.planPath === posix.normalize(planPath)) matchingIndexes.push(i);
  }
  const matchIndex = matchingIndexes.find((i) => {
    const item = phaseItem(data.lines[i]);
    return state === 'done'
      ? !item.checked || item.inProgress
      : !item.checked;
  }) ?? (state === 'done' ? matchingIndexes[0] : -1);
  if (matchIndex >= 0) {
    let changed = false;
    for (const index of (state === 'done' ? matchingIndexes : [matchIndex])) {
      let line = data.lines[index];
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
      if (line !== data.lines[index]) {
        data.lines[index] = line;
        changed = true;
      }
    }
    if (!changed) return { ok: true, changed: false };
    writeFileSync(data.fullPath, data.lines.join(data.eol));
    return { ok: true, changed: true };
  }

  const checkbox = state === 'done' ? '[x]' : '[ ]';
  const marker = state === 'done' ? '' : IN_PROGRESS;
  const item = `- ${checkbox} ${title}${marker} — \`${planPath}\``;
  insertRoadmapItem(data, item, true);
  return { ok: true, changed: true };
}

export function checkRoadmapPlanSynced(root, planRelPath, planType, opts = {}) {
  if (opts.noRoadmap) return { ok: true };
  const data = roadmapData(root, opts.roadmapText);
  if (!data) {
    const candidateMissing = opts.roadmapPresent === false ||
      (opts.roadmapPresent === undefined &&
        (opts.roadmapText === null || (opts.roadmapText === undefined && !existsSync(join(root, ROADMAP_PATH)))));
    const basePresent = opts.baseRoadmapPresent === true ||
      (opts.baseRoadmapPresent === undefined && opts.baseRoadmapText != null);
    if (candidateMissing && basePresent) {
      return { ok: false, reason: 'docs/ROADMAP.md was removed from the candidate head.' };
    }
    return { ok: true };
  }
  const planPath = normalizedPlanPath(planRelPath);
  const matchingItems = activeChecklistLines(data).filter((item) => item.planPath === posix.normalize(planPath));
  const normalizedType = String(planType || '').toLowerCase();
  if (!matchingItems.length && !['feature', 'refactor', 'process'].includes(normalizedType)) return { ok: true };
  if (!matchingItems.length && normalizedType === 'process') {
    const shippedChecked = data.lines.some((line) => /^\s*-\s+\[x\]\s+/i.test(line) && line.includes(posix.normalize(planPath)));
    if (shippedChecked) return { ok: true };
  }
  const checkedOff = matchingItems.length > 0 && matchingItems.every((item) => item.checked && !item.inProgress);
  if (checkedOff) return { ok: true };
  return {
    ok: false,
    reason: `${planRelPath} is not checked off in docs/ROADMAP.md; run adw roadmap sync ${planRelPath} --done.`,
  };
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
    /^###\s+\d+\.\d+\.\d+\b/.test(b[0]) && b.some((l) => /^-\s+\*\*Status:\*\*\s*Shipped\b/i.test(l));
  const shippedIndices = blocks.map((b, i) => (isShippedBlock(b) ? i : -1)).filter((i) => i !== -1);
  if (shippedIndices.length <= keepShipped) {
    return { compacted: false, reason: 'nothing-to-archive', lineCount: lines.length, archivedCount: 0 };
  }

  const toArchive = new Set(shippedIndices.slice(0, shippedIndices.length - keepShipped));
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
