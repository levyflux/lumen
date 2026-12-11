# Optional symbol search · rc.28

Click the chart's symbol title (a keyboard-focusable button) or type a letter while its plot is focused. Existing **W wallet-toggle remains reserved**, as do Alt/Ctrl/Cmd tool shortcuts. Hosts can also call `await chart.searchSymbols('ETH')`. The native modal has a search field, keyboard Up/Down/Enter, exchange/type chips, per-chart recent-symbol chips, error/empty/loading states, Escape, a focus trap and a mobile bottom sheet.

A datafeed can add these **optional** methods without changing history/subscribe:

```js
const feed = {
  info() { /* existing contract */ },
  async history(request) { /* existing contract */ },
  subscribe(request, onBar, onTrade) { /* existing contract */ },
  async searchSymbols(query, {signal}) {
    signal.throwIfAborted();
    return cachedUniverse.filter(r => r.symbol.includes(query));
    // each row: {symbol, name, exchange, type, icon?}
  },
  forSymbol(symbol) {
    return makeFeedForKnownSymbol(symbol); // optional feed factory
  }
};
```

No search endpoint is assumed. Obsolete requests are aborted and cannot overwrite a newer result. Returned symbol/name/exchange/type must be strings; result text uses textContent. Optional icons are metadata only, with no implicit external-image requests.

If a feed has no search method, pass `symbols: SymbolInfo[] | (() => SymbolInfo[])` (for example entries derived from your watchlist). With neither a supplied list nor search, only the current configured feed is offered. Selection uses the existing public datafeed path: a row's optional `datafeed`, the feed's `forSymbol(symbol)`, or the host's `onSymbolChange(row, chart)` callback. An unchanged current symbol needs no factory. A different symbol with no selection adapter displays an error instead of relabelling unrelated candles.

```js
const chart = new Lumen.Chart(el, {
  datafeed: ethFeed,
  symbols: [{symbol:'ETH', name:'Ethereum', exchange:'Local',
    type:'spot', datafeed:ethFeed}],
  async onSymbolChange(row, chart) {
    await chart.setDatafeed(feeds[row.symbol]);
  }
});
```

The recorded offline feed searches only its actual sample symbol. The Hyperliquid example accepts host `meta: {universe:[{name:'ETH'}, ...]}` and/or `symbols:['ETH','BTC']`; it searches that cached/configured list only. It does **not** fetch meta or call any new endpoint. `forSymbol` creates another instance using the existing candleSnapshot/WebSocket behavior only after selection. Missing symbols are not invented, and anonymous exchange trades are not presented as known wallets.

`searchSymbols` is a UI method on the chart; the similarly named optional method on a **datafeed** returns catalog data. Neither changes live ETH gateway, verification, checkpoint or reconnect internals.
