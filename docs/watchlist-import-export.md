# Local watchlist import/export

No signup, backend or item-count limit. The parser is self-written from the
comma/newline/### section description; no TradingView page or source was scraped.
Open **自选导入/导出** in the existing watchlist host toolbar, chart plugin menu,
or layout toolbar. Or call `await chart.watchlist.open()`.

```js
await chart.watchlist.import('BINANCE:BTCUSDT,###US,NASDAQ:AAPL',{
  format:'txt',mode:'merge' // replace also available; default format=json
});
const preview=await chart.watchlist.preview(source,{format:'csv'});
const entries=await chart.watchlist.list();
const json=await chart.watchlist.export({format:'json'});
```

Supported:

- TXT: comma/newline separators, optional BOM/CRLF, whitespace, exchange prefixes,
  `###Section` markers. Symbols are uppercase and deduplicated globally, keeping
  the first section. Empty tokens are ignored, not mapped to fabricated symbols.
- CSV: `symbol,section` header(optional), double-quoted fields/escaped double
  quotes and multiline quoted sections. Formula-leading `= + - @` cells get an
  apostrophe prefix on export, including section cells. The parser removes this
  protective prefix when reimporting those cells.
- JSON: `{version:1,entries:[{symbol,section}]}`. Unknown fields are dropped and
  unknown status is recomputed against the host's known-symbol list. No prototype
  object merging or code/network URL import occurs.

Invalid data rejects before changing the existing list. Limits are **4MiB UTF-8**
per import,256KiB per physical line,128 characters per symbol and256 per section.
There is **no50/500/5000 item cap**; tests round-trip5001 symbols. The UI initially
renders100 rows with an explicit “continue showing” button; API/export includes
all rows. Preview shows count, duplicates and unknown count (first20 names only
as a summary), then merge/replace is explicit.

Unknown/unmapped symbols are retained and visibly flagged. Import never calls a
feed or a network endpoint; clicking a known symbol uses the existing host
symbol handler or feed.forSymbol/setDatafeed public path. The host must configure
markets/exchanges: ticker normalization is not a promise of provider coverage.
There are no automatic new endpoints. The existing quote watchlist remains live
for host entries; this imported catalog does not invent quotes for unknown rows.

Persistence uses `lumen.watchlist.items.v1:<chart scope>` in localStorage. Legacy
watchlist open/collapsed state keeps its existing separate key. Browser storage
quotas may prevent durable storage; exported JSON remains available locally.
Agent commands: `watchlist.export {format}` (readOnly), `watchlist.import
{source,format,mode}` (mutation, denied by readOnly). CSV/JSON/TXT all use the same
validation/model; no repeated retries or cross-device/server synchronization.
