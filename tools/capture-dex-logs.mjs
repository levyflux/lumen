// Records raw Uniswap-style Swap logs from Ethereum mainnet into tests/fixtures/dex/.
// Read-only JSON-RPC. Usage: node tools/capture-dex-logs.mjs v3|v2 [--blocks N] [--end BLOCK]
// Set ETH_RPC_URL to use your own endpoint.
import {writeFile, mkdir} from 'node:fs/promises';

const RPC = process.env.ETH_RPC_URL || 'https://ethereum-rpc.publicnode.com';
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const POOLS = {
  // Uniswap V3 USDC/WETH 0.05%, the pool the real-markets example already uses.
  v3: {address: '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640', factory: '0x1f98431c8ad98523631ae4a59f267346ea31f984', topic: '0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67', blocks: 60},
  // Uniswap V2 USDC/WETH pair.
  v2: {address: '0xb4e16d0168e52d35cacd2c6185b44281ec28c9dc', factory: '0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f', topic: '0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822', blocks: 1500}
};
let id = 0;
async function rpc(method, params) {
  const response = await fetch(RPC, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: ++id, method, params})});
  const body = await response.json();
  if (body.error) throw Error(method + ': ' + body.error.message);
  return body.result;
}
const word = hex => '0x' + hex.slice(-40).toLowerCase();

const version = process.argv[2];
const pool = POOLS[version];
if (!pool) throw Error('Usage: capture-dex-logs.mjs v3|v2 [--blocks N] [--end BLOCK]');
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : undefined; };
if (await rpc('eth_chainId', []) !== '0x1') throw Error('Expected Ethereum mainnet');
for (const [selector, expected] of [['0x0dfe1681', USDC], ['0xd21220a7', WETH], ['0xc45a0155', pool.factory]]) {
  const got = word(await rpc('eth_call', [{to: pool.address, data: selector}, 'finalized']));
  if (got !== expected) throw Error('Unexpected pool metadata ' + selector + ': ' + got);
}
const finalized = parseInt((await rpc('eth_getBlockByNumber', ['finalized', false])).number, 16);
const end = arg('--end') ?? finalized, blocks = arg('--blocks') ?? pool.blocks, first = end - blocks + 1;
if (end > finalized) throw Error('Choose a finalized block');
const logs = [], stamps = new Map();
for (let lo = first; lo <= end; lo += 50) {
  const hi = Math.min(lo + 49, end);
  for (const log of await rpc('eth_getLogs', [{address: pool.address, topics: [pool.topic], fromBlock: '0x' + lo.toString(16), toBlock: '0x' + hi.toString(16)}])) {
    if (log.removed) throw Error('Removed log in a finalized range');
    let stamp = log.blockTimestamp;
    if (!stamp) {
      if (!stamps.has(log.blockNumber)) stamps.set(log.blockNumber, (await rpc('eth_getBlockByNumber', [log.blockNumber, false])).timestamp);
      stamp = stamps.get(log.blockNumber);
    }
    logs.push({address: log.address.toLowerCase(), topics: log.topics, data: log.data, blockNumber: log.blockNumber, logIndex: log.logIndex, transactionHash: log.transactionHash, blockTimestamp: stamp});
  }
}
if (!logs.length) throw Error('No Swap logs in range');
const out = {
  provenance: {chain: 'ethereum-mainnet', chainId: 1, pool: pool.address, version, token0: {symbol: 'USDC', address: USDC, decimals: 6}, token1: {symbol: 'WETH', address: WETH, decimals: 18},
    fromBlock: first, toBlock: end, rpc: new URL(RPC).host, capturedAt: new Date().toISOString().slice(0, 10), note: 'Raw eth_getLogs output for finalized blocks; unmodified apart from key selection.'},
  logs
};
await mkdir(new URL('../tests/fixtures/dex/', import.meta.url), {recursive: true});
await writeFile(new URL('../tests/fixtures/dex/' + version + '-usdc-weth.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(version, pool.address, 'blocks', first, '-', end, 'logs', logs.length);
