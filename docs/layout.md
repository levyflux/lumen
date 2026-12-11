# Multi-chart host layout · rc.16

`await Lumen.mountLayout(container, options)` loads the optional layout module. It composes the existing `Chart` facade and datafeed/plugin APIs; it does not change the live ETH gateway, subscriptions, verification, checkpoint or reconnect code. Run `npm start`, open [the offline backtest/layout example](http://127.0.0.1:4173/examples/backtest/) and select **1 / 2 / 4 图**.

```js
import Lumen from '../lib/lumen.mjs';
import {createCsvFeed} from '../examples/plugins/csv-feed.mjs';
const csv = await (await fetch('../examples/plugins/sample.csv')).text();
const workspace = await Lumen.mountLayout(document.querySelector('#workspace'), {
  layout:4, syncRange:false, storageKey:'my-chart-grid',
  feeds:{'Sample CSV':()=>createCsvFeed(csv)},
  cells:Array.from({length:4},()=>({symbol:'Sample CSV',interval:'1m'})),
  onChart(chart, {cell,symbol}) { chart.indicators.add('SMA',{period:20}); }
});
await workspace.setLayout(2);
workspace.setRangeSync(true);
```

The container needs an explicit height. Layout 1 is one chart, 2 is two columns, 4 is two columns/two rows. At widths ≤800px, cells become one column with an internal scrolling grid and 540px minimum cell height. The original ETH pair page is not replaced or restructured.

`feeds` maps display keys to a feed object, registered feed id, or async/sync factory `({cell,symbol})=>feed`. Factories should return independent adapters when the adapter has mutable per-subscription state. Info/history/subscribe are the existing checked interface; selectors list **only supported intervals**. Unknown saved intervals fall back to the selected feed's first supported interval. No candles or intervals are fabricated.

Each cell caches an independent chart per selected feed key. Changing 1/2/4 hides/reuses instances; switching back to a previous pair reuses its own chart, drawings, alerts and indicators rather than mixing them into another symbol. Timeframe changes call that chart's existing `setInterval`. Hidden cached instances keep their subscriptions until `destroy()` — this module is not a shared WebSocket multiplexer. The offline example makes no upstream request. The feature example defaults to ETH recorded 1m/5m and CSV synthetic 1m/5m. Its 240 synthetic CSV candle prices are unchanged; only their demo timestamps are explicitly rebased to the recorded start for cross-symbol sync. Recorded ETH timestamps/prices and live sources are unchanged. Grid cells default the wallet-flow pane off, while wallet portraits remain available. Other host feeds may have disjoint history; sync never fills missing history.

## Synchronization

Crosshairs synchronize **time**, not price. Actual pointer motion/press or keyboard focus identifies the active cell; a synthetic pointer-enter when a grid appears does not steal the source. Only the active cell originates sync. Targets use `inspectTime(time)` and their own price/candle bucket. A target missing that time does not invent a bar. Leaving clears crosshairs with `inspectTime(null)`. Cached hidden charts cannot originate sync.

Optional **同步时间范围** propagates actual from/to times through existing range commands. Each target clamps to its available history and existing minimum visible-bar bound (10 bars, or all of a shorter series), so differing timeframes/history may not produce identical extents. Programmatic target events cannot echo into the source, including asynchronous/clamped updates. No shared cursor state is written into feed data.

## State and lifetime

LocalStorage schema v1 stores layout count, range-sync flag and four cell `{symbol,interval}` settings under `storageKey`. Feed functions/objects are supplied by the host again after reload. Invalid schema/unknown symbols are ignored; storage denied means in-memory operation. Chart tools keep their existing per-instance scope; cached symbols get independent scope ids. The manager's default history request is the existing most-recent ≤1000 bars with from=0/to=now; on-chain adapters still own their actual available history.

Returned controller:

- `charts`: active chart instances in cell order; `state`: detached settings snapshot.
- `setLayout(1|2|4)`, `setCell(index,{symbol,interval})`: async, await readiness.
- `focus(index)`, `setRangeSync(boolean)`.
- `destroy()`: remove sync listeners and destroy every cached chart/feed subscription.

The current module offers fixed 1/2/4 arrangements, not drag-to-dock, arbitrary layout templates, a broker terminal or a remote workspace service. Unit tests pin persistence and sync loop prevention; the external dev9 script checks four-chart time alignment, reuse, feed/timeframe changes and reload.


rc.38 extends this same host to17 presets/16 panes, optional grouped sync, maximize, mobile pane fallback and JSON interchange. See [current layout reference](layouts.md). No separate chart engine or live transport was added.
