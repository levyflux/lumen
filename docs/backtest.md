# Local bar-close backtesting · rc.16

**Signals fill at the CLOSE of the signal bar, after seeing that bar's OHLCV. This is a simplified, optimistic same-close assumption — no intrabar order book, next-open execution, tick simulation or Pine strategy runtime. The last position is forcibly closed on the final input bar.** Live snapshots include the current forming bar if the feed supplies it; the engine treats its snapshot close as the supplied bar close. Use completed input bars when that distinction matters.

Run `npm start`, open [the offline example](http://127.0.0.1:4173/examples/backtest/), then choose **EMA 交叉回测** or **参数热图**. It uses the unchanged recorded ETH fixture, with explicitly synthetic wallet portraits for context. No exchange, account, provider key, broker or order execution is involved.

## API and EMA-cross strategy

Available on direct `mountChart`, `new Lumen.Chart` and connected `<lumen-chart>`. The legacy iframe `createChart` data-only wrapper remains unchanged. No backtest code loads until requested.

```js
const strategy = ctx => {
  const a = ctx.indicator('EMA', {period: ctx.params.fast});
  const b = ctx.indicator('EMA', {period: ctx.params.slow});
  if (!ctx.i || !Number.isFinite(a + b)) return;
  const pa = ctx.indicator('EMA', {period:ctx.params.fast}, 'value', ctx.i - 1);
  const pb = ctx.indicator('EMA', {period:ctx.params.slow}, 'value', ctx.i - 1);
  if (a > b && pa <= pb) ctx.long();
  if (a < b && pa >= pb) ctx.short();
};
const result = await chart.backtest({
  strategy, params:{fast:9, slow:21},
  initialCapital:10_000, size:1, // default quantity: one BASE unit
  fees:{bps:5}, slippage:2       // adverse slippage in bps on EACH side
});
console.log(result.stats, result.trades, result.equity);
```

The same algorithm ships as `strategy:'EMA_CROSS'` and in [the example](../examples/backtest/page.mjs). Strategy functions must be synchronous. A new run/sweep supersedes the previous one; `chart.backtest.cancel()` also invalidates work waiting for its lazy chunk. `clear()` removes simulated overlays/equity and hides the panel. `await chart.backtest.show()` opens the tabs without a run. Both `backtest` and `sweep` completion events carry the result as `event.detail`.

| Option | Meaning / default |
|---|---|
| `strategy` | Trusted JS function, bundled `EMA_CROSS`, or host-registered id; default EMA_CROSS. |
| `params` | Finite number/string/boolean values. EMA defaults fast=9 / slow=21, SMA-seeded EMAs. |
| `fees` | Fraction number, `{fraction:0.001}`, or `{bps:10}`; default 0. Both entry and exit pay `abs(fillPrice*quantity)*fraction`. |
| `slippage` | Nonnegative bps, below 10000; default 0. Buys pay close×(1+s), sells receive close×(1−s). Applies on both sides, including reversal/end liquidation. |
| `initialCapital` | Positive accounting capital, default 10000. |
| `size` | Positive fixed default BASE quantity, default 1; `long(q)` / `short(q)` can override quantity per entry. No automatic equity fraction sizing. |
| `periodsPerYear` | Sharpe DAILY-return annualization override. Default365; optional252 means252 daily periods/year, never bars/year. |
| `signal` | Optional AbortSignal. |
| `onProgress` | Run progress 0…1, or sweep progress `{completed,total}`. |

Capital is PnL accounting, **not** a buying-power/leverage/margin model. Position notional can exceed capital; no borrowing/funding costs, liquidation rules, financing interest, taxes, dividends, stops/limits, partial fills or market impact are modeled. Shorts are symmetric PnL. Do not interpret this as a live executable strategy or a realistic profitability claim.

## Context and causality

`ctx.i` is the current index, `length=i+1`; `bar` and `barAt(i)` are frozen real OHLCV records. `open/high/low/volume/time(i?)` read current/prior fields; `price(i?)` reads close. **`ctx.close()` is an order command**, so use `ctx.bar.close` or `ctx.price()` for a closing price. Future/negative/non-integer indices throw. `position` is a frozen snapshot or null; `equity` is current mark-to-market equity.

`ctx.indicator(id, params?, output='value', index=ctx.i)` reads the existing indicator registry. Each unique id/parameter combination owns one cached runner per run; it advances at most once per observed bar even if read repeatedly. Prefix-limited packed buffers exclude later input. Built-ins use incremental updates; a custom definition without `update` must recompute its available prefix. Indicator warm-up stays NaN. No empty bucket is filled. Ichimoku returns SOURCE-indexed values, not forward/back display-shifted arrays.

Only values through the signal bar are exposed by the context. Trusted JS strategies/custom indicators can still access their own external closures/globals; this is **not a security sandbox**. The guard protects the API, not deliberately adversarial host code. Full history is copied at run start; later live updates do not change an in-flight ledger. A historical replacement/timeframe reload cancels/clears the result; new live tails leave it as an as-of snapshot until rerun.

`long()` or `short()` enters flat positions; a same-direction signal does nothing (no pyramiding). An opposite signal closes then opens at that same bar close, paying both sides' costs. `close()` exits if a position exists. If multiple commands are issued on one bar, **the last intent wins**. End liquidation may close a position just entered on the last bar, correctly charging a round trip.

## Results and statistics

- `trades`: side, quantity, entry/exit index/time/fill, entry/exit fees, total fees, net pnl, returnPercent on entry notional and reason (`signal`, `reverse`, `end`).
- `equity`: one post-command mark-to-market point per supplied input bar; cash includes paid entry fees. The final point includes forced exit costs. Unrealized PnL uses the unslipped observed close.
- Net profit / net percent: final equity minus / relative to initial capital. Win rate counts strictly positive net-pnl closed trades; break-even trades remain in the denominator.
- Max drawdown: maximum `(runningPeak−equity)/runningPeak`, including initial capital as the first peak; percent and absolute amounts both supplied.
- Sharpe (shared by JS backtests and script strategies): risk-free0, simple **complete UTC daily equity returns**, arithmetic mean / sample standard deviation (n−1), times √365 (or the explicit daily `periodsPerYear` override). Equity timestamps identify bar opens; their values are known at `time+intervalMs`. A counted day must start at00:00, contain contiguous non-overlapping bars through the following00:00, and have a known starting equity (initial capital if the test begins exactly at00:00, otherwise the preceding bar close exactly at that boundary). Partial edge days and days containing missing bars are excluded; absent time is never interpolated. At least **2 complete day returns** are required: otherwise `sharpe:null`, displayed as **—**, tooltip `insufficient periods`. Daily sampling is available only for intervals≤1day that divide24h exactly; coarser/unsupported intervals have no daily observations and return null. Nonpositive daily starting equity yields null (`invalid daily equity`); constant nonzero daily returns yield null (`zero return variance`); an all-flat series with at least2 complete days yields0. Numerical zero standard deviation is≤1e−12 (absolute daily-return units). Stats expose `sharpePeriods`, `sharpePeriod:"UTC day"`, `sharpeReason`. Drawdown still uses every equity point. This is Lumen's explicit conservative daily convention, not a claim to reproduce TradingView's exact sampling. Two observations are only a minimum availability gate, not evidence of statistical reliability.
- Profit factor: sum of positive NET trade pnl divided by absolute negative NET trade pnl. No losses yields `null` plus `profitFactorInfinite:true` only if profit exists. No trades yields 0 net/win rate/drawdown and null profit factor. Results remain JSON-safe; no fabricated Infinity metric.

The **概览 / 交易 / 参数扫描** bottom panel uses tabular numbers. Its equity line is a transient registered separate pane (never stored as a stale user indicator). Simulated entry/exit glyphs are a plugin layer, not wallet fills. They avoid protected areas and reserve their own bounds before wallet placement; crowded glyphs may be omitted, with all events/trades retained in the table. The existing wallet/receipt verification path is untouched. Trade rows inspect the entry time.

## Parameter grid sweep, progress and cancellation

```js
const controller = new AbortController();
const scan = await chart.backtest.sweep({
  strategy:'EMA_CROSS', params:{fast:9,slow:21},
  grid:{fast:[3,5,8], slow:[13,21,34]},
  fees:{bps:5}, slippage:2,
  signal:controller.signal,
  onProgress:({completed,total})=>console.log(completed,total)
});
// chart.backtest.cancel() or controller.abort() cancels active work.
```

One or two dimensions are supported; each valid combination is the same independent ledger as an individual run. For the named/default `EMA_CROSS` sweep only, fast ≥ slow (including effective defaults 9/21) is invalid: its cell returns `{params,valid:false,reason,stats:null}` and displays a disabled neutral “—”, not a zero-profit result. This rule does not constrain host strategy functions. Heatmap color is centered on zero (loss/down, profit/up, zero neutral), while min/max labels are the actual valid-cell extrema. No positive result shows “无盈利组合”; all equal results show one neutral state. Valid no-trade cells show a neutral clickable “— / 无成交”, whereas net zero with trades remains numeric 0. Invalid combinations are disabled “— / 无效组合”. The key includes zero independently of actual min/max; a one-dimensional grid is one colored row. Clicking a cell reruns/applies those params and updates equity/trades/markers.

Named bundled strategies use a module Worker created from a **Blob** importing the shipped local `direct-backtest-worker.mjs`; no strategy source strings/eval are accepted. Custom functions/host-registered closures cannot be cloned and use cooperative main-thread execution. Worker unavailable/blocked at startup: cooperative fallback. Cancellation terminates a Worker and revokes its Blob URL; fallback yields every 512 bars and between cells with setTimeout. A long trusted custom callback itself cannot be preempted. The panel renders one button per cell (no virtualized million-cell UI); cost grows with the product of grid sizes.

## Agent JSON and host strategy registration

```js
await chart.backtest.register('HOST_CROSS', strategy); // trusted host JS only
await chart.exec({cmd:'backtest',strategy:'HOST_CROSS',params:{fast:9,slow:21}});
await chart.exec({cmd:'sweep',strategy:'EMA_CROSS',grid:{fast:[3,5],slow:[13,21]},fees:{bps:5}});
```

Agent commands accept strategy **ids**, never functions/code. Existing exact-origin and read-only bridge rules apply; both commands mutate the result UI and are blocked in read-only mode. The JSON guard allows at most two grid dimensions and 1000 values per dimension; direct JS sweep has no such transport-array cap. API calls return promises and cancellation rejects with AbortError. `strategies()` lists available ids. Register custom strategies after each reload; functions are not serialized in localStorage.

## Tests and limits

Unit tests use hand-computed long/short ledgers, per-side fees/slippage, equity drawdown and Sharpe, zero trades, reversal, future-index guards, cached indicator calls, scan/individual equivalence, Worker mocks/fallback/cancel and lifecycle cleanup. Browser evidence is external: `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev9-capture.mjs`.

This is grid evaluation, not Bayesian/genetic optimization, walk-forward validation or an out-of-sample research platform. No Pine compatibility, broker/order execution or server strategy scheduler is implemented. Spot history remains bounded by the collected on-chain window. No browser performance or strategy profitability claim is made by the implementation tests.
