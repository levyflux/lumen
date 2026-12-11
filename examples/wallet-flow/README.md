# Wallet-flow sample

Run `npm start`, open `/examples/wallet-flow/` (embeds `/examples/demo/`). Both pages use only local static assets. The same code also works on any plain static HTTP server with relative imports.

Data is checked into `../demo/data/`: `candles.json` copies the package's recorded ETH/USDC candles unchanged, including missing periods. `trades.json` is an authored fixture of synthetic sample wallets, tx ids, sizes and labels over those candles. It is not real wallet activity, a smart-money ranking, or live market data. No external request, real transaction, automatic replay trigger or historical-bar fabrication occurs.

`../demo/demo.mjs` shows `chart.walletFlow.addTrades`, group/USD filtering, an SMA, a drawing toggle and an explicit simulated alert button. The alert demo injects only a clearly labelled synthetic tick into the alert API; it does not change the recorded candles. See `../../docs/wallet-flow.md`.
