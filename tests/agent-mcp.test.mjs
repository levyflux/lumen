import assert from 'node:assert/strict';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

const server = fileURLToPath(new URL('../examples/agent/mcp.mjs', import.meta.url));

async function connect(env = {}) {
  const transport = new StdioClientTransport({command: process.execPath, args: [server], env: {...process.env, LUMEN_AGENT_PORT: '0', ...env}, stderr: 'pipe'});
  const client = new Client({name: 'lumen-test', version: '0'});
  await client.connect(transport);
  return client;
}
const text = result => JSON.parse(result.content[0].text);

// Stands in for the browser page: reads relay events and answers each command.
async function fakePage(pageUrl, answer) {
  const base = new URL(pageUrl).origin;
  const {token} = await (await fetch(base + '/session')).json();
  const controller = new AbortController();
  const response = await fetch(base + '/events?token=' + encodeURIComponent(token), {signal: controller.signal});
  const seen = [];
  (async () => {
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, {stream: true});
        let end;
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
          if (!line.startsWith('data: ')) continue;
          const {id, command} = JSON.parse(line.slice(6));
          seen.push(command);
          await fetch(base + '/result', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Lumen-Session': token}, body: JSON.stringify({id, result: answer(command)})});
        }
      }
    } catch (error) { if (error.name !== 'AbortError') throw error; }
  })();
  await new Promise(r => setTimeout(r, 50));
  return {seen, close: () => controller.abort()};
}

test('MCP server lists chart tools and marks read-only ones', async () => {
  const client = await connect();
  try {
    const {tools} = await client.listTools();
    assert.deepEqual(tools.map(t => t.name).sort(), ['chart_exec', 'chart_get_state', 'chart_list_commands', 'chart_screenshot']);
    for (const name of ['chart_get_state', 'chart_list_commands', 'chart_screenshot'])
      assert.equal(tools.find(t => t.name === name).annotations.readOnlyHint, true, name);
    assert.match(tools.find(t => t.name === 'chart_exec').description, /read-only/);
  } finally { await client.close(); }
});

test('without a page, tools report NO_PAGE with the URL to open', async () => {
  const client = await connect();
  try {
    const result = await client.callTool({name: 'chart_get_state', arguments: {}});
    assert.equal(result.isError, true);
    assert.equal(text(result).error.code, 'NO_PAGE');
    assert.match(text(result).error.message, /open http:\/\/127\.0\.0\.1:\d+\/ in a browser/);
  } finally { await client.close(); }
});

test('commands reach the page and results come back; writes are refused unless allowed', async () => {
  for (const allowWrites of [false, true]) {
    const client = await connect(allowWrites ? {LUMEN_AGENT_ALLOW_WRITES: '1'} : {});
    let page;
    try {
      const pageUrl = text(await client.callTool({name: 'chart_get_state', arguments: {}})).error.message.match(/http:\/\/\S+\//)[0];
      page = await fakePage(pageUrl, command => command.cmd === 'getState' ? {ok: true, data: {symbol: 'ETH/USDC', lastPrice: 1}} : command.cmd === 'screenshot'
        ? {ok: true, data: 'data:image/png;base64,iVBORw0KGgo='} : {ok: true, data: {key: 'EMA-1'}});
      const state = await client.callTool({name: 'chart_get_state', arguments: {}});
      assert.deepEqual(text(state), {ok: true, data: {symbol: 'ETH/USDC', lastPrice: 1}});
      const shot = await client.callTool({name: 'chart_screenshot', arguments: {}});
      assert.deepEqual(shot.content[0], {type: 'image', mimeType: 'image/png', data: 'iVBORw0KGgo='});
      const write = await client.callTool({name: 'chart_exec', arguments: {command: {cmd: 'addIndicator', id: 'EMA', params: {period: 20}}}});
      if (allowWrites) assert.deepEqual(text(write), {ok: true, data: {key: 'EMA-1'}});
      else assert.equal(text(write).error.code, 'READ_ONLY');
      const invalid = await client.callTool({name: 'chart_exec', arguments: {command: {cmd: 'noSuchCommand'}}});
      assert.equal(invalid.isError, true);
      assert.deepEqual(page.seen.map(c => c.cmd), allowWrites ? ['getState', 'screenshot', 'addIndicator'] : ['getState', 'screenshot']);
    } finally { page?.close(); await client.close(); }
  }
});
