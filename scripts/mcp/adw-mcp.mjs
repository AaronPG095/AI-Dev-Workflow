#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { SLASH_COMMANDS } from '../lib/command-registry.mjs';

const workflowRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const protocolVersion = '2024-11-05';

const standardOutputSchema = {
  type: 'object',
  required: ['ok', 'exitCode', 'command', 'action', 'output'],
  properties: {
    ok: { type: 'boolean' },
    exitCode: { type: 'integer' },
    command: { type: 'string' },
    action: { type: 'string' },
    output: { type: 'string' },
    data: {},
  },
  additionalProperties: true,
};

const tools = [
  tool('adw_status', 'Inspect or resume the workflow state.', ['prime', 'resume', 'takeover', 'doctor', 'stats', 'overview', 'codex_audit', 'eval'], {
    plan: string('Plan path or identifier'), args: rawArgs(),
  }),
  tool('adw_plan', 'Create, manage, or inspect a workflow plan.', ['new', 'create', 'start', 'lint', 'blueprint', 'adr', 'ready'], {
    plan: string('Plan path'), topic: string('Plan, blueprint, or ADR topic'), type: string('Plan type'), agent: string('AI client name'), args: rawArgs(),
  }),
  tool('adw_tick', 'Update plan progress or open the active plan.', ['tick', 'defer', 'handoff', 'log', 'open'], {
    plan: string('Plan path'), target: string('Checkbox index or target text'), verified: string('Verification evidence'), commit: { type: 'boolean', description: 'Commit the tick or handoff' }, args: rawArgs(),
  }),
  tool('adw_review', 'Prepare or record an independent workflow review.', ['pack', 'review', 'route'], {
    plan: string('Plan path'), test: { type: 'boolean', description: 'Include test details in the review packet' }, agent: string('AI client name'), reviewerId: string('Independent reviewer session identifier'), verdict: string('Review verdict: pass, warn, or block'), summary: string('Review summary'), args: rawArgs(),
  }),
  tool('adw_ship', 'Check, open, link, or merge a workflow pull request.', ['check', 'pr', 'ship', 'merge'], {
    plan: string('Plan path'), prUrl: string('Pull request URL for ship'), args: rawArgs(),
  }),
  tool('adw_roadmap', 'Inspect or update the release roadmap.', ['init', 'status', 'notes', 'closeout', 'roadmap_status', 'loop'], {
    version: string('Release version'), write: { type: 'boolean', description: 'Write generated release notes' }, args: rawArgs(),
  }),
];

function string(description) { return { type: 'string', description }; }
function object(description) { return { type: 'object', description, additionalProperties: true }; }
function rawArgs() {
  return { oneOf: [object('Additional ticket CLI options'), { type: 'array', items: { type: 'string' }, description: 'Raw ticket CLI flags and values' }] };
}
function tool(name, description, actions, properties) {
  return {
    name, description,
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: { action: { type: 'string', enum: actions }, cwd: string('Repository working directory'), ...properties },
      required: ['action'],
    },
    outputSchema: standardOutputSchema,
  };
}

const resources = [
  ['adw://rules/workflow', 'Workflow instructions', 'AGENTS.md'],
  ['adw://rules/response-style', 'Response style guidance', '.agents/skills/response-style/SKILL.md'],
  ['adw://templates/plan', 'Plan template', 'docs/plans/_template.plan.md'],
  ['adw://templates/roadmap', 'Roadmap template', 'docs/_ROADMAP.template.md'],
].map(([uri, name, path]) => ({ uri, name, mimeType: 'text/markdown', path }));
resources.push(
  { uri: 'adw://state/roadmap', name: 'Active roadmap', mimeType: 'text/markdown', state: 'roadmap' },
  { uri: 'adw://state/active-plan', name: 'Active plan', mimeType: 'text/markdown', state: 'active-plan' },
);

function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function writeMessage(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function addFlag(argv, name, value) {
  if (value === undefined || value === null || value === false) return;
  const flag = `--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
  if (value === true) argv.push(flag);
  else if (['string', 'number'].includes(typeof value)) argv.push(flag, String(value));
  else throw new TypeError(`Unsupported value for ${flag}`);
}

function buildCommand(name, input) {
  const { action, plan, topic, target, version } = input;
  const argv = [];
  let command = action === 'codex_audit' ? 'codex-audit' : action;
  if (topic && ['new', 'blueprint', 'adr'].includes(action)) argv.push(topic);
  if (plan && !['new', 'adr'].includes(action)) argv.push(plan);
  if (name === 'adw_roadmap') {
    if (action === 'roadmap_status') {
      command = 'roadmap';
      argv.push('status');
    } else if (action === 'loop') {
      command = 'loop';
    } else {
      command = 'release';
      argv.push(action);
      if (version) argv.push(version);
    }
  }
  if (target && ['tick', 'defer'].includes(action)) argv.push('--target', target);

  const omitted = new Set(['action', 'cwd', 'plan', 'topic', 'target', 'version', 'args']);
  for (const [key, value] of Object.entries(input)) {
    if (omitted.has(key)) continue;
    if (key === 'commit' && value === false && action === 'tick') argv.push('--no-commit');
    else if (key === 'prUrl') {
      if (action !== 'ship') {
        throw new TypeError('prUrl requires action ship');
      }
      addFlag(argv, 'pr', value);
    } else if (key === 'agent' && action === 'route') addFlag(argv, 'client', value);
    else addFlag(argv, key, value);
  }
  if (Array.isArray(input.args)) {
    for (const part of input.args) {
      if (typeof part !== 'string') throw new TypeError('args array must contain only strings');
      argv.push(part);
    }
  } else if (isObject(input.args)) {
    for (const [key, value] of Object.entries(input.args)) addFlag(argv, key, value);
  }
  return [command, ...argv];
}

function runTicket(cwd, args, action) {
  const localCli = join(cwd, 'scripts', 'ticket.mjs');
  const routeClientIndex = args.indexOf('--client');
  const policyDispatch = (action === 'route' && routeClientIndex >= 0 && args[routeClientIndex + 1]?.toLowerCase() === 'codex') ||
    (action === 'review' && args.includes('--codex'));
  const cli = !policyDispatch && existsSync(localCli) ? localCli : join(workflowRoot, 'scripts', 'ticket.mjs');
  const env = { ...process.env };
  delete env.ADW_REPO_ROOT;
  delete env.ADW_GLOBAL;
  if (cli !== localCli) env.ADW_REPO_ROOT = cwd;
  if (action === 'open') delete env.ADW_NO_OPEN;
  else env.ADW_NO_OPEN = '1';

  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [cli, ...args], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (part) => { stdout += part; });
    child.stderr.setEncoding('utf8').on('data', (part) => { stderr += part; });
    child.on('error', (error) => resolvePromise({ stdout, stderr: `${stderr}${error.message}`, code: 1 }));
    child.on('close', (code) => resolvePromise({ stdout, stderr, code: code ?? 1 }));
  });
}

function emitProgress(progressToken, progress, total, message) {
  if (progressToken === undefined || progressToken === null) return;
  writeMessage({
    jsonrpc: '2.0',
    method: 'notifications/progress',
    params: { progressToken, progress, total, message },
  });
}

async function callTool(params, meta) {
  if (!isObject(params) || typeof params.name !== 'string' || !isObject(params.arguments)) {
    throw new TypeError('tools/call requires name and an arguments object');
  }
  const definition = tools.find((entry) => entry.name === params.name);
  if (!definition) throw new TypeError(`Unknown tool: ${params.name}`);
  const input = params.arguments;
  const { properties } = definition.inputSchema;
  if (!properties.action.enum.includes(input.action)) {
    throw new TypeError(`Invalid action for ${params.name}`);
  }
  for (const [key, value] of Object.entries(input)) {
    const valid = key === 'args'
      ? Array.isArray(value) || isObject(value)
      : Object.hasOwn(properties, key) && typeof value === properties[key].type;
    if (!valid) throw new TypeError(`Invalid argument for ${params.name}: ${key}`);
  }
  const cwd = resolve(input.cwd ?? process.cwd());
  const [command, ...args] = buildCommand(params.name, input);
  const progressToken = meta?.progressToken ?? params._meta?.progressToken;
  emitProgress(progressToken, 0, 2, `Running ${command} (${input.action})`);
  const result = await runTicket(cwd, [command, ...args], input.action);
  emitProgress(progressToken, 2, 2, `Completed ${command} (exit ${result.code})`);
  const output = `${result.stdout}${result.stderr}`.trimEnd();
  let parsedData;
  const trimmedStdout = result.stdout.trim();
  if (trimmedStdout.startsWith('{') || trimmedStdout.startsWith('[')) {
    try { parsedData = JSON.parse(trimmedStdout); } catch { /* leave text-only */ }
  }
  return {
    content: [{ type: 'text', text: output || (result.code === 0 ? 'Command completed with no output.' : `Command exited with code ${result.code}.`) }],
    structuredContent: {
      ok: result.code === 0,
      exitCode: result.code,
      command,
      action: input.action,
      output,
      ...(parsedData !== undefined ? { data: parsedData } : {}),
    },
    isError: result.code !== 0,
  };
}

function readResource(uri) {
  const resource = resources.find((entry) => entry.uri === uri);
  if (!resource) throw new TypeError(`Unknown resource: ${uri}`);
  if (resource.state === 'roadmap') {
    const path = join(process.cwd(), 'docs/ROADMAP.md');
    const text = existsSync(path) ? readFileSync(path, 'utf8') : 'No roadmap found at docs/ROADMAP.md.';
    return { contents: [{ uri, mimeType: resource.mimeType, text }] };
  }
  if (resource.state === 'active-plan') {
    const plansDir = join(process.cwd(), 'docs/plans');
    let text = 'No active plan found in docs/plans/.';
    if (existsSync(plansDir)) {
      const activePlan = readdirSync(plansDir)
        .filter((name) => name.endsWith('.plan.md') && name !== '_template.plan.md')
        .sort()
        .find((name) => {
          const content = readFileSync(join(plansDir, name), 'utf8');
          const fm = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
          return Boolean(fm && /^status:\s*(?:in-progress|doing)\s*$/im.test(fm[1]));
        });
      if (activePlan) text = readFileSync(join(plansDir, activePlan), 'utf8');
    }
    return { contents: [{ uri, mimeType: resource.mimeType, text }] };
  }
  const path = join(workflowRoot, resource.path);
  if (!existsSync(path)) throw new Error(`Resource file is missing: ${resource.path}`);
  return { contents: [{ uri, mimeType: resource.mimeType, text: readFileSync(path, 'utf8') }] };
}

// Run ticket commands in request order so plan edits from one client cannot race.
let ticketQueue = Promise.resolve();

async function handle(request) {
  if (!isObject(request) || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    return rpcError(null, -32600, 'Invalid Request');
  }
  const hasId = Object.prototype.hasOwnProperty.call(request, 'id');
  const id = hasId ? request.id : undefined;
  if (hasId && !(typeof id === 'string' || typeof id === 'number' || id === null)) {
    return rpcError(null, -32600, 'Invalid Request');
  }
  const params = request.params ?? {};
  if (!isObject(params)) return hasId ? rpcError(id, -32602, 'Invalid params') : null;

  try {
    switch (request.method) {
      case 'notifications/initialized':
        return null;
      case 'initialize':
        if (!hasId) return null;
        return { jsonrpc: '2.0', id, result: { protocolVersion, capabilities: { tools: {}, resources: {}, prompts: {} }, serverInfo: { name: 'adw-mcp', version: '1.0.0' } } };
      case 'ping':
        return hasId ? { jsonrpc: '2.0', id, result: {} } : null;
      case 'tools/list':
        return hasId ? { jsonrpc: '2.0', id, result: { tools } } : null;
      case 'prompts/list':
        return hasId ? { jsonrpc: '2.0', id, result: { prompts: SLASH_COMMANDS.map((cmd) => ({
          name: cmd.name,
          description: cmd.description || cmd.summary,
          arguments: [{ name: 'arguments', description: 'Optional command arguments', required: false }],
        })) } } : null;
      case 'prompts/get': {
        if (!hasId) return null;
        if (typeof params.name !== 'string') throw new TypeError('prompts/get requires a prompt name');
        const cmd = SLASH_COMMANDS.find((entry) => entry.name === params.name);
        if (!cmd) throw new TypeError(`Unknown prompt: ${params.name}`);
        const skillName = cmd.skill || cmd.name;
        if (typeof skillName !== 'string' || !/^[a-z0-9][a-z0-9-]*$/i.test(skillName)) {
          throw new TypeError(`Prompt has an invalid skill name: ${params.name}`);
        }
        const path = join(workflowRoot, '.agents/skills', skillName, 'SKILL.md');
        if (!existsSync(path)) throw new TypeError(`Prompt skill file is missing: ${skillName}`);
        let text = readFileSync(path, 'utf8');
        const args = params.arguments?.arguments;
        if (args !== undefined && args !== null && String(args).length) text += `\n\nArguments: ${String(args)}`;
        return { jsonrpc: '2.0', id, result: { description: cmd.description || cmd.summary, messages: [{ role: 'user', content: { type: 'text', text } }] } };
      }
      case 'tools/call': {
        if (!hasId) return null;
        const result = ticketQueue.then(() => callTool(params, params._meta));
        ticketQueue = result.catch(() => {});
        return { jsonrpc: '2.0', id, result: await result };
      }
      case 'resources/list':
        if (!hasId) return null;
        return { jsonrpc: '2.0', id, result: { resources: resources.map(({ uri, name, mimeType }) => ({ uri, name, mimeType })) } };
      case 'resources/read':
        if (!hasId) return null;
        if (typeof params.uri !== 'string') throw new TypeError('resources/read requires a uri');
        return { jsonrpc: '2.0', id, result: readResource(params.uri) };
      default:
        return hasId ? rpcError(id, -32601, `Method not found: ${request.method}`) : null;
    }
  } catch (error) {
    if (!hasId) return null;
    const invalidParams = error instanceof TypeError;
    return rpcError(id, invalidParams ? -32602 : -32603, error.message || 'Internal error');
  }
}

const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
lines.on('line', (line) => {
  if (!line.trim()) return;
  let request;
  try {
    request = JSON.parse(line);
  } catch {
    writeMessage(rpcError(null, -32700, 'Parse error'));
    return;
  }
  void handle(request).then((response) => {
    if (response) writeMessage(response);
  });
});
