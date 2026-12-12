# Reuse an existing Charting Library datafeed

If your app already has a datafeed written for TradingView's Charting Library JS API (`onReady`, `resolveSymbol`, `getBars`, `subscribeBars`, `unsubscribeBars`), `lumen-ohlcv/datafeed-compat` wraps it as a Lumen datafeed. Your feed object stays as it is; the adapter only calls its methods.

TradingView and Charting Library are trademarks of TradingView, Inc. Lumen is not affiliated with or endorsed by TradingView. The adapter follows the public datafeed documentation and contains no TradingView code.

```js
import {Chart} from 'lumen-ohlcv/chart';
import {fromChartingLibraryDatafeed} from 'lumen-ohlcv/datafeed-compat';
import {myDatafeed} from './my-datafeed.js'; // your existing object

const feed = await fromChartingLibraryDatafeed(myDatafeed, 'BINANCE:ETHUSDT', {label: 'ETH / USDT'});
const chart = new Chart(document.querySelector('#chart'), {datafeed: feed, interval: feed.info().intervals[0], height: 480});
await chart.ready;
```

## What the adapter does

| Lumen calls | The adapter calls |
| --- | --- |
| setup | `onReady`, then `resolveSymbol(symbol)` once |
| `info()` | Built from the resolved symbol: `ticker` (or `name`) as the label, `pricescale` as `priceScale`, and the supported resolutions as intervals |
| `history({interval, from, to, limit})` | `getBars` with `{from, to, countBack: limit, firstDataRequest}`. Lumen's inclusive millisecond range becomes the source API's `[from, to)` range in seconds. `firstDataRequest` is true for the first request of each interval. |
| `subscribe({interval}, onBar)` | `subscribeBars` with a new listener id per subscription; the returned function calls `unsubscribeBars` once |

Resolutions map as follows: `1` → `1m`, `240` → `4h`, `30S` → `30s`, `D` / `1D` → `1d`, `W` / `1W` → `1w`. Month (`1M`) and tick (`10T`) resolutions have no Lumen interval and are left out. `symbolInfo.supported_resolutions` takes precedence over the `onReady` configuration.

## Options

- `intervals`: the Lumen intervals to offer, in order. Intervals the symbol does not support are dropped.
- `priceScale`: overrides `symbolInfo.pricescale`. Lumen needs a positive power of ten, so set this when your feed uses fractional price scales.
- `label`: the displayed symbol.

## Differences to know

- Bars without `volume` get volume 0.
- `getBars` results outside the requested range are dropped, and at most `limit` bars are kept.
- `onResetCacheNeeded` is accepted but does nothing. Call `chart.setInterval(...)` or `chart.setDatafeed(...)` to reload.
- The adapter covers one symbol. For symbol switching, create a new adapted feed and pass it to `chart.setDatafeed(feed)`.
- Wallet trades are not part of the source API. Add them with `chart.setTrades(...)`.
- Your feed should call callbacks asynchronously, as the source API requires.
