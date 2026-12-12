# Reproduce the embedding benchmark

Historical comparisons need local builds from the matching releases. Before running them, place the corresponding standalone HTML or direct module in its named `benchmarks/direct/reference-*` fixture directory. The regular build and unit tests use the current sources.

## Three-library history benchmark

To inspect the [archived measurements](../docs/perf/history.json) offline, run `node benchmarks/history/summary.mjs`. See [the protocol and limits](../docs/performance.md#three-library-history-benchmark) before interpreting the results.

For a new run, build Lumen as described in [Getting started](../docs/getting-started.md). Then run the following from the repository root with Chromium available to Playwright.

```sh
npm ci --prefix benchmarks
node benchmarks/history/run.mjs
node benchmarks/history/summary.mjs benchmarks/local-history-<timestamp>.json
```

Use the filename printed by the runner in the last command. Add `--smoke` to the run command to exercise one small case per engine. Smoke files are intentionally ineligible for a full summary.

This optional test requires network access to [TradingView's JSFiddle starter](https://jsfiddle.net/TradingView/8301r7nc/) and its chart assets. It uses a fresh browser context with no account, no saves and a synthetic in-memory datafeed. It runs a test widget in the starter's preview. Only measurements and hashes are written to the local report. The runner does not ship Advanced Charts, read a private checkout or change browser security settings. The two local libraries use requests fulfilled directly from their installed assets. Allow enough memory for one million objects per engine.

The starter can change. Compare the version strings, asset digests, Node version and browser build before comparing runs. A failure to load the starter or verify its ranges invalidates the run. No live benchmark runs as part of `npm test`.

## Reproduce the rc.4 gate

Install the benchmark dependencies with `npm ci --prefix benchmarks`. Use the same Chrome build and display conditions throughout. For the cold gate run `node benchmarks/direct/reproduce.mjs` twice. Keep both windows and every sample, then run `node benchmarks/direct/reproduce.mjs --cpu-pairs` once for the 12 adjacent pairs against rc.2.

To measure rendering separately from callback scheduling use the following commands. Each diagnostic uses a new output directory. The cold diagnostic uses 18 rounds and the separate Canvas trace uses six. Raw results from the original signed Chrome are under `benchmarks/results/0.6.2-rc.4/`.

    node benchmarks/direct/profile-cold.mjs dist/direct.mjs benchmarks/direct/reference-0.6.2-rc.2/direct.mjs
    PHASE_TRACE=1 PHASE_CANVAS=1 PHASE_TRIALS=6 node benchmarks/direct/profile-cold.mjs dist/direct.mjs benchmarks/direct/reference-0.6.2-rc.2/direct.mjs
    python3 benchmarks/direct/analyze-canvas.py benchmarks/<new-trace-directory>

## Direct mount, legacy iframe and Lightweight Charts

From the repository root on macOS with Node 22 and Chrome installed, run the following commands. The script uses the current direct module, the frozen 0.5.1 iframe assets, Lightweight Charts 5.3.0 and the predeclared three-way order. Results and traces go into a fresh directory under `benchmarks/local-direct-*`. The chart lookup is scoped to the new shadow root for the direct mount. The real candle pixels, final time, range, startup clock, worker cadence and pointer input are checked in all three groups.

    npm ci --prefix benchmarks
    node benchmarks/direct/reproduce.mjs

To repeat the two-window 10k acceptance check, run `reproduce.mjs` twice consecutively. Check both medians against the concurrent Lightweight Charts median. Each must use at most 80% of that median. Each invocation starts new Chrome processes and uses the same predeclared ordering. Run the diagnostic separately to keep instrumentation out of the acceptance test.

    node benchmarks/direct/profile-cold.mjs

The diagnostic runs 18 balanced, interleaved rounds of the shipped module, the archived 0.6.0 direct module and the same Lightweight Charts build. The optional first and second CLI arguments override the direct module paths. Per-trial timestamps for import, construction, style reads, data transfer, formatter initialization and the two frame callbacks are saved to a fresh `benchmarks/local-phases-*` directory.

## Split initial chart drawing from animation frame scheduling

Each run below opens one Chrome session and interleaves the three builds on independent cold pages. Use the first command for the 18 balanced rounds of rc.1, 0.6.1, and Lightweight Charts. The second command measures the pixel-verified first Canvas command batch and the corresponding main-thread trace clock, using six balanced rounds per build. Each writes to a fresh directory reported at startup. Pass that directory to the analysis script. For the current candidate versus rc.1 and Lightweight Charts, omit the two module arguments.

    node benchmarks/direct/profile-cold.mjs benchmarks/direct/reference-0.6.2-rc.1/direct.mjs benchmarks/direct/reference-0.6.1/direct.mjs
    PHASE_TRACE=1 PHASE_CANVAS=1 PHASE_TRIALS=6 node benchmarks/direct/profile-cold.mjs benchmarks/direct/reference-0.6.2-rc.1/direct.mjs benchmarks/direct/reference-0.6.1/direct.mjs
    python3 benchmarks/direct/analyze-canvas.py benchmarks/<new-trace-directory>

The browser version and every tested module hash are recorded. The formal first-render clock ends at the timestamp supplied by the second qualifying rAF. The diagnostic separately records callback execution time, actual Canvas work, and registration delays. Drawing can occur between registration and callback entry, so those intervals overlap.

## Real-time CPU and frame cadence

After installing the benchmark dependencies, run the following commands separately. The feed diagnostic compares two direct modules with an idle rAF loop and with a Worker delivering the same 36 updates to a page without a chart. It writes every measurement in a fresh directory. It is separate from the uninstrumented three-engine acceptance run above.

    node benchmarks/direct/reproduce.mjs --cpu-pairs
    node benchmarks/direct/profile-feed.mjs
    node benchmarks/direct/pixel-regression.mjs benchmarks/direct/reference-0.6.1 dist/direct.mjs

The `--cpu-pairs` mode replays the frozen 12 adjacent 100k pairs of the current module and 0.6.2-rc.2. Each build runs first six times. The output is a fresh `local-direct-*` directory containing the raw frames and CPU measurements.

To reproduce the archived 0.6.0 to 0.6.1 diagnosis, pass `benchmarks/direct/reference-0.6.1/direct.mjs` and then `benchmarks/direct/reference-0.6.0/direct.mjs` to `profile-feed.mjs`. The pixel comparison exercises both price/volume and the six default studies. Set `CHROME_CHANNEL=chrome` to select the installed stable browser for that check.

## Iframe benchmark


Run these commands from the repository root with Node 22 and Google Chrome installed. Dependencies for the reference implementation are isolated in the benchmark directory.

    npm ci --prefix benchmarks
    LUMEN_DIR="$PWD" BENCH_DEPS="$PWD/benchmarks" BENCH_PREFIX=local- node benchmarks/run.mjs
    node benchmarks/summarize.mjs benchmarks/local-raw.json benchmarks/local-summary.json

This harness mounts both published embedding paths in headless Chrome with a fresh page per trial. Both receive identical deterministic one-minute OHLCV, then 36 updates at 30 Hz (24 latest-bar replacements and 12 appends). Initial views cover 116 bars on a 1000 × 480 surface at DPR 1. The same drag and wheel inputs run against both charts. The harness verifies that the visible range changes, the final price/time matches and the canvas contains candles of both directions.

Five interleaved trials run for each engine with 10,000 and 100,000 history bars. Cold local gzip delivery is included in mount time; dataset generation is outside that timer. Results store actual browser and system versions, runtime asset hashes, errors, all individual timings and the visible result. rAF intervals measure browser scheduling; task CPU and renderer RSS come from independent trace runs. Five-observation P95 is the maximum observation. See the [product performance notes](../docs/performance.md).

The competition fixture uses [TradingView Lightweight Charts](https://www.tradingview.com/) under the accompanying [license](licenses/lightweight-charts/LICENSE) and [notice](licenses/lightweight-charts/NOTICE).

## Trace and renderer RSS

To repeat the separate three-run trace experiment on macOS, first run the five normal trials above. The trace runner checks the SHA-256 of every served asset against that run and writes into a separate directory.

    cp benchmarks/local-raw.json benchmarks/raw.json
    LUMEN_DIR="$PWD" BENCH_DEPS="$PWD/benchmarks" TRACE_OUT="$PWD/benchmarks/local-trace" node benchmarks/trace/run-trace.mjs
    node benchmarks/trace/summarize-trace.mjs benchmarks/local-trace

Renderer RSS is an operating-system sample of the active renderer process after first render. Main-thread CPU between commits is derived from the Chrome trace thread clock. The two measures are independent of JS heap and display refresh cadence.

## Default six-study workspace

Run the Lumen-only workload from the project root after installing the benchmark dependencies above. It leaves all six indicator panes enabled, verifies their initial and final values independently, and checks which panes fit or require chart-internal scrolling at the fixed size.

    node benchmarks/six-studies/run.mjs
    node benchmarks/six-studies/summarize.mjs

Its raw samples and summary are written to the six-studies directory. The original head-to-head workload above selects price and volume only.
