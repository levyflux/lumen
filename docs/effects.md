# Optional chart effects · rc.18

Effects decorate the existing direct chart, facade and connected custom element. No candle/trade records, grouping, click-to-verify receipt, alerts, checkpoint or reconnect behavior is replaced. The legacy single-file iframe wrapper retains its existing visual behavior; it does not load the optional direct effects API.

```js
const chart = new Lumen.Chart(el, {
  effects:true, animations:true, // defaults
  walletFlow:{whaleUsd:100000}
});
await chart.effects.ready();
await chart.effects.configure({effects:false, animations:false});
// After readiness on <lumen-chart>: element.effects.configure(...)
```

`effects:false` disables new decorative layers and whale enlargement (ordinary portraits remain 24px desktop / 22px mobile). `animations:false` disables motion, including existing numeric tints; static effects may remain if effects is true. `prefers-reduced-motion: reduce` disables motion in both CSS and JS, including an already active effect loop. It leaves static whale identification available. The per-card **钱包标记动效** checkbox sits beside the existing marker visibility control; its choice persists by drawing/marker scope. Marker visibility (`W`) and drawing/pan fading still win. Optional-module failure leaves the chart/verification usable and loading can retry.

## Wallet arrival and protection

Newly appended wallet events visible in the current plot get an **800ms** expanding/fading up/down ring. Initial history, duplicate/replayed ids and older backfill are not arrivals. Off-screen arrivals are consumed without a later pan-triggered animation; **重播钱包动效** deliberately replays the *visible synthetic* sample portraits, without changing trades.

A **single trade's known USD amount** must meet the existing whaleUsd threshold (default 100,000). Unknown USD does not become a whale by guessing, and several small trades are not summed into a fake whale. Whale portraits are **30px desktop / 26px mobile**, with a thicker inner ring and soft reserved halo. Ordinary portraits remain 24/22. Overflow markers are not enlarged.

The placement pass reserves 8px around an ordinary portrait and 18px around a whale portrait before painting decoration, in addition to existing face/pill/stem/label bounds. Recent candle bodies, last price band/chip, legends, crosshair tags, drawing/position/alert/plugin protections and adjacent markers remain protected. A singleton can have a thin dashed trail to its actual fill-price candle coordinate; stacked/grouped/overflow events omit it. Segment/rectangle checks reject trails crossing key information, within 1px of its boundary, or longer than 160px. Crowding still nudges/collapses markers; decoration is omitted if unsafe. No extra tooltip or floating layout covers the plot.

## Depth, numbers and transitions

Only vacant price-pane pixels receive a very low-alpha vignette; protected information rectangles are cleared from that texture. Panel borders have gentle elevation. The last-price line glow skips protected candle/drawing/legend columns; the price chip can tint/crossfade/tick its actual formatted digits inside its own clipped rectangle in the update direction, unless another protected tag occupies that rectangle. Numeric header feedback crossfades/slides 3px with a tint for **500ms**, preserving tabular numbers and actual text/precision. A host price node in the same card can opt in with `data-lumen-price`; the existing live-card `.quote > output` shell is recognized without changing its data updater. Existing OHLC/legend 120ms background tints stay otherwise unchanged.

Timeframe/range changes use a subtle **200ms canvas opacity transition**, not invented/interpolated OHLC or animated logical coordinates. Axis, crosshair, marker and drawing hit-testing still use the real current viewport. CSS modal/panel entry/exit transitions use 180ms discrete-display support when provided by the browser; older browsers may close immediately. The research sidebar closes immediately where retaining its exiting layer could cover the expanding chart axis; safe standalone backtest panels use a discrete 180ms exit. Backtest tab entry is 180ms. Reduced motion / animations:false disables these. A newer animation on the same node replaces the prior one.

## Deterministic capture and performance limits

```js
await chart.effects.replay();       // visual replay, no data mutation
await chart.effects.freeze(250);   // elapsed ms after latest replay/price event
await chart.effects.freeze(null);  // resume normal clock
```

Freeze is a screenshot/testing hook. The canvas effect clock is deterministic; active Web Animations are paused at that elapsed time. New price frames can be captured at 125ms after an explicitly labelled synthetic example update. Historical fixture files are never rewritten.

Code lives in `direct-effects-*.mjs`, imported after first paint (or explicit ready()). Animation RAF exists only while a ripple/price flash is active, stops on destruction/reduced motion/hiding, and does not redraw the main candle canvas. Static effect paint happens only on existing chart renders. Views **over 500 visible bars** skip effect painting, viewport animation and marker scanning; dense-count marker semantics stay unchanged. There is no polling/idle RAF loop. Geometry/clock/idle-wide behavior is unit-tested; this is **not proof of <10% real-device draw-cost regression**.

External checks (Chromium is not launched in the implementation sandbox):

```sh
npm start
# another terminal
LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev10-wow-capture.mjs
# CPU phases must be checked against the owner's rc.16 baseline separately
LUMEN_ROOT="$PWD" node tools/perf2.mjs
```

The capture writes docs/hero.png (1600×900), dev10-wow-desktop.png, dev10-wow-whale.png, dev10-wow-pricefx.png (1440×900), dev10-wow-mobile.png (390×844), and tools/dev10-wow-results.json. Data is recorded ETH candles plus explicitly synthetic sample wallets; only the price-flash screenshot injects a clearly labelled local synthetic candle update. No live exchange is required. Browser screenshots and the requested ≈10% perf tolerance remain unverified until the external run.

### rc.19 refinements

The whale ring now expands further with a thicker stroke. Its first 1,200ms also schedules a narrowly scoped candle-column tint **before** candle painting; protected rectangles are subtracted, and only active visible whale jobs schedule those main-canvas refreshes. Freeze at 120ms captures a bright pulse and the bounded column highlight. Reduced motion disables both. Price chips remain solid and clipped (no shadow blur); only their own formatted text may tick/crossfade.

Lazy kinetic controls provide exponential velocity decay and a short bounded tail (at most two candle slots / 120px), so direct drag-pan ranges remain predictable. Wheel/trackpad zoom eases for 150ms around the discrete cursor bar and resets its target on direction reversal. Pointerdown, explicit setVisibleRange/time-range/scroll commands, history replacement, reduced motion and destroy cancel pending movement. Pinch keeps its existing direct two-pointer math. This is not an unbounded fling model. No idle animation loop is introduced.
