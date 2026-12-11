# Public indicators · rc.29 — 100 distinct algorithms

Import the registry from `lumen-ohlcv` (iframe SDK) or `lumen-ohlcv/direct` (direct renderer). The latter also exports `mountChart`. No plugin dependency or compilation step is needed. TypeScript declarations ship in `types/` with conditional `types` exports.

```js
import {mountChart, registerIndicator, listIndicators, loadBuiltinIndicators} from 'lumen-ohlcv/direct';
const chart = mountChart(document.querySelector('#chart'), {
  label:'ETH', drawingScope:'my-eth-chart', initialPanes:[]
});
chart.setData(realCandles); // UTC milliseconds, ordered unique OHLCV
const sma = chart.indicators.add('SMA', {period:20, source:'close'});
chart.indicators.add('BOLL', {period:20, deviation:2});
chart.indicators.add('RSI', {period:14});
chart.indicators.update(sma, {period:50}); // partial parameter edit
chart.indicators.list(); // [{key, id, params}], detached snapshots
chart.indicators.remove(sma);
listIndicators(); // currently registered definitions; initially 10 built-ins
await loadBuiltinIndicators(); // load all 100; also automatic on picker open
const hma = chart.indicators.add('HMA', {period:20}); // key returns synchronously
await chart.indicators.ready(); // deferred definitions/parameter validation complete
```

## Registry and definitions

`registerIndicator(def)` validates and registers a definition, returning its id. Duplicate ids throw; unregister the old definition explicitly to replace it. `unregisterIndicator(id)` returns whether the id existed. Removing a definition hides its active instances; saved selections are retained so registering the definition again restores them. Register custom code on every page load, before mounting when possible. Registrations are in memory; functions are never serialized into localStorage or evaluated from text.

The SDK and direct renderer share one registry within a JavaScript realm. An SDK-created same-origin iframe receives the host's definitions through a function bridge; later registrations are synchronized too. Register definitions in the host, not by editing the embedded document. The iframe SDK retains its existing `setData`, `update`, `setTrades`, `setMetrics`, `destroy` API; `chart.indicators` is the direct renderer API. The picker works in both renderers.

| Definition field | Contract |
| --- | --- |
| `id`, `name`, `shortName?` | Unique stable id (letter, then letters/digits/`_ . -`); display labels. |
| `category?`, `description?`, `aliases?` | Optional category/description text and string-array aliases for catalog grouping and fuzzy search. |
| `pane` | `overlay` shares the candle price scale; `separate` owns a pane. Collected OI and funding retain their independent panes. |
| `inputs` | Array of `{key,label,type,default,min?,max?,step?}`. Types: `number`, `source`, `color`, `boolean`. Number bounds/step are checked. Source is `open`, `high`, `low`, `close`, or `volume`. |
| `outputs` | Array of `{key,label,style,color}`. Styles: `line`, `histogram` (zero-based), `area` (zero-based), `band`. A `band` fills between its array and the **following output**; both edges are drawn. Colors accept chart token names (e.g. `accent`, `study-2`), hex, rgb or hsl. An output color may also name a declared `color` input, so editing that input changes its rendering. |
| `precision?` | 0–12 decimals for registered-instance legends and pane ticks; defaults to 2. Volume/OBV use the shared compact amount formatter. |
| `range?` | `{min,max}` fixes the separate-pane scale, or `auto` (default) fits visible finite samples with padding. |
| `levels?` | Array of `{value,label}` reference levels in the separate pane. |
| `compute(ctx)` | Synchronous pure calculation returning `{[outputKey]: number[] or typed array}` with exactly `ctx.length` values per output. Use `NaN` during warmup or for missing values; Infinity/undefined are rejected. |
| `update?(ctx,i)` | Optional incremental calculation for a replaced final bar or appended bar. Return full arrays, a scalar per output for index `i`, or mutate `ctx.outputs` and return nothing. Replacements must be idempotent. |

Errors include the indicator id and field, e.g. `Indicator SMA: inputs.period is outside min/max`. Unknown parameters, duplicate output keys, invalid ranges and malformed compute output all throw. Custom compute functions are trusted application JavaScript, not sandboxed plugins. Keep them synchronous and bounded; exceptions surface with the indicator id.

## Calculation context and live updates

`ctx.open(i)`, `high(i)`, `low(i)`, `close(i)`, `volume(i)` and `time(i)` read the real input columns. `time` returns UTC Unix milliseconds. `ctx.length` is the computed prefix length; `ctx.index` is its final index. Read indices from 0 through `length-1`. `ctx.params` contains validated defaults plus overrides; `ctx.volumeBasis` is `base` or `quote`.

`ctx.state` is per-instance scratch state. `ctx.outputs` holds the last outputs for incremental use. Both reset on a full history replacement, parameter edit or earlier correction. If several new bars arrive together, `update` is called in index order with prefix lengths. Without `update`, the runner safely recomputes the full series. Crosshair movements and redraws reuse the cached results. Never mutate source candles or assume missing time buckets have been filled.

Built-ins use the existing study cache, including rollback-safe smoothing accumulators for repeated last-bar replacements. EMA seeds with a period-length SMA; RSI uses Wilder gain/loss smoothing; MACD uses SMA-seeded EMAs and a 9-period EMA signal; Bollinger uses population standard deviation. Initial unavailable samples remain `NaN`.

## Built-in catalog: exactly 100

**100 distinct algorithms** = 10 synchronous originals + 45 earlier deferred definitions + 45 new category-loaded definitions. Output lines, NVI/PVI twins, parameter presets and aliases are not extra indicators. All definitions use the same public registry/runner/validation path.

| ID / name | Category | Pane | Params / defaults | Outputs | Formula / reference |
|---|---|---|---|---|---|
| `SMA` 简单移动平均 SMA | 移动平均 | overlay | period:20, source:close | value (line) | Σ source / n · [CS] |
| `EMA` 指数移动平均 EMA | 移动平均 | overlay | period:20, source:close | value (line) | SMA seed, α=2/(n+1) · [CS] |
| `VWAP` 成交量加权均价 VWAP · UTC | 成交量 | overlay | none | value (line) | Σ typical×baseVolume / Σ baseVolume; UTC-day reset · [CS] |
| `BOLL` 布林带 Bollinger Bands | 通道与带 | overlay | period:20, deviation:2, source:close | upper (band), lower (line), middle (line) | SMA ± deviation×population σ · [CS] |
| `RSI` 相对强弱 RSI | 动量与振荡 | separate | period:14, source:close | value (line) | 100−100/(1+Wilder gains/losses) · [RSI] |
| `MACD` MACD | 动量与振荡 | separate | fast:12, slow:26, signal:9, source:close | macd (line), signal (line), histogram (histogram) | EMA(fast)−EMA(slow), EMA(signal), difference · [CS] |
| `VOL` 成交量 Volume + MA | 成交量 | separate | period:20 | volume (histogram), average (line) | Real bar volume + SMA(volume) · [CS] |
| `STOCH` 随机指标 Stochastic | 动量与振荡 | separate | none | k (line), d (line) | 100×(C−LL14)/(HH14−LL14), SMA3 D · [CS] |
| `ATR` 平均真实波幅 ATR | 波动率 | separate | period:14 | value (line) | Wilder mean of true range; first TR=H−L · [CS] |
| `OBV` 能量潮 OBV | 成交量 | separate | none | value (line) | Σ sign(ΔC)×volume, starts 0 · [CS] |
| `VPVR` 可见区间成交量分布 VPVR | 成交量 | overlay | rows:24, valueArea:70, dockLeft:false | value (line) | Visible low/high bins; uniform OHLCV volume allocation; POC + contiguous 70% VA (bar estimate, not tick profile) · [TV-reference] |
| `AVWAP` 锚定 VWAP · 点击选起点 | 成交量 | overlay | anchor:0 | value (line) | Σ HLC3×baseVolume / Σ baseVolume since anchor UTC milliseconds · [TV-reference] |
| `ZIGZAG` ZigZag · 收盘反转 | 趋势 | overlay | deviation:5 | value (line) | Close reversal threshold, confirmed extrema + provisional endpoint; repainting · [TV-reference] |
| `VORTEX` 涡旋 Vortex | 趋势 | separate | period:14 | plus (line), minus (line) | Σ abs(H−prior L)/Σ TR and Σ abs(L−prior H)/Σ TR · [TV-reference] |
| `ELDER` 艾尔德力量 Elder-Ray | 趋势 | separate | period:13 | bull (histogram), bear (histogram) | High−EMA(C) and Low−EMA(C) · [TV-reference] |
| `FISHER` 费雪变换 Fisher | 动量与振荡 | separate | period:9 | value (line), signal (line) | Smoothed/clamped HL2 range position → atanh + recursive smoothing; previous Fisher signal · [TV-reference] |
| `ALMA` Arnaud Legoux MA | 移动平均 | overlay | period:9, offset:0.85, sigma:6 | value (line) | Gaussian-weighted close window with offset/sigma · [TV-reference] |
| `KAMA` Kaufman 自适应均线 | 移动平均 | overlay | period:10, fast:2, slow:30 | value (line) | Efficiency ratio → squared fast/slow smoothing constant; close seed at first full ER · [TV-reference] |
| `LINREG` 线性回归通道 | 通道与带 | overlay | period:20, deviation:2 | value (line), upper (band), lower (line) | OLS close fit over period; parallel residual σ bands over the most recent visible window · [TV-reference] |
| `DPO` 去趋势价格 DPO | 动量与振荡 | separate | period:20 | value (line) | C[i−floor(n/2)−1] − SMA(C,n), uncentered (no future samples) · [TV-reference] |
| `PPO` 百分比价格振荡 PPO | 动量与振荡 | separate | fast:12, slow:26, signal:9 | value (line), signal (line) | 100×(EMAfast/EMAslow−1), EMA signal · [TV-reference] |
| `TSI` 真实强弱 TSI | 动量与振荡 | separate | fast:13, slow:25 | value (line) | 100×double EMA(change)/double EMA(abs(change)) · [TV-reference] |
| `CMO` Chande 动量振荡 CMO | 动量与振荡 | separate | period:14 | value (line) | 100×(Σ gains−Σ losses)/(Σ gains+Σ losses) · [TV-reference] |
| `BOP` 多空力量平衡 BOP | 趋势 | separate | none | value (line) | (close−open)/(high−low), 0 when flat · [TV-reference] |
| `EMV` 简易波动 EMV | 成交量 | separate | period:14 | value (line) | SMA(midpoint change × range × 1e8 / baseVolume) · [TV-reference] |
| `FORCE` 力量指数 EFI | 成交量 | separate | period:13 | value (line) | EMA((close−prior close)×baseVolume) · [TV-reference] |
| `CHAIKIN` Chaikin 振荡 | 成交量 | separate | fast:3, slow:10 | value (line) | EMAfast(ADL)−EMAslow(ADL) · [TV-reference] |
| `CHOP` 震荡指数 Choppiness | 趋势 | separate | period:14 | value (line) | 100×log10(Σ TR/(highest−lowest))/log10(period) · [TV-reference] |
| `RVI` 相对活力 RVI | 动量与振荡 | separate | period:10 | value (line), signal (line) | SMA(1:2:2:1 weighted C−O)/SMA(weighted H−L), 1:2:2:1 signal · [TV-reference] |
| `WMA` 加权移动平均 WMA | 移动平均 | overlay | period:20, source:close | value (line) | Σ j×source / Σ j, weights 1…n · [CS] |
| `HMA` Hull 移动平均 HMA | 移动平均 | overlay | period:20, source:close | value (line) | WMA⌊√n⌋(2×WMA⌊n/2⌋−WMAn) · [Hull] |
| `DEMA` 双重指数均线 DEMA | 移动平均 | overlay | period:20, source:close | value (line) | 2×EMA−EMA² · [CS] |
| `TEMA` 三重指数均线 TEMA | 移动平均 | overlay | period:20, source:close | value (line) | 3×EMA−3×EMA²+EMA³ · [CS] |
| `VWMA` 成交量加权均线 VWMA | 移动平均 | overlay | period:20, source:close | value (line) | Σ source×baseVolume / Σ baseVolume over n · [CS] |
| `KELT` 肯特纳通道 Keltner | 通道与带 | overlay | period:20, atrPeriod:20, multiplier:2 | upper (band), lower (line), middle (line) | EMA(close) ± multiplier×Wilder ATR · [CS] |
| `DONCH` 唐奇安通道 Donchian | 通道与带 | overlay | period:20 | upper (band), lower (line), middle (line) | HHn, LLn, midpoint · [CS] |
| `ICHIMOKU` 一目均衡表 Ichimoku | 通道与带 | overlay | conversion:9, base:26, span:52 | conversion (line), base (line), spanA (band), spanB (line), lagging (line) | HH/LL midpoints 9/26/52; Senkou A/B +26 / Chikou −26; raw source-index values · [Ichimoku] |
| `SUPER` 超级趋势 Supertrend | 趋势 | overlay | period:10, multiplier:3 | up (line), down (line) | ATR final upper/lower bands with previous-close trend flip · [CS] |
| `SAR` 抛物线转向 Parabolic SAR | 趋势 | overlay | acceleration:0.02, maximum:0.2 | value (line) | SARprev+AF×(EP−SARprev); prior-two extreme clamp/reversal · [SAR] |
| `PIVOT` 标准枢轴 Pivot · UTC 日/周 | 支撑与阻力 | overlay | method:0, weekly:false | pivot (line), r1 (line), s1 (line), r2 (line), s2 (line), r3 (line), s3 (line), r4 (line), s4 (line), r5 (line), s5 (line) | P=(H+L+C)/3, classic R1–R3/S1–S3 of prior UTC day · [CS] |
| `STOCHRSI` 随机相对强弱 StochRSI | 动量与振荡 | separate | rsiPeriod:14, period:14, k:3, d:3 | k (line), d (line) | RSI window position 0–100, SMA k/d · [CS] |
| `CCI` 顺势指标 CCI | 动量与振荡 | separate | period:20 | value (line) | (typical−SMA)/(0.015×mean absolute deviation) · [CS] |
| `WR` 威廉指标 Williams %R | 动量与振荡 | separate | period:14 | value (line) | −100×(HH−C)/(HH−LL) · [CS] |
| `ROC` 变动率 ROC | 动量与振荡 | separate | period:12, source:close | value (line) | 100×(source/source[n]−1) · [CS] |
| `MOM` 动量 Momentum | 动量与振荡 | separate | period:10, source:close | value (line) | source−source[n] · [CS] |
| `AO` 动量震荡 Awesome Oscillator | 动量与振荡 | separate | fast:5, slow:34 | value (histogram) | SMA5(HL2)−SMA34(HL2) · [CS] |
| `TRIX` 三重平滑变动率 TRIX | 动量与振荡 | separate | period:15, source:close | value (line) | 100×(EMA³/EMA³prev−1) · [TRIX] |
| `UO` 终极振荡 Ultimate Oscillator | 动量与振荡 | separate | fast:7, middle:14, slow:28 | value (line) | 100×(4×BP/TRfast+2×BP/TRmiddle+BP/TRslow)/7 · [UO] |
| `ADX` 趋向指标 ADX / DMI | 趋势 | separate | period:14 | adx (line), plus (line), minus (line) | Wilder TR/±DM → ±DI, Wilder mean(DX) · [ADX] |
| `AROON` 阿隆 Aroon | 趋势 | separate | period:25 | up (line), down (line) | 100×(n−barsSinceExtreme)/n over n+1 observations · [CS] |
| `HV` 历史波动率 Historical Volatility | 波动率 | separate | period:20, annualization:252, source:close | value (line) | 100×sample σ(log returns)×√annualization · [Fidelity] |
| `BBMETRICS` 布林 %B / Bandwidth | 波动率 | separate | period:20, deviation:2, source:close | percentB (line), bandwidth (line) | %B=(C−lower)/(upper−lower); bandwidth=100×width/abs(SMA) · [CS] |
| `MFI` 资金流量指标 MFI | 成交量 | separate | period:14 | value (line) | 100×positive money flow / total directional money flow · [CS] |
| `CMF` 蔡金资金流 Chaikin Money Flow | 成交量 | separate | period:20 | value (line) | Σ CLV×baseVolume / Σ baseVolume · [CS] |
| `ADL` 累积派发 Accumulation / Distribution | 成交量 | separate | none | value (line) | Cumulative CLV×baseVolume · [CS] |
| `RMA` Wilder 平滑均线 RMA | 移动平均 | overlay | period:14, source:close | value (line) | SMA seed, then RMA += (price−RMA)/n · [source](https://www.tradingview.com/support/solutions/43000591343-smoothed-moving-average/) |
| `MCGINLEY` McGinley Dynamic 动态均线 | 移动平均 | overlay | period:14, k:0.6, source:close | value (line) | MD += (price−MD)/(k×n×(price/MD)^4), k=.6; SMA seed · [source](https://www.tradingview.com/support/solutions/43000589175-mcginley-dynamic/) |
| `ZLEMA` 零延迟 EMA ZLEMA | 移动平均 | overlay | period:20, source:close | value (line) | EMA(2×price−price[floor((n−1)/2)],n) · Ehlers & Way, Zero Lag (Technical Analysis of Stocks & Commodities, Nov 2010): EMA of lag-compensated price |
| `TWAP` 时间加权均价 TWAP · UTC | 移动平均 | overlay | none | value (line) | UTC-day observed-time integral with previous-close hold / elapsed time · [source](https://www.tradingview.com/support/solutions/43000692939-time-weighted-average-price/) |
| `MEDIAN` 滚动中位数 Median | 移动平均 | overlay | period:21, source:close | value (line) | Window order statistic; even windows average two middle observations · [source](https://www.tradingview.com/support/solutions/43000644897-median/) |
| `ALLIGATOR` Williams Alligator 威廉鳄鱼 | 移动平均 | overlay | jaw:13, teeth:8, lips:5, jawShift:8, teethShift:5, lipsShift:3 | jaw (line), teeth (line), lips (line) | Wilder(HL2,13/8/5), display offsets +8/+5/+3 · [source](https://www.tradingview.com/support/solutions/43000592305-williams-alligator/) |
| `CHOPZONE` 震荡区域 Chop Zone | 趋势 | separate | ema:34, period:30 | value (line) | Normalized EMA-angle zones at .71/2.14/3.57/5 degrees · [source](https://www.tradingview.com/support/solutions/43000589111-chop-zone/) |
| `CORREL` 相关系数 Correlation / Trend Strength | 趋势 | separate | period:20, lag:1, timeTrend:false | value (line) | Pearson close vs close[lag], or vs time index · [source](https://www.tradingview.com/support/solutions/43000730926-trend-strength-index/) |
| `LRSLOPE` 线性回归斜率 Linear Regression Slope | 趋势 | separate | period:14 | value (line) | OLS covariance(time,price)/variance(time) · Ordinary least squares: slope = covariance(time,price) / variance(time); see NIST Engineering Statistics Handbook, section 4.1.4 |
| `BBTREND` 布林趋势 BBTrend | 趋势 | separate | fast:20, slow:50, deviation:2 | value (histogram) | 100×(abs(shortLower−longLower)−abs(shortUpper−longUpper))/shortMiddle · [source](https://www.tradingview.com/support/solutions/43000726749-bbtrend/) |
| `ER` Kaufman 效率比 Efficiency Ratio | 趋势 | separate | period:10 | value (line) | abs(C−C[n])/Σ abs(ΔC) · Perry Kaufman, Trading Systems and Methods: efficiency ratio = absolute net change / sum of absolute changes |
| `VHF` 垂直水平过滤 VHF | 趋势 | separate | period:28 | value (line) | (maxClose−minClose)/Σ abs(ΔC) · Tushar Chande, The New Technical Trader (1994): Vertical Horizontal Filter |
| `ENVELOPES` 均线包络 Envelopes | 通道与带 | overlay | period:20, percent:2, source:close | upper (band), lower (line), middle (line) | SMA × (1 ± percent/100) · Percentage moving-average envelopes: SMA × (1 ± percentage/100); TradingView Envelope (ENV), Built-in Indicators Help Center |
| `STDERR` 标准误差带 Standard Error Bands | 通道与带 | overlay | period:21, multiplier:2 | upper (band), lower (line), middle (line) | OLS endpoint ± multiplier × residual SE × sqrt(mean-response leverage) · NIST Engineering Statistics Handbook, linear regression mean-response standard error: residualVariance × [1/n + (x−meanX)^2/Sxx] |
| `CKSTOP` Chande Kroll Stop | 通道与带 | overlay | period:10, stopPeriod:9, multiplier:1 | short (line), long (line) | Secondary extrema of HH−ATR×m and LL+ATR×m · [source](https://www.tradingview.com/support/solutions/43000589105-chande-kroll-stop/) |
| `VSTOP` 波动率止损 Volatility Stop | 通道与带 | overlay | period:20, multiplier:2 | up (line), down (line) | Monotone ATR stop per trend; flip on price crossing · [source](https://www.tradingview.com/support/solutions/43000594676-volatility-stop/) |
| `CHANDELIER` 吊灯止损 Chandelier Exit | 通道与带 | overlay | period:22, multiplier:3 | long (line), short (line) | HH−ATR×m / LL+ATR×m · [source](https://www.tradingview.com/support/solutions/43000773013-chandelier-exit/) |
| `CRSI` Connors RSI 康纳斯相对强弱 | 动量与振荡 | separate | rsiPeriod:3, streakPeriod:2, rankPeriod:100 | value (line) | Mean of Wilder RSI(C), RSI(streak), strict prior-ROC percent rank · [source](https://www.tradingview.com/support/solutions/43000502017-connors-rsi-crsi/) |
| `COPPOCK` Coppock Curve 科波克曲线 | 动量与振荡 | separate | fast:11, slow:14, period:10 | value (line) | WMA(ROCfast+ROCslow) · [source](https://www.tradingview.com/support/solutions/43000589114-coppock-curve/) |
| `KST` Know Sure Thing 确然指标 | 动量与振荡 | separate | roc1:10, roc2:15, roc3:20, roc4:30, sma1:10, sma2:10, sma3:10, sma4:15, signal:9 | value (line), signal (line) | Σ k×SMA(ROCk), k=1..4; SMA signal · [source](https://www.tradingview.com/support/solutions/43000502329-know-sure-thing-kst/) |
| `STC` Schaff Trend Cycle 沙夫趋势周期 | 动量与振荡 | separate | fast:23, slow:50, period:10, alpha:0.5 | value (line) | EMA difference → stochastic → recursive smooth → stochastic → recursive smooth · [source](https://www.tradingview.com/script/UkWZRgLG-Schaff-Trend-Cycle/) |
| `COG` Ehlers Center of Gravity 重心 | 动量与振荡 | separate | period:10 | value (line), signal (line) | −Σ(j+1)C[i−j]/ΣC; prior value signal · John Ehlers, The CG Oscillator (TASC May 2002; Cybernetic Analysis for Stocks and Futures, 2004): −Σ(j+1)price[j]/Σprice[j] |
| `SMI` Stochastic Momentum Index 随机动量 | 动量与振荡 | separate | period:10, smooth:3, signal:3 | value (line), signal (line) | 200×doubleEMA(C−(HH+LL)/2)/doubleEMA(HH−LL) · [source](https://www.tradingview.com/support/solutions/43000707882-stochastic-momentum-index-smi/) |
| `RCI` Rank Correlation Index 排序相关 | 动量与振荡 | separate | period:9 | value (line) | 100×Spearman average-rank correlation with time (tie-correct) · [source](https://www.tradingview.com/support/solutions/43000765570-rank-correlation-index-rci/) |
| `ACCEL` Accelerator Oscillator 加速振荡 | 动量与振荡 | separate | fast:5, slow:34, period:5 | value (histogram) | AO−SMA(AO) · Bill Williams, Trading Chaos: Accelerator Oscillator = Awesome Oscillator − SMA(AO,5) |
| `PMO` Price Momentum Oscillator 价格动量振荡 | 动量与振荡 | separate | first:35, second:20, signal:10 | value (line), signal (line) | 10×ROC smoothed twice with alpha 2/n; EMA signal · [source](https://www.tradingview.com/support/solutions/43000773010-price-momentum-oscillator-pmo/) |
| `RSIDIV` RSI Divergence 已确认背离 | 动量与振荡 | separate | period:14, left:5, right:5 | bull (histogram), bear (histogram) | Regular price/RSI divergence reported only at right-side confirmation · [source](https://www.tradingview.com/support/solutions/43000589127-rsi-divergence-indicator/) |
| `ADRBARS` Advance/Decline Ratio 单品种涨跌柱 | 动量与振荡 | separate | period:14 | value (line) | Green candles / red candles of current symbol; no market breadth claim · [source](https://www.tradingview.com/support/solutions/43000644914-advance-decline-ratio-bars/) |
| `ADR` 平均日波幅 Average Daily Range · 已收盘 UTC | 波动率 | separate | period:14 | value (line) | Mean completed observed UTC-day high−low ranges · [source](https://www.tradingview.com/support/solutions/43000695003-average-daily-range-adr-indicator/) |
| `MASS` Mass Index 梅斯指标 | 波动率 | separate | ema:9, period:25 | value (line) | Σ EMA(H−L)/EMA(EMA(H−L)) · [source](https://www.tradingview.com/support/solutions/43000589169-mass-index/) |
| `RVOLAT` Relative Volatility Index 相对波动率 | 波动率 | separate | period:10, smooth:14 | value (line) | 100×EMA(up-directed stddev)/(EMA(up)+EMA(down)) · [source](https://www.tradingview.com/support/solutions/43000594684-relative-volatility-index/) |
| `STDDEV` 标准差 Standard Deviation | 波动率 | separate | period:20, source:close | value (line) | Population standard deviation · Population standard deviation: sqrt(mean((x−mean(x))²)); NIST Engineering Statistics Handbook |
| `ULCER` Ulcer Index 溃疡指数 | 波动率 | separate | period:14 | value (line) | RMS percentage drawdown relative to rolling high · [source](https://www.tradingview.com/support/solutions/43000773115-ulcer-index/) |
| `CHAIKINV` Chaikin Volatility 蔡金波动率 | 波动率 | separate | ema:10, period:10 | value (line) | 100×(EMA(H−L)/EMA(H−L)[period]−1) · Marc Chaikin volatility: percentage ROC of EMA(high−low); public range-volatility formula, not ADL Chaikin oscillator |
| `KLINGER` Klinger Oscillator 克林格成交量 | 成交量 | separate | fast:34, slow:55, signal:13 | value (line), signal (line) | EMAfast(VF)−EMAslow(VF), cm/trend volume force; EMA signal · [source](https://www.tradingview.com/support/solutions/43000589157-klinger-oscillator/) |
| `NETVOL` 净成交量 Net Volume · 柱方向估算 | 成交量 | separate | none | value (histogram) | sign(C−prior C) × baseVolume · Net Volume, TradingView Built-in Indicators Help Center: sign(close−previous close) × volume (bar proxy, not tick delta) |
| `PVO` Percentage Volume Oscillator 成交量振荡 | 成交量 | separate | fast:12, slow:26, signal:9 | value (line), signal (line), histogram (histogram) | 100×(EMAfast(V)/EMAslow(V)−1), signal + histogram · [source](https://www.tradingview.com/support/solutions/43000591350-percentage-volume-oscillator-pvo/) |
| `PVT` Price Volume Trend 量价趋势 | 成交量 | separate | none | value (line) | Cumulative (C/prior C−1)×baseVolume · [source](https://www.tradingview.com/support/solutions/43000502345-price-volume-trend-pvt/) |
| `ROLLVWAP` Rolling VWAP 滚动时间加权成交价 | 成交量 | overlay | minutes:1440 | value (line) | Σ HLC3×V / Σ V in the strict observed time window · Public VWAP identity Σ(price×volume)/Σvolume, restricted to (t−window,t]; same HLC3/base-volume convention as existing VWAP |
| `VWRSI` Volume-weighted RSI 成交量加权强弱 | 成交量 | separate | period:14 | value (line) | Wilder(volume-weighted gains)/(gains+losses) · [source](https://www.tradingview.com/script/iy1HNGpU-Volume-Weighted-RSI-VWRSI-2D-Pro/) |
| `VINDEX` Positive / Negative Volume Index 正负量指数 | 成交量 | separate | initial:1000 | nvi (line), pvi (line) | Conditional cumulative price returns on falling/rising volume; NVI/PVI count once · [source](https://www.tradingview.com/support/solutions/43000773005-negative-volume-index-nvi/) |
| `RVOLTIME` Relative Volume at Time 同 UTC 时段相对量 | 成交量 | separate | days:10 | value (line) | Current V / mean of n previous observed UTC-slot volumes · [source](https://www.tradingview.com/support/solutions/43000705489-relative-volume-at-time/) |
| `FRACTALS` Williams Fractals 威廉分形 · 已确认 | 支撑与阻力 | overlay | left:2, right:2 | high (line), low (line) | Strict left/right high/low pivots; confirmation-index outputs · [source](https://www.tradingview.com/support/solutions/43000591663-williams-fractal-indicator/) |
| `AUTOFIB` Confirmed Pivot Fib 枢轴斐波回撤 | 支撑与阻力 | overlay | left:2, right:2 | high (line), r786 (line), r618 (line), r5 (line), r382 (line), r236 (line), low (line) | Latest confirmed high/low pivot pair with public Fibonacci ratios · [source](https://www.tradingview.com/support/solutions/43000589195-pivot-points-high-low/) |
| `DONCHWIDTH` Donchian Width 唐奇安宽度 | 支撑与阻力 | separate | period:20 | value (line) | 100×(HH−LL)/abs(midrange) · Donchian channel width: 100 × (highestHigh−lowestLow) / abs((highestHigh+lowestLow)/2); public normalized range formula |

[TV-reference]: https://www.tradingview.com/support/categories/indicators/

[CS]: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays
[Hull]: https://alanhull.com/the-hull-moving-average/
[Fidelity]: https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/historical-volatility
[Ichimoku]: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/ichimoku-cloud
[SAR]: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/parabolic-sar
[ADX]: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/average-directional-index-adx
[RSI]: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi
[TRIX]: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/trix
[UO]: https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/ultimate-oscillator

### Mathematical conventions and limits

- All undefined warm-up samples are `NaN`, including each multi-output line's own warm-up. EMA seeds with the first full SMA of finite observations. Wilder smoothing uses α=1/n. Original ten calculations retain their existing conventions (ATR starts with H−L at index 0; ADX uses changes from index 1). No empty market buckets are filled. An indicator period counts supplied observations.
- HMA takes integer floor for n/2 and √n (minimum 1), following the original integer-period form. DEMA/TEMA and TRIX seed each nested EMA separately, so their warm-ups are longer than a single EMA. TRIX here is the triple-EMA percentage ROC, with no separate signal output; it is one algorithm.
- **Ichimoku display displacement is supported**: Senkou A/B +26 bars, Chikou −26. Calculations remain source-indexed with normal 9/26/52 warm-ups; a cached display transform adds indicator coordinates only. The last-bar view reserves 26 future slots only when a forward value is defined. Historical viewport clips do not reserve future slots; no future OHLCV candle/trade is generated. Crosshair/receipt inspection remains on real bars. For manually supplied data, declare `intervalMs` so future UTC labels use the intended interval; feed-backed charts supply it automatically. Backtest contexts read raw causal values, not shifted display arrays.
- SAR defaults to acceleration step 0.02, maximum 0.2. It initializes at bar 1 using the first two closes for direction, the previous bar's opposite extreme as SAR and the first two directional extremes as EP. Later projections clamp to the preceding two bars' lows/highs; reversals use the previous EP. A user step above maximum is capped to maximum. Different vendor seeds may differ near the start of a short history.
- Supertrend uses Wilder ATR, final band retention from the previous close, and starts on the upper/down side when its ATR first becomes available; each inactive side is `NaN`. Aroon uses n+1 observations, n elapsed bar intervals, and the most recent tied high/low.
- Classic Pivot uses the **previous observed UTC day's supplied H/L/C**, held throughout the next observed day; no pivots appear for the first day. A partial on-chain window yields partial-day input, never a fabricated complete session. Missing calendar days are skipped.
- Historical Volatility uses log returns, **sample** variance (n−1), percent units and explicit `annualization:252` observations/year by default. This daily-equity convention is not auto-adjusted for crypto or intraday timeframes: set the appropriate observation count yourself. Nonpositive prices have unavailable log returns. This batch chooses HV, not Chaikin Volatility.
- `%B` is a ratio (usually 0–1, allowed outside that range), bandwidth is percent; they share one definition and one pane. Bollinger uses population variance. Constant bands produce %B=0.5 and bandwidth=0 when the middle price is nonzero.
- StochRSI's raw range is scaled 0–100 before K/D SMA smoothing. Zero-range stochastic/RSI-money-flow uses neutral 50. A zero true-range sum leaves Ultimate Oscillator undefined (`NaN`). CCI is 0 on a constant typical-price window; CMF is unavailable with no volume. CLV is 0 where H=L. Price ratios with a zero denominator stay `NaN`.
- VWAP is **UTC-day session anchored**, using typical price and base-volume weights. VWMA is a rolling window, a distinct algorithm. For quote-volume input, base weights are derived using the bar's typical price (the same existing VWAP convention); MFI converts weights back to monetary flow. CMF/ADL use those base weights. These bar-level conversions are not extra swap-level data.

### Lazy catalog and synchronous queue

The original ten definitions are available synchronously. `listIndicators()` lists what is currently registered (initially ten built-ins plus custom definitions). `await loadBuiltinIndicators()` loads/validates all 100 and returns the current registry; it is exported from SDK, direct and the Chart entry. Opening the picker does this automatically, with busy/error/retry states. Serve **all** generated production `direct-*.mjs` siblings.

`const key=chart.indicators.add('HMA',{period:20})` always returns its key synchronously. If the extended catalog is not loaded, it queues the selection and triggers the import; it is persisted immediately. `update(key, params)` and `remove(key)` work while queued. `await chart.indicators.ready()` waits for queued definitions and parameter validation, returning the active instance list. Until loaded, pending rows are not active in `list()` or rendered; no invented values are drawn. Invalid deferred parameters reject `ready()` with the normal indicator id/field error and remain inactive until edited/removed. Already loaded/unknown ids keep synchronous validation. Missing custom definitions stay dormant as before.

Reloading saved extended selections requests the catalog automatically. Import failure preserves settings; opening the picker retries, or call `loadBuiltinIndicators()` and then `ready()` again. Removing an indicator while it is queued cannot resurrect its instance. Custom registrations with an extended id win over the bundled definition; unregistering an installed definition does not silently reinstall it. Calculation remains synchronous after load; index-addressed intermediate state reuses unchanged prefixes and rolls back repeated live replacements safely. The legacy study module remains importable and its compatibility controls keep working, but its extra algorithms no longer inflate direct first paint.

## Picker, persistence and limits

Open **指标** on desktop; on live mobile cards use **⋯ → 指标**. Search the registered catalog, add an instance, expand its row to edit parameters, or choose **移除**. The row states 主图叠加 / 独立窗格 from the definition. Multiple instances (e.g. SMA 20 and SMA 50) have independent keys, state and parameters. Legend eye buttons temporarily hide series without removing them.

Selected registered indicators and parameters use schema v1 in `lumen.indicators.v1:<page>:<scope/symbol>`. Direct cards prefer `drawingScope`, then `markerScope`; standalone demo selections are separate for BTC/ETH/SOL. Timeframe changes retain selections and recompute against that timeframe. Storage unavailable: indicators still work in memory. Unknown/future storage schemas are ignored; a missing custom definition stays dormant until registered. Legacy compatibility controls keep their original selection behavior. Indicators never fetch or fabricate history: spot remains bounded by the collected on-chain window, and a long period may correctly show 样本不足. Adding many panes may use the existing internal pane scrolling; it does not add page height or replace OI/funding.

## Twenty-line custom Donchian example

This exact module ships as [`examples/indicators/donchian.mjs`](../examples/indicators/donchian.mjs). The band fills to the following lower-edge output. It intentionally omits an incremental callback; full recomputation is adequate for this small example.

```js
export const donchian = {
  id:'CUSTOM_DONCHIAN', name:'Donchian Channel', shortName:'Donchian',
  pane:'overlay',
  inputs:[{key:'period',label:'周期',type:'number',default:20,min:1,max:500,step:1}],
  outputs:[
    {key:'upper',label:'上轨',style:'band',color:'accent'},
    {key:'lower',label:'下轨',style:'line',color:'accent'}
  ],
  compute(ctx) {
    const upper=Array(ctx.length).fill(NaN), lower=upper.slice();
    for(let i=ctx.params.period-1;i<ctx.length;i++) {
      upper[i]=-Infinity; lower[i]=Infinity;
      for(let j=i-ctx.params.period+1;j<=i;j++) {
        upper[i]=Math.max(upper[i],ctx.high(j));
        lower[i]=Math.min(lower[i],ctx.low(j));
      }
    }
    return {upper,lower};
  }
};
```

Register it with `registerIndicator(donchian)` and add it with `chart.indicators.add('CUSTOM_DONCHIAN', {period:20})`. Run `npm start`, then open [the runnable example](http://127.0.0.1:4173/examples/indicators/). Its candles are clearly labeled deterministic synthetic demo data. No live network request is made. The live ETH example continues to use real data.

## Research/runtime limits

A [simplified bar-close backtest and parameter grid sweep](backtest.md) now ships. Walk-forward/out-of-sample validation and advanced optimizers are not implemented. No broker/order execution or Pine compatibility. The catalog count does not claim TradingView formula parity for vendor-dependent seeds.

## Verification

`npm test` covers built-in reference values, UTC session boundaries, parameters, custom validation, replacement/append equivalence and storage round trips. `node tools/interact.mjs` (with `LUMEN_URL`) captures `dev1-indicators.png`, `dev1-picker.png` and `dev1-mobile.png` on live data. `npm start` plus `node tools/dev1-capture.mjs` (optional `LUMEN_DEMO_URL`) captures `docs/dev1-custom.png` and verifies the custom API and picker. Browser scripts require the already-installed Playwright and Chromium.

For rc.15, `npm test` also runs one reference/warm-up case and one seeded-random incremental replacement/append/reset case **for every one of the 36 indicators**, plus boundary/queue/persistence checks. With `npm start` running, `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev-capture.mjs` adds `docs/dev8-indicators-a.png` (Ichimoku/Supertrend/Volume), `docs/dev8-indicators-b.png` (ADX/StochRSI/MFI), and `docs/dev8-picker.png` (built-in tab with category filters). Browser screenshots are generated by the external reviewer, not by the sandbox build.

### rc.15 visual fix-up

The category picker uses auto-height cards and normal-flow headings in one scroll body below fixed title/tab/search/category controls. The active list and legacy controls have separate sections; the mobile dialog fills 390×844 without horizontal overflow. Registered/public technical panes in a non-compact chart without collected OI/FUNDING reserve at least 96px (64px for data after legend/insets), including desktop embedded mountChart demos. If OI or FUNDING is present, or the chart is compact, the complete pre-g3c allocation is retained: pane sizes, price reserve and overflow. Legacy-only panes also retain their old allocation. Short wide technical charts can use internal scrolling. ADX guides are 25/50/75, StochRSI/MFI 20/50/80, with integer bounded ticks. Supertrend draws as 2.5px up/down-colored steps, preserving NaN gaps and LOD extrema; Ichimoku uses 1px lines. Computed values and indicator count do not change. These visual changes await the external browser rerun.

`dev-capture.mjs` now asserts card/heading/content non-overlap, fixed-header behavior, pane heights and 390px modal geometry; it also writes `docs/dev8-picker-mobile.png`. No Chromium was launched in the implementation sandbox.

Regression follow-up: the layout tests compare sizes, totals and extra overflow against the frozen pre-g3c algorithm for every possible integer canvas height within the five live-browser viewports (1440×900, 1280×720, 390×844, 360×800, 320×740). The 400px compact embedded OI+FUNDING case explicitly pins `extra=0`. The dev8 pane-height assertion remains unchanged for the wide demo. Modal checks require actual scrolling only when scrollHeight exceeds clientHeight; scrolling capability, overlap, clipping and fixed controls are always checked, including a filtered catalog.

rc.16 rendering follow-up: Ichimoku fills the full finite A/B region, up when A ≥ B and down when A < B, splitting at crossings with 10% alpha. Default span B first appears at source index 51 and is displayed at 77 (+26): the 67-bar ETH recording legitimately has no historical two-edge cloud yet. The dev9 cloud screenshot instead uses 240 explicitly synthetic CSV bars.

## rc.27 data and rendering conventions

Existing requested algorithms retained (not counted twice): SAR, Williams %R, MFI, CCI, Aroon, CMF, Keltner, TRIX, Ultimate Oscillator, HMA. PIVOT is one definition with formula 0 Traditional / 1 Fibonacci / 2 Camarilla, daily UTC by default, Monday-based UTC week when weekly=true. Traditional/Camarilla include R1–R5/S1–S5; Fibonacci R4/R5/S4/S5 are unavailable (NaN). Only collected chart bars contribute to the completed period; missing sessions are not manufactured. See [official Pivot formulas](https://www.tradingview.com/support/solutions/43000521824-pivot-points-standard/).

VPVR uses the visible source candles, not exchange tick data or lower-timeframe fetches. Each bar's base volume is allocated uniformly over its low/high; a flat candle contributes to one bin. POC is the highest-volume bin (lower-price tie wins). Value area expands contiguously from POC by the larger adjacent bin until at least 70% is included (lower bin wins a tie). A small right-docked profile and its levels register a protected rectangle for wallet avatars. It is deliberately labelled a bar-level estimate; it will differ from a tick/lower-timeframe TradingView profile. See [volume profile concepts](https://www.tradingview.com/support/solutions/43000502040-volume-profile-indicators-basic-concepts/).

AVWAP: adding from the picker closes the dialog and waits for a plot click to set the real bar's timestamp. Escape cancels picking; the initial zero timestamp uses the collected history. Instance settings can repick or edit the timestamp. No data is fetched or interpolated.

ZigZag uses close-based percentage reversals, connects confirmed extrema and a provisional final segment. **The last leg can repaint and confirmation changes historical pivot outputs: do not use its final full-history values as a no-look-ahead backtest signal.** Linear Regression Channel paints a straight OLS channel over its last n visible bars, with population residual standard-deviation bands. ALMA uses the finite Gaussian window; KAMA seeds with the close at the first complete efficiency-ratio window. Flat/zero denominator outputs are neutral or NaN as documented in the reference tests.

New definitions stay in the extended lazy graph. `tests/longtail27.test.mjs` has independent worked reference fixtures and warm-up/incremental-replacement/append checks for every added id, plus volume conservation, UTC boundaries and persistence. Original 36 reference fixtures remain. These are local math checks, not a claim of bit-identical TradingView output or a usage-popularity ranking.

### rc.28 rendering polish

VPVR paints **before candles**, at .25 alpha outside value area / .35 inside; width is capped at min(120px, 18% of plot), below the 25% ceiling. `dockLeft:false` is the default; true docks left. POC/VA lines and profile bounds remain protected for avatars. Pivot outputs keep their math and ids; display uses separated horizontal segments per UTC period, right-end P/R/S labels, no price-axis chips, and only `Pivots Traditional D` (or the selected formula/period) in the legend. Both painters exclude the union of visible legend rectangles, including nested rows; nested clip holes do not cancel each other. These optional paints add no default canvas submissions.

## rc.29 added set (45, counted by algorithm)

- **移动平均**: `RMA`, `MCGINLEY`, `ZLEMA`, `TWAP`, `MEDIAN`, `ALLIGATOR`.
- **趋势**: `CHOPZONE`, `CORREL`, `LRSLOPE`, `BBTREND`, `ER`, `VHF`.
- **通道与带**: `ENVELOPES`, `STDERR`, `CKSTOP`, `VSTOP`, `CHANDELIER`.
- **动量与振荡**: `CRSI`, `COPPOCK`, `KST`, `STC`, `COG`, `SMI`, `RCI`, `ACCEL`, `PMO`, `RSIDIV`, `ADRBARS`.
- **波动率**: `ADR`, `MASS`, `RVOLAT`, `STDDEV`, `ULCER`, `CHAIKINV`.
- **成交量**: `KLINGER`, `NETVOL`, `PVO`, `PVT`, `ROLLVWAP`, `VWRSI`, `VINDEX`, `RVOLTIME`.
- **支撑与阻力**: `FRACTALS`, `AUTOFIB`, `DONCHWIDTH`.


### rc.29 counting and calculation limits

The 100 definitions are 10 synchronous originals + 45 previously deferred definitions + 45 new category definitions. They are not claimed to be 100 identical TradingView implementations. No market-wide breadth, external symbol or invented on-chain series is used. Existing ADX/DMI, BBMETRICS (%B/Bandwidth), ELDER (bull/bear), SAR, ALMA, KAMA, VWMA, WMA, StochRSI and other existing algorithms are not counted again. RMA/SMMA is one definition; NVI/PVI is one VINDEX; correlation with lagged close/time is one CORREL. Moving-average ribbons/crosses, source transforms, LSMA and Woodies CCI are not padding entries.

RMA uses Wilder smoothing; KST has an SMA signal, PMO uses 2/n smoothing. RCI uses average ranks (ties supported). STDERR is endpoint mean-response standard error, not the existing residual-standard-deviation regression channel. MEDIAN is a rolling median, not HL2. TWAP uses an observed-time, previous-close-hold UTC-day convention; ADR averages completed observed UTC-day ranges. Missing days are not fabricated. ROLLVWAP uses the actual open-left time window; RVOLTIME compares the exact UTC slot on previous observed days. NETVOL is a close-direction bar-volume proxy, not tick delta. VWRSI weights gain/loss magnitudes by volume before Wilder smoothing. Klinger uses cumulative measurement/trend volume force.

FRACTALS and RSIDIV emit at confirmation time only. Alligator shifts causal HL2 SMMAs +8/+5/+3 for display; it does not shift computed strategy inputs. AUTOFIB follows confirmed high/low pivots, unlike TradingView's ZigZag-specific auto-Fib variant. Detailed independent fixture arithmetic and public source links are in `tests/fixtures/indicator-100-reference.mjs` and `indicator-100-sources.mjs`. Undefined warm-up and invalid input bars yield NaN; stateful/rolling recovery is tested. No source candles are interpolated.

Before the lazy catalog is loaded, `add(id, params)` returns a key synchronously and queues validation; `await chart.indicators.ready()` loads definitions and rejects unknown ids/invalid parameters. Once loaded, validation is immediate. Explicitly unregistered definitions stay removed.

### Catalog interaction

Populated category chips show counts (empty categories are hidden in rc.30), plus All/Favorites/Recently used. Search covers ids, names, aliases, abbreviations and Chinese names; `boll` matches Bollinger-family definitions and `kdj` maps to existing Stochastic K/D (no invented J output). Stars/recent history persist per chart scope. At most 24 catalog cards mount initially; More and keyboard navigation progressively append cards. The modal keeps its fixed header, scroll body and active section on mobile. `data-open-cost`, `data-ready-cost` and `data-render-cost` support external checks; the warm-open <50ms target is not a measured sandbox claim and excludes cold network imports.

## rc.30 published-number audit (ChartSchool cached worksheets)

**100 definitions: 9 `external-pass`, 1 `external-diff-documented`, 90 `internal-only`.** This counts definitions, not output columns or tests. The owner's public/no-login downloads and unchanged cached-value CSV exports are now fixtures under `tests/fixtures/chartschool/`; their SHA256 manifest pins the supplied exports. The exported fixture data and its SHA256 manifest are in [the ChartSchool fixtures](../tests/fixtures/chartschool/). No source is fetched by unit tests. No indicator calculation or product code needed correction.

| Indicator | Reference source / fixture | Absolute tolerance | Status | Compared region / result |
| --- | --- | ---: | --- | --- |
| RSI14 | [ChartSchool RSI](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi), cs-rsi.csv | 1e-10 | external-pass | All 19 cached RSI values, first at index14; Wilder seed and subsequent recurrence |
| ADX14 | [ChartSchool ADX](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/average-directional-index-adx), cs-adx.csv | 1e-10 | external-pass | All 490 +DI / 490 −DI / 477 ADX values; 490 DX values derived from public DI outputs; raw TR/DM and 490 Wilder sum rows also checked |
| Stochastic %K14 | [ChartSchool Stochastic](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/stochastic-oscillator-fast-slow-and-full), cs-soo.csv | 1e-10 | external-pass | All 17 cached raw K values, first at index13; no claim that D/full/slow variants have external vectors here |
| Williams %R14 | [ChartSchool Williams %R](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/williams-r), cs-percentr.csv | 1e-10 | external-pass | All 17 cached values, first at index13 |
| CCI20 | [ChartSchool CCI](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/commodity-channel-index-cci), cs-cci.csv, worksheet CCI | 1e-9 | external-pass | All 11 cached values; typical price and mean absolute deviation |
| CMF20 | [ChartSchool CMF](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/chaikin-money-flow-cmf), cs-cmf.csv | 1e-12 | external-pass | All 11 cached values; volume units cancel in the ratio |
| SMA10 | [ChartSchool moving averages](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential), cs-movavg.csv | 1e-10 | external-pass | All 21 cached values; original seven-close SMA5 worked example remains too |
| EMA10 | Same cs-movavg.csv | 1e-10 | external-pass | All 21 cached values; SMA10 seed at index9, alpha2/11 |
| Bollinger20/2 | [ChartSchool Bollinger](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/bollinger-bands), cs-bbands.csv | 1e-10 | external-pass | All 23 values in each middle/upper/lower column; cached population sigma and absolute width also checked |
| BBMETRICS band width | Same cs-bbands.csv | 1e-10 after explicit unit conversion | external-diff-documented | This workbook's cached BandWidth column equals upper−lower (price units). Lumen retains `100×(upper−lower)/abs(middle)` (%). Compare `Lumen % × abs(cached middle)/100` to all23 cached width values. `%B` has internal tests, no external cached column here. |
| Remaining 90 (including ATR) | Existing individually documented hand-worked/formula fixtures in tests/ | Per fixture | internal-only | No externally reproduced numeric worksheet values claimed |

These are full cached Excel doubles, not values rounded to the sheet's visual two-decimal display. The tolerances above allow floating-point summation/cancellation while staying far tighter than display rounding. No initial cached output was dropped to get a match; missing warm-up values are checked as NaN. Largest observed error: CCI about1.24e-12, other directly compared columns at most3.56e-14 (many exactly equal). The report `y10b-chartschool-results.json` lists per-column counts/max errors and its unit conversion. `node tools/chartschool-check.mjs` reproduces it offline.

Tests invoke the actual registry runners on the provided OHLC(V)/price columns. Missing open/volume and the first13 missing closes in the K/%R sheets **remain NaN**, not invented candle values; those calculators read only their required columns. This is an indicator-column fixture test, not an attempt to ingest incomplete rows through a live datafeed. All ten definitions also pass incremental prefix and last-bar-replacement rollback checks against their full calculations. Fixture integrity, source mapping and formula provenance: `tests/fixtures/chartschool/SOURCES.md`, `cases.mjs`, `SHA256.json`; executable checks: `tests/indicator-chartschool30.test.mjs`.

### Definitions and platform comparison limits

- **No intrinsic ADX sum/RMA mismatch was found in these worksheets.** With the same14 initial observations, Wilder sums divided by14 equal the RMA averages used by Lumen. Public +DI/−DI become finite at index14, ADX at27, and every comparable cached value matches. Different preloaded history or rounded intermediate sums can still change results elsewhere.
- RSI uses the14 initial price changes and Wilder continuation. The supplied unrounded close44.3389 dataset yields initial RSI70.53278948; an older two-decimal worked fixture yields70.46413502. Those are different input precision, not a bug fixed by changing seeds.
- SMA/EMA and Bollinger match the supplied seed/window definitions; Bollinger uses **population** sigma. BBMETRICS keeps **percentage** width, not this workbook's absolute-width column. No product formula was silently changed to fit a workbook.
- Stochastic is raw K14 with SMA3 D. Full/slow selectable K/D smoothing and KDJ J are not inferred from a raw-K-only worksheet.
- VWAP remains UTC-day anchored, not a provider's exchange/session timezone; AVWAP starts at its selected time. Neither has an external worksheet in this audit. Missing periods remain empty. Finite-history smoothing seeds/NaN recovery and volume basis must be matched before comparing platforms.
- Ichimoku/Alligator displacement is display-only. Confirmed fractals/divergences are delayed; ZigZag's last leg can repaint. VPVR remains a bar-level estimate. Source formulas or this ChartSchool audit do not prove bit-identical TradingView values for arbitrary histories; no TradingView login or scraping was used.

### Category visibility

The picker hides categories with no registered definitions. Stock Wallet/on-chain is absent rather than misrepresenting wallet flow (a separate chart feature) as a technical-indicator definition. A host registering a real Wallet/on-chain custom indicator sees that category and its true count in My scripts. Search/favorites/recent behavior and the 100-definition count are unchanged.
