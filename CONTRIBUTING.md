# Contributing to Lumen

Start with the [offline demo and example directory](docs/getting-started.md), then find the [public API](docs/api.md) or owning module. Please read the [code of conduct](CODE_OF_CONDUCT.md) and use the [security policy](SECURITY.md) for sensitive reports.

## Development checkout

Install Node.js 22 (22.4 or newer), npm, Python 3 and stable Rust with Cargo. From the checkout root run:

```sh
rustup target add wasm32-unknown-unknown
npm ci && npm run build && npm test
node tools/check-pine-corpus.mjs
npm pack --offline --dry-run --ignore-scripts
```

The build compiles the small Rust/WASM bar-aggregation module from `src/lib.rs` with the Cargo lockfile, then bundles the standalone page, styles, modules and workers into `dist/`. Run `npm start` and open [the standalone workspace](http://127.0.0.1:4173/dist/index.html). The npm package includes the built runtime. Packing reads the existing build.

`lib/` contains the public JavaScript entry points and `src/` contains their implementation. The optional comparison harness in `benchmarks/` has its own dependency lockfile.

To build with an AI coding assistant, ask it to check the prerequisites, run the commands above from the checkout root, and report the test count and any failing command. No publishing credentials are needed.

For declaration changes, an existing TypeScript compiler can also check the consumer example:

```sh
tsc --noEmit --strict --module NodeNext --moduleResolution NodeNext --target ES2022 --lib ES2022,DOM tests/public-api49.mts
```

For a local bundler-only check, set `LUMEN_WASM` to an existing compatible engine binary. The optional browser suites need the pinned Playwright and a compatible Chromium installation; the optional live demo connects to upstream providers.

## Reproduce the README media

Start the local preview with `npm start` in one terminal. From the checkout root, run the following in a second terminal with Playwright and its Chromium available. Set `LUMEN_CHROMIUM` to select an existing browser executable. Image conversion uses Python with Pillow. Video conversion uses a local FFmpeg with palette filters and the libx264 encoder.

```sh
node tools/gallery-capture.mjs
python3 scripts/media/optimize-gallery.py
node tools/record-demo.mjs
bash scripts/media/make-gifs.sh
```

The following output paths are relative to `tools/`. Gallery capture writes both languages at 960×600 to `gallery-src/`. Check `gallery-results.json` before conversion. The optimizer verifies the capture against `docs/gallery/tiles.json`, writes the 480×300 PNGs to `docs/gallery/` and records their paths, dimensions and sizes in its manifest. Wallet fills in the demo are synthetic. The market screenshots use recorded bars, archived snapshots or local provider fixtures.

The recorder writes four WebM files to `demo-video-raw/` and the interaction timeline to `demo-video/results.json`. The converter produces the English and Chinese desktop and mobile GIFs and MP4s under `docs/demo/`. Both converters accept input and output directories as optional positional arguments.

Run `node scripts/gen-perf-chart.mjs` to reproduce the light and dark comparison figures from the checked-in rc.48 measurements. Gallery, demo and benchmark artwork are excluded from the npm package.

## What to include in a change

- Indicators: compare expected values, warm-up, append and tail replacement. Document inputs and units.
- Datafeeds and plugins: exercise validation, unsubscribe, failed setup and disposal. Use synthetic or recorded input and label its provenance.
- Renderer and UI: exercise the original user action, keyboard focus and narrow viewports. Record the browser, fixture and timing metric for performance claims. [Measurement scopes](docs/performance.md#rc48-desktop-comparison)
- Public API: update runtime, declarations, docs and both language entry pages together. Check the named exports and packed contents from a consumer's perspective.

## Third-party data plugins

Plugins that draw data from an outside service (sentiment, on-chain metrics, news counts and similar) are welcome as examples:

- Put them under `examples/plugins/` and draw through the public plugin API, for example `api.addMarkers()` as in [session-highlight.mjs](examples/plugins/session-highlight.mjs). Do not reuse wallet-trade markers for non-trade data.
- Start with a fixture-only pull request: a small synthetic fixture that anyone can run offline, covering both an ordinary case and the case the plugin highlights.
- A live provider connection is optional and must be opt-in. Keep API keys and other credentials out of the repository.
- Document how the plugin derives its signal and how each data point is matched to a candle. If the data only makes sense on some intervals (for example daily counts on 1D), clear the overlay on the others.

For a bug report, include the version, minimal reproduction, expected result and observed result. Remove private data and credentials. For a pull request, list checks actually run and any browser or platform coverage still needed.
