# Wallets on the candle · rc.11

`Chart`, raw `mountChart`, and the custom element expose `walletFlow`. It extends the existing portrait/receipt layer; it never changes the candle feed or signs a transaction. Start with `npm start` → `/examples/demo/`, or `/examples/wallet-flow/`.

```js
const chart = new Lumen.Chart(container, {
  initialPanes:[], walletFlow:{enabled:true, unit:'usd', whaleUsd:100000}
});
chart.setData(realCandles);
chart.walletFlow.addTrades([{
  time:1760000000010, price:100, size:2, side:'buy',
  wallet:'host wallet identity', chain:'my-chain', tx:'transaction-id',
  logIndex:3, labels:['watched','my-strategy'], usd:200
}]);
chart.walletFlow.setFilter({group:'custom', label:'my-strategy', minUsd:100});
```

## Input and identity

A trade has `{time,price,size,side,wallet,tx?,chain?,logIndex?,id?,labels?,usd?}`. Time is safe UTC milliseconds; price is finite >0; size and optional USD are finite >=0. Side is buy/sell. Labels must be supplied strings. Optional avatar, walletId and labelled HTTPS source retain the existing marker fields. No explorer URL is invented from an arbitrary chain/tx; provide `source` to link evidence. Chain and tx remain opaque case-sensitive strings. Missing chain is `unspecified`; that is a namespace, not a detected chain.

Deduplication uses `(chain,tx,logIndex)` when a logIndex is present, otherwise `(chain,tx,id)`. Id can identify a fill without tx. If neither discriminator exists, the exact `(chain,tx,time,wallet,side,price,size)` tuple is the fallback. Identical repeated identities are ignored, not treated as verified corrections. Supply a distinct index/id for two otherwise-identical legitimate fills. `addTrades` validates the whole batch before changing state, returns the added count, and retains time ordering. No new identity is fabricated. `replaceTrades` replaces a display snapshot transactionally (e.g. a recent-wallet window), returning the number of newly encountered identities; a same-identity corrected value from the authoritative snapshot replaces its earlier display value, so verified recovery/reorg corrections are not suppressed. `clear` removes the store.

`list()` and `filtered()` return detached normalized snapshots; `count` is the deduplicated input count. `filter` and `options` return detached current settings. Case-sensitive chains such as Solana retain distinct wallet identities in grouping/hiding. Existing Ethereum case-insensitive address handling is preserved.

## USD, groups and filters

- `whale`: known trade USD >= configurable `whaleUsd` (default 100000 for demonstration, not an investment classification). This is computed from the trade, not accepted blindly from a whale label.
- `watched`: explicit wallet/walletId entries in `watched`, or a host-supplied `watched` label. `setWatched([...])` changes that list. A nickname alone does not imply watched.
- `smart` and custom labels: only host-provided strings. Lumen does not compute wallet PnL, infer smart money, invent performance rankings or discover watchlists.

Use `setFilter({group:'all'|'whale'|'watched'|'custom', label?, minUsd?})`. Empty custom label matches all non-reserved host labels. With minUsd>0, unvalued trades are excluded, not assumed to have zero value. Group/label/minUsd use localStorage schema v1 at `lumen.wallet-flow.v1:<page>:<chart-scope>`. Storage unavailable: in-memory controls still work. The same filters apply to portraits and the flow pane. An address hidden only through the avatar menu stays in the flow calculation; that menu hides portraits, not actual fills.

USD uses explicit `usd` first. Only if the host sets `quoteIsUsd:true` does Lumen derive `price*size`; do not opt in for non-USD quotes or unverified USD equivalents. Otherwise USD is unknown. Unit `base` always uses size. In USD mode unvalued fills contribute to counts, not net/cumulative amounts; the legend reports their number (`*` in the compact mobile readout). This is a partial known-USD total, not a fabricated valuation.

`configure({enabled,unit,quoteIsUsd,whaleUsd,watched})` edits options. The first added trade auto-enables the pane unless enabled was explicitly configured; hiding the pane stays respected on later fills. `walletFlow:{...,trades:[...]}` can seed a Chart. Pane visibility/units/threshold are runtime settings; the requested group and min-USD filter persist. Choose a unique chart/symbol scope.

The built-in ETH gateway currently publishes pool observations and optional labels, not an independent curated smart/watched ranking. Its display adapter now calls walletFlow with the same fill timestamps, sizes, sources, tx and log index. It uses **base ETH flow** by default: a USDC quote is not silently declared a USD oracle. Known USD/labels are forwarded only if supplied. Existing recent-wallet-window selection still defines the displayed snapshot. Verification, checkpoints, transport and reconnect are untouched.

## Per-candle view

Trades are assigned only to existing candle intervals `[open,open+interval)`. A fill in a candle gap is retained in the store but is not moved to another bar; no candle is synthesized. Net is buy minus sell, with counts per side and an accumulation from the beginning of supplied candle history. Empty existing candles contribute zero selected flow; missing candle periods are not inserted. Changing interval re-buckets the same trades against the new real bars. Selecting a different datafeed source, disconnecting it, or changing the manual symbol title clears the prior store so unrelated instruments cannot mix.

The pane paints up/down net histograms around zero and an accent cumulative line with its own visual scale. The right labels refer to net flow, not cumulative values. Crosshair legend shows selected group, net, cumulative, and buy/sell counts. Mobile abbreviates the readout and truncates safely before the axis. Existing legend/axis/drawing/position/plugin/alert protection and marker placement remain in force. No new overlay can conceal a price tag or turn a sample fill into verified evidence.

The `⋯ → 钱包流` controls contain 全部 / 鲸鱼 / 关注 / 自定义标签 chips, label selection, min-USD slider, pane visibility, units and threshold. The offline demo mirrors these group controls above the chart.

## Datafeeds and the offline example

Datafeed `subscribe(..., onTrade)` may now deliver the same walletFlow shape (identified by `size`). It uses `walletFlow.addTrades` and deduplication. The legacy `amount` trade shape remains on the original snapshot path. Neither route automatically triggers alerts; the live-only evidence/baseline contract is unchanged.

`examples/demo/data/candles.json` copies the existing recorded ETH/USDC fixture unchanged. `trades.json` is a checked-in authored sample of synthetic wallet names, tx ids, labels, quantities and USD inputs over those candles. It does **not** describe real wallet activity or rankings. The page makes only relative local asset requests and works from any static HTTP server. Its “演示提醒” button explicitly injects a synthetic alert tick without altering recorded candles. Drawing and indicator controls use the public APIs. `examples/wallet-flow/` embeds that same offline page.

### rc.17 pane/legend empty states

Without any wallet-flow history, no pane is reserved even if enabled. Clearing/replacing all trades removes it; filtering existing history to zero matches keeps the pane (data exists). With no crosshair, the legend reports the visible candle window’s net/buy/sell counts; crosshair readout is explicitly `当前K线`. `总计 Σ` always means the full filtered **candle-history** cumulative value, not the visible-window net. These labels apply on desktop/mobile and retain the full accessible description. No market bars, wallet verification or reconnect behavior change.
