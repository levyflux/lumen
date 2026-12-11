# Mobile web · rc.35

Lumen stays pure client-side: no server, server alerts, account or cross-device sync. Touch support is a lazy module. It activates only with `(pointer:coarse)` and viewport≤768 CSS px; desktop/fine-pointer charts retain their existing controls and renderer. The demo's second symbol is explicitly **BTC SYNTHETIC**, a local transformation of recorded data, not a live market claim.

## Thumb drawing and inspection

Choose **绘图** in the bottom toolbar, or the existing **画线工具** menu, then a tool. One finger previews its anchor64 CSS px above the finger, clamped to the price pane. Magnet uses the existing nearest OHLC snap (~12px). A2× magnifier and O/H/L/C readout use the chart’s explicit price formatter (not the coordinate view) and show the actual snapped point; **release commits one anchor**. Multi-anchor tools repeat this gesture. No pan gesture is sent during thumb placement. The legacy 画线工具 menu retains its original one-drag drawing semantics; only the thumb-tool entry arms offset/release-anchor mode. A second finger or **取消定位** cancels the pending gesture/tool. Completed anchors retain existing undo history. Long press450ms within8px in Select enters crosshair/loupe inspection, suppressing pan/page scroll; release never creates a drawing. When no protected-rectangle-free space can fit the magnifier, it is omitted rather than covering key information; the cancel control shows the target price and exposes the OHLC readout as its accessible title.

Selected anchors have visible14px handles and44×44px DOM touch targets; drag previews through the same loupe and commits on release. The existing model still owns time/price anchors, locks, snap, undo/redo and persistence. Tool selection is stored locally per chart. **撤销 / 重做** are always reachable in the thumb toolbar. Esc returns to Select; ordinary keyboard editing continues to work.

## Navigation

One-finger Select drag pans. Existing kinetic motion/reduced-motion behavior remains; touch moves are coalesced to the latest point per pointer per animation frame. Two fingers retain the existing cursor-midpoint pinch math, bounds10…loaded bars. `touch-action:none` is applied only to the plot; sheet lists retain native vertical scrolling. A quick double tap in Select resets the default range (tap near a drawing may first select it). No continuous rAF loop is added by mobile UI.

Swipe the symbol/title strip horizontally≥48px within900ms, with horizontal displacement>1.5×vertical displacement, to cycle the host's configured/searchable catalog. Vertical drags are ignored by symbol switching. **品种** offers the same local catalog; one-symbol feeds show an explanatory state. Selection reuses `onSymbolChange`, a supplied row's `datafeed`, or `feed.forSymbol` followed by public `chart.setDatafeed`. No reload or gateway/WS/verification/checkpoint/reconnect change is involved. A lightweight loading state remains until the selected history finishes; errors restore the prior feed/scope where possible.

Range span/end and interval are stored locally per symbol; ranges are clamped against reloaded history. Existing drawings retain symbol-label scopes. Touch-hosted indicators/scripts use existing versioned collection/script persistence with a per-symbol scope suffix; initial chart settings migrate only when that symbol has no saved scope. A host changing its canonical symbol/labels should use stable identities. Restoring marker history remains the host feed's responsibility; Lumen does not invent wallet events for a different symbol.

## Bottom toolbar and sheets

**绘图 / 指标 / 撤销 / 重做 / 品种 / 周期 / 更多** have≥44px touch targets. More exposes scripts, alerts, appearance, object tree, backtest/trades. Existing keyboard/focus semantics are retained. Dialog sheets default to min(45dvh, actual available viewport above a280px price pane), and never exceed55dvh. Short hosts may therefore use less than25dvh; they reserve only actual spare layout space above the toolbar. The renderer keeps its original sub-pane scrolling rather than clipping the price pane. The grip supports pointer drag, ArrowUp/ArrowDown and Esc; dragging down>120px dismisses. `dvh`, safe-area padding and scroll padding keep the final saved script/list row reachable. Very short embedded hosts may have little remaining plot area; close or reduce the sheet for precision work.

The backtest/trade panel uses the same space-capped docked rule. Closed and open default states keep at least280px of price data; sub-panes may require scrolling in short hosts. The old 画线工具 entry/menu remains usable alongside the thumb toolbar, and desktop styling is restored when leaving touch mode. CSV and long-table horizontal scrolling stay inside the panel. The indicator header has bounded scrolling and horizontal category chips so the catalog is still reachable at390px. On-screen keyboards change the visual viewport differently by browser; the external mobile checks are Chromium emulation, not a claim of tested Safari/Android device behavior.

## Tools and verification

Catalog remains **82→82**. Existing mappings: Fib time zones=`斐波时间`, callout=`气泡标注`, comment=`注释框`, price label=`价格标签` (also existing price note), signpost=`旗标` (flag with stem and editable label). No aliases/new geometry were added.

- Unit tests: `mobile35.test.mjs`, `mobile-touch35.test.mjs` (policy/math, release/cancel/long press, event coalescing, public symbol paths, stored views and feed errors).
- External screenshots: `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev23-capture.mjs` after `npm start`;390×844 and768×1024, loupe,44px handles,≤55% sheet, last script row, symbol scopes/no reload, no horizontal overflow/page errors.
- Optional external gesture probe: `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev23-perf.mjs`. CDP4×CPU throttle, frames/gesture + long tasks in `dev23-perf-results.json`. This is gesture throughput, not the perf2 draw-phase benchmark or a real-phone performance claim. Re-run existing perf2 externally for desktop CPU comparisons.

No Chromium ran inside the sandbox. Device visuals, keyboard/safe-area behavior and gesture timing remain external acceptance checks.

rc.35 y15d fixes: closing the legacy indicator modal leaves its existing settings sheet open; only a parent opened by the thumb indicator entry is auto-closed. Space budgets use integer CSS pixels and a280px price target (4px viewport clearance), avoiding fractional resize feedback. Saved-script rows and alert controls retain keyed DOM identity through Worker/readiness updates; scroll and focus are preserved.


rc.37: sheets share a36×4px visual grabber inside a44px button,20px accent checkboxes with44px label rows and sticky headers. Desktop controls are unaffected. On compact script sheets, expanding operations/report temporarily uses the body area; collapse it to return to the retained code and independently scrollable saved list. The source is never trimmed to fit.
