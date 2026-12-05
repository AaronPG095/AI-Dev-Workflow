import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

/** Remove only the local router's known transport receipt before source-line validation. */
export function stripLocalRouterMetadata(output) {
  if (typeof output !== 'string') return output;
  return output.replace(/^\[provider=[A-Za-z0-9_.:/-]+,\s*model=[A-Za-z0-9_.:/-]+,\s*cache=(?:hit|miss)\]\r?\n/u, '');
}

/** Call the configured local router through its MCP stdio launcher. */
export async function callLocalRouter(routerLauncher, request, { env = process.env, timeoutMs = 90000 } = {}) {
  const child = spawn(process.execPath, [routerLauncher], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env });
  const reader = createInterface({ input: child.stdout });
  let stderr = '';
  let closed = false;
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => { stderr = `${stderr}${chunk}`.slice(-8000); });
  let id = 0;
  const waiters = new Map();
  const settlePending = (message) => {
    closed = true;
    for (const resolveWaiter of waiters.values()) resolveWaiter({ error: { message } });
    waiters.clear();
  };
  reader.on('line', (line) => {
    let message;
    try { message = JSON.parse(line); } catch { return; }
    if (message.id !== undefined && waiters.has(message.id)) {
      waiters.get(message.id)(message);
      waiters.delete(message.id);
    }
  });
  child.on('error', (error) => settlePending(error.message));
  child.on('exit', (code, signal) => settlePending(`local router MCP exited before replying (code ${code ?? 'none'}, signal ${signal ?? 'none'})`));
  child.stdout.on('end', () => settlePending('local router MCP closed stdout before replying'));
  child.stdout.on('close', () => settlePending('local router MCP closed stdout before replying'));
  child.stdin.on('error', (error) => settlePending(`local router MCP stdin failed: ${error.message}`));
  child.stdin.on('close', () => settlePending('local router MCP closed stdin before replying'));
  const send = async (method, params) => {
    if (closed) throw new Error('local router MCP transport is closed');
    const requestId = ++id;
    const responsePromise = new Promise((resolveWaiter, reject) => {
      const timer = setTimeout(() => { waiters.delete(requestId); reject(new Error('local router MCP timed out')); }, timeoutMs);
      waiters.set(requestId, (message) => { clearTimeout(timer); resolveWaiter(message); });
    });
    try { child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params })}\n`); }
    catch (error) {
      waiters.get(requestId)?.({ error: { message: error.message } });
      waiters.delete(requestId);
    }
    return responsePromise;
  };
  try {
    const initialized = await send('initialize', {
      protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'codex-diagnosis', version: '1.0.0' },
    });
    if (initialized.error || initialized.result?.protocolVersion !== '2024-11-05') throw new Error(initialized.error?.message || 'local router MCP initialization failed');
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    const result = await send('tools/call', { name: 'offload_llm', arguments: request });
    if (result.error) throw new Error(result.error.message || 'local router MCP request failed');
    if (result.result?.isError) throw new Error(result.result.content?.map((part) => part.text || '').join('\n') || 'local router MCP returned an error');
    const structured = result.result?.structuredContent;
    let output = typeof structured?.output === 'string'
      ? structured.output
      : result.result?.content?.filter((part) => part.type === 'text').map((part) => part.text || '').join('\n');
    if (typeof output === 'string' && output.startsWith('{')) {
      try { const parsed = JSON.parse(output); if (typeof parsed.output === 'string') output = parsed.output; } catch { /* Keep plain text. */ }
    }
    return { output: stripLocalRouterMetadata(output), routerAvailable: true };
  } finally {
    reader.close();
    child.kill();
    if (stderr) process.stderr.write(stderr);
  }
}
