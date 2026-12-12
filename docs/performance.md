# Performance and loading

Historical result filenames below identify archived measurements. Current tools write fresh reports locally.


## Three-library history benchmark

This experiment measures replacing history on a **warm** chart. It is separate from the archived rc.48 cold-start experiment. The recorded run used an Apple M4 Max, headless Chromium and 1440 × 900 CSS-pixel chart containers at DPR 1. The Lumen build was based on commit `8237990` with local daily axis and legend changes. The test uses one-minute bars and loads no event plugin. The three charts have candles and volume. Their toolbars, axes and plot areas differ.

- **Inputs.** Each chart starts with 512 bars. The fixture creates identical arrays of 10k, 100k and 1M deterministic, continuous, one-minute OHLCV bars in browser memory. Each size runs three times, rotating which library goes first. The chart returns to 512 bars between trials.
- **Load.** Start the clock before supplying the new history. Lumen receives the array through `setData`. Lightweight Charts receives price and volume series, including the cost of converting millisecond times to seconds and mapping the arrays. Advanced Charts switches symbols through the widget API and its asynchronous `getBars` callback delivers the full array. The timer includes setting a 160-bar range and waiting two animation-frame callbacks. Data generation, remote script downloads and initial chart construction are outside the timer.
- **Access pattern.** [Advanced Charts normally requests history in batches](https://www.tradingview.com/charting-library-docs/latest/connecting_data/datafeed-api/required-methods/). Our adapter deliberately sends all rows in the first response. A request before the oldest bar receives an empty response. This tests the cost of loading an entire dataset for local review. A paged feed can avoid that cost.
- **Interaction.** Each trial uses 12 programmatic 40-bar pans and 12 changes between 160 and 120 visible bars. Each step includes two frame callbacks, so small differences can reflect scheduling. The per-run p95 is observation 23 of 24 in ascending order. We publish the median of three per-run results. These elapsed times include frame waits and cannot be compared to the older render-step times.
- **Checks.** Every range must report the requested endpoint timestamps. After the 24 steps, we time the first jump to the oldest 160 bars and the return to the newest 160 separately. Both checks use the same two-frame timing. We check canvas pixels for both candle directions after stopping each timer. A second nonempty history delivery invalidates the trial.
- **Memory.** Chromium's `Runtime.getHeapUsage` is sampled after forced garbage collection before and after each trial, with the input array held at both points. The retained delta adds `usedSize` to `backingStorageSize` so typed arrays are counted. The unit is decimal MB. This measures the renderer isolate, including any activity in the starter page sharing it. It does not capture peak or total process memory.
- **Scripts.** At the end of warm-up the runner takes the unique successful chart script URLs observed for each engine and recompresses each response separately at gzip level 9. This includes lazy JavaScript loaded by then. It excludes the playground shell, non-script resources and data. The result is a payload estimate, distinct from a first-paint cutoff or on-wire bytes.

The third-party [Advanced Charts starter](https://www.tradingview.com/charting-library-docs/latest/getting_started/Online-Editors/) runs in its own browser page. The two open-source builds use local assets. The runner uses the starter's documented widget API in a disposable browser session. Its hosted version can change. The [recorded samples](perf/history.json) include library versions, input bounds, response counts, raw timings and resource digests. [Reproduce the run](../benchmarks/README.md#three-library-history-benchmark).

### What happened on the first long jump?

In each recorded trial Advanced Charts requested 329 bars initially. We supplied the entire history. A second request for 29 bars before the first timestamp received zero rows. During the 1M-bar tests, the three oldest-window jumps took 3,034, 3,100 and 3,100 ms, rounded. The median return to the latest window took 33.3 ms. The timings include the adapter and the chart. They do not isolate the source of the delay.

The input arrays already occupy memory before the baseline. Counting only the JS heap would omit most of Lumen’s typed-array storage. With backing storage included, the additional retained memory at 1M bars was 48.2 MB for Lumen, 835.9 MB for Lightweight Charts and 1,052.9 MB for Advanced Charts. Chart scripts measured at warm-up were 112,809, 62,491 and 1,126,233 gzip bytes respectively. The README badge measures an earlier stage, the first chart. Optional chunks and scheduling can change the warm-up totals.

## rc.48 desktop comparison

Source: the maintainer's external **lumen-review** report for rc.48. The desktop fixture used candles, volume and two moving averages on an Apple M4 Max with headless Chromium software rendering. The run covered 300 benchmark measurements in one session; each reported cell is the median of three repetitions. This earlier run compared Lumen with TradingView Lightweight Charts (LWC) 5.3.0 only. Its cold paint and step clocks differ from the warm history test above.

| Metric | LWC 5.3.0 | Lumen rc.48 default | Lumen rc.48 extras off |
| --- | ---: | ---: | ---: |
| Cold first paint, 10k / 100k / 1M bars (ms) | 59 / 238 / 2,528 | 11 / 12 / 16 | 16 / 12 / 15 |
| First-mount JavaScript (gzip bytes) | 62,467 (whole library) | 39,971 | 39,971 |
| Whole-run JavaScript (gzip bytes) | Not separately reported | 107,570 | 105,713 |
| JavaScript heap at 1M bars (MB) | 1,218 | 384 | 49 |
| Pan/zoom step at 10k, median / p95 (ms) | 0.69 / 0.99 | 0.94 / 1.88 | 1.58 / 2.12 |

Lumen paints a foundation first and loads the workspace and optional modules later. First-mount bytes and whole-run bytes answer different questions. Heap is JavaScript heap, not total process memory. Extras off disables optional UI and effects. For full workspace readiness, the separate dev26 interactiveDrawMs measurement was **42.2 / 51.0 / 72.5 ms** for **1 / 4 / 16 panes**.

The pan/zoom benchmark includes the programmatic API step and its scheduled draw. In a separate same-session A/B the observed p95 values were **2.19 / 2.34 / 2.03 ms** (LWC / default / extras off). macOS frequency scaling and scheduling materially affect short samples. These data support a cold-paint advantage on this fixture; they do not establish better pan/zoom p95 or cross-session rankings.

## Historical measurements

The following release notes use several different harnesses and retain the original reproduction commands. Paths to older checkouts, recorded runs, local browser tools or a live gateway are prerequisites for those historical commands.


## rc.26 settings / interaction follow-up

The owner externally verified rc.25 faster than rc.18 in every perf2 case (no new per-case numbers were supplied in this request). rc.26 keeps the default draw path and per-chart settings/render code lazy. `rc26-counter-results.json` compares all 14 wide-view fixtures against the read-only rc.25 backup: default Canvas operation deltas are zero. This is native-submission evidence in a Node mock, not new Chromium timings. Existing log/percent filled candles use the same optimized painter; tests compare submissions directly. HA buffers are reused until a data revision and also across settings previews; gradient resources invalidate on size/DPR/inherited-color changes. Custom styles use pixel-column LOD.

A 16-step constant mouse drag now stops at its final position instead of being interpreted as a flick from one final event interval. Inertia requires brisk recent velocity and a deliberate accelerating mouse release; touch keeps brisk constant-velocity swipes. Bounds, span, wheel anchor and reduced-motion behavior remain tested. Browser dragPan and perf2 must be rerun outside the sandbox; no Chromium was launched here.

Settings captures are in `tools/dev11-capture.mjs`: `docs/dev14-settings.png`, `docs/dev14-hollow-light.png`, `docs/dev14-log.png`. The script also checks mobile focus/Cancel/persistence. The existing dev13 flyout assertion still checks every visible legend row; this round did not reproduce the additional overlap in the supplied local PNG and did not change placement. See [settings API / limits](settings.md).

Local rc.26 gzip (Node level 9 per file): core **58,851 B**, first chart **91,353 B**, lazy-only **66,043 B**, total direct graph **157,396 B**. Core is below 59,000 B. These figures do not include example data and are not comparative speed claims. Unit tests: **370/370**; strict declaration checks pass.

## rc.25 residual-cost follow-up (local counters; external ≤8% target pending)

The owner verified rc.24 wheel zoom and all browser checks. The remaining same-session draw-median results are still outside this batch's **≤8%** target:

| Case | rc.18 median ms | rc.24 median ms, mean of two runs | rc.25 |
|---|---:|---:|---|
| 10k × 2k, 5k visible | 4.6 | 5.15 | External rerun required |
| 10k × 10k, 2k visible | 5.4 | 6.1 | External rerun required |
| 100k × 2k, 5k visible | 4.2 | 4.85 | External rerun required |
| 100k × 10k, 2k visible | 4.7 | 5.3 | External rerun required |
| 10k × 2k, 2k visible | 3.6 | 3.95 | External rerun required |

### Expanded actual-source counter

For this historical comparison, select the rc.25 source as LUMEN_ROOT (command below). The script loads **rc.18, rc.24 backup, and current rc.25** read-only, writes `draw-count-results.json`, and reports **63 version/scenario rows**. It binds the real study legend, OHLC and header writers, wallet/portrait renderer and effects module; these are no longer stubs. The frame also uses each version's own numeric/text caches and window-date helper. It counts attempted DOM writes (`textContent`/Text.data, inline style, dataset, attributes, class, hidden, child replacement), redundant values separately, layout/style/animation reads and individual canvas contexts. The original 42 wide-view rows remain; 21 additional rows cover unchanged wide/narrow frames, narrow pan, crosshair, a horizontal drawing, frozen visible pulses and price flashes. Crosshair/drawings paint into the main canvas; the auxiliary canvas report distinguishes anchor lines, effect overlay, cached texture and generated avatar sprites. Path2D constructors, arc, drawImage, clip, filter and shadowBlur are recorded (zero when unused). Source has no Path2D drawing path today.

This is a fixed 1600×900 DPR-1 **mock DOM/2D fixture**, not Chromium, CSS layout, raster/GPU timing or a full mount/e2e test. It approximates DOM bounds and text widths; overview/closed inspector/plugin UI remain inactive. It does not account for browser CSS portrait compositing, paint, GC or actual forced-layout duration. The recorded data are identical across roots; all 42 wide rows assert actual visible bars, not only input size. "Unchanged" is one explicitly requested redraw after warm-up, not a claim that the product runs an idle loop. Cold initialization is excluded; a newly visible wallet can legitimately generate a sprite once.

Representative **whole chart DOM**, 10k candles × 10k trades, 2k visible, one panned redraw:

| Attempted operation / read | rc.18 | rc.24 | rc.25 |
|---|---:|---:|---:|
| inline style writes | 308 | 308 | 80 |
| dataset writes | 86 | 166 | 36 |
| title writes | 4 | 82 | 40 |
| attribute writes | 82 | 82 | 40 |
| className writes | 82 | 78 | 0 |
| replaceChildren | 78 | 78 | 0 |
| textContent + Text.data writes | 12 | 12 | 12 |
| getAnimations({subtree:true}) | 1 | 1 | 0 |

The rc.24 marker-only portion is **306 style / 160 dataset / 78 title writes**, versus rc.25 **80 / 36 / 36**. These remaining writes reflect changed positions/counts, not withheld wallet data. `replaceChildren` drops 78→0 for retained wide targets. The actual wide frame performs no avatar-gradient, arc, drawImage, filter or shadowBlur operations; caching the vignette therefore is **not** presented as the cause of a wide-view improvement. The wide effects path also called `stop()`→`body.getAnimations({subtree:true})` on every redraw, even when already hidden. rc.25 skips that repeated native subtree enumeration; reduced-motion configuration still cancels existing animations when the setting changes.

The DOM guards retain aria/count/title metadata and click targets. Dense targets defer exact point projection and member-index maps until inspection; all normalized fills are retained, the list/receipt code is unchanged, and tests compare every point's fill keys and every member index. An empty anchor canvas is hidden rather than cleared/styled repeatedly. Portraits already cache generated sprites per address; no network avatar or verification behavior changed.

Additional actual-source scenarios (all-canvas totals; main draw is included, so unchanged main grid/indicator clips remain legitimate):

| Version | Visible / scenario | DOM style | DOM text | getAnimations | gradients | drawImage | arc | clip | Path2D | filter / shadowBlur |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| rc.18 | 2000 / idle | 2 | 0 | 1 | 0 | 0 | 0 | 4 | 0 | 0 / 0 |
| rc.18 | 90 / idle | 4 | 0 | 0 | 1 | 0 | 8 | 5 | 0 | 0 / 0 |
| rc.18 | 90 / crosshair | 134 | 47 | 0 | 1 | 0 | 8 | 5 | 0 | 0 / 0 |
| rc.18 | 90 / drawing | 132 | 36 | 0 | 1 | 0 | 8 | 6 | 0 | 0 / 0 |
| rc.18 | 90 / pulse | 4 | 0 | 0 | 1 | 0 | 26 | 5 | 0 | 0 / 0 |
| rc.18 | 90 / price | 134 | 36 | 0 | 2 | 0 | 16 | 8 | 0 | 0 / 0 |
| rc.24 | 2000 / idle | 2 | 0 | 1 | 0 | 0 | 0 | 4 | 0 | 0 / 0 |
| rc.24 | 90 / idle | 4 | 0 | 0 | 1 | 0 | 8 | 5 | 0 | 0 / 0 |
| rc.24 | 90 / crosshair | 131 | 47 | 0 | 1 | 0 | 8 | 5 | 0 | 0 / 0 |
| rc.24 | 90 / drawing | 129 | 36 | 0 | 1 | 0 | 8 | 6 | 0 | 0 / 0 |
| rc.24 | 90 / pulse | 4 | 0 | 0 | 1 | 0 | 26 | 6 | 0 | 0 / 0 |
| rc.24 | 90 / price | 130 | 37 | 0 | 2 | 0 | 14 | 9 | 0 | 0 / 0 |
| rc.25 | 2000 / idle | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 / 0 |
| rc.25 | 90 / idle | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 / 0 |
| rc.25 | 90 / crosshair | 125 | 47 | 0 | 0 | 1 | 8 | 4 | 0 | 0 / 0 |
| rc.25 | 90 / drawing | 123 | 36 | 0 | 0 | 1 | 8 | 5 | 0 | 0 / 0 |
| rc.25 | 90 / pulse | 0 | 0 | 0 | 0 | 1 | 26 | 5 | 0 | 0 / 0 |
| rc.25 | 90 / price | 122 | 37 | 0 | 0 | 2 | 14 | 6 | 0 | 0 / 0 |

Unchanged rc.25 narrow/wide redraws issue **zero DOM writes and zero auxiliary-canvas submissions**. The offscreen physical-resolution vignette is reused via drawImage on changed/animated narrow frames; each frame cuts the **current** protected holes after the blit. Size/DPR/price-pane changes recreate its bitmap; marker geometry, protected rectangles, palette, count/latest-window changes and settings invalidate the composite signature. Active pulses/price flashes still draw. Cached gradients are not recreated per pulse frame; the fake clock freezes captures deterministically. The renderer does not request an animation frame with no visible motion. This establishes skipped work, **not** the required elapsed-time result.

Flyouts now observe all visible legend rows (including absolute pane rows), rather than only `.chart-legend` at open time. Observers exist only while open, coalesce resize/content changes and are disconnected on close. Tests grow/append/hide rows and resize the viewport; dev11-capture retains the original dev13-rail bounds assertion and additionally inserts/removes SMA 10 while the flyout is open, checking every visible row.

External verification (no Chromium was launched here):

```sh
LUMEN_ROOT=../Lumen-0.6.2-rc.25.bak-20261204-042358 node tools/draw-count.mjs
LUMEN_ROOT="../Lumen-0.6.2-rc.18.bak-20261203-222806" LUMEN_PERF_OUT=tools/perf2-rc18-check.json node tools/perf2.mjs
LUMEN_ROOT="$PWD" LUMEN_PERF_OUT=tools/perf2-rc25-check.json node tools/perf2.mjs
LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev11-capture.mjs
LUMEN_URL=http://127.0.0.1:4177 node tools/interact.mjs
node tools/sizes.mjs
```

Locally measured gzip level 9: core **58,171 → 58,415 B**; first chart **90,275 → 90,519 B**; lazy-only **56,643 → 57,468 B**; total direct graph **146,918 → 147,987 B** (rc.24→rc.25). The core stays below 59,000 B; the complete graph grew 1,069 B. These are transfer sizes, not browser performance evidence.

## rc.24 draw submissions and wheel follow-up (Node evidence; browser timing pending)

`tools/draw-count.mjs` runs each selected root's **actual `renderFrame`**, candle/indicator/wallet-flow painters and marker-layer renderer in Node `vm`. Backups are read-only. The same deterministic OHLC/trade fixture as perf2 covers 10k/50k/100k candles × 2k/10k trades, spread over the full range, with 2k/5k visible bars and all 10k for the 10k cases (42 version/case rows). The 1600×900 DPR-1 mock layout includes SMA 20, Bollinger 20 and wallet flow. It warms one frame then records a panned frame; all-series records a full-range redraw. `actualBars` must match the requested range. The JSON retains **per-canvas and summed counts**, including marker anchors.

The 2D context counts JavaScript canvas submissions/setters, not native GPU calls, layout cost or elapsed time. DOM/header/legend widgets and geometry are deterministic mocks; no screenshots or browser were produced. Effects are inactive in these >500-bar cases, as in the real wide-view effect path. The mock's text widths are deterministic approximations, not a font rasterizer. Counts may differ from a browser near a label-collision threshold; use the unchanged browser geometry assertions for that condition.

Representative **main canvas**, 10k candles × 10k trades, 2,000 visible:

| Canvas operation / setter | rc.18 | rc.23 | rc.24 |
|---|---:|---:|---:|
| `fillText` | 18 | 26 | 26 |
| `measureText` | 18 | 32 | 32 |
| `stroke` | 1,544 | 1,553 | 13 |
| `fill` | 2 | 7 | 7 |
| `beginPath` | 1,550 | 1,564 | 24 |
| `save` | 6 | 12 | 8 |
| `restore` | 6 | 12 | 8 |
| `setLineDash` | 3 | 3 | 3 |
| `set:font` | 1 | 33 | 4 |
| `set:fillStyle` | 4,595 | 4,613 | 2,183 |
| `createLinearGradient` | 0 | 0 | 0 |
| `set:shadowBlur` | 0 | 0 | 0 |
| `arc` | 0 | 0 | 0 |

Main-canvas range check (same 10k × 10k input):

| Version | Actual bars | stroke | beginPath | font sets | fillText |
|---|---:|---:|---:|---:|---:|
| rc.18 | 2,000 | 1,544 | 1,550 | 1 | 18 |
| rc.18 | 5,000 | 1,545 | 1,551 | 1 | 18 |
| rc.18 | 10,000 | 1,546 | 1,552 | 1 | 17 |
| rc.23 | 2,000 | 1,553 | 1,564 | 33 | 26 |
| rc.23 | 5,000 | 1,554 | 1,565 | 33 | 28 |
| rc.23 | 10,000 | 1,555 | 1,566 | 33 | 28 |
| rc.24 | 2,000 | 13 | 24 | 4 | 26 |
| rc.24 | 5,000 | 13 | 24 | 4 | 28 |
| rc.24 | 10,000 | 13 | 24 | 4 | 28 |

The added rc.21–23 visual work is visible in the count delta: 18→26 text submissions, 1→33 font assignments, 6→12 save/restore pairs and 1,544→1,553 strokes in the representative frame. Gradient creation/shadow blur/arc are zero here, so this fixture does not implicate those suspected effects. Dense candles already cost about 1,500 individual strokes in rc.18; this is an existing large submission path, not all a new regression.

rc.24 batches the **disjoint opaque CSS-pixel candle columns at DPR 1** into at most one wick path per side, retaining per-column wick→body geometry/color. Other DPRs keep the original path because snapping may overlap adjacent columns. It also batches horizontal grid strokes and axis-chip save/restore, groups labels by font, and avoids unchanged volume color assignments without reordering translucent volume rectangles. Glyph/collision drawing lives with the existing chart-series renderer; dense ticks, bold UTC boundaries, chips and no-occlusion rules remain. Unit tests compare column traces at DPR 1/1.25/1.5/2/3, pin 2px label clearances and bound actual-frame calls. Counts establish less submitted work; **they do not establish an ms speedup**.

Wheel gestures now bubble through the plot stack instead of only the canvas. This covers interactive marker/pill/axis siblings at the right edge, with no double forwarding; input controls and menus retain native scrolling. Unit tests execute the app's actual wheel/zoom functions with reduced-motion and eased paths and assert exact round(span × .87/1.15), right-edge anchoring and bounds. The original external timeout's exact DOM hit target has not been observed in this sandbox: interact.mjs now records that target, delivered wheel events and defaultPrevented alongside its **unchanged exact-span assertion** for the next run.

The owner's latest same-session timing evidence remains a failure, not a passing rc.24 measurement:

| Case | rc.18 median ms | rc.23 median ms (two runs) | rc.24 |
|---|---:|---:|---|
| 10k × 2k, 2k visible | 3.7 | 4.3 / 4.5 | External rerun required |
| 10k × 2k, 5k visible | 4.6 | 5.3 / 5.5 | External rerun required |
| 10k × 10k, 2k visible | 5.3 | 6.0 / 6.2 | External rerun required |
| 100k × 2k, 5k visible | 4.4 | 5.1 / 5.1 | External rerun required |
| 100k × 10k, 2k visible | 4.9 | 5.7 / 5.6 | External rerun required |
| 100k × 10k, 5k visible | 5.6 | 6.3 / 6.3 | External rerun required |

The **≤10% wall-time budget remains unverified** because Chromium is explicitly prohibited in the implementation sandbox. Run outside, from this working package:

```sh
LUMEN_ROOT=../Lumen-0.6.2-rc.24.bak-20261204-025045 node tools/draw-count.mjs
LUMEN_ROOT="../Lumen-0.6.2-rc.18.bak-20261203-222806" LUMEN_PERF_OUT=tools/perf2-rc18-check.json node tools/perf2.mjs
LUMEN_ROOT="$PWD" LUMEN_PERF_OUT=tools/perf2-rc24-check.json node tools/perf2.mjs
LUMEN_URL=http://127.0.0.1:4177 node tools/interact.mjs
node tools/sizes.mjs
```

Measured gzip level 9 per response: core **58,991 → 58,171 B**; first chart **89,775 → 90,275 B**; lazy-only **56,644 → 56,643 B**; complete direct graph **146,419 → 146,918 B** (rc.23 → rc.24). The core is below 59,000 B; the complete graph grew **499 B**. Axis painting is in an existing eager renderer chunk, not deferred beyond first paint. No overall transfer-size reduction or measured browser speedup is claimed.

## Owner-measured draw cost (external headless Chromium, Mac)

The owner supplied the following **perf2 draw-phase median/p95 CPU times**, not rAF/vsync cadence. Marker DOM was **≤76**. These results describe the externally reviewed rc.13/rc.15 artifacts **before the current UI fix-up**; the implementation sandbox has not launched Chromium or rerun performance measurements. Low-end devices have not been tested. No speed comparison with TradingView or another library is claimed. Complete recorded run tables below retain their machine/timestamp notes; power/thermal/background conditions are not fully specified.

| Version | Candles × markers | Visible bars | Median ms | p95 ms |
|---|---|---:|---:|---:|
| rc.13, owner-supplied range | 10k × 10k | 2,000 | 2.7–5.4 | 3.4–6.2 |
| rc.13, owner-supplied range | 10k × 10k | 5,000 | 3.6–7.0 | 4.2–9.0 |
| rc.13, owner-supplied range | 10k × 10k | all 10,000 | 3.2–4.5 | 6.2–10.8 |
| rc.15 | 10k × 2k | 2,000 | 3.2 | 4.0 |
| rc.15 | 10k × 2k | 5,000 | 4.1 | 5.4 |
| rc.15 | 10k × 2k | 10,000 | 3.2 | 5.8 |
| rc.15 | 10k × 10k | 2,000 | 5.3 | 6.4 |
| rc.15 | 10k × 10k | 5,000 | 7.3 | 8.9 |
| rc.15 | 10k × 10k | 10,000 | 4.3 | 10.8 |
| rc.15 | 100k × 10k | 2,000 | 4.4 | 5.0 |
| rc.15 | 100k × 10k | 5,000 | 4.9 | 6.2 |

The rc.13 ranges are the owner's supplied summary, not a new run or a computed confidence interval; the individual versioned run tables are preserved below. They do not establish a general speedup: for example, rc.15's 5k-visible/10k-marker median is 7.3 ms. Input marker count is not simultaneous portrait count.

Reviewed gzip history (Node level 9 per response): **core rc.13 79,337 → rc.14 61,555 → rc.15 60,324 B**. Reviewed rc.15 first-chart graph: **77,892 B**; extended-indicator chunk: **5,139 B**. The decimal **60,000 B target was not met**. Current fix-up bytes are separately recorded at the end; historical performance results must not be presented as a measurement of the patched build.

## Browser methodology

`tools/perf.mjs` serves LUMEN_ROOT read-only on an ephemeral loopback port. It works against the current package or a backup containing direct.mjs/package.json; it writes artifacts only under the working package containing the script. It never modifies the selected root or contacts a market API.

Six cases: 10000 / 50000 / 100000 supplied candles × 2000 / 10000 synthetic wallet fills. Fill identities are unique and distributed across the final 500 bars to exercise dense clustering/culling. Normal 90-bar default view and 10–500 zoom bounds remain; input fills are **not** simultaneous on-screen portraits. Each row reports visible bars, DOM markers and portrait count. Markers that safely collapse/hide are not called rendered avatars.

- Initial render: after the direct module is loaded, time mount, checked setData/setTrades and two rAFs qualifying the canvas count. It includes UI creation, data packing and initial marker layout; excludes browser startup/module transfer and is not pixel/decode-certified cold loading.
- Pan/zoom: real mouse wheel and drag input, 24 interaction steps; collect actual rAF callback timestamps. Median/p95 are interval cadence, which includes browser scheduling and automation overhead, not isolated canvas CPU. Samples/count are retained.
- Memory: performance.memory when available with Chromium precise-memory flag; otherwise null. JS heap is not total process/GPU memory.
- Update throughput: 2000 accepted last-bar ticks, 100 per group, two rAFs per group. Report accepted/coalesced ticks/s and rendered groups/s separately; this is **not** 2000 independently rendered candles.
- Environment: 1600×900, DPR 1, reduced motion, fresh context for each case. Browser version, OS/CPU/memory and timestamps are recorded. Machine note: **REVIEWER TO FILL** power mode, background applications, display/refresh rate, thermal conditions. Use LUMEN_MACHINE_NOTE to preserve that note.

Default uses the legacy setTrades API common to rc.10/rc.11, so the workload is comparable. Optional LUMEN_PERF_FLOW=1 exercises the new walletFlow pane; do not compare that row to a baseline without the feature. Repeat runs in alternating version order and report the distribution rather than cherry-picking the fastest run. This harness does not compare TradingView or claim a frame budget.

## Commands (run outside sandbox)

From the working package, use the **same script** for both roots:

```sh
LUMEN_ROOT="../Lumen-0.6.2-rc.10.bak-20261203-051000" LUMEN_PERF_OUT=tools/perf-before.json node tools/perf.mjs
LUMEN_ROOT=. LUMEN_PERF_OUT=tools/perf-results.json node tools/perf.mjs
LUMEN_ROOT=. node tools/sizes.mjs
```

Use an absolute LUMEN_ROOT for any other root. LUMEN_PERF_OUT / LUMEN_SIZE_OUT must remain inside this working package. Playwright resolves locally or from the existing pinned offline copy; PLAYWRIGHT_MODULE and LUMEN_CHROMIUM override installed paths. The script downloads/installs nothing, closes Chromium and stops its loopback server in finally. A failed assertion exits nonzero and preserves failure metadata.

## Historical rc.10/rc.11 harness limitation

The older rAF-cadence harness was vsync-capped and used the default 90-bar window. Its missing cadence/throughput/memory rows are not filled with the perf2 CPU results, because these are different measurements. Use the owner-reported render-cost summary above and the perf2 methodology below for the reviewed wide-view results.

## Source-level optimizations (implementation history)

- Preserve existing sorted-fill binary-search viewport culling and candle-bucket caching.
- Reuse grouped wallet events while buckets are unchanged; reuse deterministic avatar data URLs by wallet identity, pruning removed identities on snapshot replacement.
- Cache measured count-pill widths by text/font, coalesce new wallet-flow DOM work into chart frames, and replace per-placement linear candidate searches with a key map. Compare numeric protection fields instead of allocating their JSON string each redraw. Moving protection still invalidates placement: no unsafe throttle skips a required avoidance pass.
- Materialize full-history diagnostic barTimes lazily, instead of allocating a 100000-number array on every pan/crosshair frame. Public diagnostic values stay available. Visible drawing loops remain bounded by the selected viewport.
- WalletFlow appends deduplicate by key without cloning the whole store per tick. Filtering/aggregation cache by store/filter/time-bucket identity. Original fills/verification evidence are not rewritten.

These changes have unit/logic coverage. The sandbox did not launch Chromium; the owner-reported perf2 results above are the external render-cost evidence, with the stated workload and machine limitations.

## Size script

`tools/sizes.mjs` uses node:zlib gzip level 9. It reports raw/gzip bytes for direct.mjs, lumen.mjs, lumen-element.mjs, sdk.mjs, index.html, the inline JS component and a decoded embedded WASM component when detected. Results go to tools/size-results.json (or LUMEN_SIZE_OUT). Run LUMEN_ROOT against a backup for the same file set. These are individual entries/components, not the total transitive payload, install size or parse time. Inline JS/WASM are already part of index.html and must not be added twice. No physical scratch WASM is misrepresented as a separately shipped download.

<!-- measured-entry-sizes -->

### Actual entry byte counts (Node measurement, not browser timing)

| Entry/component | rc.10 raw B | rc.11 raw B | rc.10 gzip B | rc.11 gzip B |
|---|---:|---:|---:|---:|
| direct.mjs | 220269 | 233162 | 74334 | 78862 |
| lumen.mjs | 527 | 527 | 185 | 185 |
| lumen-element.mjs | 4354 | 4409 | 1551 | 1565 |
| sdk.mjs | 6110 | 6110 | 2186 | 2186 |
| index.html | 211887 | 224295 | 73077 | 77718 |
| index.html inline JS | 140434 | 151665 | 57193 | 61479 |
| WASM embedded in index.html | 3772 | 3772 | 1948 | 1948 |

Measured by sizes.mjs using the checked-in artifacts; complete roots/timestamps are in size-before.json and size-results.json. Component rows are subsets, not additive downloads. External perf2 draw-cost results are recorded above; the old rc.10/rc.11 rAF metric is not a comparable CPU result.

## rc.12 direct render benchmark

`tools/perf2.mjs` supersedes the rAF-cadence metric for CPU work; `perf.mjs` is preserved unchanged. **The sandbox did not collect browser durations or CPU hotspots; external owner measurements are reported above.** The reviewer's rc.11 run measured 76–98 ms initial setup, but its 16.7 ms rAF medians were vsync-capped and its default viewport only showed 90 bars. Those values cannot establish wide-view render speed or an improvement.

Cases: 10k/50k/100k real input rows × 2k/10k **synthetic** wallet fills evenly distributed over the entire series. Each combination requests 2k and 5k visible bars, plus the full series for 10k. Both roots use the same script and read-only in-memory source build (`keepNames:true` for useful CPU symbols). This wraps the actual canvas draw, candle, indicator, wallet-flow, marker and placement functions with performance.now. It does not rewrite algorithms, source data or bounds. **rc.11 remains capped at 500**; `requestedBars`, `actualVisibleBars`, `capped` and the min/max/last span during the interaction sequence record that fact. A 500-bar baseline is a capability comparison, not an equal-workload speed comparison with 5000 bars.

Each case forces 120 renderer calls while changing pan/zoom. rAF only yields to the browser between calls; it is not the measured duration. Median/p95/max/count are reported per phase. Phases are nested inclusive CPU submission durations: do not sum them, and do not call them GPU completion time. Initial setup and range setup are separate. Report long tasks, CDP total LayoutCount delta, heap if available, DOM target/portrait counts, machine/browser and source-build hash. Forced-sync layout attribution is **null**, because total LayoutCount does not establish forced synchronous layout.

```sh
LUMEN_ROOT=../Lumen-0.6.2-rc.11.bak-20261203-054452 LUMEN_PERF_OUT=tools/perf2-before.json node tools/perf2.mjs
LUMEN_ROOT=. node tools/perf2.mjs
LUMEN_ROOT=. LUMEN_PERF_PROFILE=1 LUMEN_PERF_OUT=tools/perf2-profiled-results.json node tools/perf2.mjs
```

The optional profile mode writes `perf2-profile.json` with per-case V8 top **leaf self-time** functions, URLs/lines and sample counts, plus versioned raw CPU profiles and Chrome timeline traces. Sampling/tracing adds overhead: compare profiled runs to profiled runs, not an unprofiled baseline. Baseline/current traces stay in this working directory; selected backup roots are never written. The default summary is replaced on the next profiled run; retain a local copy if keeping both. `LUMEN_MACHINE_NOTE`, `LUMEN_CHROMIUM`, `PLAYWRIGHT_MODULE`, `LUMEN_ROOT` and `LUMEN_PERF_OUT` are supported. Chromium is launched only when the reviewer explicitly runs the script outside the sandbox. No market endpoint is contacted by perf2.

### Recorded perf2 results

`perf2-results.json` (or `LUMEN_PERF_OUT`) contains measurements and `tableMarkdown`; the script writes a matching `.md` table and versioned results below. The owner-reported rc.13/rc.15 draw-cost summary is at the top. rc.11's 500-bar cap is a capability limitation, not an equal-workload wide-range comparison. Machine conditions belong in LUMEN_MACHINE_NOTE; do not substitute old vsync medians or source estimates.

### Source-evidenced changes; no general speedup claim

- Below one CSS pixel per candle, draw pixel columns retaining the first open, high/low extrema, last close and summed volume. No source bar, gap, trade, alert price or receipt is rewritten. Normal candle rendering is retained.
- Dense indicator lines/bands retain per-column extrema, order and NaN discontinuities. Dense flow histogram sums net flow per pixel, while its cumulative path preserves extrema. Crosshair values stay exact source values.
- Above 500 visible candles, wallet fills are viewport-culled/binary-searched and binned by side into 40px display columns. Paint collapsed ticks/counts on one shared canvas with a bounded number of transparent keyboard/click targets, preserving every original fill in the existing wallet list/verification flow. No hidden portraits or per-fill avatar DOM are created. Standard views retain the portrait stacks and existing protection rules. Placement still fails closed against protected rectangles, including the time axis.
- Full and visible diagnostic time arrays are lazy; their snapshots retain their own viewport indices. Existing frame coalescing, event/pill/avatar caches remain. Normal-volume and normal-indicator loops preserve their existing draw order.
- Build output now emits an esbuild contribution report (`dist/.build/bundle-metafile.json`); sizes.mjs includes it when the selected root provides one. Direct contains inline workspace CSS/markup and core runtime, **no WASM**; WASM is embedded in standalone index.html. The largest contribution is concatenated app/markers plus inline assets. Canonical study calculators are already shared with built-ins. Optional alerts/drawings/plugins expose synchronous APIs and immediate protection; this round does not force an async/lazy contract onto them just to move bytes between files. Generated markup indentation is stripped without removing significant inline text spacing. Added LOD/profiler code can outweigh that reduction; actual sizes below are authoritative, not a claimed net bundle shrink.

### rc.11 → rc.12 shipped bytes (measured with Node gzip level 9)

| Entry | Before raw / gzip | After raw / gzip |
|---|---:|---:|
| direct.mjs | 233,162 / 78,862 | 239,084 / 81,382 |
| lumen.mjs | 527 / 185 | 527 / 185 |
| lumen-element.mjs | 4,409 / 1,565 | 4,409 / 1,565 |
| sdk.mjs | 6,110 / 2,186 | 6,110 / 2,186 |
| index.html | 224,295 / 77,718 | 231,204 / 80,350 |
| index.html inline JS | 151,665 / 61,479 | 158,496 / 64,099 |
| WASM embedded in index.html | 3,772 / 1,948 | 3,772 / 1,948 |

These are byte counts, not runtime speed numbers. Generated inline JS/WASM are subsets of index.html, not additional downloads.


<!-- perf2-0.6.2-rc.11-unprofiled-start -->

### Measured 0.6.2-rc.11 (unprofiled)

Root: `Lumen-0.6.2-rc.11.bak-20261203-054452` · 2026-12-03T14:18:21.999Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 500 | 2.50 / 2.90 / 3.30 | 1.50 | 0.00 | 0.00 | 100 |
| 10000 | 2000 | 5000 / 500 | 2.50 / 3.00 / 3.20 | 1.60 | 0.00 | 0.00 | 100 |
| 10000 | 2000 | 10000 / 500 | 2.50 / 2.90 / 3.20 | 1.50 | 0.00 | 0.00 | 100 |
| 10000 | 10000 | 2000 / 500 | 12.60 / 14.90 / 18.40 | 10.00 | 0.00 | 0.10 | 500 |
| 10000 | 10000 | 5000 / 500 | 12.60 / 15.80 / 18.10 | 10.00 | 0.00 | 0.10 | 500 |
| 10000 | 10000 | 10000 / 500 | 12.60 / 15.30 / 17.90 | 10.00 | 0.00 | 0.00 | 500 |
| 50000 | 2000 | 2000 / 500 | 1.40 / 1.80 / 2.10 | 0.50 | 0.00 | 0.00 | 20 |
| 50000 | 2000 | 5000 / 500 | 1.40 / 1.90 / 2.70 | 0.50 | 0.00 | 0.00 | 20 |
| 50000 | 10000 | 2000 / 500 | 3.30 / 3.90 / 4.20 | 1.40 | 0.00 | 0.00 | 100 |
| 50000 | 10000 | 5000 / 500 | 3.20 / 4.20 / 4.80 | 1.50 | 0.00 | 0.00 | 100 |
| 100000 | 2000 | 2000 / 500 | 1.30 / 1.70 / 2.10 | 0.30 | 0.00 | 0.00 | 10 |
| 100000 | 2000 | 5000 / 500 | 1.30 / 1.70 / 1.90 | 0.30 | 0.00 | 0.00 | 10 |
| 100000 | 10000 | 2000 / 500 | 2.50 / 3.10 / 3.80 | 0.90 | 0.00 | 0.00 | 50 |
| 100000 | 10000 | 5000 / 500 | 2.60 / 3.30 / 3.90 | 0.80 | 0.00 | 0.00 | 50 |

<!-- perf2-0.6.2-rc.11-unprofiled-end -->


<!-- perf2-0.6.2-rc.12-unprofiled-start -->

### Measured 0.6.2-rc.12 (unprofiled)

Root: working checkout · 2026-12-03T14:18:55.794Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.00 / 3.80 / 5.60 | 1.10 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 3.50 / 4.90 / 7.20 | 1.20 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.70 / 5.50 / 9.60 | 0.00 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.20 / 5.30 / 7.80 | 1.60 | 0.40 | 0.20 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.10 / 8.00 / 14.00 | 2.70 | 0.60 | 0.30 | 76 |
| 10000 | 10000 | 10000 / 10000 | 3.70 / 9.20 / 18.30 | 0.00 | 0.70 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.30 / 4.90 | 0.80 | 0.40 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.00 / 4.90 / 6.50 | 0.90 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 3.60 / 4.50 / 6.40 | 1.10 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 4.40 / 5.10 / 8.00 | 1.20 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.50 / 3.10 / 4.90 | 0.70 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 2.90 / 4.30 / 6.30 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 3.50 / 4.10 / 6.00 | 1.00 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.00 / 4.80 / 8.00 | 1.00 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.12-unprofiled-end -->

## rc.13 size follow-up

`node tools/size-breakdown.mjs` writes `size-breakdown.json` using the production build's source maps and metafile. It assigns generated UTF-8 byte spans to source owners (including the five formerly concatenated scripts), separates inline CSS, HTML and SVG, and reports the standalone WASM/base64 subset and system-font status. Ownership between mappings is approximate; totals are exact generated bytes, not claims about independently removable bytes or per-module gzip. The first rc.12 attribution was retained as `size-breakdown-rc12.json` before changing the build.

- esbuild still minifies syntax, identifiers and whitespace. CSS deduplication drops only superseded declarations for the same selector in the same context, respecting importance and preserving uncertain/modern syntax fallbacks. Authored CSS, IDs, public tokens, themes and drawing colors are not renamed. The compiled shadow selector uses a short alias; the original `.lumen-workspace` class remains on the same root for existing consumers.
- The hidden indicator picker and wallet-flow settings share one `direct-optional-editors-*.mjs` lazy chunk. Editors receive the existing models/registry/formatters; state and public methods remain synchronous. Opening a menu loads/mounts it once, with a busy state and retry on load failure. Disposal during an import cannot mount into a destroyed chart. Models and persistence remain available before opening the editor.
- Drawing/position geometry, alerts/notifications/protection, wallet-flow calculations/rendering, plugins/datafeeds and the indicator engine remain in the synchronous core. Deferring them would change immediate public calls, first-frame protection or live-tick behavior. They were not converted to async APIs for a smaller entry number.
- Standalone `index.html` remains a single file with eager editor code and embedded WASM. It never fetches the sibling editor chunk. Runtime notices include the actual bundled d3-array/internmap attribution and full applicable license text. The complete `THIRD_PARTY_NOTICES.txt` stays unchanged in the package; unused build dependencies need not be repeated in every runtime artifact.
- `direct.dev.mjs` and `direct-dev-*.mjs` are a readable contributor build, also exposed as `lumen-ohlcv/direct/dev`. It is **not** included in production direct transfer totals.

When copying/serving direct builds, keep **all production `direct-*.mjs` siblings next to `direct.mjs`**. The example live server serves these static assets without changing gateway/API routes. Existing monolithic-copy deployments can continue using standalone `index.html`. Missing chunks produce a local retry state; they do not clear chart data or indicator settings.

`node tools/sizes.mjs` reports core entry, initial static-import graph, lazy-only graph and the complete reachable production graph. Each gzip value uses Node gzip level 9 **per file**, summed like separate HTTP responses; concatenating everything before gzip would understate transfer overhead. SDK/element/source imports, readable dev builds and inline WASM subsets are separately identified, not silently added or omitted from those direct totals. Stale/unreferenced production chunks are listed. Run `LUMEN_ROOT=<backup>` for a baseline without modifying that root.

### rc.13 measured byte table

Read-only Node size measurement of the rc.13 backup; gzip level 9 per response. The owner independently supplied the matching 79,337 B core baseline.

| Artifact | Raw bytes | gzip bytes |
|---|---:|---:|
| Core entry `direct.mjs` | 228,041 | 79,337 |
| Initial graph | 228,041 | 79,337 |
| Lazy editor chunks | 4,545 | 2,074 |
| Total production direct graph | 232,586 | 81,411 |
| Single-file `index.html` | 224,216 | 79,398 |

Implementation-side measurements are saved separately in `rc13-sizes.json`. Entry reduction does **not** establish total gzip reduction: a lazy chunk has its own compression dictionary and request overhead. Compare all four direct rows before making a size claim. The readable build and complete notice file also contribute to package/install size even though they are not fetched by a production direct chart.


<!-- perf2-0.6.2-rc.13-unprofiled-start -->

### Measured 0.6.2-rc.13 (unprofiled)

Root: working checkout · 2026-12-04T02:12:56.368Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.30 / 4.20 / 6.30 | 1.20 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.20 / 5.40 / 7.40 | 1.40 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.20 / 6.20 / 10.30 | 0.00 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.40 / 6.20 / 8.20 | 1.80 | 0.30 | 0.20 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.00 / 9.00 / 11.80 | 3.00 | 0.70 | 0.30 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.50 / 10.80 / 17.50 | 0.00 | 0.90 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.10 / 3.70 / 5.10 | 0.90 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.90 / 5.30 / 7.10 | 1.10 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.80 / 5.30 / 7.30 | 1.20 | 0.30 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.30 / 5.90 / 8.80 | 1.40 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.70 / 3.40 / 5.00 | 0.70 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.60 / 4.20 / 6.50 | 1.10 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.30 / 4.90 / 6.40 | 1.10 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.90 / 5.40 / 8.50 | 1.10 | 0.50 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.13-unprofiled-end -->

### rc.14 measured transfer sizes (implementation-side)

`e1-sizes.json` records gzip level 9, compressed separately per HTTP response. These are byte counts, not browser timing results.

| Scope | Raw bytes | gzip bytes |
|---|---:|---:|
| Core `direct.mjs` | 154,945 | 61,555 |
| First chart: core + eager assets/shared geometry | 223,650 | 77,674 |
| All reachable direct features, including lazy UI and agent API | 249,598 | 89,103 |
| Above + optional watchlist/launcher | 255,868 | 91,905 |
| Standalone single-file `index.html` | 231,603 | 82,107 |

Against the supplied rc.13 core baseline (79,337 gzip bytes), the entry is smaller; **the decimal 60,000-byte goal is not reached**. It is 60.11 KiB. The static HTML/CSS asset is required for first paint and is included in the first-chart row, not counted as deferred savings. Core still contains synchronous chart rendering, data validation, indicator computation, drawing/alert models and marker placement. Moving those behind promises would change existing synchronous API behavior. Wallet details, optional editors, download composition and the agent command/bridge implementations load on demand. Watchlist is an optional host UI, explicitly counted above. Total feature size has grown with this batch; splitting files does not establish a total reduction.

No new browser performance or visual measurements were collected in the sandbox. Run `node tools/agent-browser.mjs` and `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev-capture.mjs` externally for the dev7 interaction and visual evidence. Regenerate byte counts with `node tools/sizes.mjs`; keep all production `direct-*.mjs` siblings when serving/copying the entry.


<!-- perf2-0.6.2-rc.14-unprofiled-start -->

### Measured 0.6.2-rc.14 (unprofiled)

Root: working checkout · 2026-12-04T03:17:36.208Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.40 / 4.10 / 6.10 | 1.20 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.30 / 5.20 / 7.40 | 1.40 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.20 / 5.70 / 11.30 | 0.00 | 0.90 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.60 / 6.30 / 8.90 | 1.90 | 0.40 | 0.20 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.00 / 9.00 / 12.10 | 3.00 | 0.60 | 0.30 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.40 / 10.10 / 17.30 | 0.00 | 0.80 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.00 / 3.70 / 5.20 | 0.80 | 0.20 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.80 / 5.10 / 6.90 | 1.10 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.60 / 5.40 / 8.70 | 1.20 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.30 / 6.10 / 9.10 | 1.40 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.90 / 3.50 / 5.10 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 4.60 / 6.80 | 1.10 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.30 / 4.90 / 7.00 | 1.10 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.00 / 5.70 / 8.60 | 1.10 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.14-unprofiled-end -->


### rc.15 indicator expansion: measured bytes

Same Node gzip level 9 per response as rc.14; measurements are saved in `e2-sizes.json` and the read-only backup measurement in `e2-baseline-sizes.json`. No browser timing is inferred.

| Scope | rc.14 gzip B | rc.15 gzip B |
|---|---:|---:|
| Core entry | 61,555 | 60,324 |
| First-chart static graph | 77,674 | 77,892 |
| All lazy direct chunks | 11,429 | 18,247 |
| All reachable direct features | 89,103 | 96,139 |

The new 26-indicator definition/calculation chunk alone is **5,139 B gzip** (11,354 B raw). The deferred legacy study wrapper/calculators are 1,031 B gzip. Original ten synchronous calculations remain available; their shared math appears in the eager graph and is counted in first-chart bytes. The core regression assertion caps gzip at the measured rc.14 entry size. Entry reduction does not mean the entire first-chart payload shrank: the initial graph increased 218 B, and loading the expanded catalog adds its real transfer cost. All features grew with the new library. Standalone `index.html` stays single-file (247,542 raw / 88,145 gzip).

Open the picker or call `chart.indicators.add()` with an extended id to request the catalog; `await chart.indicators.ready()` observes queued validation/readiness. Saved extended instances also request it. No extra catalog request is made by a fresh direct chart without those selections. [Catalog and conventions](indicators.md). Backtesting and parameter optimization remain future gaps.


<!-- perf2-0.6.2-rc.15-unprofiled-start -->

### Measured 0.6.2-rc.15 (unprofiled)

Root: working checkout · 2026-12-04T04:25:55.216Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.60 / 4.20 / 5.70 | 1.20 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.10 / 5.20 / 7.70 | 1.40 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.00 / 5.60 / 10.60 | 0.00 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.20 / 6.10 / 8.50 | 1.80 | 0.40 | 0.20 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.00 / 8.40 / 12.60 | 3.00 | 0.70 | 0.30 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.40 / 10.30 / 17.20 | 0.00 | 0.90 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.10 / 3.60 / 5.20 | 0.90 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.80 / 5.10 / 7.20 | 1.10 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.80 / 5.40 / 7.40 | 1.30 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.50 / 6.10 / 8.60 | 1.50 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.90 / 3.50 / 5.50 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.60 / 4.50 / 6.80 | 1.10 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.50 / 5.10 / 6.70 | 1.10 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.90 / 5.50 / 8.20 | 1.10 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.15-unprofiled-end -->


### rc.15 UI fix-up: local byte measurements, browser rerun pending

These Node gzip level 9 counts are for the patched build; they are not new browser performance results. `rc15-fix-sizes.json` contains the complete graph.

| Scope | Patched raw B | Patched gzip B |
|---|---:|---:|
| Core entry | 152,075 | 60,115 |
| First-chart graph | 224,799 | 78,348 |
| Extended indicator chunk | 11,819 | 5,369 |
| All lazy direct chunks | 44,876 | 19,176 |
| Complete direct graph | 269,675 | 97,524 |

Core stays below the reviewed rc.15 **60,324 B** baseline, but the **60,000 B target remains unmet**. First-chart transfer grew by 456 B; shared LOD sampling is an eager sibling and is counted there. The thicker Supertrend step painter lives with the deferred definition, not as another copy in core. Modal CSS is in the optional editor chunk. Entry reduction must not be described as a complete-graph reduction. All source data, indicator mathematics and live transport/verification behavior remain unchanged. Run dev-capture/browser checks externally to validate the patched layout and rendering.


### rc.15 collected-pane regression follow-up

`g3-regression-sizes.json` records the follow-up build: core **152,048 raw / 60,115 gzip B**, first-chart graph **78,348 gzip B**, lazy chunks **19,176 gzip B**, complete direct graph **97,524 gzip B**. Core meets the stricter no-growth baseline of **60,115 B** exactly; the 60,000 B target is still unmet. Active indicator snapshots normalize once while preserving detached results, and an empty runtime-notice comment is omitted (actual third-party notices are retained). These byte counts are not browser speed measurements. The owner-reported performance tables above are preserved; this latest layout/scroll-assertion regression fix still needs the external browser rerun.


### rc.16 backtest / layout / Ichimoku: measured transfer bytes

Local Node gzip level 9 **per file/response**, measured after the rc.16 build; full inventories are in `rc16-sizes.json` and the read-only rc.15 baseline in `rc16-baseline-sizes.json`. No Chromium was launched and no new draw-time results are claimed.

| Scope | rc.16 raw B | rc.16 gzip B |
|---|---:|---:|
| Core entry | 141,857 | 56,388 |
| First chart (static graph) | 226,435 | 79,841 |
| Direct deferred chunks, including sweep Worker | 98,059 | 41,660 |
| Complete direct graph | 324,494 | 121,501 |
| Complete direct graph + optional layout/watchlist host UI | 339,180 | 127,828 |

Core rc.15 **60,115 → 56,388 B gzip**, below the rc.16 **60,615 B** limit. This is partly module sharing: first-chart transfer is **79,841 B** (rc.15 **78,348 B**), so a smaller entry does not mean a smaller first chart. Backtest engine/panel/markers, agent commands and extended calculations load on demand; the sweep Worker bundles its own registry/calculations and is counted as an additional response (**13,236 B gzip**). Optional `direct-layout.mjs` is **3,525 B gzip**, included in the host feature total rather than the direct-only total. The deferred backtest UI/engine entry is **8,580 B gzip**; shared dependencies are counted once in the graph.

Ship all generated production sibling modules beside `direct.mjs`, including `direct-backtest-worker.mjs` and `direct-layout.mjs` if those features are used. `index.html` remains single-file (**252,744 raw / 90,034 gzip B**); it does not expose the direct backtest/layout host API. Dev builds, SDK/element wrappers, example HTML/fixtures and documentation are not silently added to direct transfer totals.

Run `npm start`, then `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev9-capture.mjs` externally for the backtest, heatmap, grid synchronization, displaced cloud and mobile checks. Results/screenshots are not claimed until that browser run.


<!-- perf2-0.6.2-rc.16-unprofiled-start -->

### Measured 0.6.2-rc.16 (unprofiled)

Root: working checkout · 2026-12-04T05:32:10.902Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.20 / 3.90 / 5.80 | 1.10 | 0.20 | 0.10 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.00 / 5.20 / 8.00 | 1.30 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.00 / 5.40 / 10.50 | 0.00 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.00 / 5.90 / 10.50 | 1.70 | 0.40 | 0.20 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.90 / 8.60 / 15.30 | 2.90 | 0.60 | 0.30 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.20 / 10.00 / 22.20 | 0.00 | 0.80 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.00 / 3.70 / 5.40 | 0.80 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.60 / 5.30 / 7.00 | 1.00 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.50 / 5.20 / 8.50 | 1.20 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.10 / 5.80 / 9.00 | 1.40 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.40 / 5.00 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.60 / 5.00 / 6.80 | 1.10 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 5.00 / 6.30 | 1.10 | 0.30 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.90 / 5.60 / 8.40 | 1.10 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.16-unprofiled-end -->

### rc.16 range/cloud/heatmap follow-up

`rc16-followup-sizes.json` records the follow-up artifact, using the same per-response Node gzip level 9: core **56,415 B**, first chart **79,869 B**, deferred direct graph **42,704 B**, complete direct graph **122,573 B**. Core remains under **60,615 B**. Cloud painting remains with the deferred Ichimoku definitions; layout and heatmap UI remain lazy. These are local byte counts, not new browser speed results. `rc16-followup-verification.json` records unit/type checks; Chromium/dev9 screenshots must be rerun externally.

### rc.17 local polish: byte measurement

`rc17-sizes.json` records **56,611 B core gzip** (rc.16 follow-up 56,415; change +196 B), within the **56,715 B** cap. This is Node gzip level 9 per response, not a browser timing measurement. `rc17-verification.json` records unit/type/protected-file checks. Run dev10 externally; no screenshots/browser success are claimed by the implementation run.

### rc.18 optional effects: local bytes, browser/perf acceptance pending

Node gzip level 9 per response (`rc18-sizes.json`): core **57,298 B** (rc.17 56,611; +687 B), first-chart static graph **80,778 B**, direct deferred chunks **47,326 B**, complete direct graph **128,104 B**. The new deferred effects chunk alone is **4,164 B gzip / 9,453 B raw**. Core is below the **58,111 B** cap; loading effects after first paint still transfers its real additional bytes.

Pure/unit checks cover threshold sizing, easing, reduced motion, trail/halo geometry, price state, arrival/backfill/filter handling and no idle/wide-view effect RAF. Views >500 bars bypass decoration painting/scans and viewport transitions. **No Chromium/perf2 run was made here**: this does not prove the required approximately 10% tolerance against the owner's rc.16 draw median/p95 baseline (10k candles × 10k markers: 2k-visible 5.0/5.9 ms, 5k-visible 6.9/8.6 ms, 10k-visible 4.2/10.0 ms). Those are supplied historical numbers, not rc.18 measurements. Re-run perf2 externally and record the actual phases before making a no-regression claim. See [effects API, limits and capture command](effects.md).


<!-- perf2-0.6.2-rc.18-unprofiled-start -->

### Measured 0.6.2-rc.18 (unprofiled)

Root: `Lumen-0.6.2-rc.18.bak-20261203-222806` · 2026-12-11T05:59:29.298Z · Apple M4 Max · REVIEWER: fill power mode, thermal/background conditions

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.90 / 4.70 / 6.20 | 1.40 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.60 / 5.90 / 8.20 | 1.60 | 0.50 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.20 / 6.80 / 11.00 | 0.00 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.50 / 7.20 / 9.40 | 2.00 | 0.40 | 0.20 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.90 / 9.60 / 16.20 | 3.40 | 0.70 | 0.30 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.50 / 11.90 / 20.90 | 0.00 | 0.90 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.50 / 4.10 / 6.00 | 1.00 | 0.20 | 0.20 | 75 |
| 50000 | 2000 | 5000 / 5000 | 4.40 / 5.60 / 7.60 | 1.40 | 0.70 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 5.00 / 5.60 / 9.50 | 1.50 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 6.00 / 7.10 / 12.00 | 1.70 | 0.70 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 3.30 / 4.10 / 5.80 | 1.00 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 4.20 / 4.80 / 7.60 | 1.30 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 5.10 / 5.90 / 7.30 | 1.40 | 0.30 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.70 / 7.20 / 10.10 | 1.30 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.18-unprofiled-end -->


<!-- perf2-0.6.2-rc.17-unprofiled-start -->

### Measured 0.6.2-rc.17 (unprofiled)

Root: `Lumen-0.6.2-rc.17.bak-20261203-215353` · 2026-12-04T06:29:56.906Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.50 / 4.30 / 6.70 | 1.20 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.50 / 5.90 / 7.80 | 1.40 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.00 / 5.90 / 11.10 | 0.00 | 0.80 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.20 / 6.10 / 10.40 | 1.80 | 0.40 | 0.20 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.10 / 9.20 / 12.60 | 2.90 | 0.70 | 0.30 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.30 / 10.70 / 22.30 | 0.00 | 0.80 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.20 / 3.80 / 5.50 | 0.80 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 4.00 / 5.30 / 7.50 | 1.10 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.50 / 5.00 / 7.40 | 1.20 | 0.30 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.50 / 6.10 / 9.50 | 1.40 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 3.00 / 3.60 / 5.60 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.90 / 4.90 / 7.70 | 1.10 | 0.70 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.40 / 5.00 / 7.20 | 1.10 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.40 / 6.60 / 9.20 | 1.20 | 0.50 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.17-unprofiled-end -->

### rc.19 local build sizes

Measured with node:zlib gzip level 9; see `rc19-sizes.json`.

| Component | Gzip bytes |
|---|---:|
| Core entry (rc.18 → rc.19) | 57,298 → 55,371 |
| First-chart dependency graph | 82,176 |
| Lazy-only chunks | 49,687 |
| Complete direct graph | 131,863 |

Core is below the 58,798-byte cap. First-chart and total include shared assets; core size alone is not the full download. rc.19 browser performance has not been measured here. The owner's rc.18 comparison medians are 5.7/7.6/4.5 ms for 10k candles × 10k trades and 3.8/4.7/3.1 ms for 10k × 2k trades (2k/5k/10k visible). The ±10% target remains subject to an external `perf2.mjs` run; no speedup is claimed.


<!-- perf2-0.6.2-rc.19-unprofiled-start -->

### Measured 0.6.2-rc.19 (unprofiled)

Root: working checkout · 2026-12-04T07:29:45.518Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.70 / 4.50 / 6.40 | 1.30 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.70 / 6.10 / 8.40 | 1.60 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.30 / 6.70 / 11.50 | 0.00 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 6.00 / 6.70 / 11.30 | 2.10 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.90 / 9.90 / 13.40 | 3.30 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.60 / 11.80 / 23.00 | 0.00 | 0.80 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.50 / 4.20 / 6.10 | 1.00 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 4.40 / 5.70 / 7.80 | 1.30 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 5.10 / 5.90 / 7.40 | 1.50 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 6.10 / 7.20 / 10.60 | 1.70 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 3.50 / 4.20 / 5.90 | 1.00 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 4.60 / 5.50 / 7.80 | 1.40 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 5.10 / 5.80 / 7.40 | 1.40 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.90 / 7.00 / 9.50 | 1.40 | 0.70 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.19-unprofiled-end -->


<!-- perf2-0.6.2-rc.20-unprofiled-start -->

### Measured 0.6.2-rc.20 (unprofiled)

Root: working checkout · 2026-12-04T07:54:58.148Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.90 / 4.90 / 6.20 | 0.80 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.80 / 6.40 / 8.40 | 1.00 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.30 / 6.50 / 12.10 | 0.00 | 0.80 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.80 / 6.80 / 11.80 | 1.40 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 8.00 / 9.40 / 12.70 | 2.70 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.60 / 11.60 / 19.30 | 0.00 | 0.70 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.30 / 4.00 / 6.10 | 0.40 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 4.50 / 5.90 / 8.40 | 0.70 | 0.70 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.90 / 5.70 / 7.80 | 0.80 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 6.10 / 7.30 / 10.70 | 1.10 | 0.50 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 3.40 / 4.00 / 5.80 | 0.70 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 4.30 / 5.20 / 8.00 | 0.70 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.90 / 5.70 / 7.50 | 0.70 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.60 / 6.80 / 9.10 | 0.70 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.20-unprofiled-end -->

### rc.21 local sizes

Gzip level 9: core **57,900 B**, first-chart graph **85,270 B**, lazy-only **50,798 B**, total direct graph **136,068 B**. See `rc21-sizes.json`. The context menu is lazy; axis placement stays synchronous. No rc.21 browser performance run was made in the sandbox; no speed or visual superiority claim is made.


<!-- perf2-0.6.2-rc.21-unprofiled-start -->

### Measured 0.6.2-rc.21 (unprofiled)

Root: working checkout · 2026-12-04T08:47:51.217Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 4.40 / 5.30 / 7.00 | 1.30 | 0.20 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 5.30 / 7.00 / 9.20 | 1.40 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.50 / 7.10 / 12.40 | 0.00 | 0.80 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 6.50 / 7.90 / 12.70 | 2.00 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 8.40 / 10.20 / 14.30 | 3.10 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 4.90 / 12.50 / 24.90 | 0.00 | 0.70 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.70 / 4.40 / 6.40 | 0.50 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 4.80 / 6.20 / 8.20 | 1.10 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 5.60 / 6.10 / 10.20 | 1.30 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 6.50 / 7.30 / 13.10 | 1.40 | 0.70 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 3.60 / 4.20 / 6.10 | 0.70 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 4.90 / 6.20 / 8.50 | 1.20 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 5.30 / 6.30 / 8.00 | 1.10 | 0.30 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 6.00 / 7.30 / 10.00 | 1.00 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.21-unprofiled-end -->

### rc.22 regression investigation (external result pending)

The owner measured these rc.21 regressions in the same session as rc.18:

| Case | rc.18 median ms | rc.21 median ms | rc.22 median ms |
|---|---:|---:|---|
| 10k candles × 2k trades, 2k visible | 3.7 | 4.4 | External rerun required |
| 10k × 10k, 2k visible | 5.7 | 6.5 | External rerun required |
| 10k × 2k, 5k visible | 4.8 | 5.3 | External rerun required |

The acceptance budget is ≤10% above the rc.18 median. No Chromium was run for rc.22 here, so the budget is **not yet verified**. No after numbers or speedup are inferred from unit tests.

The code changes target repeated DOM style/hidden writes followed by forced UI rectangle reads: same legend presentations return early, unchanged numeric-width readouts reuse protected UI geometry, actual shape/size/menu changes invalidate it, and reads run before ordinary frame writes. Price/OHLC flashes are disabled while browsing historical ranges. Axis layout and font/alignment/text measurements are bounded caches. Optional drawing tools load on use. `uiRects` is a new inclusive perf phase for actual geometry reads; the existing draw/candle/marker phases and case distribution are unchanged.

Unit instrumentation confirms 100 unchanged cached UI reads perform only the initial canvas/element measurements, and repeated text/axis keys do not recompute. This is a call-count regression check, **not a rendering benchmark**.

```sh
LUMEN_ROOT="$PWD" node tools/perf2.mjs
# Optional CPU profile/trace summary
LUMEN_ROOT="$PWD" LUMEN_PERF_PROFILE=1 node tools/perf2.mjs
node tools/sizes.mjs
```

rc.22 local gzip level-9 sizes: core **58,495 B**, first chart **89,009 B**, lazy-only **54,273 B**, full direct graph **143,282 B**. Core remains below 59,000 B; these sizes are measured, browser draw costs are not.


<!-- perf2-0.6.2-rc.22-unprofiled-start -->

### Measured 0.6.2-rc.22 (unprofiled)

Root: working checkout · 2026-12-04T09:19:45.473Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 4.10 / 5.40 / 7.40 | 1.30 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 5.40 / 7.20 / 9.30 | 1.50 | 0.70 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.90 / 6.90 / 12.30 | 0.00 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 6.10 / 7.60 / 12.70 | 2.00 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 8.00 / 9.60 / 17.20 | 2.90 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.80 / 11.90 / 19.80 | 0.00 | 0.90 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.40 / 4.20 / 6.50 | 0.60 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 4.80 / 6.40 / 8.00 | 1.10 | 0.70 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 5.50 / 6.10 / 8.30 | 1.30 | 0.30 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 6.60 / 7.30 / 13.00 | 1.50 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 3.40 / 4.10 / 6.20 | 0.80 | 0.30 | 0.20 | 40 |
| 100000 | 2000 | 5000 / 5000 | 4.90 / 6.00 / 8.40 | 1.20 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 5.30 / 6.10 / 8.50 | 1.20 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 6.10 / 6.70 / 10.60 | 1.00 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.22-unprofiled-end -->

### rc.23 regression follow-up (external benchmark pending)

The owner's same-session rc.22/rc.18 results remain the baseline; none of these rc.23 after timings has been measured in this sandbox:

| Case | rc.18 median ms | rc.22 median ms | rc.23 median ms |
|---|---:|---:|---|
| 10k candles × 2k trades, 5k visible | 4.6 | 5.4 | External rerun required |
| 100k × 2k, 5k visible | 4.1 | 4.9 | External rerun required |
| 100k × 10k, 2k visible | 4.6 | 5.3 | External rerun required |
| 10k × 10k, 2k visible | 5.3 | 6.1 | External rerun required |
| 10k × 2k, 2k visible | 3.7 | 4.1 | External rerun required |

Source-path investigation found repeated `indicatorCollection.list()` calls in registered-series lookup. That method clones instances and revalidates every parameter. rc.23 caches its immutable internal snapshot/index until a collection/registry change (public list semantics remain unchanged). Empty drawing frames no longer create a time-coordinate map, drawing/selection view, cloned drawing list, plugin view or renderer result. Mapping is prepared lazily for actual drawing/plugin/context interactions. Axis cache comparison avoids JSON serialization, and numeric labels use a bounded precision-invalidated cache.

Counter tests exercise the actual app/cache helpers: 120 unchanged axis frames call layout once, 120 indicator lookups list/validate once per revision, and an empty drawing frame never calls map/renderer/selection work. The first subsequent interaction creates one map. This establishes skipped work, not an ms speedup. There is no saved `perf2-profile.json` in the supplied package; use the existing external `LUMEN_PERF_PROFILE=1` mode for CPU self-time evidence.

The ≤10% budget is **still pending external measurement**. Run against the rc.22 backup and this tree with the same machine/session:

```sh
LUMEN_ROOT="../Lumen-0.6.2-rc.22.bak-20261204-012541" node tools/perf2.mjs
LUMEN_ROOT="$PWD" LUMEN_PERF_PROFILE=1 node tools/perf2.mjs
```

rc.23 local gzip level-9 sizes: core **58,991 B**, first chart **89,775 B**, lazy-only **56,644 B**, total direct graph **146,419 B**. Core is below 59,000 B. Sizes are measured locally; the draw-time acceptance budget awaits external Chromium.


<!-- perf2-0.6.2-rc.23-unprofiled-start -->

### Measured 0.6.2-rc.23 (unprofiled)

Root: working checkout · 2026-12-04T10:04:04.612Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 4.50 / 5.50 / 7.80 | 1.50 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 5.50 / 7.40 / 9.70 | 1.50 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 3.00 / 7.30 / 12.70 | 0.00 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 6.20 / 7.50 / 10.60 | 2.00 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 8.50 / 11.10 / 19.00 | 3.20 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 3.10 / 13.10 / 26.00 | 0.00 | 0.80 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.50 / 4.20 / 6.60 | 0.60 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 5.10 / 6.50 / 8.60 | 1.20 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 5.70 / 6.60 / 8.70 | 1.50 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 7.00 / 7.80 / 13.50 | 1.60 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 3.50 / 4.40 / 6.30 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 5.10 / 6.30 / 8.80 | 1.30 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 5.60 / 6.50 / 8.40 | 1.30 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 6.30 / 7.50 / 9.90 | 1.10 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.23-unprofiled-end -->


<!-- perf2-0.6.2-rc.24-unprofiled-start -->

### Measured 0.6.2-rc.24 (unprofiled)

Root: working checkout · 2026-12-04T10:45:59.942Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 4.00 / 5.30 / 7.40 | 1.40 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 5.20 / 7.10 / 9.10 | 1.50 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.70 / 7.00 / 12.50 | 0.00 | 0.80 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 6.00 / 7.50 / 12.40 | 2.00 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.90 / 9.60 / 17.50 | 3.00 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.60 / 11.90 / 19.90 | 0.00 | 0.70 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 3.40 / 4.10 / 6.40 | 0.60 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 4.80 / 6.30 / 9.00 | 1.20 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 5.40 / 6.00 / 8.80 | 1.40 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 6.70 / 7.60 / 10.60 | 1.50 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 3.20 / 3.90 / 6.20 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 4.80 / 5.70 / 8.50 | 1.30 | 0.70 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 5.30 / 6.10 / 10.00 | 1.20 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.90 / 6.70 / 10.10 | 1.10 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.24-unprofiled-end -->


<!-- perf2-0.6.2-rc.25-unprofiled-start -->

### Measured 0.6.2-rc.25 (unprofiled)

Root: working checkout · 2026-12-04T12:18:26.994Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.10 / 4.00 / 5.70 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.00 / 5.70 / 8.20 | 1.00 | 0.50 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.50 / 5.50 / 10.50 | 0.00 | 0.80 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.80 / 5.70 / 8.10 | 1.40 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.80 / 8.10 / 14.40 | 2.50 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.50 / 10.00 / 18.10 | 0.00 | 0.80 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.50 / 3.20 / 5.20 | 0.50 | 0.40 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 4.80 / 7.70 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.30 / 4.80 / 7.10 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.20 / 5.80 / 9.30 | 1.00 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.30 / 5.50 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.60 / 4.30 / 7.00 | 0.80 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 4.80 / 6.50 | 0.80 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.90 / 5.40 / 9.00 | 0.80 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.25-unprofiled-end -->


<!-- perf2-0.6.2-rc.26-unprofiled-start -->

### Measured 0.6.2-rc.26 (unprofiled)

Root: working checkout · 2026-12-05T02:58:09.821Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.00 / 3.90 / 6.00 | 0.90 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.00 / 5.90 / 7.70 | 1.00 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.50 / 5.90 / 10.50 | 0.00 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.90 / 5.80 / 11.00 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.70 / 8.10 / 14.10 | 2.40 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.50 / 10.20 / 22.40 | 0.00 | 0.80 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.70 / 3.20 / 5.00 | 0.50 | 0.40 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 5.30 / 7.10 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.20 / 4.80 / 7.10 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.20 / 5.90 / 9.60 | 1.00 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.70 / 3.40 / 5.50 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.60 / 4.50 / 7.40 | 0.80 | 0.70 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 4.80 / 6.60 | 0.80 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.90 / 5.50 / 8.90 | 0.70 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.26-unprofiled-end -->

### rc.27 long-tail tools (local checks; browser timing pending)

The 19 new definitions and drawing/editor modules load from lazy siblings; the default renderer does not compute profiles, regression, paths, object trees or measurement UI. The Node draw-count comparison against rc.26 covers the same 14 wide-view candle/trade/range combinations: **zero extra Canvas submissions and zero extra attempted DOM writes**. This is a submission-count invariant, not a browser CPU/GPU benchmark; the owner's rc.26 timings remain the latest measured browser evidence. Run perf2 externally to verify the requested timing budget.

Local gzip level 9: core **59,166 B** (rc.26: 58,851 B; +315 B), first-chart graph **92,270 B**, lazy-only siblings **78,953 B**, complete direct graph **171,223 B**. See `size-results.json` and `rc27-counter-results.json`; sizes count each response once. No Chromium was started here.


<!-- perf2-0.6.2-rc.27-unprofiled-start -->

### Measured 0.6.2-rc.27 (unprofiled)

Root: working checkout · 2026-12-05T03:21:21.903Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 2.70 / 3.60 / 5.80 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 3.60 / 5.30 / 7.40 | 0.90 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.30 / 5.30 / 10.40 | 0.00 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.00 / 5.20 / 10.00 | 1.30 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 5.90 / 7.50 / 13.50 | 2.20 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.30 / 9.30 / 17.20 | 0.00 | 0.80 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.30 / 3.10 / 5.20 | 0.40 | 0.20 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.20 / 4.90 / 6.60 | 0.70 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 3.50 / 4.50 / 8.30 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 4.40 / 5.30 / 8.80 | 0.90 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.50 / 3.00 / 5.10 | 0.70 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.20 / 3.90 / 6.90 | 0.70 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 3.30 / 4.10 / 6.70 | 0.70 | 0.30 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.10 / 4.90 / 8.50 | 0.70 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.27-unprofiled-end -->

### rc.28 sessions and optional paint layers

Local gzip (level 9): core **55,649 B**, first-chart graph **94,059 B**, lazy-only **87,013 B**, full direct graph **181,072 B**. rc.27 core was 59,166 B / first-chart 92,270 B / full direct graph 171,223 B. The smaller entry comes from existing shared helpers being extracted into sibling chunks; this is **not a reduction of the whole library**. Replay/search UI and models are deferred; no replay timers/history copies are created before invocation.

`rc28-counter-results.json` compares the same 14 default wide-view cases with rc.27: zero added Canvas submissions and zero added attempted DOM writes. The isolated tests additionally cover frozen prefix-vs-buffer separation, buffer restoration, UI adapters, search cancellation and current-symbol selection preserving wallets. These are Node/component checks, not CPU/GPU timings. Browser regression, dev16 screenshots and perf2 timings remain for the external runner; no new comparative speed claim is made.


<!-- perf2-0.6.2-rc.28-unprofiled-start -->

### Measured 0.6.2-rc.28 (unprofiled)

Root: working checkout · 2026-12-05T03:53:40.385Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 2.80 / 3.50 / 5.60 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 3.60 / 5.60 / 7.50 | 0.90 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.30 / 5.40 / 10.20 | 0.00 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 3.90 / 5.10 / 9.70 | 1.30 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 5.90 / 7.50 / 13.60 | 2.20 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.30 / 9.60 / 22.20 | 0.00 | 0.80 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.30 / 3.00 / 5.00 | 0.40 | 0.40 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.20 / 4.90 / 7.00 | 0.70 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 3.50 / 4.40 / 8.90 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 4.40 / 5.70 / 11.00 | 1.00 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.40 / 2.90 / 5.00 | 0.70 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.20 / 4.50 / 6.90 | 0.70 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 3.50 / 4.20 / 6.30 | 0.70 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.10 / 5.00 / 8.70 | 0.60 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.28-unprofiled-end -->

## rc.29 indicator catalog expansion

Local Node evidence (not browser timings): 100 distinct definitions; new category math remains outside the eager graph. Gzip level 9 per emitted response, measured by `tools/sizes.mjs`:

| Graph | rc.28 bytes | rc.29 bytes |
| --- | ---: | ---: |
| Core direct entry | 55,649 | 55,643 |
| Default first chart | 94,059 | 93,948 |
| Lazy-only graph | 87,013 | 112,795 |
| Complete direct graph | 181,072 | 206,743 |

The expanded optional library increases total download when loaded; core and default first-chart downloads do not grow. All seven new math categories are emitted as lazy chunks. The catalog initially mounts at most 24 cards and progressively appends more, with a cached search index, favorites and recent selections. Warm modal <50ms is an external browser acceptance target, not a timing result from Node.

`tools/rc29-count.mjs` compares the actual draw path against the untouched rc.28 backup over 14 cases: 10k/50k/100k candles × 2k/10k trades × 2k/5k visible bars, plus all 10k. Actual visible counts match; every case has **0 extra Canvas calls and 0 extra DOM writes**. These deterministic mock-context counts show no unused-indicator draw work; they do not measure browser CPU/GPU frame time or prove the modal timing target. Results: `rc29-counter-results.json`, `rc29-sizes.json`, `rc29-verification.json`. No Chromium was launched. Unit tests: 593/593; external browser/capture/perf2 reruns remain required.


<!-- perf2-0.6.2-rc.29-unprofiled-start -->

### Measured 0.6.2-rc.29 (unprofiled)

Root: working checkout · 2026-12-07T02:37:27.269Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.10 / 4.00 / 5.80 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.10 / 5.50 / 7.90 | 1.10 | 0.40 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.50 / 5.80 / 10.90 | 0.00 | 0.80 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.90 / 6.00 / 10.10 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.80 / 8.40 / 14.60 | 2.50 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.60 / 10.50 / 22.80 | 0.00 | 0.90 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.40 / 5.20 | 0.50 | 0.40 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.80 / 5.00 / 7.70 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.40 / 5.30 / 7.20 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.40 / 6.40 / 11.50 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.70 / 3.50 / 5.80 | 0.80 | 0.40 | 0.20 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.80 / 4.80 / 7.30 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.30 / 5.00 / 6.90 | 0.90 | 0.30 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.10 / 6.40 / 8.80 | 0.80 | 0.70 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.29-unprofiled-end -->


## rc.30 drawing expansion (local evidence)

53 tools (25 new); category geometry/input/editor code remains lazy. Only catalog validation and shared selection integration join the eager graph. Gzip level9 per response: core **55,891 B** (rc.29 55,643; +248 B, under the +1,000 B budget), default first-chart **94,577 B**, lazy-only **115,724 B**, complete direct graph **210,301 B**. The optional total grows; core-only bytes must not be mistaken for the complete feature download.

14 wide-range Node draw-counter cases against rc.29: no additional Canvas calls or DOM writes; actual requested visible counts match. New geometry does no work when unused. Drawing rendering sets one numeric font for the full layer, and batches each shape's segments. `tests/drawing30.test.mjs` covers every addition's geometry/hit/anchor-edit/JSON/undo/restore, plus degeneracies and unused-font bounds. Results: `rc30-counter-results.json`, `rc30-sizes.json`, `rc30-verification.json`; unit **651/651**. Browser timing relative to rc.18 is **not measured in this sandbox**: run perf2 externally to verify the timing budget, and dev18-capture for visual/interaction evidence.


<!-- perf2-0.6.2-rc.30-unprofiled-start -->

### Measured 0.6.2-rc.30 (unprofiled)

Root: working checkout · 2026-12-07T03:30:28.695Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.10 / 4.00 / 5.80 | 0.90 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.10 / 5.80 / 8.10 | 1.00 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 5.80 / 11.20 | 0.00 | 0.80 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.00 / 6.00 / 10.60 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.00 / 8.30 / 15.00 | 2.50 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.60 / 10.10 / 18.90 | 0.00 | 0.90 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.30 / 5.20 | 0.50 | 0.20 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.80 / 5.20 / 7.70 | 0.80 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.40 / 5.20 / 9.60 | 1.00 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.40 / 6.40 / 12.30 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.40 / 5.70 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 4.70 / 7.70 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.30 / 4.90 / 7.40 | 0.80 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.00 / 5.60 / 8.90 | 0.80 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.30-unprofiled-end -->

### rc.30 ChartSchool / curve / interaction test follow-up

The y10b fix-up changes fixtures, tests, documentation and external capture scripts only. Product source and built entries are byte-identical to `Lumen-0.6.2-rc.30.bak-20261206-190209`: core55,891 B gzip, first chart94,577 B, lazy115,724 B, total210,301 B. No rebuild or performance claim is needed for unchanged product code. Unit tests now **679/679**. External indicator audit:9 external-pass,1 unit-difference documented,90 internal-only. See `y10b-verification.json` and `y10b-chartschool-results.json` in the historical run archive.

`interact.mjs` now distinguishes an actual one-bar source-tail rollover from an unexplained timestamp error (no blanket60,000ms tolerance). Mobile portrait testing expands to all real collected wallets if necessary and centers an actual loaded candle containing a real swap; it does not inject a fake wallet, trade or receipt. It still fails if no rendered portrait can be found and retains size/opacity/protection checks. `dev18-capture.mjs` checks original click/handle mapping and analytic Bézier extrema for both curve types; the separate V polyline is not treated as a curve. Browser execution remains external.


## rc.31 Lumen Script

Measured gzip level9 per response: core **56,408 B** (rc.30 55,891; +517 B, below +1,000 B), first-chart graph **95,164 B**, lazy-only **165,846 B**, complete direct graph **261,010 B**. The script Worker is **32,800 B gzip**, included in lazy/total, not an extra sum. Worker-realm registry/math and the new optional language increase the complete feature download; core-only bytes are not the full SDK size. `sizes.mjs` traces both fixed Worker URL entries.

No saved/active script: no interpreter/editor/Worker modules in the eager graph, no Worker/computation/script rAF. The small launcher probes storage on mount/scope change. The 14 wide-range Node draw-counter cases versus rc.30 have **0 extra Canvas calls and0 extra DOM writes**. These counters are not browser CPU/GPU timings or proof of the rc.18 timing budget. External perf2 remains required.

Local checks: **759/759** tests (80 additions), including the shipped Worker in Node worker_threads, parser/runtime/escape/quota/history/TA/persistence/agent/editor tests. Type and syntax checks pass. No Chromium launched. Artifacts: tools/rc31-verification.json, rc31-sizes.json, rc31-counter-results.json. External dev19 command is in [scripting.md](scripting.md).


<!-- perf2-0.6.2-rc.31-unprofiled-start -->

### Measured 0.6.2-rc.31 (unprofiled)

Root: working checkout · 2026-12-07T04:22:13.354Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 2.90 / 3.70 / 5.90 | 0.90 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 3.80 / 5.50 / 7.60 | 1.00 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.40 / 5.80 / 10.30 | 0.00 | 0.80 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.40 / 5.30 / 10.30 | 1.40 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.40 / 7.90 / 14.70 | 2.40 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.50 / 10.00 / 22.30 | 0.00 | 0.90 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.40 / 3.00 / 5.10 | 0.50 | 0.30 | 0.20 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.40 / 4.60 / 7.10 | 0.70 | 0.70 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 3.70 / 4.70 / 6.80 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 4.90 / 5.80 / 9.70 | 1.00 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.60 / 3.20 / 5.30 | 0.70 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.40 / 4.20 / 7.30 | 0.80 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 3.70 / 4.50 / 6.50 | 0.80 | 0.30 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.60 / 5.40 / 8.50 | 0.70 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.31-unprofiled-end -->


<!-- perf2-0.6.2-rc.32-unprofiled-start -->

### Measured 0.6.2-rc.32 (unprofiled)

Root: working checkout · 2026-12-07T06:42:12.728Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.10 / 4.00 / 6.30 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.20 / 6.10 / 8.40 | 1.10 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 6.00 / 10.60 | 0.00 | 0.80 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.20 / 5.90 / 10.20 | 1.60 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.10 / 8.40 / 14.80 | 2.60 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.60 / 10.40 / 18.50 | 0.00 | 0.80 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.30 / 5.20 | 0.50 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.60 / 5.00 / 7.60 | 0.80 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.70 / 5.10 / 7.10 | 1.00 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.70 / 6.50 / 10.20 | 1.20 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.90 / 3.60 / 5.50 | 0.80 | 0.20 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 5.20 / 7.60 | 0.90 | 0.70 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.30 / 4.90 / 7.10 | 0.80 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.20 / 6.50 / 9.20 | 0.90 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.32-unprofiled-end -->


<!-- perf2-0.6.2-rc.33-unprofiled-start -->

### Measured 0.6.2-rc.33 (unprofiled)

Root: working checkout · 2026-12-07T08:12:21.261Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.10 / 3.90 / 5.90 | 1.00 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.20 / 5.80 / 7.90 | 1.10 | 0.70 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 6.00 / 11.00 | 0.00 | 0.70 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.70 / 5.80 / 11.10 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.70 / 7.90 / 15.30 | 2.50 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 10.60 / 21.60 | 0.00 | 0.80 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.70 / 3.30 / 5.30 | 0.50 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 5.10 / 7.50 | 0.80 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.20 / 4.70 / 7.30 | 0.90 | 0.30 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.30 / 6.40 / 11.40 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.70 / 3.20 / 5.70 | 0.80 | 0.30 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.60 / 4.30 / 7.20 | 0.80 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.30 / 4.90 / 8.30 | 0.80 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.00 / 5.70 / 9.40 | 0.80 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.33-unprofiled-end -->

### rc.34 additive script/geometry round

Locally measured gzip level9 per file: core56,606B (rc.33 baseline56,534, +72B); first-chart graph95,786B; optional/lazy graph193,911B; reachable production total289,697B. Lazy totals include the independently shipped Worker responses and all optional features, not just this round. Reproduce with `node tools/sizes.mjs`.

Node call-count comparison against the rc.33 backup (`rc34-counter-results.json`):2,000/5,000/10,000 visible bars produce identical canvas calls and DOM mutations with no script/drawing loaded. This is an operation-count check, not a browser/GPU timing measurement. No Chromium was launched; the prior faster-than-rc.18 timing remains an external regression acceptance check. `tools/dev22-capture.mjs` uses only local synthetic data; the owner runs screenshots outside the sandbox.


<!-- perf2-0.6.2-rc.34-unprofiled-start -->

### Measured 0.6.2-rc.34 (unprofiled)

Root: working checkout · 2026-12-07T09:12:13.814Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.20 / 4.10 / 6.10 | 1.00 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.20 / 5.80 / 8.20 | 1.10 | 0.70 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 5.90 / 11.00 | 0.00 | 0.80 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.90 / 6.00 / 11.20 | 1.60 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.80 / 7.80 / 12.70 | 2.40 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 10.50 / 22.00 | 0.00 | 0.90 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.30 / 5.40 | 0.50 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 5.10 / 7.20 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.40 / 5.10 / 9.40 | 1.00 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.40 / 6.30 / 12.00 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.40 / 5.50 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.80 / 4.50 / 7.30 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 4.80 / 6.50 | 0.80 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.00 / 5.70 / 9.10 | 0.80 | 0.50 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.34-unprofiled-end -->


<!-- perf2-0.6.2-rc.35-unprofiled-start -->

### Measured 0.6.2-rc.35 (unprofiled)

Root: working checkout · 2026-12-08T02:05:25.169Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 2.90 / 3.70 / 6.00 | 0.90 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 3.80 / 5.50 / 7.50 | 1.00 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.50 / 5.80 / 10.40 | 0.00 | 0.80 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.40 / 5.60 / 8.30 | 1.30 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.40 / 7.30 / 11.50 | 2.20 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.50 / 10.10 / 19.00 | 0.00 | 0.80 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.50 / 3.10 / 5.00 | 0.50 | 0.40 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.60 / 4.90 / 7.60 | 0.80 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.60 / 5.10 / 6.90 | 1.00 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.40 / 6.30 / 11.90 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.70 / 3.50 / 5.40 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.50 / 5.30 / 6.90 | 0.80 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 4.80 / 7.50 | 0.80 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.80 / 6.10 / 9.90 | 0.70 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.35-unprofiled-end -->


<!-- perf2-0.6.2-rc.36-unprofiled-start -->

### Measured 0.6.2-rc.36 (unprofiled)

Root: working checkout · 2026-12-08T02:53:12.231Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 2.80 / 3.90 / 5.90 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.10 / 5.50 / 7.90 | 1.10 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 6.00 / 11.10 | 0.00 | 0.70 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.70 / 5.50 / 10.70 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.90 / 8.10 / 14.70 | 2.50 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 10.70 / 23.20 | 0.00 | 0.90 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.70 / 3.30 / 5.70 | 0.50 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.80 / 5.20 / 7.50 | 0.80 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.00 / 5.00 / 6.90 | 0.90 | 0.30 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.30 / 5.90 / 9.80 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.60 / 3.20 / 5.50 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 4.40 / 7.30 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.50 / 5.20 / 8.40 | 0.90 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.00 / 5.60 / 9.50 | 0.80 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.36-unprofiled-end -->


<!-- perf2-0.6.2-rc.37-unprofiled-start -->

### Measured 0.6.2-rc.37 (unprofiled)

Root: working checkout · 2026-12-08T03:49:32.525Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.00 / 3.90 / 6.20 | 0.90 | 0.30 | 0.10 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.00 / 5.90 / 7.80 | 1.00 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.50 / 5.90 / 10.70 | 0.00 | 0.70 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.70 / 5.60 / 10.80 | 1.40 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.10 / 8.10 / 15.60 | 2.60 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 10.90 / 23.30 | 0.00 | 0.90 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.80 / 3.30 / 5.50 | 0.50 | 0.30 | 0.20 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 5.00 / 8.00 | 0.80 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.50 / 5.20 / 7.10 | 1.00 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.30 / 5.90 / 9.50 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.40 / 5.60 | 0.80 | 0.30 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 4.40 / 7.50 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 4.80 / 7.00 | 0.80 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.20 / 5.80 / 9.50 | 0.80 | 0.60 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.37-unprofiled-end -->


<!-- perf2-0.6.2-rc.38-unprofiled-start -->

### Measured 0.6.2-rc.38 (unprofiled)

Root: working checkout · 2026-12-08T04:28:04.823Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.00 / 4.10 / 6.20 | 0.90 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.20 / 6.00 / 8.00 | 1.10 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.70 / 6.40 / 11.40 | 0.00 | 0.80 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.00 / 6.30 / 11.60 | 1.60 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.80 / 8.20 / 14.80 | 2.50 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 10.70 / 22.70 | 0.00 | 0.90 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.20 / 5.40 | 0.50 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 5.20 / 7.80 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.30 / 4.90 / 7.00 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.30 / 6.00 / 9.80 | 1.10 | 0.70 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.30 / 5.30 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.60 / 4.50 / 7.30 | 0.80 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.00 / 4.70 / 6.70 | 0.80 | 0.30 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.00 / 5.60 / 8.90 | 0.80 | 0.50 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.38-unprofiled-end -->


<!-- perf2-0.6.2-rc.39-unprofiled-start -->

### Measured 0.6.2-rc.39 (unprofiled)

Root: working checkout · 2026-12-08T04:53:24.185Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 2.80 / 4.10 / 6.00 | 0.90 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.00 / 5.80 / 7.60 | 1.10 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.50 / 6.10 / 10.90 | 0.00 | 0.80 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.00 / 6.00 / 11.10 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.80 / 8.30 / 14.60 | 2.50 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.60 / 10.40 / 22.20 | 0.00 | 0.90 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.30 / 5.50 | 0.50 | 0.40 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.90 / 5.10 / 7.20 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.30 / 4.80 / 7.20 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.40 / 6.00 / 9.60 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.90 / 3.80 / 5.90 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.80 / 4.80 / 7.70 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 4.90 / 8.40 | 0.80 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.90 / 5.60 / 9.20 | 0.80 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.39-unprofiled-end -->


<!-- perf2-0.6.2-rc.40-unprofiled-start -->

### Measured 0.6.2-rc.40 (unprofiled)

Root: working checkout · 2026-12-08T05:59:41.672Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.10 / 4.00 / 5.80 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.10 / 5.90 / 7.60 | 1.10 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.50 / 5.90 / 10.30 | 0.00 | 0.80 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.20 / 6.10 / 8.70 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.30 / 8.50 / 16.10 | 2.70 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 10.70 / 21.60 | 0.00 | 0.90 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.70 / 3.40 / 5.30 | 0.50 | 0.30 | 0.20 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.80 / 5.00 / 7.30 | 0.80 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.50 / 5.00 / 7.80 | 1.00 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.40 / 6.00 / 9.90 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.90 / 3.40 / 5.40 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 4.40 / 7.30 | 0.80 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.30 / 5.10 / 7.20 | 0.90 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.10 / 6.20 / 10.60 | 0.80 | 0.70 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.40-unprofiled-end -->


<!-- perf2-0.6.2-rc.41-unprofiled-start -->

### Measured 0.6.2-rc.41 (unprofiled)

Root: working checkout · 2026-12-08T07:06:19.217Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.20 / 4.30 / 6.20 | 1.00 | 0.20 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.20 / 5.50 / 8.50 | 1.10 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.70 / 6.20 / 11.00 | 0.00 | 0.80 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.00 / 5.90 / 10.50 | 1.60 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.00 / 8.60 / 15.00 | 2.60 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 10.90 / 22.60 | 0.00 | 0.80 | 0.40 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.80 / 3.40 / 5.50 | 0.60 | 0.40 | 0.20 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.80 / 5.30 / 7.70 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.30 / 5.00 / 6.90 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.50 / 6.50 / 12.40 | 1.10 | 0.70 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.90 / 3.50 / 5.50 | 0.80 | 0.30 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 4.70 / 7.40 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 4.90 / 7.20 | 0.80 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.90 / 5.70 / 9.10 | 0.80 | 0.70 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.41-unprofiled-end -->


<!-- perf2-0.6.2-rc.42-unprofiled-start -->

### Measured 0.6.2-rc.42 (unprofiled)

Root: working checkout · 2026-12-08T07:55:42.159Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 2.90 / 4.00 / 5.90 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.00 / 5.80 / 8.20 | 1.10 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 6.10 / 10.50 | 0.00 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.70 / 5.70 / 10.00 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.80 / 8.10 / 14.60 | 2.50 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.60 / 10.70 / 22.80 | 0.00 | 0.90 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.70 / 3.30 / 5.40 | 0.50 | 0.40 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 4.80 / 7.40 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.20 / 4.80 / 6.90 | 1.00 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.30 / 6.40 / 11.80 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.30 / 5.80 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.80 / 4.80 / 7.60 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.30 / 5.00 / 7.30 | 0.90 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.00 / 5.60 / 9.20 | 0.80 | 0.70 | 0.30 | 76 |

<!-- perf2-0.6.2-rc.42-unprofiled-end -->


## rc.43 · many-object redraw / local libraries

Same500 labels +500 lines +500 boxes as `dev29-perf.mjs`. Owner-measured
rc.42 browser baseline: median1.9ms / p952.4ms (rc.41 median0.5ms). No rc.43
browser measurement was run in the sandbox; the≤2ms median target is **pending
external validation**, not a claimed result. Run the same `node tools/dev29-perf.mjs`
after `npm start`; it writes `dev29-perf-results.json`.

Changes: per-frame spatial text collision lookup, conservative offscreen culling,
and reuse of an immutable interpreter snapshot's layout only when range, scale,
size, docking/phase and every current protected rectangle remain unchanged.
Changed geometry or a new snapshot invalidates the plan. Canvas strokes/fills/text
are still painted each frame; there is no idle rAF and no added work without scripts.
Dependency-user graphs are also cached by source/version, avoiding repeated scans
for each library row.

The following **Node mock-canvas CPU proxy** excludes real Canvas text/raster work,
GPU/compositor and browser DOM. It measures JS layout/repaint dispatch and is not
comparable to the browser times above.120 samples after30 warmups; same fixture
and mock context before/after. Machine note: same workspace Node process host;
no low-end-device or cross-library claim.

| measurement | rc.42 before | rc.43 after |
|---|---:|---:|
| Node median (ms) | 1.276708 | 0.004875 |
| Node p95 (ms) | 1.623375 | 0.091375 |
| Returned protected/geometry rectangles | 1095 | 1095 |
| Browser median / p95 (ms) |1.9 /2.4 | **not measured** |

Raw proxy records: `rc43-objects-before.json`, `rc43-objects-after.json`.
Re-run: `node tools/script-objects-node-perf.mjs`; use `LUMEN_ROOT=<backup>` and
`LUMEN_OBJECT_PERF_OUT=tools/<name>.json` for a read-only baseline.

gzip level9, summed per response: core57,558 → **57,605 B**; default first chart **98,683 B**; complete optional workspace lazy graph **304,571 B**. Source: `node tools/sizes.mjs`.


<!-- perf2-0.6.2-rc.43-unprofiled-start -->

### Measured 0.6.2-rc.43 (unprofiled)

Root: working checkout · 2026-12-08T08:29:17.825Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.10 / 4.10 / 6.00 | 0.90 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.10 / 5.70 / 7.80 | 1.10 | 0.70 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 6.30 / 11.30 | 0.00 | 0.80 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.80 / 5.90 / 11.10 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.80 / 8.40 / 15.30 | 2.50 | 0.60 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.60 / 10.60 / 22.90 | 0.00 | 0.80 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.30 / 5.40 | 0.50 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 4.80 / 7.50 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.20 / 4.90 / 7.30 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.50 / 6.40 / 11.90 | 1.20 | 0.70 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.30 / 5.60 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 4.70 / 7.70 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.10 / 5.00 / 9.20 | 0.80 | 0.30 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.00 / 5.50 / 9.00 | 0.80 | 0.50 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.43-unprofiled-end -->


## Head-to-head vs lightweight-charts (rc.44)

Owner benchmark: lightweight-charts5.3.0, headless Chromium, M4 Max, medians
of5 runs. The harness lives outside Lumen at `../lumen-bench-lwc` and was inspected
read-only. No lightweight-charts implementation or dependency is copied here.
The owner will fill the rc.44 browser column after external measurement.

| browser metric | LWC baseline (owner) | rc.43 (owner) | rc.44 |
|---|---:|---:|---|
|10k desktop candles+volume+2MA draw median/p95 ms|0.61 /0.87|extras-off0.99 /1.87; default1.37 /1.76|not measured|
|100k,5000 visible,1440px default draw median/p95 ms|2.52 /10.9|4.28 /5.8|not measured|
|100k desktop TaskDuration/frame ms, idle-subtracted|2.2–2.6|extras-off1.4–1.9; default2.6–2.7|not measured|
|loaded JS gzip, owner network accounting|62.5KB|extras-off107.7KB; default110.7KB|not measured|

Method caveats: candle/volume/MA presence, visible range, viewport/DPR, theme,
animations, saved preferences, cache state and idle subtraction must match per case.
Lumen's MA benchmark path is a host overlay; LWC uses native series. APIs,
features and exact pixels differ. An update() call can enqueue a frame, so call
time is not pixel-complete tick latency. CDP TaskDuration and measured render
JS duration are different metrics; rAF/vsync spacing is not draw cost. Node
mock counts below are neither GPU timings nor browser FPS. No comparative speed
claim or low-end-device result is inferred. Keep perf2's rc.18 comparison as an
external acceptance check; it was not run in this sandbox.

### Exact file accounting (Node, gzip9 per response)

Source-inferred **fresh history chart**: no saved preferences, wallet events,
gestures or explicit effect-ready calls. rc.43 automatically imports effects
on its first populated frame; rc.44 waits for a visible portrait, live price
transition, gesture, effects menu or explicit request. Extras-off in the owner's
adapter also supplies appearance overrides, which intentionally loads its
renderer. The adapter's bars/retained/verify methods call exec(getState), so the
agent files belong to the validation phase, not an accidental eager agent import.
The following file bytes are measured; which scenario fetches them is inferred
from source, **not a captured browser waterfall**.

| scenario | rc.43 gzip B | rc.44 gzip B |
|---|---:|---:|
|defaultHistory|104,754|99,019|
|extrasOffWithAppearance|103,176|103,511|
|afterGetStateValidation|110,684|104,949|
|withVisibleWallets|104,754|105,192|

The approximately85KB target is **not met**. Most of the remaining template/CSS
controls are synchronously referenced during initialization; this round did not
replace the rich workspace shell or change synchronous indicator/drawing APIs.
The extras-off static graph grows slightly because batching/projection/guard code
offsets the deferred CSS saving. Default history improves by avoiding the eager
effects payload. With visible portraits that feature remains loaded intentionally.

Full file union below spans default, appearance-overridden and validation scenarios;
do not add every row as if all were loaded on one page. “—” means deferred outside
that scenario graph, not deleted. FX remains available when needed.

| phase | rc.43 file | gzip B | rc.44 file | gzip B |
|---|---|---:|---|---:|
|first-chart|`direct.mjs`|57,605|`direct.mjs`|58,085|
|first-chart|`direct-chunk-ACK3OO4L.mjs`|621|`direct-chunk-ACK3OO4L.mjs`|621|
|first-chart|`direct-chunk-QJJFMYXJ.mjs`|4,648|`direct-chunk-QJJFMYXJ.mjs`|4,648|
|first-chart|`direct-chunk-R3ZE6YBV.mjs`|630|`direct-chunk-R3ZE6YBV.mjs`|630|
|first-chart|`direct-chunk-R56TR7TQ.mjs`|4,614|`direct-chunk-5RTPTTEV.mjs`|5,166|
|first-chart|`direct-chunk-4OA2ARPI.mjs`|665|`direct-chunk-4OA2ARPI.mjs`|665|
|first-chart|`direct-chunk-KMF7W7TV.mjs`|1,306|`direct-chunk-KMF7W7TV.mjs`|1,306|
|first-chart|`direct-chunk-V2J4LSZY.mjs`|3,279|`direct-chunk-V2J4LSZY.mjs`|3,279|
|first-chart|`direct-chunk-KKP6MX4X.mjs`|1,823|`direct-chunk-KKP6MX4X.mjs`|1,823|
|first-chart|`direct-chunk-EFQLAFU2.mjs`|4,661|`direct-chunk-EFQLAFU2.mjs`|4,661|
|first-chart|`direct-chunk-LEK7R73O.mjs`|1,456|`direct-chunk-LEK7R73O.mjs`|1,456|
|first-chart|`direct-assets.mjs`|17,375|`direct-assets.mjs`|16,679|
|first-chart|`direct-effects-TQHYMP62.mjs`|6,071|`—`|0|
|getState validation|`direct-agent-commands-4JJXWVWV.mjs`|4,529|`direct-agent-commands-4JJXWVWV.mjs`|4,529|
|appearance (extras-off)|`direct-chunk-EHJHR7DF.mjs`|1,401|`direct-chunk-EHJHR7DF.mjs`|1,401|
|appearance (extras-off)|`direct-chart-appearance-DLUBF3OF.mjs`|3,092|`direct-chart-appearance-OH3PR5A3.mjs`|3,091|

`direct-assets` contains the compiled workspace stylesheet, markup (including
inline SVG), host containment CSS and container-breakpoint metadata. The before
HTML string was81,203 raw bytes: CSS59,073 /11,080 gzip, markup22,115 /6,096
gzip (separately compressed; these components cannot be added as if the module
used separate dictionaries). Only inactive wallet/picker styles moved to the
existing lazy widget owners. Loading-card geometry, marker amounts/avatars,
control IDs and the standalone complete inline sheet stay eager/unchanged.

Reproduce exact tables: `node tools/sizes.mjs`; set
`LUMEN_ROOT=<backup> LUMEN_SIZE_OUT=tools/rc44-sizes-before.json` for the baseline,
then `LUMEN_SIZE_OUT=tools/rc44-sizes-after.json node tools/sizes.mjs` and
`node tools/rc44-size-diff.mjs`. The build metafiles identify chunk ownership;
`rc44-size-diff.json` retains every filename and contribution group.

### Mock canvas operations / tracked allocations

Same actual renderFrame/painters in Node,1600x900 mock layout,10k source bars, one
pan after warmup, default effects enabled and no trades. This is not the owner's
1440px browser timing. Wick batching is limited to disjoint columns; fractional
spacing/DPR/alpha/filter/shadow paths retain ordered rendering as necessary.
DPR1 opaque dense bodies are omitted only when their full pixel coverage is
already inside an identically colored opaque wick. Volume order stays unchanged.
An independent axial-coverage reference tests body/doji pixels.

| visible bars | plot stroke before→after | plot fillRect before→after | effect blit before→after | new scratch buffers after | LOD objects after |
|---:|---:|---:|---:|---:|---:|
|90|102→12|177→177|1→0|0|0|
|2000|10→10|3053→1527|0→0|0|1526|
|5000|10→10|3055→1528|0→0|0|1527|

Tracked allocations cover renderer projection buffers and rebuilt LOD column
objects only; they are **not total JS allocation/heap bytes**. Wide aggregation
still reads visible source bars for exact extrema/volume; paint submissions and
projected scratch storage collapse to pixel columns. Unchanged legends compare
primitive snapshots without repeat JSON serialization. Existing price/text caches
remain in place. Dormant effect canvases stay hidden/size0 without computed-style
reads; active wallet/price effects remain protected and animated.

Re-run `node tools/rc44-draw-probe.mjs`; use `LUMEN_ROOT=<rc43 backup>` plus
`LUMEN_DRAW_COUNT_OUT=tools/rc44-draw-before.json` for before, and
`LUMEN_DRAW_COUNT_OUT=tools/rc44-draw-after.json` for after. These are counted
submissions/allocations, not a wall-clock performance claim.

New tests: `tests/performance44.test.mjs` (batch/coverage/DPR/alpha/scratch, effects
laziness/reset/failure/dormancy, widget style safety, unchanged legend);
`tests/library-navigation44.test.mjs` (names/tooltips/fallbacks, keyboard-style
buttons, desktop/mobile exact targets/focus, deleted target/async diagnostic);
`tests/first-paint44.test.mjs` (eager graph excludes widget CSS and effects, retained
loading/marker styles, approved core budget). Existing doji tests now count the
same logical segments in batched submissions; historical size guard follows the
approved rc.44 core limit57,605+1,000 B.

External interaction check (not run here): start the existing static demo with
`npm start`, then
`LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev32-capture.mjs`.
It checks desktop/mobile Used-by names, exact source/version keyboard jumps,
missing targets and sheet bounds, and writes dev32-library-usedby/jump screenshots.
Pine remains a compatible subset, not full Pine.


<!-- perf2-0.6.2-rc.44-unprofiled-start -->

### Measured 0.6.2-rc.44 (unprofiled)

Root: working checkout · 2026-12-09T04:50:16.313Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.20 / 4.00 / 6.00 | 1.00 | 0.30 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.10 / 5.80 / 7.50 | 1.00 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 6.40 / 10.60 | 0.00 | 0.70 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 5.10 / 5.90 / 10.80 | 1.60 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 7.10 / 8.30 / 15.40 | 2.60 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 11.20 / 23.00 | 0.00 | 0.90 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.70 / 3.30 / 5.30 | 0.50 | 0.30 | 0.20 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.70 / 4.90 / 7.40 | 0.80 | 0.50 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.20 / 5.10 / 9.00 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.30 / 6.70 / 12.40 | 1.10 | 0.60 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.80 / 3.40 / 5.20 | 0.80 | 0.40 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.80 / 4.60 / 7.40 | 0.90 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.20 / 4.70 / 7.00 | 0.80 | 0.40 | 0.20 | 76 |
| 100000 | 10000 | 5000 / 5000 | 4.90 / 5.30 / 9.20 | 0.80 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.44-unprofiled-end -->

## rc.45 C — staged first-chart loading

The owner's browser baseline is **111.1 KB default / 108.0 KB extras-off** (gzip9 of JS actually received at the benchmark's paint marker). Those values are not interchangeable with the older static closure estimate. This round has **no new browser measurement**: `loadedAtPaint`, screenshots, layout stability and p95 still require the owner's external Chromium run.

`direct.mjs` now mounts a small foundation first: validated packed OHLCV, the existing candle/tick/LOD primitives, fixed32px header and desktop36px rail placeholders, plus headless model APIs. The foundation reserves the existing collected/default pane allocation and the coarse-pointer thumb/safe-area space. Full UI readiness also waits for its mobile toolbar. The unchanged validated packed-buffer loop is shared with the workspace (no temporary array per input row). It reuses pixel-column candle aggregation below1px; this is not a second interactive renderer.

At the animation-frame boundary following its first canvas draw, an idle callback loads the original workspace and complete CSS/HTML assets. Explicit Promise APIs queue on the same barrier. Empty/loading/hidden hosts also allow UI initialization; a slow asynchronous feed may therefore have UI code loaded before its **first data-bearing** candle frame. This report predicts the synchronous-data basic chart scenario, not every possible feed timing or host feature request. There is no benchmark-specific delay, query flag or user-agent detection.

```text
direct foundation → shared data/model/candle primitives → canvas paint
                          ↓ next animation frame / idle
                 original workspace + assets
                          ↓ requested / persisted feature
                 editor / drawings UI / alerts / effects / agent
```

- Same outer chart element, shadow root, original toolbar/sheet markup and events after hydration. A temporary bitmap covers the swap until the production canvas draws. `canvas#first-chart-canvas` has a private `lumenFoundationView`; the existing interactive `#plot.lumenView` readiness contract is never published prematurely.
- `chart.exec({cmd:'getState'})` uses a small JSON-only reader, preserving webhook redaction. It does not load the agent command schema. Once an agent command queue exists, native getState goes through that queue to preserve mutation/read ordering.
- Indicators/drawings/price-alert models are adopted by reference; queued script keys are passed into the original launcher. Historical trades are adopted without replaying public trade events. The already-running datafeed controller is rebound to the workspace, without another history request or subscription. The controller, validation, live ETH transport/checkpoint/verification/reconnect sources are unchanged.
- `chart.ready` retains its full-workspace/data/appearance readiness meaning. Use it before reading toolbar or sheet DOM. `setData`, `update`, range/model APIs and getState work before it. Promise feature APIs queue; empty `await chart.ready; chart.setData(...)` hosts do not deadlock. Destroy/cancel invalidates queued work. Bootstrap buffers and queued source references are released after adoption.
- Existing renderFrame/pan/zoom remains in place. Node call-count comparison to the pre-rc.45 backup is unchanged in all three checked scenarios; this is **not** a measured p95 improvement. `perf2.mjs` now waits `chart.ready` before accessing the production perf hook, reports `workspaceReadyMs` separately, and keeps the two-frame canvas milestone separate.


The dev26 probe records the first nonempty canvas in every visible pane as well as the original interactive-workspace milestone (`timeToInteractiveDrawMs`). Use the latter for comparisons with historical dev26 timings. The foundation measures its host before writing canvas dimensions and ignores ResizeObserver deliveries with unchanged dimensions.

### Per-response gzip9 (local build graph)

| Scope | Before rc.45 C | After rc.45 C |
|---|---:|---:|
| direct entry only | 57,895 B | 8,889 B |
| Static foundation before paint, default and extras-off | 98,920 B | 38,246 B |
| Post-paint workspace increment | — | 71,638 B |
| Foundation + complete workspace static closure | 98,920 B | 109,884 B |
| All reachable direct features, including Workers | 393,937 B | 404,312 B |

The full reachable graph **increases by 10,375 B** (bootstrap, handoff and its small initial painter); bytes were not merely moved to another eagerly imported file. Other optional features beyond the hydrated static workspace total 294,428 B. No total-runtime size reduction is claimed. The75,000B target is met by the **static basic foundation estimate**, not yet verified as browser `loadedAtPaint`.

Generate the exact file list, gzip sizes, source ownership and phase totals:

```sh
node tools/first-chart-bytes.mjs
node tools/sizes.mjs
# From the rc.45 checkout, alongside the rc.44 pre45 baseline:
node tools/rc45c-draw-check.mjs
```

`LUMEN_ROOT=<root>` is supported for read-only size comparison. `first-chart-bytes.json` lists every static dependency; `rc45c-sizes.json` also includes Workers and optional layout/host totals, keeping each scope distinct. Both sum gzip9 **per HTTP response**, without cross-file compression dictionaries. Host example/data requests and legacy wrappers are excluded.

| Mock production pan frame | fillRect before/after | stroke before/after | scratch allocations |
|---|---:|---:|---:|
|10k candles,0 trades,90 visible|177 /177|12 /12|0|
|10k candles,2k trades,2k visible|1927 /1927|13 /13|0|
|100k candles,10k trades,5k visible|2028 /2028|13 /13|0|

`rc45c-draw-results.json` has the full operation/allocation counters. Node fake-DOM tests cover paint-barrier imports, original UI inventory, pre-UI APIs, stable model keys, range/snapshot handoff, one subscription, no duplicate trade events, data arriving during import, queued cancellation, empty/hidden/loading hosts, retry and disposal. They do not replace native DOM/CSS/layout or accessibility browser checks.

### Exact first-paint files

Local gzip9 per response; browser loadedAtPaint pending.

| File | gzip B |
|---|---:|
| `direct-chunk-4OA2ARPI.mjs` | 665 |
| `direct-chunk-5RTPTTEV.mjs` | 5,166 |
| `direct-chunk-ACK3OO4L.mjs` | 621 |
| `direct-chunk-FWX2YMX7.mjs` | 4,306 |
| `direct-chunk-H7574QQW.mjs` | 3,370 |
| `direct-chunk-KKP6MX4X.mjs` | 1,823 |
| `direct-chunk-KMF7W7TV.mjs` | 1,306 |
| `direct-chunk-LEK7R73O.mjs` | 1,456 |
| `direct-chunk-POP7JTE5.mjs` | 4,662 |
| `direct-chunk-QJJFMYXJ.mjs` | 4,648 |
| `direct-chunk-R3ZE6YBV.mjs` | 630 |
| `direct-chunk-ZHLOLAZG.mjs` | 704 |
| `direct.mjs` | 8,889 |
| **Total** | **38,246** |


<!-- perf2-0.6.2-rc.45-unprofiled-start -->

### Measured 0.6.2-rc.45 (unprofiled)

Root: working checkout · 2026-12-09T08:28:01.747Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 3.20 / 4.10 / 6.20 | 1.00 | 0.40 | 0.20 | 76 |
| 10000 | 2000 | 5000 / 5000 | 4.00 / 5.90 / 7.90 | 1.00 | 0.60 | 0.30 | 76 |
| 10000 | 2000 | 10000 / 10000 | 2.60 / 6.30 / 10.80 | 0.00 | 0.70 | 0.50 | 76 |
| 10000 | 10000 | 2000 / 2000 | 4.90 / 5.90 / 8.90 | 1.50 | 0.40 | 0.30 | 76 |
| 10000 | 10000 | 5000 / 5000 | 6.90 / 8.30 / 12.50 | 2.40 | 0.70 | 0.40 | 76 |
| 10000 | 10000 | 10000 / 10000 | 2.70 / 10.90 / 22.30 | 0.00 | 0.80 | 0.50 | 76 |
| 50000 | 2000 | 2000 / 2000 | 2.60 / 3.30 / 5.40 | 0.50 | 0.30 | 0.10 | 75 |
| 50000 | 2000 | 5000 / 5000 | 3.80 / 5.00 / 7.50 | 0.80 | 0.60 | 0.20 | 76 |
| 50000 | 10000 | 2000 / 2000 | 4.20 / 4.90 / 7.50 | 0.90 | 0.40 | 0.20 | 76 |
| 50000 | 10000 | 5000 / 5000 | 5.60 / 6.20 / 9.90 | 1.10 | 0.70 | 0.30 | 76 |
| 100000 | 2000 | 2000 / 2000 | 2.70 / 3.30 / 5.40 | 0.80 | 0.30 | 0.10 | 40 |
| 100000 | 2000 | 5000 / 5000 | 3.70 / 4.70 / 7.50 | 0.80 | 0.60 | 0.20 | 75 |
| 100000 | 10000 | 2000 / 2000 | 4.00 / 4.70 / 6.80 | 0.80 | 0.40 | 0.10 | 76 |
| 100000 | 10000 | 5000 / 5000 | 5.10 / 5.60 / 9.80 | 0.80 | 0.60 | 0.20 | 76 |

<!-- perf2-0.6.2-rc.45-unprofiled-end -->

## rc.46 workspace handoff

The foundation draws its candles before requesting the workspace. Chromium's
post-render scheduler starts the workspace and asset imports together. Hosts
without that scheduler use the next animation frame. Panes share the module
promise, and each document parses one pristine workspace template. Each pane
keeps its own controls, event handlers and chart state. The production renderer
adopts the painted canvas, updates the bitmap only if its dimensions change,
and can consume its scheduled first draw as soon as the workspace is ready.
The layout measures newly visible cells after updating their grid positions.

Fresh charts defer the empty alert list and saved-script lookup to an idle
callback with a 250 ms deadline (a timer on older hosts). Existing alerts,
explicit feature requests, and initial feed history keep their normal owners.
The marker renderer and its CSS load when filtered trades first need them.

| Desktop scenario, cumulative gzip9 bytes | Before foundation draw | Visible UI ready | After idle | Whole run |
|---|---:|---:|---:|---:|
| Default | 38,530 | 103,038 | 103,038 | 109,224 |
| Extras off, benchmark appearance options | 38,530 | 107,543 | 107,543 | 107,543 |

These totals sum the emitted files individually for a fresh desktop chart with
no trades or persisted settings. The extras-off mount requests appearance
before readiness. The default price-update path adds effects later. Idle setup
by itself requests no additional module in either scenario. Run
`node tools/first-chart-bytes.mjs` for each stage's filenames and gzip sizes.
Host code, layout entry points, mobile UI and explicit optional features have
their own graphs. Browser response arrival at the harness paint marker and
dev26's 1/4/16-pane timings still require external verification. The targets for
the existing interactive draw marker are 45/51/83 ms respectively.


<!-- perf2-0.6.2-rc.46-unprofiled-start -->

### Measured 0.6.2-rc.46 (unprofiled)

Root: working checkout · 2026-12-10T01:43:59.599Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 2.00 / 2.40 / 4.20 | n/a | 0.20 | 0.10 | 0 |
| 10000 | 2000 | 5000 / 5000 | 2.60 / 3.10 / 5.70 | n/a | 0.30 | 0.20 | 0 |
| 10000 | 2000 | 10000 / 10000 | 2.00 / 4.00 / 8.10 | n/a | 0.50 | 0.30 | 0 |
| 10000 | 10000 | 2000 / 2000 | 3.20 / 3.80 / 5.40 | n/a | 0.10 | 0.20 | 0 |
| 10000 | 10000 | 5000 / 5000 | 4.00 / 4.30 / 7.20 | n/a | 0.30 | 0.30 | 0 |
| 10000 | 10000 | 10000 / 10000 | 2.00 / 5.30 / 9.30 | n/a | 0.50 | 0.40 | 0 |
| 50000 | 2000 | 2000 / 2000 | 1.80 / 2.40 / 3.90 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 2000 | 5000 / 5000 | 2.40 / 2.90 / 5.60 | n/a | 0.30 | 0.10 | 0 |
| 50000 | 10000 | 2000 / 2000 | 3.30 / 3.80 / 5.70 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 10000 | 5000 / 5000 | 3.90 / 4.90 / 8.50 | n/a | 0.30 | 0.20 | 0 |
| 100000 | 2000 | 2000 / 2000 | 1.70 / 2.20 / 4.10 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 2000 | 5000 / 5000 | 2.40 / 3.00 / 5.80 | n/a | 0.30 | 0.10 | 0 |
| 100000 | 10000 | 2000 / 2000 | 3.30 / 4.00 / 5.40 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 10000 | 5000 / 5000 | 3.80 / 4.30 / 7.00 | n/a | 0.30 | 0.20 | 0 |

<!-- perf2-0.6.2-rc.46-unprofiled-end -->

### rc.46 B

The external A timings for the complete workspace were 58.3, 66.3 and
98.4 ms for 1, 4 and 16 panes. B groups foundation size reads by window
before painting those panes. When the assets arrive, it starts preparing
the document template independently of workspace module completion.

The desktop build graph now totals 38,961 B before paint. At visible UI
readiness and after idle it totals 103,370 B by default or 107,876 B with
the benchmark appearance override. The default whole run adds effects for
109,556 B. Response timing, screenshots and browser p95 remain external checks.

In the unchanged 10k-candle mock pan probe (0 trades), total canvas methods
and property writes changed from 1123/17408/24600 to 1119/17404/24596 at
90/2000/5000 visible bars. All three had zero new candle scratch buffers.
The workspace now borrows dense column storage for synchronous painting;
a separate identity and OHLCV test checks that warmed slots survive a pan.


<!-- perf2-0.6.2-rc.47-unprofiled-start -->

### Measured 0.6.2-rc.47 (unprofiled)

Root: working checkout · 2026-12-10T06:01:21.876Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 1.10 / 1.40 / 2.50 | n/a | 0.10 | 0.10 | 0 |
| 10000 | 2000 | 5000 / 5000 | 1.40 / 1.90 / 3.50 | n/a | 0.20 | 0.20 | 0 |
| 10000 | 2000 | 10000 / 10000 | 1.60 / 2.50 / 4.80 | n/a | 0.20 | 0.30 | 0 |
| 10000 | 10000 | 2000 / 2000 | 1.10 / 1.50 / 2.40 | n/a | 0.10 | 0.20 | 0 |
| 10000 | 10000 | 5000 / 5000 | 1.70 / 2.40 / 3.10 | n/a | 0.20 | 0.30 | 0 |
| 10000 | 10000 | 10000 / 10000 | 1.60 / 2.60 / 5.00 | n/a | 0.20 | 0.30 | 0 |
| 50000 | 2000 | 2000 / 2000 | 1.00 / 1.40 / 2.70 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 2000 | 5000 / 5000 | 1.40 / 1.90 / 3.40 | n/a | 0.20 | 0.10 | 0 |
| 50000 | 10000 | 2000 / 2000 | 1.00 / 1.50 / 2.70 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 10000 | 5000 / 5000 | 1.60 / 2.60 / 4.50 | n/a | 0.20 | 0.20 | 0 |
| 100000 | 2000 | 2000 / 2000 | 1.00 / 1.40 / 2.50 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 2000 | 5000 / 5000 | 1.40 / 2.20 / 3.40 | n/a | 0.20 | 0.10 | 0 |
| 100000 | 10000 | 2000 / 2000 | 1.00 / 1.40 / 4.60 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 10000 | 5000 / 5000 | 1.40 / 1.80 / 5.40 | n/a | 0.30 | 0.20 | 0 |

<!-- perf2-0.6.2-rc.47-unprofiled-end -->


<!-- perf2-0.6.2-rc.48-unprofiled-start -->

### Measured 0.6.2-rc.48 (unprofiled)

Root: working checkout · 2026-12-10T10:23:29.287Z · Apple M4 Max · power mode, thermal state and background activity unrecorded

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 1.10 / 1.40 / 2.80 | n/a | 0.20 | 0.10 | 0 |
| 10000 | 2000 | 5000 / 5000 | 1.40 / 1.80 / 3.50 | n/a | 0.20 | 0.20 | 0 |
| 10000 | 2000 | 10000 / 10000 | 1.60 / 2.70 / 5.00 | n/a | 0.20 | 0.30 | 0 |
| 10000 | 10000 | 2000 / 2000 | 1.20 / 1.50 / 2.40 | n/a | 0.10 | 0.20 | 0 |
| 10000 | 10000 | 5000 / 5000 | 1.60 / 2.50 / 4.40 | n/a | 0.20 | 0.30 | 0 |
| 10000 | 10000 | 10000 / 10000 | 1.60 / 2.60 / 5.00 | n/a | 0.20 | 0.30 | 0 |
| 50000 | 2000 | 2000 / 2000 | 1.00 / 1.30 / 2.70 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 2000 | 5000 / 5000 | 1.30 / 1.70 / 3.20 | n/a | 0.20 | 0.10 | 0 |
| 50000 | 10000 | 2000 / 2000 | 1.00 / 1.50 / 2.50 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 10000 | 5000 / 5000 | 1.50 / 2.50 / 3.90 | n/a | 0.20 | 0.20 | 0 |
| 100000 | 2000 | 2000 / 2000 | 1.00 / 1.40 / 2.60 | n/a | 0.20 | 0.10 | 0 |
| 100000 | 2000 | 5000 / 5000 | 1.30 / 2.30 / 3.40 | n/a | 0.20 | 0.10 | 0 |
| 100000 | 10000 | 2000 / 2000 | 1.00 / 1.30 / 4.50 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 10000 | 5000 / 5000 | 1.40 / 1.70 / 5.60 | n/a | 0.20 | 0.20 | 0 |

<!-- perf2-0.6.2-rc.48-unprofiled-end -->


<!-- perf2-0.6.2-rc.49-unprofiled-start -->

### Measured 0.6.2-rc.49 (unprofiled)

Root: `<project root>` · 2026-12-11T02:10:19.846Z · Apple M4 Max · REVIEWER: fill power mode, thermal/background conditions

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 1.10 / 1.60 / 2.50 | n/a | 0.10 | 0.10 | 0 |
| 10000 | 2000 | 5000 / 5000 | 1.60 / 2.00 / 3.40 | n/a | 0.30 | 0.20 | 0 |
| 10000 | 2000 | 10000 / 10000 | 1.80 / 2.80 / 5.20 | n/a | 0.20 | 0.30 | 0 |
| 10000 | 10000 | 2000 / 2000 | 1.20 / 1.60 / 2.50 | n/a | 0.10 | 0.20 | 0 |
| 10000 | 10000 | 5000 / 5000 | 1.70 / 2.40 / 3.50 | n/a | 0.30 | 0.30 | 0 |
| 10000 | 10000 | 10000 / 10000 | 1.70 / 2.80 / 5.10 | n/a | 0.30 | 0.30 | 0 |
| 50000 | 2000 | 2000 / 2000 | 1.10 / 1.40 / 2.50 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 2000 | 5000 / 5000 | 1.60 / 1.90 / 3.50 | n/a | 0.20 | 0.10 | 0 |
| 50000 | 10000 | 2000 / 2000 | 1.20 / 1.60 / 2.80 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 10000 | 5000 / 5000 | 1.70 / 2.70 / 4.80 | n/a | 0.20 | 0.20 | 0 |
| 100000 | 2000 | 2000 / 2000 | 1.10 / 1.60 / 2.60 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 2000 | 5000 / 5000 | 1.60 / 2.60 / 4.40 | n/a | 0.20 | 0.10 | 0 |
| 100000 | 10000 | 2000 / 2000 | 1.20 / 1.40 / 6.20 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 10000 | 5000 / 5000 | 1.70 / 2.00 / 7.50 | n/a | 0.30 | 0.20 | 0 |

<!-- perf2-0.6.2-rc.49-unprofiled-end -->

### Reproduce the rc.48 comparison figures

The [desktop subset](perf/rc48-desktop-cvm.jsonl) retains the 27 matching repetitions and the original pan and zoom step totals. The [summary](perf/rc48-summary.json) records the SHA-256 of the complete JSONL, UTC measurement date, fixture, full-precision medians and repetition counts. Run from the checkout to reproduce the [light](perf/perf-comparison.light.svg) and [dark](perf/perf-comparison.dark.svg) SVGs.

```sh
node scripts/gen-perf-chart.mjs
node scripts/gen-perf-chart.mjs --raw "<path-to>/raw-rc48.jsonl"
```

The second command re-extracts the subset from the original full run. Each chart uses a linear scale starting at zero. Each p95 is computed within a single run over the combined pan and zoom step totals, then the three run statistics are summarized by their median. The byte chart uses the 10k first-mount cutoff, and the heap chart uses the 1M JS heap delta in decimal MB.


<!-- perf2-0.6.2-rc.50-unprofiled-start -->

### Measured 0.6.2-rc.50 (unprofiled)

Root: `working checkout` · 2026-12-11T06:00:03.572Z · Apple M4 Max · REVIEWER: fill power mode, thermal/background conditions

| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |
|---:|---:|---:|---|---:|---:|---:|---:|
| 10000 | 2000 | 2000 / 2000 | 1.20 / 1.60 / 2.70 | n/a | 0.10 | 0.10 | 0 |
| 10000 | 2000 | 5000 / 5000 | 1.80 / 2.10 / 3.70 | n/a | 0.20 | 0.20 | 0 |
| 10000 | 2000 | 10000 / 10000 | 1.80 / 2.90 / 5.60 | n/a | 0.20 | 0.30 | 0 |
| 10000 | 10000 | 2000 / 2000 | 1.30 / 1.80 / 2.90 | n/a | 0.10 | 0.20 | 0 |
| 10000 | 10000 | 5000 / 5000 | 1.80 / 2.10 / 3.60 | n/a | 0.30 | 0.30 | 0 |
| 10000 | 10000 | 10000 / 10000 | 1.80 / 2.70 / 4.80 | n/a | 0.20 | 0.40 | 0 |
| 50000 | 2000 | 2000 / 2000 | 1.10 / 1.40 / 2.70 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 2000 | 5000 / 5000 | 1.60 / 1.90 / 3.40 | n/a | 0.20 | 0.10 | 0 |
| 50000 | 10000 | 2000 / 2000 | 1.10 / 1.50 / 3.00 | n/a | 0.10 | 0.10 | 0 |
| 50000 | 10000 | 5000 / 5000 | 1.70 / 2.40 / 4.30 | n/a | 0.30 | 0.20 | 0 |
| 100000 | 2000 | 2000 / 2000 | 1.20 / 1.40 / 2.30 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 2000 | 5000 / 5000 | 1.60 / 1.90 / 3.30 | n/a | 0.20 | 0.10 | 0 |
| 100000 | 10000 | 2000 / 2000 | 1.10 / 1.40 / 4.70 | n/a | 0.10 | 0.10 | 0 |
| 100000 | 10000 | 5000 / 5000 | 1.60 / 2.10 / 6.40 | n/a | 0.20 | 0.20 | 0 |

<!-- perf2-0.6.2-rc.50-unprofiled-end -->
