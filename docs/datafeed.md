# Optional script security history

The base datafeed contract remains `info()`, `history(request)` and `subscribe(request,onBar,onTrade?)`; see [plugin API](plugins.md). No server component is required or included.

```js
const feed = {
  // ...existing info/history/subscribe methods...
  async getSecurityBars({symbol, resolution, from, to}) {
    // Return real/local-source bars, never manufacture missing periods.
    return localHistory(symbol, resolution).filter(b => b.time >= from && b.time <= to);
  }
};
```

Optional, lazy, additive: only scripts with `request.security` call this method, and only if implemented. Current-symbol scripts otherwise use existing client aggregation. The hook permits other symbols from the same host feed. It must return up to5,000 ordinary `{time,open,high,low,close,volume}` records with ascending unique UTC bucket-open times (milliseconds), valid finite OHLCV and nonnegative volume. Input is a bounded plain request; output records cannot use accessors. The interpreter revalidates the plain payload in the Worker. Invalid/empty/misaligned responses, missing contexts or10s timeouts show a script diagnostic and preserve the chart.

Lumen caches each symbol/resolution context for the current bar-data version. The host owns external access; the demo's `recordedFeed` uses local data and BTC SYNTHETIC with no network. `searchSymbols`/`forSymbol` behavior and existing live ETH gateway, WS, verification, checkpoint and reconnect paths do not change. [Completed-bucket mapping, limits and repainting](scripting.md#optional-security-history-from-a-datafeed).
