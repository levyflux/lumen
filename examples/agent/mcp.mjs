// MCP server for the agent example. It starts the loopback relay in this process
// and exposes the chart's JSON commands as MCP tools over stdio. Read-only unless
// LUMEN_AGENT_ALLOW_WRITES=1. stdout carries the MCP protocol; logs go to stderr.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import {createAgentRelay} from './relay.mjs';

export async function startChartMcp({port = 4180, readOnly = true, transport = new StdioServerTransport()} = {}) {
  const relay = createAgentRelay({readOnly});
  await new Promise((done, fail) => relay.server.once('error', fail).listen(port, '127.0.0.1', done));
  const base = 'http://127.0.0.1:' + relay.server.address().port;
  const pageUrl = base + '/';

  async function exec(command) {
    const {token} = await (await fetch(base + '/session')).json();
    const response = await fetch(base + '/command', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Lumen-Session': token},
      body: JSON.stringify(command)
    });
    const result = await response.json();
    if (!result.ok && result.error?.code === 'NO_PAGE') result.error.message += ': open ' + pageUrl + ' in a browser';
    return result;
  }
  const reply = result => ({content: [{type: 'text', text: JSON.stringify(result, null, 2)}], isError: !result.ok});

  const server = new McpServer({name: 'lumen-chart', version: '0.1.0'});
  server.registerTool('chart_list_commands', {
    description: 'List the chart commands with their JSON Schemas and read-only flags. Call this first.',
    annotations: {readOnlyHint: true}
  }, async () => reply(await exec({cmd: 'listCommands'})));
  server.registerTool('chart_get_state', {
    description: 'Read the symbol, interval, last price, visible range, indicators, drawings and alerts.',
    annotations: {readOnlyHint: true}
  }, async () => reply(await exec({cmd: 'getState'})));
  server.registerTool('chart_exec', {
    description: 'Run one chart command, e.g. {"cmd":"addIndicator","id":"EMA","params":{"period":20}}. '
      + 'Use only commands from chart_list_commands. ' + (readOnly ? 'This server is read-only: commands that change the chart are rejected.' : 'Commands that change the chart are allowed.'),
    inputSchema: {command: z.looseObject({cmd: z.string()}).describe('A chart command object with a cmd field')},
    annotations: {readOnlyHint: readOnly}
  }, async ({command}) => reply(await exec(command)));
  server.registerTool('chart_screenshot', {
    description: 'Capture the chart canvas as a PNG image.',
    annotations: {readOnlyHint: true}
  }, async () => {
    const result = await exec({cmd: 'screenshot', type: 'image/png'});
    const match = result.ok && typeof result.data === 'string' && /^data:(image\/png);base64,(.+)$/.exec(result.data);
    return match ? {content: [{type: 'image', mimeType: match[1], data: match[2]}]} : reply(result.ok ? {ok: false, error: {code: 'SCREENSHOT', message: 'No PNG data', path: '$'}} : result);
  });

  await server.connect(transport);
  console.error('Lumen chart MCP: open ' + pageUrl + ' (' + (readOnly ? 'read-only' : 'writes allowed') + ')');
  return {pageUrl, async close() { await server.close(); await relay.close(); }};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mcp = await startChartMcp({
    port: Number(process.env.LUMEN_AGENT_PORT ?? 4180),
    readOnly: process.env.LUMEN_AGENT_ALLOW_WRITES !== '1'
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await mcp.close(); process.exit(0); });
}
