Public StockCharts ChartSchool worked-example spreadsheets (downloaded 2026-12-06 without login, cached formula values exported to CSV unchanged).
Base: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/
- cs-rsi.xls  technical-indicators/relative-strength-index-rsi  (RSI 14, Wilder)
- cs-adx.xls  technical-indicators/average-directional-index-adx (TR, +DM/-DM, TR14/DM14 Wilder sums, +DI/-DI, DX, ADX 14)
- cs-soo.xls  technical-indicators/stochastic-oscillator-fast-slow-and-full (%K 14)
- cs-percentr.xls technical-indicators/williams-r (%R 14)
- cs-cci.xls  technical-indicators/commodity-channel-index-cci (CCI 20; sheet CCI)
- cs-cmf.xls  technical-indicators/chaikin-money-flow-cmf (CMF 20)
- cs-movavg.xls technical-overlays/moving-averages-simple-and-exponential (SMA 10, EMA 10 SMA-seeded)
- cs-bbands.xls technical-overlays/bollinger-bands (20, 2; population stddev)
ATR page has no spreadsheet (image only) — not included.

These CSV files are byte-for-byte copies of the owner-provided cached formula exports. SHA256.json records those exact bytes. Tests do not recalculate expected values or require an XLS parser.

- Column indices/defaults/warm-up indices/tolerances: cases.mjs. Dates are Excel serial UTC days; absent fields remain NaN.
- Stochastic/Williams sheets omit the first13 close values; high/low window + the provided current close suffice. Do not fill missing close/open/volume cells.
- ADX: fourteen initial changes (row0 has no TR/DM), smoothed sums /14 equal RMA; compare +DI/-DI/DX from index14 and ADX from index27, all cached rows.
- Bollinger: population sigma; cached "BandWidth" is absolute upper-minus-lower. BBMETRICS is normalized percent; the test converts its units explicitly and labels external-diff-documented.
- Standard absolute tolerances1e-10, CCI1e-9, CMF1e-12. These reflect retained cached double precision (not display rounding); CCI subtraction cancellation is the largest observed residual.
- Attribution: StockCharts ChartSchool; owner downloaded publicly without login on 2026-12-06. Tests are offline and do not scrape TradingView.
