import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';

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

function roadmapData(root, textOverride) {
  const fullPath = join(root, ROADMAP_PATH);
  if (textOverride === undefined && !existsSync(fullPath)) return null;
  const text = textOverride === undefined ? readFileSync(fullPath, 'utf8') : String(textOverride || '');
  const lines = text.split(/\r?\n/);
  const active = activeMilestoneRange(lines);
  return active ? { fullPath, text, lines, active, eol: text.includes('\r\n') ? '\r\n' : '\n' } : null;
}

function canonicalRoadmapPath(path) {
  const clean = path.split(/[?#]/, 1)[0].replace(/^\.\//, '');
  return clean.startsWith('docs/') ? posix.normalize(clean) : posix.normalize(posix.join('docs', clean));
}

function lineReferencesPlan(line, planRelPath) {
  const expected = posix.normalize(planRelPath);
  const expectedFromDocs = expected.startsWith('docs/') ? expected.slice('docs/'.length) : expected;
  for (const match of line.matchAll(/\[([^\]]*)\]\(([^)]+)\)/g)) {
    if (canonicalRoadmapPath(match[2]) === expected) return true;
  }
  const paths = [...line.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
  paths.push(...line.matchAll(/(?:^|[\s(])((?:docs\/|plans\/)[^\s)`]+)(?=$|[\s),])/g).map((match) => match[1]));
  return paths.some((path) => {
    if (path === expected || path === expectedFromDocs) return true;
    // Accept a markdown-style relative path only when its whole token matches.
    return canonicalRoadmapPath(path) === expected && /\]\([^)]*$/.test(line.slice(0, line.indexOf(path)));
  });
}

function insertionIndex(lines, active, preferLastPhase = true) {
  if (preferLastPhase) {
    let phase = -1;
    for (let i = active.heading + 1; i < active.end; i++) {
      if (/^####\s+Phase\b/.test(lines[i])) phase = i;
    }
    if (phase >= 0) {
      for (let i = phase + 1; i < active.end; i++) {
        if (/^#{1,4}\s+/.test(lines[i]) || /^\s*---\s*$/.test(lines[i])) return i;
      }
      return active.end;
    }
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

  const matchIndex = data.lines.findIndex((line) => {
    const statePattern = state === 'done' ? /^\s*-\s*\[[ x]\]\s+/i : /^\s*-\s*\[\s\]\s+/;
    return statePattern.test(line) && lineReferencesPlan(line, planPath);
  });
  if (matchIndex >= 0) {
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
    if (line === data.lines[matchIndex]) return { ok: true, changed: false };
    data.lines[matchIndex] = line;
    writeFileSync(data.fullPath, data.lines.join(data.eol));
    return { ok: true, changed: true };
  }

  const checkbox = state === 'done' ? '[x]' : '[ ]';
  const marker = state === 'done' ? '' : IN_PROGRESS;
  const item = `- ${checkbox} ${title}${marker} — \`${planPath}\``;
  insertRoadmapItem(data, item, state === 'in-progress');
  return { ok: true, changed: true };
}

export function checkRoadmapPlanSynced(root, planRelPath, planType, opts = {}) {
  if (opts.noRoadmap) return { ok: true };
  const data = roadmapData(root, opts.roadmapText);
  if (!data) return { ok: true };
  const planPath = normalizedPlanPath(planRelPath);
  const matchingLines = data.lines.filter((line) => lineReferencesPlan(line, planPath));
  const normalizedType = String(planType || '').toLowerCase();
  if (!matchingLines.length && !['feature', 'refactor', 'process'].includes(normalizedType)) return { ok: true };
  const checkedOff = matchingLines.some((line) =>
    /^\s*-\s*\[x\]\s+/i.test(line) && !line.includes(IN_PROGRESS),
  );
  if (checkedOff) return { ok: true };
  return {
    ok: false,
    reason: `${planRelPath} is not checked off in docs/ROADMAP.md; run adw roadmap sync ${planRelPath} --done.`,
  };
}
