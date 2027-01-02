import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { findCheckboxes, section } from './markdown-plan.mjs';
import { percentile, round1 } from './invariants-lint.mjs';
import {
  isNoiseFileForDefects as isNoiseFileForDefectsBase,
  parseIsoDayOrMs,
  parsePlanTypeFromMeta,
  rangesOverlap,
} from './stats-lessons.mjs';

/**
 * Create repository stats and escaped-defect analysis helpers extracted from `scripts/ticket.mjs`.
 */
export function createRepoStats({
  repoRoot,
  config,
  worktreeGit,
  worktreePlan,
  readRepoConfig,
  loadLessons,
}) {
  function scanPlansIncludingArchive(dir = repoRoot) {
    const plansRoot = join(dir, config.plansDir || 'docs/plans');
    if (!existsSync(plansRoot)) return [];
    const results = [];
    function walk(current) {
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        const full = join(current, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (
          entry.isFile() &&
          entry.name.endsWith('.plan.md') &&
          !entry.name.startsWith('_')
        ) {
          const raw = readFileSync(full, 'utf8');
          if (!raw.startsWith('---')) continue;
          results.push(worktreePlan(full, dir));
        }
      }
    }
    walk(plansRoot);
    return results;
  }

  function parseGitCommitLog(dir, days = 90) {
    const args = ['log', '--name-only', '--format=__COMMIT__%H|%cI|%s'];
    if (days > 0) args.push(`--since=${days} days ago`);
    let out = '';
    try {
      out = worktreeGit(dir, args);
    } catch {
      return [];
    }
    const commits = [];
    let cur = null;
    for (const rawLine of out.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.startsWith('__COMMIT__')) {
        if (cur) commits.push(cur);
        const rest = line.slice('__COMMIT__'.length);
        const firstSep = rest.indexOf('|');
        const secondSep = rest.indexOf('|', firstSep + 1);
        const hash = firstSep >= 0 ? rest.slice(0, firstSep) : rest;
        const dateStr =
          firstSep >= 0 && secondSep >= 0 ? rest.slice(firstSep + 1, secondSep) : '';
        const subject = secondSep >= 0 ? rest.slice(secondSep + 1) : '';
        cur = {
          hash,
          dateMs: parseIsoDayOrMs(dateStr) || 0,
          subject,
          files: [],
        };
      } else if (line && cur) {
        cur.files.push(line.replace(/\\/g, '/'));
      }
    }
    if (cur) commits.push(cur);
    return commits;
  }

  const isNoiseFileForDefects = (filePath, cfg = config) =>
    isNoiseFileForDefectsBase(filePath, cfg);

  function extractCommitFileLineRanges(dir, commitHash, filePath) {
    let diff = '';
    try {
      diff = worktreeGit(dir, [
        'show',
        '--unified=0',
        '--format=',
        commitHash,
        '--',
        filePath,
      ]);
    } catch {
      return [];
    }
    const ranges = [];
    for (const m of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
      const oldStart = parseInt(m[1], 10);
      const oldCount = m[2] !== undefined ? parseInt(m[2], 10) : 1;
      const newStart = parseInt(m[3], 10);
      const newCount = m[4] !== undefined ? parseInt(m[4], 10) : 1;
      if (oldCount > 0) ranges.push([oldStart, oldStart + oldCount - 1]);
      else if (oldStart > 0) ranges.push([oldStart, oldStart]);
      if (newCount > 0) ranges.push([newStart, newStart + newCount - 1]);
      else if (newStart > 0) ranges.push([newStart, newStart]);
    }
    return ranges;
  }

  function collectRepoStats(
    dir = repoRoot,
    { days = 90, filterDays = false, allOverlaps = false } = {},
  ) {
    const repoCfg = dir === repoRoot ? config : readRepoConfig(dir);
    const allFoundPlans = scanPlansIncludingArchive(dir);
    const commits = parseGitCommitLog(dir, days);
    const nowMs = Date.now();
    const cutoffMs = days > 0 ? nowMs - days * 86400000 : 0;

    const commitDateByFile = new Map();
    const firstCommitDateByFile = new Map();
    for (const c of commits) {
      for (const f of c.files) {
        const prev = commitDateByFile.get(f);
        if (!prev || c.dateMs > prev) commitDateByFile.set(f, c.dateMs);
        if (c.dateMs) {
          const firstPrev = firstCommitDateByFile.get(f);
          if (!firstPrev || c.dateMs < firstPrev) firstCommitDateByFile.set(f, c.dateMs);
        }
      }
    }

    const plans = filterDays && days > 0
      ? allFoundPlans.filter((p) => {
          const d =
            parseIsoDayOrMs(p.meta.completedAt) ||
            parseIsoDayOrMs(p.meta.startedAt) ||
            commitDateByFile.get(p.rel);
          return !d || d >= cutoffMs;
        })
      : allFoundPlans;

    const byStatus = {};
    const byType = {};
    const byVersion = {};
    const cycleTimes = [];
    let totalCompleted = 0;
    let activeInProgressPlans = 0;
    let reviewsTotal = 0;
    let reviewsPass = 0;
    let reviewsWarn = 0;
    let reviewsBlock = 0;
    let selfReviews = 0;
    let recentSelfReviews = 0;
    const blockReasonCounts = new Map();
    let totalItems = 0;
    let checkedItems = 0;
    let deferredItems = 0;
    let totalRetries = 0;
    let circuitBreakers = 0;

    const enrichedPlans = [];

    for (const p of plans) {
      const st = (p.meta.status || 'draft').toLowerCase();
      byStatus[st] = (byStatus[st] || 0) + 1;
      const isArchived = /(?:^|\/)archive\//i.test(String(p.rel || '').replace(/\\/g, '/'));
      if (!isArchived && st === 'in-progress') activeInProgressPlans += 1;

      const pType = parsePlanTypeFromMeta(p.meta);
      byType[pType] = (byType[pType] || 0) + 1;

      const pVersion = (p.meta.version || '').trim();
      if (pVersion) {
        byVersion[pVersion] = (byVersion[pVersion] || 0) + 1;
      }

      const isCompleted = st === 'done' || st === 'shipped' || st === 'merged';
      if (isCompleted) totalCompleted += 1;
      const metaStartMs = parseIsoDayOrMs(p.meta.startedAt);
      const startMs = metaStartMs ||
        (isCompleted ? firstCommitDateByFile.get(p.rel) || null : null);
      const metaEndMs = parseIsoDayOrMs(p.meta.completedAt);
      const endMs = metaEndMs ||
        (isCompleted ? commitDateByFile.get(p.rel) || null : null);
      const isDateOnlyCompletedAt = /^\d{4}-\d{2}-\d{2}$/.test(String(p.meta.completedAt || '').trim());
      if (isCompleted && startMs && endMs) {
        if (endMs >= startMs) {
          cycleTimes.push(Number(((endMs - startMs) / 86400000).toFixed(2)));
        } else if (!metaStartMs && metaEndMs && isDateOnlyCompletedAt) {
          const sameUtcDay = new Date(startMs).toISOString().slice(0, 10) === new Date(endMs).toISOString().slice(0, 10);
          if (sameUtcDay) cycleTimes.push(0);
        }
      }

      const logText = section(p.body, 'Progress log') || '';
      for (const line of logText.split(/\r?\n/)) {
        if (!/\(review:\s*block\b/i.test(line)) continue;
        const idx = line.indexOf('):');
        if (idx < 0) continue;
        const reason = line
          .slice(idx + 2)
          .replace(/\[reviewer:[^\]]*\]/gi, '')
          .replace(/\(model:[^)]*\)/gi, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 120);
        if (reason) blockReasonCounts.set(reason, (blockReasonCounts.get(reason) || 0) + 1);
      }
      const reviewMatches = [
        ...logText.matchAll(/\(review:\s*(pass|warn|block)[^)]*\)/gi),
      ];
      if (reviewMatches.length) {
        for (const m of reviewMatches) {
          reviewsTotal += 1;
          const v = m[1].toLowerCase();
          if (v === 'pass') reviewsPass += 1;
          else if (v === 'warn') reviewsWarn += 1;
          else if (v === 'block') reviewsBlock += 1;
        }
      } else if (p.meta.reviewVerdict) {
        reviewsTotal += 1;
        const v = p.meta.reviewVerdict.toLowerCase();
        if (v === 'pass') reviewsPass += 1;
        else if (v === 'warn') reviewsWarn += 1;
        else if (v === 'block') reviewsBlock += 1;
      }

      const selfMatches = logText.match(/\[self-review:/gi) || [];
      const planSelfCount = selfMatches.length ? selfMatches.length : (reviewMatches.length === 0 && p.meta.reviewSelfReason ? 1 : 0);
      selfReviews += planSelfCount;
      if (planSelfCount > 0) {
        const planDateMs = endMs || startMs || commitDateByFile.get(p.rel) || 0;
        if (!isArchived || (cutoffMs > 0 && planDateMs >= cutoffMs)) {
          recentSelfReviews += planSelfCount;
        }
      }

      const { items } = findCheckboxes(p.body);
      totalItems += items.length;
      for (const it of items) {
        if (it.isChecked) checkedItems += 1;
        else if (/\sdeferred:\s*\S/i.test(it.text)) deferredItems += 1;
      }

      const metaRetries = parseInt(p.meta.retryCount || '0', 10) || 0;
      totalRetries += metaRetries;
      if (st === 'blocked' || /circuit[- ]breaker/i.test(logText)) {
        circuitBreakers += 1;
      }

      const matchingCommitIdxs = [];
      for (let i = 0; i < commits.length; i++) {
        const c = commits[i];
        if (
          c.files.includes(p.rel) ||
          (p.meta.branch && c.subject.includes(p.meta.branch))
        ) {
          matchingCommitIdxs.push(i);
        }
      }
      const touchedCodeFiles = new Set();
      const commitHashes = [];
      const plansPrefix = `${(repoCfg.plansDir || 'docs/plans').replace(/\\/g, '/')}/`;
      if (matchingCommitIdxs.length) {
        const minIdx = Math.min(...matchingCommitIdxs);
        const maxIdx = Math.max(...matchingCommitIdxs);
        const spanTouchesOtherPlans = commits
          .slice(minIdx, maxIdx + 1)
          .some((c) => c.files.some((f) => f.endsWith('.plan.md') && f !== p.rel));
        const slice = spanTouchesOtherPlans
          ? matchingCommitIdxs.map((idx) => commits[idx])
          : commits.slice(minIdx, maxIdx + 1);
        for (const c of slice) {
          commitHashes.push(c.hash);
          for (const f of c.files) {
            if (
              !f.startsWith(plansPrefix) &&
              !f.endsWith('.plan.md') &&
              !isNoiseFileForDefects(f, repoCfg)
            ) {
              touchedCodeFiles.add(f);
            }
          }
        }
      }

      enrichedPlans.push({
        plan: p,
        type: pType,
        status: st,
        startMs: metaStartMs,
        endMs: endMs || commitDateByFile.get(p.rel) || null,
        touchedCodeFiles,
        commitHashes,
      });
    }

    const escapedDefects = [];
    const windowMs = 14 * 86400000;
    const featurePlans = enrichedPlans
      .filter(
        (ep) =>
          /^(?:feature|refactor)$/i.test(ep.type) &&
          ep.endMs &&
          ep.touchedCodeFiles.size > 0,
      )
      .sort((a, b) => b.endMs - a.endMs);
    const bugPlans = enrichedPlans.filter((ep) =>
      /^(?:bug|debug)$/i.test(ep.type),
    );
    const revertCommits = commits.filter((c) => /^Revert\b/i.test(c.subject));

    const filePlanCount = new Map();
    for (const fp of featurePlans) {
      for (const f of fp.touchedCodeFiles) {
        filePlanCount.set(f, (filePlanCount.get(f) || 0) + 1);
      }
    }

    const lineRangeCache = new Map();
    const getCommitRanges = (commitHash, file) => {
      const key = `${commitHash}:${file}`;
      if (!lineRangeCache.has(key)) {
        lineRangeCache.set(key, extractCommitFileLineRanges(dir, commitHash, file));
      }
      return lineRangeCache.get(key);
    };
    const getPlanRanges = (ep, file) => {
      const out = [];
      for (const h of ep.commitHashes) {
        out.push(...getCommitRanges(h, file));
      }
      return out;
    };
    const fileOverlapsHunks = (file, fp, targetRangesFn) => {
      if ((filePlanCount.get(file) || 0) <= 2) return true;
      const fpRanges = getPlanRanges(fp, file);
      const targetRanges = targetRangesFn();
      return rangesOverlap(fpRanges, targetRanges);
    };

    for (const bp of bugPlans) {
      const bpDate = bp.startMs || bp.endMs;
      if (!bpDate) continue;
      for (const fp of featurePlans) {
        if (bp.plan.rel === fp.plan.rel) continue;
        if (bpDate < fp.endMs || bpDate - fp.endMs > windowMs) continue;
        const overlap = [...bp.touchedCodeFiles].filter(
          (f) =>
            fp.touchedCodeFiles.has(f) &&
            fileOverlapsHunks(f, fp, () => getPlanRanges(bp, f)),
        );
        if (overlap.length) {
          escapedDefects.push({
            kind: 'bug-plan',
            sourcePlan: fp.plan.rel,
            defectRef: bp.plan.rel,
            subject: bp.plan.meta.title || bp.plan.rel,
            daysAfter: round1((bpDate - fp.endMs) / 86400000),
            overlappingFiles: overlap,
          });
          if (!allOverlaps) break;
        }
      }
    }

    for (const rc of revertCommits) {
      if (!rc.dateMs) continue;
      for (const fp of featurePlans) {
        if (rc.dateMs < fp.endMs || rc.dateMs - fp.endMs > windowMs) continue;
        const overlap = rc.files.filter(
          (f) =>
            !isNoiseFileForDefects(f, repoCfg) &&
            fp.touchedCodeFiles.has(f) &&
            fileOverlapsHunks(f, fp, () => getCommitRanges(rc.hash, f)),
        );
        if (overlap.length) {
          escapedDefects.push({
            kind: 'revert',
            sourcePlan: fp.plan.rel,
            defectRef: rc.hash.slice(0, 7),
            subject: rc.subject,
            daysAfter: round1((rc.dateMs - fp.endMs) / 86400000),
            overlappingFiles: overlap,
          });
          if (!allOverlaps) break;
        }
      }
    }

    cycleTimes.sort((a, b) => a - b);
    return {
      repo: basename(dir),
      dir,
      days,
      totalPlans: plans.length,
      activeInProgressPlans,
      byStatus,
      byType,
      byVersion,
      cycleTimeDays: {
        sampleSize: cycleTimes.length,
        median: percentile(cycleTimes, 0.5),
        p90: percentile(cycleTimes, 0.9),
        samples: cycleTimes,
        coverage: {
          measured: cycleTimes.length,
          totalCompleted,
          pct: totalCompleted ? round1((cycleTimes.length / totalCompleted) * 100) : 0,
        },
      },
      reviews: {
        total: reviewsTotal,
        pass: reviewsPass,
        warn: reviewsWarn,
        block: reviewsBlock,
        selfReviews,
        recentSelfReviews,
        passRate: reviewsTotal ? round1((reviewsPass / reviewsTotal) * 100) : 0,
        warnRate: reviewsTotal ? round1((reviewsWarn / reviewsTotal) * 100) : 0,
        blockRate: reviewsTotal ? round1((reviewsBlock / reviewsTotal) * 100) : 0,
        selfReviewRate: reviewsTotal ? round1((selfReviews / reviewsTotal) * 100) : 0,
      },
      checkboxes: {
        total: totalItems,
        checked: checkedItems,
        deferred: deferredItems,
        deferralRate: totalItems ? round1((deferredItems / totalItems) * 100) : 0,
      },
      retries: {
        totalRetries,
        circuitBreakers,
      },
      lessonsCount: loadLessons(dir).length,
      reviewBlockReasons: Array.from(blockReasonCounts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 5)
        .map(([reason, count]) => ({ reason, count })),
      escapedDefects,
    };
  }

  return {
    scanPlansIncludingArchive,
    parseGitCommitLog,
    extractCommitFileLineRanges,
    collectRepoStats,
  };
}
