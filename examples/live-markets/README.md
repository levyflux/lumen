# ETH live workspace

Run `npm run example:pair` from the source directory with Node.js 22.4+ and npm. Open <http://127.0.0.1:4177/>. The prebuilt chart and server use no runtime npm dependencies. Outbound HTTPS and WSS access is required. `npm run example:pair:archive` opens the bundled historical comparison instead (port 4176).

## Feeds and units

| Stream | Source | Chart semantics |
|---|---|---|
| WETH/USDC spot | Ethereum mainnet, Uniswap V3 pool 0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640, 0.05% | Actual swap amounts in WETH and USDC. Receipt sender identifies the transaction initiator. Group by UTC minute in block/log order. No synthetic flat candles during quiet periods. |
| ETH perpetual | Hyperliquid mainnet, ETH, trades and 1m candles | Exchange OHLCV and individual fills are separate inputs. The price headline uses the latest execution. Each fill is identified by exchange time and trade ID within ETH. |
| OI and current funding | Hyperliquid activeAssetCtx | OI in ETH and current hourly funding in percent. Keep the latest observed sample per UTC minute, stamped at gateway receipt. Sampling starts when the gateway starts. |
| Settled funding | Hyperliquid fundingHistory | Actual hourly rate in percent at the exchange timestamp. Open the perpetual trade ledger and select 已结算费率. |

The charts have independent price scales, zoom and pan; the crosshair and record selection use UTC timestamps. On phones a segmented control shows one market at a time within the viewport. Wallet markers initially cover the latest trade minute and preceding two minutes. Choose all markers or hide them. Ledger dialogs freeze the newest 100 matching rows on open; refresh explicitly to keep a selected row stable. Load older trades to inspect retained fills.

## Recovery and retention

* The browser polls every 1.2 s while connected, then retries every 2.2 s after a transport error. The gateway continues to ingest with the browser closed. A browser returning with a matching chain checkpoint only downloads changed market data and the current tape window. After a server restart its session identifier forces a fresh snapshot.
* The chain worker starts with 120 blocks and follows two blocks behind the tip. Each chunk validates the checkpoint hash and reads the Swap logs and corresponding receipts before advancing its cursor, including through empty blocks. On a fork it rescans the recent window. A long outage resumes within the last 601 blocks, about two hours. RPC failures leave the last accepted checkpoint intact. Two confirmations still allow reorganizations.
* The perpetual socket subscribes to trades, candles and asset context. It pings during inactivity, retries with backoff (1–30 s), and recovers missing candles, recent fills and settled funding via the info endpoint. During socket backoff the recent-trades poll also runs every two seconds. Duplicate fills merge by time and trade ID. No trading credentials are needed.
* The gateway saves an atomic JSON snapshot every five seconds and flushes on graceful stop. It retains two hours and at most 8,000 perpetual fills; the browser receives the latest 100. An abrupt process termination can lose the unflushed tail. Historical OI is unavailable through the public info calls used here. Missed sampled minutes stay empty. Context intervals longer than 45 s and recent-trade windows without confirmed overlap are listed under 行情连接. Candle recovery does not prove tick-by-tick coverage.
* Set `PORT`, `ETH_RPC_URL` (mainnet JSON-RPC with batch support) or `LUMEN_DATA_DIR` (default `.lumen-live` under the launch directory) as needed. Use a separate data directory for each running gateway. The server binds to loopback. Stop with Ctrl+C.

## Integrating

`market.mjs` normalizes the public data. `gateway.mjs` owns subscriptions, cursors, coverage and persistence. `GET /api/live` returns a complete display snapshot including independent feed status, recent swaps, spot and perpetual bars, perpetual fills, context samples, settled funding and gap intervals. Unix timestamps are milliseconds. Use `poolSnapshot` to convert wallet fills to Lumen markers; call `setMetrics` with OI in ETH and funding in %. The browser implementation in `live.mjs` handles chart tail updates, corrected history and the shared crosshair.

Public specifications: [Ethereum JSON-RPC](https://ethereum.org/en/developers/apis/json-rpc/), [Uniswap V3 pool events](https://docs.uniswap.org/contracts/v3/reference/core/interfaces/pool/IUniswapV3PoolEvents), [Hyperliquid subscriptions](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions), [Hyperliquid perpetual info](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint/perpetuals).

For offline fault injection, run `npm ci && npm test`. To check the browser, install Playwright Chromium and run `npm run test:live`. CI exercises the same paths with fixtures.

## Verification for rc.6

A public-mainnet reconnect exercise on 2026-12-03 UTC interrupted the Hyperliquid WebSocket. The gateway resubscribed, fetched historical data, and kept ingesting Ethereum blocks 26,547,734 → 26,547,735. Over that interval the pool log count increased from 426 to 429. The recent-trades response left 921 ms of unconfirmed tape coverage, listed as a gap. The gateway reopened its persisted block checkpoint after shutdown. An independent mainnet RPC confirmed the transaction sender, pool address and event index for [log 588 in the verified transaction](https://etherscan.io/tx/0xedfa0d59a4d27bf36e9d1bb00c2d22737359c038c273bbaae7a1ea5873e7313b#eventlog).

[1440 × 900 desktop](../../docs/live-markets/desktop.png) · [1280 × 720 desktop](../../docs/live-markets/desktop-1280.png) · [390 × 844 mobile viewport](../../docs/live-markets/mobile.png). Browser checks also cover 320 px width, wallet receipt inspection, both metric panes, ledger paging and browser reconnection. Screenshots use live data; CI uses deterministic fixtures.

## rc.7 visual changelog

- Unified the dark palette, compact two-row headers and 28px sans prices.
- Floated the OHLC/volume legend; softened the grid and added axis-tag collision avoidance.
- Rendered OI and funding as carry-forward steps with compact axes and shared amount formatting.
- Refined wallet avatars, short stems and the price-formatted receipt card with separate explorer/log links.
- Added mobile market segments, pane chips, a settings sheet and a single-line UTC status bar below 600px.
- Added minimal mode and 120ms background-only number flashes; reduced motion disables flashes.
- Kept data, transport, receipt verification and dependencies unchanged; screenshots include hover/card states.
- Added aligned OI/funding axis chips, compact pane legends and explicit pre-sample history notes.
- Added supported 1m controls, available-history range presets and per-card UTC clocks; interaction checks verify actual pan/zoom/reset movement.

### V1 marker interaction hooks

Wallet markers reserve chart text, recent candle bodies, price bands and a dedicated time-axis fallback lane. The `⋯` menu and `W` toggle visibility per card. `fadeMarkers(true|false)` temporarily makes markers non-interactive at 20% opacity; pointer drags use it automatically.
`registerProtectedRect(id, rectOrProvider)` reserves a drawing/position-tool zone and returns an unregister function. Rectangles use `{left, top, right, bottom}` in CSS pixels relative to the chart canvas; a provider may return `null` while inactive. `protectedRects()` returns a copied snapshot. These presentation hooks are used by the F2 drawing and position tools described below.
If registered zones also reserve the entire axis lane, an unsafe marker is withheld rather than drawn over protected information; the underlying fills remain available in the trade ledger.

### F1 real multi-timeframe data

Both cards support UTC-aligned `1m 5m 15m 1h 4h 1D`, persisted independently. Switching resets the view and retains the previous image under a loading skeleton. Spot aggregates the existing verified swap-derived minutes only; the rolling two-hour window (and the initial 120-block scan) intentionally stays unchanged because extending it requires more receipt verification. Sparse intervals show their actual bar count and first source time; missing buckets stay empty.

Perpetual history is fetched on demand from Hyperliquid `candleSnapshot` (up to 300 source bars per interval). A separate in-memory real-minute cache covers the current UTC day, so 4h/daily live buckets are not truncated to the two-hour journal. Fully observed stream minutes use deduplicated trades; the partially observed startup/reconnect minute retains the venue's 1m volume until its updates arrive, avoiding snapshot/trade double counting. Requests coalesce, refresh after 15 seconds or at a new bucket, and invalidate on reconnect without changing journal/checkpoint fields or existing 1m subscriptions. OI/funding use the last actual observation in each selected bucket; no historical OI samples are invented. Wallet fills retain their original receipts and recluster against the selected bucket size.

The recorded public candle fixture is tested offline by `npm test`. Run `LUMEN_URL=http://127.0.0.1:4177 node tools/interact.mjs` externally to verify each interval, per-card persistence, UTC spacing (including real gaps), plot dimensions, and capture `tf-5m.png`, `tf-1h.png`, `tf-1d.png`, `tf-mobile-15m.png`. Chromium was not launched during implementation.

### F2 drawing and position tools

Each card has select/pan, trendline (`Alt+T`), horizontal line (`Alt+H`), ray (`Alt+R`), rectangle (`Alt+B`), long (`Alt+L`) and short (`Alt+S`). Desktop uses a compact left rail; mobile places the same tools in the `⋯` sheet. Drag to draw, or use two clicks for two-anchor tools; `Esc` selects, `Delete`/`Backspace` deletes the selection, and Ctrl/Cmd snaps anchors to candle OHLC. Select an anchor to edit or drag the shape to move it. Empty-space drags continue to pan. Delete-all asks for confirmation; existing undo/redo remains available.

Drawings use time/price coordinates and version-2 symbol storage (`WETH/USDC` vs `ETH`), independent of timeframe. Valid legacy embedded drawings migrate without removing the old record. The floating selection toolbar changes token color, solid/dashed style, or deletes the drawing. Long/short tools place entry/TP/SL with editable handles and a risk calculator: account defaults to 10,000 USDC, risk to 1%; ETH size is account × risk% / entry-stop distance. Position amounts, R:R and TP/SL distances are chart measurements only and never submit trades.

Drawing bounds, horizontal price chips, TP/SL zones and editing controls reserve wallet-marker space. Active tools and pointer drags fade/disable markers automatically. The interaction script adds real draw/edit/TP/SL drag, timeframe/reload persistence, deletion, mobile touch drawing and protection assertions, plus `f2-drawings.png`, `f2-position.png`, `f2-mobile.png`. Its settle check only waits for visible cards. Sparse spot candles are right anchored with bounded bodies; funding uses a step area below 8px slots and pane notes only appear where readable space exists. Browser checks/screenshots must be run outside the sandbox.

### G1 wallet portraits and plot gutter

Desktop drawing tools now occupy a separate 36px gutter outside the canvas; mobile continues to place them in the `⋯` sheet with no gutter. Pointer, zoom/pan, drawing and crosshair coordinates remain relative to the actual canvas rectangle. The interaction runner checks the gutter and chooses unobstructed candle-column points while keeping the one-slot crosshair assertion.

Wallet events use fully opaque 24px desktop / 22px mobile circular portraits, 2px buy/sell rings, a 12px B/S badge, a short (at most 14px) price-directed stem, and `×N` for same-wallet/same-side fills in a candle. Different wallets stack outward with 2px spacing: up to three portraits, then a `+N` wallet-count pill. Hover fans the stack within one candle slot while rerunning the protected-rectangle placement pass. Crowded stacks retain the time-axis fallback and grouped receipt list. Existing supplied nicknames/labels are retained, otherwise the spot adapter uses the short address; only real buy/sell events are represented.

The compact hover card reports the wallet, actual merged amount, volume-weighted execution price, count and UTC time. Click opens that portrait’s wallet detail; its wallet-list button retains the grouped list and fill/receipt navigation, and adds `在图上隐藏该地址`. The `头像显示` settings control provides all / buys / sells and a hidden-address restore list; these display preferences persist per card without altering underlying fills, verification or history. `W` still hides the layer, and drawing/dragging fades it to 20% with pointer events disabled.

`interact.mjs` adds G1 portrait-size/non-intersection, address-hide/reload/restore and side-filter assertions, plus `g1-markers.png`, `g1-markers-zoom.png`, `g1-hover.png`, `g1-mobile.png`. The F2 draw/position/touch/persistence tests and `f2-drawings.png`, `f2-position.png`, `f2-mobile.png` remain in the end-to-end run. These browser results and screenshots must be produced outside the sandbox.

### rc.8 / F3 local price alerts

Alerts are independent per `WETH/USDC` and `ETH` symbol and remain through timeframe changes/reloads. Create via the selected horizontal line's `设提醒`, crosshair `Alt+A`, or its price-axis `+🔔` action. `⋯ → 提醒` edits up/down/touch, shows creation and fired time/status, and deletes/re-arms. The dashed level and bell chip reserve wallet-marker rectangles. Notification permission is requested only during the first create user action; granted permission sends a browser notification, otherwise an eight-second in-page toast is shown.

The gateway adds an ephemeral sequenced provenance ring without changing journal/checkpoint fields, scan verification, subscriptions or reconnect rules. Bootstrap/backfill and recovery replay are excluded; only post-ready new verified swaps / websocket trades enter it. The browser re-baselines after initial load, epoch/session changes, disconnection or a polling gap over five seconds, and does not replay old crossings. Alerts require this open, continuously connected page; spot has its existing confirmation latency. They are not a background/server scheduler. Direct hosts may explicitly supply `setAlertBaseline` / `pushAlertTick`; history updates never fire them.

`interact.mjs` opts into `?test=1` and injects alert-only ticks through `window.__lumenTest.pushTick('spot'|'perp', price)`. The hook is absent without that query flag and never mutates candles, fills or persistence checkpoints. F3 adds `f3-alert-set.png`, `f3-alert-fired.png`, `f3-alerts-mobile.png`, plus creation/condition/trigger/reload/re-arm/delete assertions. Suppressed wallet nodes no longer advertise `data-placement=avatar`; size checks remain strict for every rendered on-plot portrait. All browser screenshots still require an outside-sandbox run.
