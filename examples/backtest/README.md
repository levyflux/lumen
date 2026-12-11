# Offline rc.16 feature example

Run `npm start`, open http://127.0.0.1:4173/examples/backtest/.

EMA cross uses recorded package ETH candles; wallet portraits are explicitly synthetic sample events. Same-signal-bar close fills, costs on both sides, final liquidation, no intrabar/broker model. The four-grid defaults are ETH recorded 1m/5m and CSV synthetic 1m/5m, with the flow pane off. The existing 240-bar synthetic CSV prices are reused; its demo timestamps are explicitly rebased to the ETH window for cross-symbol synchronization (not claimed as recorded/live market data). Recorded ETH timestamps/prices are untouched. Ichimoku uses this clearly labelled 240-bar synthetic series so both historical and +26 future cloud are visible. Nothing connects to an exchange.

[Backtest API and assumptions](../../docs/backtest.md) · [Layout API](../../docs/layout.md).

External screenshots: `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev9-capture.mjs`.

rc.17 polish capture: with `npm start` running on 4173, run
`LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev10-capture.mjs`.
It captures all-loss executed sweep cells plus a valid no-trade cell, the long cloud without an empty flow pane, Agent/demo mobile views, watchlist/result empty state, and embed rail bounds. The embed check intercepts the public history response as empty to exercise the existing local CSV fallback deterministically; it is not evidence of a live exchange connection. Results: `tools/dev10-results.json`.
