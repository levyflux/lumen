# Candles from on-chain swaps

`lumen-ohlcv/dex` turns raw Uniswap V2 and V3 `Swap` event logs into Lumen candles and trade markers. It works with any pool that emits the same events, on any EVM chain. It does not fetch anything: you bring the logs from your own RPC provider or indexer.

```js
import {Chart} from 'lumen-ohlcv';
import {decodeSwapLog, swapsToCandles, swapMarkers, SWAP_TOPICS} from 'lumen-ohlcv/dex';

// Uniswap V3 USDC/WETH 0.05% on Ethereum: token0 = USDC (6 decimals), token1 = WETH (18).
const logs = await rpc('eth_getLogs', [{address: pool, topics: [SWAP_TOPICS.v3], fromBlock, toBlock}]);
const swaps = logs.map(log => decodeSwapLog(log, {base: 1, decimals0: 6, decimals1: 18}));

const chart = new Chart(element, {interval: '1m'});
chart.setData(swapsToCandles(swaps, 60_000, {minAmount: 0.001}), 'WETH / USDC');
chart.plugins.use({id: 'large-swaps', setup(api) { api.addMarkers(swapMarkers(swaps, {minAmount: 10})); }});
```

## What the functions do

| Function | Result |
| --- | --- |
| `decodeSwapLog(log, {base, decimals0, decimals1})` | `{time, price, amount, side, blockNumber, logIndex, tx}` for one log. The event version comes from `topics[0]`. |
| `swapsToCandles(swaps, intervalMs, {minAmount})` | OHLCV candles in time, block and log order. Volume is the base amount. Intervals with no swaps are left out, not filled. `minAmount` (default 0) skips smaller swaps. |
| `swapMarkers(swaps, {minAmount})` | A plugin marker for each swap of at least `minAmount` base, green for buys and red for sells. |

- `base` is the token index whose price you chart; the other token is the quote. Read `token0()` and `token1()` and their `decimals()` from chain once; the library does not guess them.
- `price` is the swap's execution price, `|quote amount| / |base amount|`. In V3 that differs slightly from the pool price after the swap, because it includes the fee and price impact.
- Dust swaps have rounded prices: in the V2 fixture, a swap of 0.00000001 WETH for 0.000014 USDC prices WETH at 1,400 while the pool trades near 1,456. Choose a `minAmount` that suits your pool; the default keeps every swap.
- `side` is from the trader's view: `buy` when the pool paid out the base token.
- `time` comes from the log's `blockTimestamp` (hex seconds). Some providers include it in `eth_getLogs`; otherwise copy it from the block header. Candles need it.
- Logs from blocks that are not final can be removed by a reorg. Use finalized blocks, or drop logs that come back with `removed: true`.

## Fixtures

The tests use unmodified mainnet logs from the [Uniswap V3 USDC/WETH 0.05% pool](https://etherscan.io/address/0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640) and the [Uniswap V2 USDC/WETH pair](https://etherscan.io/address/0xb4e16d0168e52d35cacd2c6185b44281ec28c9dc), in `tests/fixtures/dex/`. Each file records its block range and RPC host. To capture a new window, run `node tools/capture-dex-logs.mjs v3` (or `v2`) from a checkout; set `ETH_RPC_URL` to use your own endpoint.
