# Browser performance

## 0.6.2-rc.4

10k cold-render median reductions were 34.85% and 21.32%. Under the original 12-pair 100k / 30 Hz workload the candidate-minus-rc.2 main-thread median difference was -0.07 percentage points. Pooled rAF P95 was 16.70 ms for rc.2 and 16.70 ms for rc.4. [Cold data](../benchmarks/results/0.6.2-rc.4/stability.json) · [Paired runtime results](../benchmarks/results/0.6.2-rc.4/cpu-summary.json) · [Canvas timings](../benchmarks/results/0.6.2-rc.4/rc.4-canvas.json)

## Direct cold mount in 0.6.2-rc.2

The direct SDK now parses static workspace markup in its final shadow tree, removing a temporary template and the adoption of its children. The chart, data validation and frame scheduler use the same code as rc.1.

| 10k window | Lumen median / P95 (ms) | Lightweight Charts 5.3.0 median / P95 (ms) | Reduction in median |
|---|---:|---:|---:|
| rc.1 A | 24.50 / 29.10 | 32.40 / 39.70 | 24.38% |
| rc.1 B | 32.40 / 34.80 | 29.50 / 32.80 | -9.83% |
| rc.2 A | 20.70 / 28.90 | 28.50 / 36.50 | 27.37% |
| rc.2 B | 21.30 / 33.20 | 34.70 / 37.40 | 38.62% |

An independent 18-pair cold-page diagnosis of rc.2 versus rc.1 gave a -0.10 ms median setup difference, +0.00 ms at actual qualification and +0.70 ms at the original endpoint (descriptive paired bootstrap interval -1.15 to +3.65 ms).

Both-window 20% reduction gate: **pass**. The original end point uses the rAF timestamp supplied by the browser. In the three-arm interleave, callback entry wall time and actual Canvas CPU were measured separately.

| 100k, 30 Hz | rc.1 median / P95 | rc.2 median / P95 | Median within-pair difference |
|---|---:|---:|---:|
| Main thread (% of core) | 10.34 / 11.14 | 9.56 / 10.53 | -0.09 |
| Renderer (% of core) | 17.04 / 18.14 | 15.66 / 17.21 | -0.29 |
| Main CPU ms/update | 3.54 / 3.81 | 3.27 / 3.60 | -0.03 |
| Script ms/36 updates | 46.09 / 51.83 | 42.88 / 48.87 | +0.20 |
| Last update to qualifying frame (ms) | 20.70 / 23.30 | 19.90 / 23.10 | -0.95 |

Pooled rAF interval P95 was 16.8 ms in rc.1 and 16.7 ms in rc.2. Frame interval measures browser cadence and can include graph work during the waiting interval.

[Acceptance](../benchmarks/results/0.6.2-rc.2/stability.json) · [Paired CPU](../benchmarks/results/0.6.2-rc.2/cpu-summary.json) · [Pixel-verified cold drawing](../benchmarks/results/0.6.2-rc.2/canvas-before.json) · [Reproduce](../benchmarks/README.md)


## Streaming CPU in 0.6.2-rc.1

Twelve adjacent 100k pairs ran at 30 Hz, with each build first six times. The fixture delivered 36 updates, including 12 appends. Percentages are relative to one logical core. CPU per update includes browser and harness work during the observation window.

| Metric | 0.6.1 median / P95 | 0.6.2-rc.1 median / P95 | Median within-pair change |
|---|---:|---:|---:|
| Main thread (% of core) | 8.84 / 10.39 | 8.65 / 9.95 | -0.06 |
| Renderer process (% of core) | 14.85 / 16.95 | 14.47 / 16.11 | -0.32 |
| Main CPU per update (ms) | 3.024 / 3.548 | 2.958 / 3.407 | -0.016 |
| Renderer CPU per update (ms) | 5.076 / 5.787 | 4.948 / 5.514 | -0.101 |
| Script (ms per 36 updates) | 43.16 / 51.08 | 39.78 / 46.01 | -3.59 |
| Layout (ms per 36 updates) | 13.85 / 15.79 | 13.40 / 16.53 | -0.37 |
| Last update to qualifying frame (ms) | 21.15 / 23.50 | 20.50 / 24.20 | -0.85 |

The new build used less main-thread CPU in 6 of 12 pairs and less renderer CPU in 7 of 12 pairs. Group medians and median paired differences are computed independently.

The descriptive 95% paired bootstrap interval for the median change in main-thread percentage was -1.18 to +0.47 percentage points (50,000 draws, seed 620).

The pooled rAF interval P95 was 16.7 ms before and 16.8 ms after. The idle rAF loop and Worker-only control ran at essentially the same cadence as the chart. In the original controls 0.6.1 used approximately 2.11 ms of extra main CPU per update over the Worker-only page. Callback intervals and CPU busy time overlap.

| 10k cold first render | Lumen median / P95 (ms) | Lightweight Charts 5.3.0 median / P95 (ms) | Median reduction |
|---|---:|---:|---:|
| 0.6.1 A | 20.7 / 25.8 | 34.6 / 36.6 | 40.17% |
| 0.6.1 B | 22.9 / 33.2 | 35.9 / 36.7 | 36.21% |
| 0.6.2 first candidate A | 21.7 / 27.5 | 31.4 / 37.0 | 30.89% |
| 0.6.2 first candidate B | 31.1 / 33.7 | 34.1 / 36.2 | 8.80% |
| 0.6.2 final A | 24.5 / 29.1 | 32.4 / 39.7 | 24.38% |
| 0.6.2 final B | 32.4 / 34.8 | 29.5 / 32.8 | -9.83% |

Two-window 10k median gate: **fail**. Each window used five uninstrumented trials per engine and history length and three separate traces for each group. The source stores bounded historical geometry for a single view, falls back to immediate drawing below one CSS pixel per candle, and invalidates the cached geometry on history replacement or projection changes.

[Acceptance windows](../benchmarks/results/0.6.2/stability.json) · [CPU pairs](../benchmarks/results/0.6.2/paired-summary.json) · [First candidate windows](../benchmarks/results/0.6.2/first-candidate/stability.json) · [Frame CPU](../benchmarks/results/0.6.2/main-frames.json) · [Idle and Worker controls](../benchmarks/results/0.6.2/controls-raw.json) · [Reproduce](../benchmarks/README.md)


## Direct mount in 0.6.1

Two consecutive, independently launched windows used the frozen 0.6.1 module and the 0.6.0 protocol. Each window had five uninstrumented cold trials per engine and history size, plus three separate traces per configuration. The acceptance rule required the 10k median to use at most 80% of the concurrent reference median in both windows.

| 10k cold first render | Lumen median / P95 (ms) | Lightweight Charts 5.3.0 median / P95 (ms) | Median reduction |
|---|---:|---:|---:|
| Previous 0.6.0 session | 31.3 / 31.9 | 33.2 / 38.2 | 5.72% |
| 0.6.1 window A | 20.7 / 25.8 | 34.6 / 36.6 | 40.17% |
| 0.6.1 window B | 22.9 / 33.2 | 35.9 / 36.7 | 36.21% |

Two-window 10k gate: **pass**. The second rAF timestamp remains the acceptance endpoint. Five-trial P95 is the maximum observation.

| 100k at 30 Hz | rAF P95 (ms) | Renderer main CPU median / P95 (% of one core) | Renderer process CPU median / P95 (% of one core) | CPU between commits P95 (ms) | Last update to render median (ms) | Prices observed (of 37, median) |
|---|---:|---:|---:|---:|---:|---:|
| 0.6.0 | 16.7 | 10.02 / 10.44 | 16.29 / 16.79 | 5.49 | 20.8 | 37 |
| 0.6.1 A | 16.7 | 9.62 / 10.43 | 15.65 / 17.06 | 5.51 | 19.3 | 37 |
| 0.6.1 B | 16.7 | 5.66 / 7.52 | 9.51 / 12.44 | 5.35 | 19.6 | 37 |

The archived 27.4 ms and 31.3 ms medians came from separate sessions. An 18-round, same-session crossover between those two archived entries found a paired median difference of +0.05 ms (nine faster, nine slower). Traces attributed 12–15 ms to synchronous layout during the first style read, including about 7–9 ms of text shaping, and about 4–5 ms to cold number-format construction. The 0.6.1 direct entry measures the empty host before inserting the workspace, computes responsive breakpoints from the stylesheet and paints the initial data, quote and range in the same animation frame. The 30 Hz frame criterion is a strict interval below 16.7 ms. A result at the boundary does not pass.

In the independent five-pair replay, the 10k startup medians were 22.9 ms for 0.6.0 and 23.9 ms for 0.6.1. Three pairs favored the new version, with a median within-pair difference of −3.1 ms. The 100k 30 Hz rAF P95 was 16.8 ms for both builds. Main-thread CPU medians were 4.75% and 8.75%, and process CPU medians were 8.10% and 14.65%. These samples do not establish a repeatable reduction in CPU. The direct module grew from 42,418 to 43,656 bytes at gzip level 9.

[Reproduce](../benchmarks/README.md) · [Decision and thresholds](../benchmarks/results/0.6.1/stability.json) · [Raw A](../benchmarks/results/0.6.1/a/raw.json) · [Raw B](../benchmarks/results/0.6.1/b/raw.json) · [Adjacent old/new trials](../benchmarks/results/0.6.1/paired-raw.json) · [Cold stage timestamps](../benchmarks/results/0.6.1/phase-raw.json)


## Direct mount in 0.6.0

The same Apple M4 Max, Chrome 158, 1500 × 1080 viewport, DPR 1 and 1000 × 480 chart surface were used for all three groups. Each new page loads the selected entry cold. The same seeded history, 116 visible candles, volume, pointer gestures, 36 updates at 30 Hz and first-paint qualification apply to all entries. Chart lookups address the direct mount's shadow root. Timing includes ESM import, data loading into the chart and the two-rAF qualification. The generation of the test data is outside the timer. Five interleaved trials per group and history size yielded 30 normal samples, with 18 additional traces. Both candle colors, final price and timestamp were verified. The benchmark uses pre-aggregated candles.

| Workload | 0.5.1 iframe | 0.6.0 direct | Lightweight Charts 5.3.0 |
|---|---:|---:|---:|
| 10k first render, median / P95 (ms) | 36.8 / 42.3 | 31.3 / 31.9 | 33.2 / 38.2 |
| 100k first render, median / P95 (ms) | 42.4 / 50.4 | 18.5 / 25.8 | 149.0 / 153.6 |
| 100k, 30 Hz rAF interval P95 (ms) | 16.8 | 16.7 | 100.0 |
| 100k, renderer main CPU, median / P95 (% of one core) | 11.17 / 11.79 | 10.02 / 10.44 | 95.45 / 95.63 |
| 100k, renderer process CPU, median / P95 (% of one core) | 22.64 / 23.09 | 16.29 / 16.79 | 209.10 / 212.13 |
| 100k, main-thread CPU between commits P95 (ms) | 7.00 | 5.49 | 169.12 |
| 100k, main frame task CPU P95 (ms) | 3.253 | 3.406 | 1.730 |
| 100k, last update to verified render, median (ms) | 20.7 | 20.8 | 102.1 |
| 100k, distinct prices observed out of 37, median | 37 | 37 | 25 |
| Product assets, gzip (B) | 48,574 | 42,418 | 62,467 |
| Assets including test adapter, gzip (B) | 49,637 | 43,389 | 63,537 |

The final direct entry reduced 10k median startup by 14.9% relative to the old iframe and 5.7% relative to Lightweight Charts. The 20% target on this run was 26.56 ms. The previous direct candidate clocked 27.4 ms against 35.5 ms in its own session, a 22.8% reduction. The final build includes a correction for an initial live update without a prior snapshot, first-frame width reuse and build-time removal of the offline data setup. Both windows are included. Five-sample P95 is the maximum observation. The final 100k streaming rAF P95 of 16.700000000000045 ms is at the boundary of the strict target. rAF measures browser scheduling. Trace CPU is reported separately.

[Reproduce locally](../benchmarks/README.md) · [Final raw samples](../benchmarks/results/direct/raw.json) · [Full statistics](../benchmarks/results/direct/summary.json) · [Trace statistics](../benchmarks/results/direct/trace-summary.json) · [First direct candidate](../benchmarks/results/direct/first-candidate-summary.json)

## Historical 0.5.1 iframe measurements

Apple M4 Max, 36 GiB RAM, Chrome 158, macOS 27.2.1. Five interleaved runs per engine and history size. Each starts with 116 visible candles on a 1000 × 480 surface at DPR 1. All numbers below are median / P95 unless the row gives a single deterministic byte count. Raw JSON records the exact build, individual samples and failures.

| Metric | History | Lumen | Lightweight Charts 5.3.0 |
|---|---:|---:|---:|
| Initial chart render (ms) | 10,000 | 39.0 / 43.6 | 30.6 / 36.9 |
| Drag and zoom rAF interval (ms) | 10,000 | 16.7 / 16.7 | 16.7 / 16.8 |
| 30 Hz stream rAF interval (ms) | 10,000 | 16.7 / 16.7 | 16.7 / 16.7 |
| 30 Hz renderer main thread (% of one core) | 10,000 | 11.5 / 11.6 | 21.6 / 22.9 |
| Last stream update to rendered state (ms) | 10,000 | 19.5 / 20.7 | 29.2 / 31.2 |
| JS heap added after GC (MiB) | 10,000 | 1.74 / 1.74 | 8.43 / 8.43 |
| Total active renderer RSS after mount (MiB) | 10,000 | 144.67 / 145.23 | 155.03 / 155.19 |
| Drag and zoom main-thread CPU between commits (ms) | 10,000 | 1.69 / 2.93 | 2.56 / 5.86 |
| 30 Hz main-thread CPU between commits (ms) | 10,000 | 3.77 / 5.36 | 7.84 / 13.10 |
| Initial chart render (ms) | 100,000 | 38.7 / 48.3 | 149.8 / 162.0 |
| Drag and zoom rAF interval (ms) | 100,000 | 16.7 / 16.7 | 16.7 / 16.7 |
| 30 Hz stream rAF interval (ms) | 100,000 | 16.7 / 16.8 | 33.4 / 83.4 |
| 30 Hz renderer main thread (% of one core) | 100,000 | 9.9 / 11.7 | 95.6 / 95.8 |
| Last stream update to rendered state (ms) | 100,000 | 20.4 / 23.7 | 94.9 / 112.3 |
| JS heap added after GC (MiB) | 100,000 | 10.32 / 10.33 | 75.20 / 75.20 |
| Total active renderer RSS after mount (MiB) | 100,000 | 177.52 / 177.86 | 311.16 / 311.97 |
| Drag and zoom main-thread CPU between commits (ms) | 100,000 | 2.32 / 4.42 | 2.54 / 7.31 |
| 30 Hz main-thread CPU between commits (ms) | 100,000 | 3.95 / 6.78 | 151.73 / 169.97 |
| Runnable transfer, gzip level 9 (B) | Both | 49,637 | 63,537 |

The gzip row includes the published assets and each differential adapter. RSS and CPU-between-commits come from three separate repetitions per configuration with Chrome tracing. RSS is a renderer-process measurement. The rAF distribution uses frame intervals, including scheduling and refresh cadence. GPU execution and physical display latency were not measured.

## Interpreting the results

The larger history benefits from typed-array initialization, updates limited to the changed tail and incremental indicator computation. With 10,000 candles startup remains sensitive to iframe navigation and parsing. A five-run empty control using the same 30 Hz worker and rAF recorder returned 16.7 / 16.8 ms across 372 intervals. The requested strict P95 below 16.7 ms remains a separate acceptance condition. CPU times are listed alongside the original frame metrics.

The original workbench measured 93.9 ms median first render with 10,000 candles and 265.5 ms with 100,000. Its 100,000-candle, 30 Hz frame interval P95 was 183.3 ms. The first iteration changed transport and study computation. Subsequent iterations use the three-theme interface, D3FC candles and D3 ticks.

[Run the protocol](../benchmarks/README.md) · [Raw trials](../benchmarks/results/raw.json) · [Complete statistics](../benchmarks/results/summary.json) · [Trace summary](../benchmarks/results/trace-summary.json)

## Version 0.5.1 compared with 0.5.0

The host can apply the initial snapshot during the same-origin iframe load event. Older hosts and chart builds retain the negotiated messaging path. The renderer reuses OHLC and time nodes and reads chart geometry before it updates quotes and legends. These embedding workloads supply pre-aggregated OHLCV. Standalone demo aggregation uses Rust/Wasm.

| Fixed workload | 0.5.0 | 0.5.1 | Lightweight Charts in the 0.5.1 session |
|---|---:|---:|---:|
| 10k first render, median / P95 (ms) | 40.2 / 51.7 | 39.0 / 43.6 | 30.6 / 36.9 |
| 100k first render, median / P95 (ms) | 53.5 / 59.7 | 38.7 / 48.3 | 149.8 / 162.0 |
| 100k, 30 Hz stream rAF interval P95 (ms) | 16.8 | 16.8 | 83.4 |
| 100k, last update to verified paint, median (ms) | 20.4 | 20.4 | 94.9 |
| 100k, CPU between commits P95 (ms) | 5.41 | 6.78 | 169.97 |
| Runnable gzip transfer including adapter (bytes) | 48,936 | 49,637 | 63,537 |

The two releases ran in separate sessions on the same machine. Each session interleaved its own reference trials. The previous reference measured 32.6 ms median for 10k first render. To beat this session’s reference by 20%, Lumen would need a median of 24.48 ms. The 100k streaming rAF P95 in both Lumen releases and in the empty control was 16.799999999999955 ms. Both targets remain open.

## Default six-study workspace

Five trials per history size with EMA, RSI, MACD, Stochastic, ATR and OBV active. Each trial checked all six initial and final indicator values independently. Scrolling within the chart reveals indicators below the 1000 × 480 viewport. These results describe the full default workspace.

| History | Metric | 0.5.0 median / P95 | 0.5.1 median / P95 |
|---:|---|---:|---:|
| 10,000 | First render (ms) | 50.1 / 61.9 | 36.6 / 47.9 |
| 10,000 | 30 Hz rAF interval (ms) | 16.7 / 16.7 | 16.7 / 16.7 |
| 10,000 | Last update to verified render (ms) | 20.1 / 21.0 | 19.7 / 19.9 |
| 10,000 | Main thread (% of one core) | 13.1 / 13.2 | 10.7 / 13.3 |
| 100,000 | First render (ms) | 53.8 / 66.2 | 45.6 / 51.0 |
| 100,000 | 30 Hz rAF interval (ms) | 16.7 / 16.7 | 16.7 / 16.7 |
| 100,000 | Last update to verified render (ms) | 21.7 / 22.5 | 19.6 / 23.0 |
| 100,000 | Main thread (% of one core) | 13.9 / 14.1 | 11.6 / 11.9 |

[Six-study raw trials](../benchmarks/results/six-studies-raw.json) · [Six-study statistics](../benchmarks/results/six-studies-summary.json)
