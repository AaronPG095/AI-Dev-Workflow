import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { readLoopLedger } from '../roadmap-loop.mjs';
import { DEFAULT_EVENT_LEDGER_PATH, exportOtelGenAiSpans, readEvents, summarizeCrossSystemEvents } from '../event-ledger.mjs';

/**
 * Compute meaningful engineering telemetry per merged PR.
 * @param {{ mergedPrs?: number, reworkCommits?: number, escapedDefects?: number, reviewerBlocks?: number, totalReviews?: number, totalTokens?: number }} opts
 */
export function computeMeaningfulTelemetry({
  mergedPrs = 0,
  reworkCommits = 0,
  escapedDefects = 0,
  reviewerBlocks = 0,
  totalReviews = 0,
  totalTokens = null,
} = {}) {
  const prs = Math.max(0, Number(mergedPrs) || 0);
  const reviews = Math.max(0, Number(totalReviews) || 0);
  const validTotalTokens =
    totalTokens !== null &&
    totalTokens !== undefined &&
    typeof totalTokens !== 'boolean' &&
    !(typeof totalTokens === 'string' && totalTokens.trim() === '') &&
    Number.isFinite(Number(totalTokens));
  return {
    mergedPrs: prs,
    reworkRate: prs > 0 ? Number((reworkCommits / prs).toFixed(2)) : 0,
    escapedDefects: Number(escapedDefects) || 0,
    reviewerDisagreementRate: reviews > 0 ? Number((reviewerBlocks / reviews).toFixed(2)) : 0,
    tokenCostPerMergedPr: !validTotalTokens ? null : prs > 0 ? Math.round(Number(totalTokens) / prs) : 0,
  };
}

/**
 * Measure continuation attempts: deduplicate by attemptId, group by status and reason,
 * and exclude prompts/handoff text from exports.
 */
export function computeContinuationStats({ attempts = [] } = {}) {
  const seen = new Set();
  const byReason = {};
  let completed = 0;
  let blocked = 0;
  let recovered = 0;
  for (const a of attempts) {
    const id = a?.attemptId;
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);
    if (a?.status === 'completed') completed += 1;
    else if (a?.status === 'blocked') blocked += 1;
    else if (a?.status === 'recovered') recovered += 1;
    const reason = String(a?.reason || 'unspecified');
    byReason[reason] = (byReason[reason] || 0) + 1;
  }
  return { total: completed + blocked + recovered, completed, blocked, recovered, byReason };
}

export function buildDashboardPayload({ stats = {}, continuation = {}, durableHistory = {} } = {}) {
  return {
    generatedAt: new Date().toISOString(),
    stats,
    continuation,
    durableHistory,
    liveRefreshMs: 5000,
  };
}

export function computeWasteTelemetry(s = {}, repoDir = '') {
  let roadmapLines = 0;
  if (repoDir && existsSync(join(repoDir, 'docs', 'ROADMAP.md'))) {
    roadmapLines = readFileSync(join(repoDir, 'docs', 'ROADMAP.md'), 'utf8').split(/\r?\n/).length;
  }
  return {
    roadmapLines,
    roadmapNeedsCompact: roadmapLines > 150,
    staleInProgressPlans: s.activeInProgressPlans ?? (s.byStatus?.['in-progress'] || 0),
    reviewBlockRatePct: s.reviews?.blockRate || 0,
    escapedDefects: Array.isArray(s.escapedDefects) ? s.escapedDefects.length : 0,
  };
}

export function printRepoStatsReport(s, { isFleet = false } = {}) {
  const header = isFleet
    ? `=== Fleet Workflow Stats (${s.repoCount} repos, window: ${s.days || 'all'}d) ===`
    : `=== Workflow Stats: ${s.repo} (window: ${s.days || 'all'}d) ===`;
  console.log(header);
  const statusStr = Object.entries(s.byStatus)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ') || 'none';
  const typeStr = Object.entries(s.byType)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ') || 'none';
  console.log(`Plans:           ${s.totalPlans} (${statusStr})`);
  console.log(`Types:           ${typeStr}`);
  const verEntries = Object.entries(s.byVersion || {});
  if (verEntries.length) {
    console.log(
      `Versions:        ${verEntries.map(([k, v]) => `${k}=${v}`).join(', ')}`,
    );
  }
  const ct = s.cycleTimeDays;
  const cycleCoverage = ct.sampleSize > 0 && ct.coverage?.totalCompleted > 0
    ? `, coverage ${ct.coverage.measured}/${ct.coverage.totalCompleted} (${ct.coverage.pct}%)`
    : '';
  console.log(
    `Cycle time:      ${ct.sampleSize ? `median ${ct.median}d, p90 ${ct.p90}d (n=${ct.sampleSize})${cycleCoverage}` : 'n/a'}`,
  );
  const rv = s.reviews;
  if (s.telemetry) {
    const t = s.telemetry;
    console.log(
      `Telemetry:       rework=${t.reworkRate}/PR, escapedDefects=${t.escapedDefects}, disagreement=${t.reviewerDisagreementRate}, tokens/PR=${t.tokenCostPerMergedPr === null || t.tokenCostPerMergedPr === undefined ? 'UNKNOWN' : t.tokenCostPerMergedPr}`,
    );
  }
  console.log(
    `Reviews:         ${rv.total} total (pass ${rv.passRate}%, warn ${rv.warnRate}%, block ${rv.blockRate}%, self-review ${rv.selfReviewRate}%${rv.selfReviews > 0 && typeof rv.recentSelfReviews === 'number' ? ` [${rv.recentSelfReviews} recent]` : ''})`,
  );
  const cb = s.checkboxes;
  console.log(
    `Checkboxes:      ${cb.checked}/${cb.total} ticked, ${cb.deferred} deferred (${cb.deferralRate}%)`,
  );
  console.log(
    `Retries/Breaks:  ${s.retries.totalRetries} retry(ies), ${s.retries.circuitBreakers} circuit-breaker(s)`,
  );
  console.log(`Lessons logged:  ${s.lessonsCount}`);
  if (s.escapedDefects.length) {
    console.log(`Escaped defects: ${s.escapedDefects.length} potential within 14d:`);
    for (const ed of s.escapedDefects) {
      const prefix = ed.repo ? `[${ed.repo}] ` : '';
      console.log(
        `  - ${prefix}${ed.kind}: ${ed.defectRef} -> ${ed.sourcePlan} (+${ed.daysAfter}d, files: ${ed.overlappingFiles.join(', ')})`,
      );
    }
  } else {
    console.log('Escaped defects: 0 detected');
  }
  if (Array.isArray(s.reviewBlockReasons) && s.reviewBlockReasons.length) {
    const top = s.reviewBlockReasons.slice(0, 3).map((b) => `${b.count}x ${b.reason}`).join(' | ');
    console.log(`Top blocks:      ${top}`);
  }
  if (s.waste) {
    const w = s.waste;
    console.log(
      `Waste / Bloat:   roadmap=${w.roadmapLines} lines${w.roadmapNeedsCompact ? ' (needs compact)' : ''}, staleInProgress=${w.staleInProgressPlans}, blockRate=${w.reviewBlockRatePct}%, escapedDefects=${w.escapedDefects}`,
    );
  }
}

export async function stats(ctx) {
  const { opts, getKnownRepoDirs, repoRoot, collectRepoStats, hookBlocksByClient, codexSessionStats, process, join, homedir, printTable, percentile, round1, printRepoStatsReport } = ctx;
  if (opts.ledger) {
    const ledgerPath = opts.ledgerPath || join(repoRoot, DEFAULT_EVENT_LEDGER_PATH);
    const events = readEvents(ledgerPath);
    if (opts.otel) {
      const spans = exportOtelGenAiSpans(events, opts.plan ? { planId: opts.plan } : {});
      if (opts.json) {
        console.log(JSON.stringify({ ledgerPath, captureContent: 'NO_CONTENT', spanCount: spans.length, spans }, null, 2));
      } else {
        console.log(`OTel GenAI export: ${spans.length} span(s) (captureContent=NO_CONTENT)`);
      }
      return;
    }
    const summary = summarizeCrossSystemEvents(events, opts.plan ? { planId: opts.plan } : {});
    if (opts.json) {
      console.log(JSON.stringify({ ledgerPath, ...summary }, null, 2));
    } else {
      console.log(`Cross-system ledger: ${summary.totalEvents} event(s), ${summary.joinedSessions} session(s), cost=$${summary.totalCostUsd}, cacheHitRate=${summary.cacheHitRate}, refetchRate=${summary.refetchRate}, correctionRate=${summary.correctionRate}`);
    }
    return;
  }
  const explicitDays = opts.days !== undefined;
  const days = explicitDays ? Math.max(0, parseInt(opts.days, 10) || 0) : 90;
  const dirs = opts.fleet ? getKnownRepoDirs() : [repoRoot];
  const perRepo = dirs.map((d) =>
    collectRepoStats(d, {
      days,
      filterDays: explicitDays,
      allOverlaps: Boolean(opts.allOverlaps),
    }),
  );
  const hookCounts = hookBlocksByClient();
  if (opts.ui) {
    const ledger = readLoopLedger(join(repoRoot, '.git', 'adw-loop-ledger.jsonl'));
    const summaryStats = perRepo.length === 1 ? perRepo[0] : { repos: perRepo };
    const html = renderStatsDashboardHtml({ stats: summaryStats, ledger });
    if (opts.once) {
      console.log(html);
      return;
    }
    const { url } = await startStatsDashboardServer({ stats: summaryStats, ledger, port: Number(opts.port) || 0 });
    console.log(`ADW Telemetry Dashboard running at ${url}`);
    return;
  }
  const telemetry = hookCounts ? { hookBlocksByClient: hookCounts } : {};
  const codexStats = opts.codex
    ? {
        codex: {
          hookBlocksByClient: hookCounts || {},
          sessions: codexSessionStats(process.env.CODEX_HOME || join(process.env.HOME || process.env.USERPROFILE || homedir(), '.codex')),
        },
      }
    : {};
  if (opts.codex && !opts.json) {
    const sessions = codexStats.codex.sessions;
    const summary = Object.entries(codexStats.codex.hookBlocksByClient).map(([client, count]) => `${client}=${count}`).join(', ');
    console.log(`Codex hook blocks by client: ${summary || 'none'}`);
    console.log(`Codex sessions (30d): ${sessions.sessionCount}; turns: ${sessions.turns}; tokens: ${sessions.totalTokens} (input ${sessions.inputTokens}, output ${sessions.outputTokens})`);
  }
  if (hookCounts && !opts.json && !opts.codex) {
    const summary = Object.entries(hookCounts).map(([client, count]) => `${client}=${count}`).join(', ');
    console.log(`Hook blocks by client: ${summary || 'none'}`);
  }
  
  if (perRepo.length === 1) {
    const s = perRepo[0];
    s.telemetry = computeMeaningfulTelemetry({
      mergedPrs: (s.reviews?.pass || 0) + (s.reviews?.warn || 0),
      escapedDefects: (s.escapedDefects || []).length,
      reviewerBlocks: s.reviews?.block || 0,
      totalReviews: s.reviews?.total || 0,
      totalTokens: opts.codex && codexStats?.codex?.sessions?.sessionCount > 0 ? codexStats.codex.sessions.totalTokens : null,
    });
    s.waste = computeWasteTelemetry(s, repoRoot);
    if (opts.json) {
      return console.log(JSON.stringify({ ...s, ...telemetry, ...codexStats }, null, 2));
    }
    if (opts.compact) {
      printTable(
        [
          { key: 'repo', label: 'Repo' },
          { key: 'plans', label: 'Plans', align: 'right' },
          { key: 'cycle', label: 'Cycle(med)' },
          { key: 'reviews', label: 'Pass%' },
          { key: 'escaped', label: 'Escaped' },
        ],
        [
          {
            repo: s.repo,
            plans: String(s.totalPlans),
            cycle: s.cycleTimeDays.median !== null ? `${s.cycleTimeDays.median}d` : '-',
            reviews: `${s.reviews.passRate}%`,
            escaped: String(s.escapedDefects.length),
          },
        ],
      );
      return;
    }
    printRepoStatsReport(s);
    return;
  }
  
  const combinedStatus = {};
  const combinedType = {};
  const combinedVersion = {};
  const allSamples = [];
  let totalPlans = 0;
  let reviewsTotal = 0;
  let reviewsPass = 0;
  let reviewsWarn = 0;
  let reviewsBlock = 0;
  let selfReviews = 0;
  let cbTotal = 0;
  let cbChecked = 0;
  let cbDeferred = 0;
  let totalRetries = 0;
  let circuitBreakers = 0;
  let lessonsCount = 0;
  const allEscaped = [];
  
  for (const r of perRepo) {
    totalPlans += r.totalPlans;
    for (const [k, v] of Object.entries(r.byStatus)) {
      combinedStatus[k] = (combinedStatus[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.byType)) {
      combinedType[k] = (combinedType[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.byVersion || {})) {
      combinedVersion[k] = (combinedVersion[k] || 0) + v;
    }
    allSamples.push(...r.cycleTimeDays.samples);
    reviewsTotal += r.reviews.total;
    reviewsPass += r.reviews.pass;
    reviewsWarn += r.reviews.warn;
    reviewsBlock += r.reviews.block;
    selfReviews += r.reviews.selfReviews;
    cbTotal += r.checkboxes.total;
    cbChecked += r.checkboxes.checked;
    cbDeferred += r.checkboxes.deferred;
    totalRetries += r.retries.totalRetries;
    circuitBreakers += r.retries.circuitBreakers;
    lessonsCount += r.lessonsCount;
    for (const ed of r.escapedDefects) {
      allEscaped.push({ repo: r.repo, ...ed });
    }
  }
  allSamples.sort((a, b) => a - b);
  
  const fleetSummary = {
    fleet: true,
    ...telemetry,
    ...codexStats,
    days,
    repoCount: perRepo.length,
    totalPlans,
    byStatus: combinedStatus,
    byType: combinedType,
    byVersion: combinedVersion,
    cycleTimeDays: {
      sampleSize: allSamples.length,
      median: percentile(allSamples, 0.5),
      p90: percentile(allSamples, 0.9),
    },
    reviews: {
      total: reviewsTotal,
      pass: reviewsPass,
      warn: reviewsWarn,
      block: reviewsBlock,
      selfReviews,
      passRate: reviewsTotal ? round1((reviewsPass / reviewsTotal) * 100) : 0,
      warnRate: reviewsTotal ? round1((reviewsWarn / reviewsTotal) * 100) : 0,
      blockRate: reviewsTotal ? round1((reviewsBlock / reviewsTotal) * 100) : 0,
      selfReviewRate: reviewsTotal ? round1((selfReviews / reviewsTotal) * 100) : 0,
    },
    telemetry: computeMeaningfulTelemetry({
      mergedPrs: reviewsPass + reviewsWarn,
      escapedDefects: (allEscaped || []).length,
      reviewerBlocks: reviewsBlock,
      totalReviews: reviewsTotal,
      totalTokens: opts.codex && codexStats?.codex?.sessions?.sessionCount > 0 ? codexStats.codex.sessions.totalTokens : null,
    }),
    checkboxes: {
      total: cbTotal,
      checked: cbChecked,
      deferred: cbDeferred,
      deferralRate: cbTotal ? round1((cbDeferred / cbTotal) * 100) : 0,
    },
    retries: {
      totalRetries,
      circuitBreakers,
    },
    lessonsCount,
    escapedDefects: allEscaped,
    repos: perRepo,
  };
  
  if (opts.json) {
    return console.log(JSON.stringify(fleetSummary, null, 2));
  }
  if (opts.compact) {
    console.log(`=== Fleet Workflow Stats (${perRepo.length} repos, ${days || 'all'}d) ===`);
    printTable(
      [
        { key: 'repo', label: 'Repo' },
        { key: 'plans', label: 'Plans', align: 'right' },
        { key: 'cycle', label: 'Cycle(med)' },
        { key: 'reviews', label: 'Pass%' },
        { key: 'escaped', label: 'Escaped' },
      ],
      perRepo.map((r) => ({
        repo: r.repo,
        plans: String(r.totalPlans),
        cycle: r.cycleTimeDays.median !== null ? `${r.cycleTimeDays.median}d` : '-',
        reviews: `${r.reviews.passRate}%`,
        escaped: String(r.escapedDefects.length),
      })),
    );
    return;
  }
  printRepoStatsReport(fleetSummary, { isFleet: true });
}


export function codexSessionStats(codexHome, now = Date.now()) {
  const cutoff = now - 30 * 24 * 60 * 60 * 1000;
  const result = { windowDays: 30, sessionCount: 0, turns: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const root = join(codexHome, 'sessions');
  function visit(dir) {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { visit(path); continue; }
      if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue;
      let text;
      try { text = readFileSync(path, 'utf8'); } catch { continue; }
      const lines = text.split(/\r?\n/).filter(Boolean);
      let sessionTime = 0;
      let turns = 0;
      let inputTokens = 0;
      let outputTokens = 0;
      let totalTokens = 0;
      for (const line of lines) {
        let event;
        try { event = JSON.parse(line); } catch { continue; }
        const time = Date.parse(event.timestamp || event.payload?.timestamp || '');
        if (time && time > sessionTime) sessionTime = time;
        const payload = event.payload || {};
        if (event.type === 'event_msg' && ['task_complete', 'turn_complete'].includes(payload.type)) turns++;
        if (event.type === 'event_msg' && payload.type === 'token_count') {
          const usage = payload.info?.total_token_usage || payload.info?.last_token_usage || {};
          inputTokens = Math.max(inputTokens, Number(usage.input_tokens) || 0);
          outputTokens = Math.max(outputTokens, Number(usage.output_tokens) || 0);
          totalTokens = Math.max(totalTokens, Number(usage.total_tokens) || 0);
        }
      }
      if (!sessionTime) {
        try { sessionTime = statSync(path).mtimeMs; } catch { continue; }
      }
      if (sessionTime < cutoff) continue;
      result.sessionCount++;
      result.turns += turns;
      result.inputTokens += inputTokens;
      result.outputTokens += outputTokens;
      result.totalTokens += totalTokens || inputTokens + outputTokens;
    }
  }
  visit(root);
  return result;
}


function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Render a self-contained HTML telemetry dashboard for token/turn savings and loop ledger entries.
 * @param {{ stats?: Record<string, any>, ledger?: Array<Record<string, any>> }} [data]
 */
export function renderStatsDashboardHtml({ stats = {}, ledger = [] } = {}) {
  const rows = ledger
    .map(
      (e) =>
        `<tr><td>${escapeHtml(e.ts)}</td><td>${escapeHtml(e.plan)}</td><td>${escapeHtml(e.status)}</td><td>${escapeHtml(e.reason)}</td></tr>`,
    )
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>ADW Telemetry Dashboard</title>
<style>body{font-family:system-ui,sans-serif;margin:2rem;background:#0b0f17;color:#e6edf3}table{border-collapse:collapse;width:100%}th,td{border:1px solid #30363d;padding:.5rem;text-align:left}</style>
</head>
<body>
<h1>ADW Live Telemetry Dashboard</h1>
<pre>${escapeHtml(JSON.stringify(stats, null, 2))}</pre>
<h2>Loop Ledger (${ledger.length})</h2>
<table><thead><tr><th>Timestamp</th><th>Plan</th><th>Status</th><th>Reason</th></tr></thead><tbody>${rows}</tbody></table>
</body></html>`;
}

/**
 * Start a local HTTP server serving the ADW telemetry dashboard.
 * @param {{ stats?: Record<string, any>, ledger?: Array<Record<string, any>>, port?: number }} [opts]
 */
export function startStatsDashboardServer({ stats = {}, ledger = [], port = 0 } = {}) {
  const html = renderStatsDashboardHtml({ stats, ledger });
  return new Promise((resolve, reject) => {
    const server = createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      resolve({ server, port: actualPort, url: `http://127.0.0.1:${actualPort}`, html });
    });
  });
}
