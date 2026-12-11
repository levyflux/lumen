# Browser plugin/datafeed examples

Run `npm start`, open http://127.0.0.1:4173/examples/plugins/ and http://127.0.0.1:4173/examples/embed/.

- `csv-feed.mjs`: static OHLCV arrays, CSV text or a browser File; fixture data is explicitly synthetic. No aggregation or gap filling. Use history.from=0 for old files. The page lets you load your own CSV.
- `hyperliquid.mjs`: default ETH perpetual embed; public candleSnapshot history + candle WS, mock-tested. No wallet identities are invented; explicit CSV fallback when offline.
- `binance-rest-ws.mjs`: public ETHUSDT REST/UTC kline WebSocket adapter; mocked in unit tests. No credentials, trading, wallet identities or automatic reconnect. Availability depends on the caller's network; the embed page labels its CSV fallback.
- `session-highlight.mjs`: UTC session shading and a generic event-marker plugin, with settings button and protection bounds.

Each module has fewer than 80 lines and no npm dependency. See [plugins/datafeeds](../../docs/plugins.md) and [API](../../docs/api.md). These examples do not modify the live ETH gateway, checkpoints or receipt verification.
