# Chart design and interaction · rc.19

The reference is the owner's local, read-only 1440×900 TradingView Advanced Chart and Lightweight Charts dark captures (`tv-ref/gap-list.md`, captured 2026-12-03). This is a polish target, **not evidence that Lumen exceeds TradingView's overall functionality or measured performance**. Pine, brokers, server alerts and other documented gaps remain.

## One authored token source

`src/design-tokens.mjs` exports DESIGN and designCSS(). The existing esbuild pipeline generates `dist/design-tokens.css` and injects identical values into the direct host, standalone HTML and live-market CSS token prefix. It is served locally with `npm start`; no runtime font download, package or CSS framework is required. Scoped optional backtest/watchlist/layout styles consume the same source, while the indicator dialog inherits chart variables.

| Role | Default |
|---|---|
| Axis / metadata | 11px |
| Legend / tables | 12px |
| Toolbar / controls | 13px |
| Title / symbol | 14px |
| Numeric text | Shared sans stack + tabular-nums; canvas metrics cached once, tabular Arial fallback |
| Code / addresses / hashes | Explicit mono only where needed |
| Spacing | 4px steps; border/stroke widths, badges, geometry and legacy viewport allocation are deliberate exceptions |
| Controls / panel radius | 4px / 6px |
| Base up / down | #089981 / #f23645 |
| Dark workspace up / down | #22c8a0 / #ff6679 |
| Background / panel / toolbar | #0f0f0f / #0d111a / #141a26 |
| Grid | #ffffff0d (5.1% alpha) |
| Crosshair chip | #303c50, primary text, 11px |

The standalone chart uses a 24-hour watchlist and a history slider. The footer change compares the first visible open with the last visible close, using the underlying candles for every chart style. The watchlist opens by default on the standard theme at 1240px and above. A saved panel choice takes precedence.

Alternate accessible up/down colors remain available. Tool icons are original simple paths in `src/icons.mjs`: 18px, 1.5px stroke, currentColor, shared caps/joins. Existing buttons retain their real tools/shortcuts/aria labels; the icon library does not imply every host exposes every control. Buttons have consistent hover/press/active/focus states and tooltips. No fake instruments/timeframes are added.

## Pixels and motion

`snapPixel` aligns stroke centers to physical edges, rounding physical stroke width at fractional DPR. Candles' wicks, grids, crosshair and price/axis lines use the same projection; no data prices are rounded. Hour/day-boundary time marks receive bold weight and are measured at that weight before collision checks. Boundary insertion is bounded by the number of tick slots, not history length. Last-price chip fill is solid without blurry shadow bleed; the subtle line glow skips protected columns.

The lazy `src/kinetic.mjs` uses exponential decay, a conservative two-slot/120px tail, and 150ms cursor-anchored wheel easing. Reversed wheel direction starts from the actual view. It respects existing 10-bar/all-history bounds, pointerdown cancellation, reduced motion and explicit range/sync APIs. Pinch uses the existing two-pointer projection. Indicator/drawing/price coordinates always belong to actual data/current viewport; easing never fabricates candles. See [effect lifecycle and limits](effects.md).

## Wallet portraits and images

Generated portraits are circular, full-address-hash seeded three-stop gradients with a subtle highlight/inner shadow, side ring and B/S badge. Same identity produces identical seeds/colors; different identities use distinct palettes. No network avatar lookup, ENS resolver or NFT service is invented.

Public trades / walletFlow trades accept `avatarUrl` or `image` (or the existing avatar) as a string. Aliases normalize to avatar and do not alter wallet/receipt identity. Hosts supply resolved HTTP(S) image URLs; local image files and PNG/JPEG/WebP data URLs also work. Cross-origin images use `crossOrigin='anonymous'` **before src**, no-referrer, lazy decode/load and generated background fallback. Failed CORS/images retain the gradient. Untrusted URLs never become canvas backgrounds; only successfully CORS-loaded image elements can participate in the existing canvas export. SVG data URLs and executable schemes are rejected; the demo uses a local SVG file.

Whales still require actual known USD >= configured threshold. The larger pulse stays within reserved halo bounds; column tint paints before the candle, <=600ms, subtracting legends/last-price band/recent bodies/other registered zones. Crowded effects collapse/omit safely. Tests cover geometry; browser safety assertions remain mandatory.

## Chart-first offline example

`examples/demo/` has one 38px native header: symbol, supported aggregated timeframes, candle/line control, indicators, settings, layout link, wallet events, screenshot/fullscreen and Info. Small screens keep the primary controls and horizontally scroll the real timeframe row. Existing tool rail stays outside the candle canvas; mobile tools stay in the settings sheet. Layout links to the existing offline multi-chart page, not a fake second renderer.

Recorded ETH candles are unchanged. Wallet identities, USD sizes, labels and the local sample portrait are synthetic and explicitly explained in Info/README. Wallet-flow pane and one EMA show on the default view. Explanatory heading/footer/filter rows no longer occupy the first screen; the sample-wallet sidebar starts closed and is explicitly toggleable (including through Info on mobile).

## External acceptance commands

```sh
npm start
# another terminal
LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev11-capture.mjs
LUMEN_ROOT="$PWD" node tools/perf2.mjs
```

Capture outputs: docs/hero.png (1600×900); docs/dev11-desktop.png, dev11-whale.png, dev11-crosshair.png (1440×900); dev11-avatars.png (portrait crop with local image); dev11-mobile.png (390×844); tools/dev11-results.json. The script also checks a DPR2 canvas, marker protections, visible whale column highlight, crosshair tags/tick collisions, image fallback path and zoom anchoring. No external request is needed. No Chromium was launched during implementation; the owner's ~10% rc.18 performance tolerance is pending the external run.

### rc.21 axis and legend controls

Price ticks target roughly 36 CSS pixels with nice decimal steps and stronger round-number marks. Last price wins axis placement, then the crosshair, alerts, drawings/positions and indicator values. Lower-priority chips move to the nearest free slot or disappear when the pane cannot fit them; their actual series/lines never move. Time labels use measured bounds, hour/day weights and collision suppression.

The intraday last-price chip includes the UTC bar-close countdown. It uses the actual final bar timestamp, not a simulated/restarted clock; recorded, expired, future and daily bars omit the countdown. The clock refreshes only while an actual bar is open.

The floating legend has symbol / interval in minutes / the datafeed name (for example Demo or Hyperliquid); unnamed hosts omit a source rather than fabricate one, OHLC/change and indicator rows. Hover/focus exposes eye/parameters/remove controls; the title caret folds primary readouts. Editing a compatibility indicator promotes it to the public registry with standard defaults; collected OI/funding models stay untouched.

Keyboard: Alt+H horizontal line, Alt+T trendline, Alt+F existing Fibonacci tool, Alt+R reset view, Alt+Shift+R ray, Esc cancel/select, Delete/Backspace remove selection, Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z redo. Left/right pan one bar while retaining keyboard bar inspection (Shift pans five); +/- zoom. Editable host inputs retain normal keys. Right-click the price pane for reset, alert, horizontal line, formatted-price copy or appearance settings. Clipboard access remains subject to browser permission.

`tools/dev11-capture.mjs` also produces `docs/dev12-axis.png` and `docs/dev12-context.png`. Browser rendering is verified externally, not in the sandbox.
