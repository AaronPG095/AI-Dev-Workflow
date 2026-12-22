import { existsSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

/**
 * Create Notion API and ticket lifecycle helpers extracted from `scripts/ticket.mjs`.
 */
export function createNotionClient({
  repoRoot,
  config,
  opts,
  isLocal,
  notionVersion,
  notionTextLimit,
  today,
  git,
  fail,
  hasTicket,
  writePlan,
}) {
  function pageId(url) {
    const id = (url || '')
      .split(/[?#]/)[0]
      .replace(/-/g, '')
      .match(/[0-9a-f]{32}(?=[^0-9a-f]*$)/i);
    if (!id) fail(`cannot read a Notion page id from "${url}"`);
    return id[0];
  }

  function readEnvToken(envPath) {
    if (!existsSync(envPath)) return '';
    const m = readFileSync(envPath, 'utf8').match(
      /^\s*NOTION_TOKEN\s*=\s*"?([^"\r\n]+)"?/m,
    );
    return m ? m[1].trim() : '';
  }

  function token() {
    if (process.env.NOTION_TOKEN) return process.env.NOTION_TOKEN.trim();
    const localToken = readEnvToken(join(repoRoot, '.env'));
    if (localToken) return localToken;
    const commonDir = git(['rev-parse', '--git-common-dir'], { allowFail: true });
    if (commonDir) {
      const mainToken = readEnvToken(resolve(repoRoot, commonDir, '..', '.env'));
      if (mainToken) return mainToken;
    }
    return '';
  }

  async function notion(method, path, body, { soft = false } = {}) {
    if (opts.dryRun) {
      console.log(
        `[dry-run] ${method} https://api.notion.com/v1/${path}\n${JSON.stringify(body, null, 2)}`,
      );
      return {
        url: 'https://www.notion.so/dry-run-00000000000000000000000000000000',
        id: 'dry-run',
        results: [],
        has_more: false,
      };
    }
    const auth = token();
    if (!auth)
      fail(
        'NOTION_TOKEN is not set (environment, .env, or main checkout .env). Stop here and tell the user; do not create the ticket another way.',
      );
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(`https://api.notion.com/v1/${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${auth}`,
          'Notion-Version': notionVersion,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.status === 429 && attempt === 0) {
        const wait = Number(res.headers.get('retry-after') || 2);
        await new Promise((r) => setTimeout(r, wait * 1000));
        continue;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = `Notion ${method} ${path} failed (${res.status}): ${json.message || res.statusText}`;
        if (soft)
          throw Object.assign(new Error(message), {
            status: res.status,
            code: json.code,
          });
        fail(message);
      }
      return json;
    }
  }

  function isNotionTaskUrl(url) {
    return /^https:\/\/(?:(?:www\.)?notion\.so\/|app\.notion\.com\/p\/)[^?#]*[\da-f]{8}(?:-?[\da-f]{4}){3}-?[\da-f]{12}(?:[?#].*)?$/i.test(url || '');
  }

  const normalizedNotionId = (id) => (id || '').replace(/-/g, '').toLowerCase();
  const notionRichText = (property) => property?.rich_text
    ?.map((part) => part.plain_text ?? part.text?.content ?? '').join('') || '';

  function ticketKey(plan) {
    if (plan.meta.devTicketKey) return plan.meta.devTicketKey;
    if (!plan.rel.startsWith(`${config.plansDir}/`))
      fail('plan must be inside the configured plansDir');
    return `${config.prefix}:${basename(plan.rel, '.plan.md')}`;
  }

  async function readNotionTask(plan) {
    if (!isNotionTaskUrl(plan.meta.ticket))
      fail(`${plan.rel}: ticket must be a canonical Notion Task URL`);
    const id = pageId(plan.meta.ticket);
    const path = `pages/${id}`;
    const page = await notion('GET', path);
    if (opts.dryRun) return { id, path, page };

    const props = page.properties;
    const key = notionRichText(props?.['Dev Ticket Key']);
    const description = notionRichText(props?.Description);
    const lastLine = description.trimEnd().split(/\r?\n/).at(-1);
    const recordedPlan = description.length !== notionTextLimit && lastLine.startsWith('Plan: ')
      ? lastLine.slice('Plan: '.length) : '';
    const project = normalizedNotionId(config.projectPageId);
    const matchesProject = project && props?.Project?.relation?.some(
      (entry) => normalizedNotionId(entry.id) === project,
    );
    if (normalizedNotionId(page.id) !== normalizedNotionId(id) ||
        page.parent?.type !== 'data_source_id' ||
        normalizedNotionId(page.parent.data_source_id) !== normalizedNotionId(config.dataSourceId) ||
        props?.['Task Lane']?.select?.name !== 'Development' ||
        key !== ticketKey(plan) || !matchesProject || recordedPlan !== plan.rel) {
      fail(`${plan.rel}: Notion Task does not match this plan's development key, lane, project, data source or recorded plan path. Reconcile the original Task before retrying.`);
    }
    return { id, path, page };
  }

  async function startTicket(plan) {
    if (isLocal) return;
    const { path, page } = await readNotionTask(plan);
    const started = page.properties?.['Started At']?.date?.start;
    return notion('PATCH', path, {
      properties: {
        Status: { status: { name: 'Doing' } },
        ...(started ? {} : { 'Started At': { date: { start: today() } } }),
      },
    });
  }

  async function existingTicket(key) {
    const page = await notion(
      'POST',
      `data_sources/${config.dataSourceId}/query`,
      {
        filter: { property: 'Dev Ticket Key', rich_text: { equals: key } },
        page_size: 2,
      },
    );
    if (!Array.isArray(page.results))
      fail(
        'Notion returned no query results; stop rather than risk creating a duplicate',
      );
    if (page.has_more || page.results.length > 1)
      fail(
        `multiple Tasks have Dev Ticket Key "${key}"; resolve the duplicate before continuing`,
      );
    return page.results?.[0];
  }

  function recordTicket(plan, page, key, { recovered = false, agent } = {}) {
    if (!hasTicket(page.url || ''))
      fail(
        'Notion returned no canonical ticket URL; stop and inspect the Task before retrying',
      );
    plan.meta.ticket = page.url;
    plan.meta.devTicketKey = key;
    if (!recovered) {
      plan.meta.status = 'planned';
      plan.meta.agent = agent;
    }
    writePlan(plan);
    console.log(
      `Ticket ${recovered ? 'recovered' : 'created (To Do)'}: ${page.url}\nPlan updated: ${plan.rel}`,
    );
  }

  async function closeTicket(plan, date = today()) {
    if (isLocal) return;
    const { path, page } = await readNotionTask(plan);
    const status = page.properties?.Status?.status?.name;
    const completed = page.properties?.['Completed At'];
    if (!opts.dryRun && (!status || !completed || !Object.hasOwn(completed, 'date')))
      fail('Notion Task is missing Status or Completed At; cannot safely close it');
    if (status === 'Done' && completed?.date?.start) return;
    await notion('PATCH', path, {
      properties: {
        Status: { status: { name: 'Done' } },
        ...(completed?.date?.start ? {} : { 'Completed At': { date: { start: date } } }),
      },
    });
  }

  return {
    pageId,
    readEnvToken,
    token,
    notion,
    startTicket,
    ticketKey,
    existingTicket,
    recordTicket,
    isNotionTaskUrl,
    readNotionTask,
    closeTicket,
  };
}
