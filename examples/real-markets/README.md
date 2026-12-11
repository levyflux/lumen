# Real market examples

From the repository root with Node.js 18+ and npm, choose a command. The bundle and the real historical snapshots are included. No install, API key, wallet connection or build is required.

| Example | Command | Open |
|---|---|---|
| Ethereum Uniswap V3 WETH / USDC | `npm run example:dex` | [localhost:4174](http://127.0.0.1:4174/) |
| Binance USDⓈ-M BTCUSDT perpetual | `npm run example:cex` | [localhost:4175](http://127.0.0.1:4175/) |

The pages also work on your own static host. Serve the project over HTTP and open `examples/real-markets/index.html?market=dex` or `?market=cex`. The sample servers bind to loopback and accept a `PORT` environment override.

## Compare the pool and a perpetual in the same window

Run `npm run example:pair:archive` and open [localhost:4176](http://127.0.0.1:4176/), or choose **双图对照** in either example. This separate, bundled dataset compares ETH exposures during the same UTC window on November 30, 2026. The left chart aggregates real WETH/USDC pool swaps; the right chart shows Binance ETHUSDT perpetuals, OI in ETH and settled funding in percent. Both charts use five-minute bars and their own price scales. Move the crosshair, use the arrow keys, or choose a wallet fill or settlement in the event panel to locate the same instant. Pan and zoom remain independent. On phones the charts stack and events open in a sheet.

To reproduce the paired dataset run `npm run example:pair:archive -- --refresh --block 26529348`. The capture reads 900 finalized blocks and intersects the pool's complete five-minute buckets with the matching exchange archive. Empty or incomplete buckets are never bridged with invented candles. `captureSwapCount` counts the underlying complete minutes before the final shared-window trim.

## Connect your own chart

[adapters.mjs](adapters.mjs) converts the two source formats to ordinary chart inputs. [page.mjs](page.mjs) mounts the chart and displays the original evidence. Host the prebuilt `dist/` directory and your data on your site.

```js
import {mountChart} from './dist/direct.mjs';
import {perpetualSnapshot} from './examples/real-markets/adapters.mjs';

const model = perpetualSnapshot(yourSnapshot);
const chart = mountChart(container, {
  label: model.label, intervalMs: model.intervalMs, initialPanes: model.initialPanes
});
chart.setData(model.candles);
chart.setMetrics(model.metrics);
// On unmount
chart.destroy();
```

For the DEX variant use `poolSnapshot(yourSnapshot)` and `chart.setTrades(model.trades)`. To update a streaming candle use `chart.update(candle)`. Candle timestamps and metric keys are Unix milliseconds. `setTrades` and `setMetrics` accept complete replacement datasets for the current market. Set the new candle history before applying its trades and metrics when switching markets. For linked embeds, pass `onCrosshairTime(timeMs)` to `mountChart` and call `otherChart.inspectTime(timeMs)` on the other chart. The method returns false for unavailable candles. Programmatic inspection does not re-emit the callback. The page uses the same API to jump from an evidence row to a candle.

Omitting `initialPanes` uses the regular six-pane preset. Pass `[]` for a price-and-volume chart.

## Verify a pool fill

Click a wallet portrait. A grouped portrait opens a list of distinct wallets; choose one and page through its fills. Follow **Etherscan · Log N**, open the transaction's event logs, and match N, the pool contract and the Swap amounts. The events panel also gives the full transaction origin address. Portraits are deterministic address icons.

The Ethereum mainnet pool is [Uniswap V3 USDC/WETH 0.05%](https://etherscan.io/address/0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640). Swap amounts use the pool perspective. USDC is token0 (6 decimals), WETH token1 (18 decimals). Negative WETH means the pool delivered WETH. The plotted execution price is the absolute USDC delta divided by the absolute WETH delta. Volume is absolute WETH. The receipt's `from` identifies the transaction origin; a routed or bundled fill can have a different economic owner.

The capture reads 360 finalized blocks, drops the partial UTC minutes at each edge, and aggregates every two-sided Swap in order of block and log index. Empty minutes are omitted. Markers sample the last two fills in every fifth active minute among the most recent 25 active minutes. The collector verifies every marked fill against its successful receipt. [dex.json](data/dex.json) retains the block range and hash, raw signed ABI data, topics, transaction hash and log index. Your own host can instead select wallets from a real follow list.

An optional fill `source: {label, url}` adds the evidence link to the detail card. Supply absolute HTTPS links to a source your application trusts. Equal-looking fills in the same transaction can be distinguished by including the log index in the label.

## Verify a perpetual settlement

Move the crosshair over a funding bar. The candle and both pane readouts select the same hour; the settlement panel gives original settlement times in UTC, hourly opens, OI and paid rates. A missing rate remains a gap. The default data covers three completed UTC days.

The adapter combines official [Binance public archives](https://github.com/binance/binance-public-data). It verifies the published SHA-256 of every ZIP, selects UTC hourly OHLCV and uses only OI observations whose timestamps exactly equal a candle open. `sum_open_interest` is in BTC for this linear BTCUSDT contract; the notional USDT column is excluded. A settled funding ratio is multiplied by 100 once to obtain percent. A settlement belongs to the closed historical hour containing its actual timestamp, which remains in `settledAt`. Missing points are never filled. These retrospective bars do not imply the settled rate was known at the start of that hour. The data-source menu lists the original archives; [cex.json](data/cex.json) includes their checksums.

## Fetch and serve in one command

With Python 3.9+ installed, `npm run example:dex -- --refresh` captures the latest finalized window and starts the chart. `npm run example:cex -- --refresh` reads the last three UTC days of the previous calendar month, then starts the chart. Append `--block 26547463` for DEX or `--day 2026-11-28` for CEX to pick a historical window. If an upstream is unavailable, capture fails explicitly and preserves the saved data. The wallet event details include a second explorer for cases where Etherscan requests browser verification.

## Capture another window

Python 3.9+ with system TLS and internet access is optional for refreshing data. Run from the project root and reload the page. Captures are written atomically only after validation.

```sh
python3 examples/real-markets/capture.py dex
python3 examples/real-markets/capture.py dex --block 26547463
python3 examples/real-markets/capture.py cex --day 2026-11-28
```

The first command captures the latest finalized Ethereum window. Set `ETH_RPC_URL` to your own mainnet endpoint if the default public service is unavailable. A historical replay needs a provider that serves logs and historical calls at that height. For CEX choose a three-day window for which Binance has already published daily candles and metrics and the monthly funding archive. Both examples display the captured time range and run without upstream access after capture.

## Recheck the integration

After `npm ci` and `npx playwright install chromium`, run `npm test` and `npm run test:markets`. The browser test opens an avatar, checks its amount, price and receipt URL against the captured log, and follows that URL in a new tab using an intercepted third-party destination. It checks both settled and empty funding hours, linked ETH views, mobile drawers and a failed snapshot request. The published data was separately checked against upstream sources. [Desktop comparison](../../docs/real-markets/eth-linked-desktop.png) · [Mobile comparison](../../docs/real-markets/eth-linked-mobile.png) · [Mobile wallet receipt](../../docs/real-markets/wallet-receipt-mobile.png)
