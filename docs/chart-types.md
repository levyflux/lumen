# Chart types and features

[中文](chart-types.zh-CN.md)

Generated from the chart registries. Picker names and serialized tool IDs retain their spelling in the application.

<a id="styles"></a>

## Price chart styles


| ID | Picker label |
| --- | --- |
| <a id="style-candles"></a>`candles` | Candles |
| <a id="style-hollow"></a>`hollow` | Hollow candles |
| <a id="style-bars"></a>`bars` | Bars |
| <a id="style-line"></a>`line` | Line |
| <a id="style-area"></a>`area` | Area |
| <a id="style-heikin-ashi"></a>`heikin-ashi` | Heikin Ashi |

<a id="indicators"></a>

## Indicators


Inputs show the registered default, followed by the permitted range and step where specified. VOL is a volume study.

### Trend

| ID | Name | Pane | Inputs |
| --- | --- | --- | --- |
| <a id="indicator-zigzag"></a>`ZIGZAG` | ZIGZAG | overlay | deviation (number) = 5 [0.1…100, step 0.1] |
| <a id="indicator-vortex"></a>`VORTEX` | VORTEX | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-elder"></a>`ELDER` | ELDER | separate | period (number) = 13 [1…10000, step 1] |
| <a id="indicator-bop"></a>`BOP` | BOP | separate | — |
| <a id="indicator-chop"></a>`CHOP` | CHOP | separate | period (number) = 14 [2…10000, step 1] |
| <a id="indicator-super"></a>`SUPER` | SUPER | overlay | period (number) = 10 [1…10000, step 1]; multiplier (number) = 3 [0.1…20, step 0.1] |
| <a id="indicator-sar"></a>`SAR` | SAR | overlay | acceleration (number) = 0.02 [0.001…1, step 0.001]; maximum (number) = 0.2 [0.001…1, step 0.001] |
| <a id="indicator-adx"></a>`ADX` | ADX | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-aroon"></a>`AROON` | AROON | separate | period (number) = 25 [1…10000, step 1] |
| <a id="indicator-chopzone"></a>`CHOPZONE` | CHOPZONE | separate | ema (number) = 34 [1…10000, step 1]; period (number) = 30 [2…10000, step 1] |
| <a id="indicator-correl"></a>`CORREL` | CORREL | separate | period (number) = 20 [1…10000, step 1]; lag (number) = 1 [1…10000, step 1]; timeTrend (boolean) = false |
| <a id="indicator-lrslope"></a>`LRSLOPE` | LRSLOPE | separate | period (number) = 14 [2…10000, step 1] |
| <a id="indicator-bbtrend"></a>`BBTREND` | BBTREND | separate | fast (number) = 20 [2…10000, step 1]; slow (number) = 50 [2…10000, step 1]; deviation (number) = 2 [0.1…10, step 0.1] |
| <a id="indicator-er"></a>`ER` | ER | separate | period (number) = 10 [1…10000, step 1] |
| <a id="indicator-vhf"></a>`VHF` | VHF | separate | period (number) = 28 [2…10000, step 1] |

### Momentum / Oscillators

| ID | Name | Pane | Inputs |
| --- | --- | --- | --- |
| <a id="indicator-rsi"></a>`RSI` | RSI | separate | period (number) = 14 [1…10000, step 1]; source (source) = close |
| <a id="indicator-macd"></a>`MACD` | MACD | separate | fast (number) = 12 [1…10000, step 1]; slow (number) = 26 [1…10000, step 1]; signal (number) = 9 [1…10000, step 1]; source (source) = close |
| <a id="indicator-stoch"></a>`STOCH` | STOCH | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-fisher"></a>`FISHER` | FISHER | separate | period (number) = 9 [1…10000, step 1] |
| <a id="indicator-dpo"></a>`DPO` | DPO | separate | period (number) = 20 [1…10000, step 1] |
| <a id="indicator-ppo"></a>`PPO` | PPO | separate | fast (number) = 12 [1…10000, step 1]; slow (number) = 26 [1…10000, step 1]; signal (number) = 9 [1…10000, step 1] |
| <a id="indicator-tsi"></a>`TSI` | TSI | separate | fast (number) = 13 [1…10000, step 1]; slow (number) = 25 [1…10000, step 1] |
| <a id="indicator-cmo"></a>`CMO` | CMO | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-rvi"></a>`RVI` | RVI | separate | period (number) = 10 [1…10000, step 1] |
| <a id="indicator-stochrsi"></a>`STOCHRSI` | STOCHRSI | separate | rsiPeriod (number) = 14 [1…10000, step 1]; period (number) = 14 [1…10000, step 1]; k (number) = 3 [1…10000, step 1]; d (number) = 3 [1…10000, step 1] |
| <a id="indicator-cci"></a>`CCI` | CCI | separate | period (number) = 20 [1…10000, step 1] |
| <a id="indicator-wr"></a>`WR` | WR | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-roc"></a>`ROC` | ROC | separate | period (number) = 12 [1…10000, step 1]; source (source) = close |
| <a id="indicator-mom"></a>`MOM` | MOM | separate | period (number) = 10 [1…10000, step 1]; source (source) = close |
| <a id="indicator-ao"></a>`AO` | AO | separate | fast (number) = 5 [1…10000, step 1]; slow (number) = 34 [1…10000, step 1] |
| <a id="indicator-trix"></a>`TRIX` | TRIX | separate | period (number) = 15 [1…10000, step 1]; source (source) = close |
| <a id="indicator-uo"></a>`UO` | UO | separate | fast (number) = 7 [1…10000, step 1]; middle (number) = 14 [1…10000, step 1]; slow (number) = 28 [1…10000, step 1] |
| <a id="indicator-crsi"></a>`CRSI` | CRSI | separate | rsiPeriod (number) = 3 [1…10000, step 1]; streakPeriod (number) = 2 [1…10000, step 1]; rankPeriod (number) = 100 [1…10000, step 1] |
| <a id="indicator-coppock"></a>`COPPOCK` | COPPOCK | separate | fast (number) = 11 [1…10000, step 1]; slow (number) = 14 [1…10000, step 1]; period (number) = 10 [1…10000, step 1] |
| <a id="indicator-kst"></a>`KST` | KST | separate | roc1 (number) = 10 [1…10000, step 1]; roc2 (number) = 15 [1…10000, step 1]; roc3 (number) = 20 [1…10000, step 1]; roc4 (number) = 30 [1…10000, step 1]; sma1 (number) = 10 [1…10000, step 1]; sma2 (number) = 10 [1…10000, step 1]; sma3 (number) = 10 [1…10000, step 1]; sma4 (number) = 15 [1…10000, step 1]; signal (number) = 9 [1…10000, step 1] |
| <a id="indicator-stc"></a>`STC` | STC | separate | fast (number) = 23 [1…10000, step 1]; slow (number) = 50 [1…10000, step 1]; period (number) = 10 [1…10000, step 1]; alpha (number) = 0.5 [0.01…1, step 0.01] |
| <a id="indicator-cog"></a>`COG` | COG | separate | period (number) = 10 [1…10000, step 1] |
| <a id="indicator-smi"></a>`SMI` | SMI | separate | period (number) = 10 [1…10000, step 1]; smooth (number) = 3 [1…10000, step 1]; signal (number) = 3 [1…10000, step 1] |
| <a id="indicator-rci"></a>`RCI` | RCI | separate | period (number) = 9 [2…10000, step 1] |
| <a id="indicator-accel"></a>`ACCEL` | ACCEL | separate | fast (number) = 5 [1…10000, step 1]; slow (number) = 34 [1…10000, step 1]; period (number) = 5 [1…10000, step 1] |
| <a id="indicator-pmo"></a>`PMO` | PMO | separate | first (number) = 35 [2…10000, step 1]; second (number) = 20 [2…10000, step 1]; signal (number) = 10 [1…10000, step 1] |
| <a id="indicator-rsidiv"></a>`RSIDIV` | RSIDIV | separate | period (number) = 14 [1…10000, step 1]; left (number) = 5 [1…10000, step 1]; right (number) = 5 [1…10000, step 1] |
| <a id="indicator-adrbars"></a>`ADRBARS` | ADRBARS | separate | period (number) = 14 [1…10000, step 1] |

### Volatility

| ID | Name | Pane | Inputs |
| --- | --- | --- | --- |
| <a id="indicator-atr"></a>`ATR` | ATR | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-hv"></a>`HV` | HV | separate | period (number) = 20 [2…10000, step 1]; annualization (number) = 252 [1…10000, step 1]; source (source) = close |
| <a id="indicator-bbmetrics"></a>`BBMETRICS` | BBMETRICS | separate | period (number) = 20 [1…10000, step 1]; deviation (number) = 2 [0.1…20, step 0.1]; source (source) = close |
| <a id="indicator-adr"></a>`ADR` | ADR | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-mass"></a>`MASS` | MASS | separate | ema (number) = 9 [1…10000, step 1]; period (number) = 25 [1…10000, step 1] |
| <a id="indicator-rvolat"></a>`RVOLAT` | RVOLAT | separate | period (number) = 10 [2…10000, step 1]; smooth (number) = 14 [1…10000, step 1] |
| <a id="indicator-stddev"></a>`STDDEV` | STDDEV | separate | period (number) = 20 [1…10000, step 1]; source (source) = close |
| <a id="indicator-ulcer"></a>`ULCER` | ULCER | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-chaikinv"></a>`CHAIKINV` | CHAIKINV | separate | ema (number) = 10 [1…10000, step 1]; period (number) = 10 [1…10000, step 1] |

### Volume

| ID | Name | Pane | Inputs |
| --- | --- | --- | --- |
| <a id="indicator-vwap"></a>`VWAP` | VWAP | overlay | — |
| <a id="indicator-vol"></a>`VOL` | VOL | separate | period (number) = 20 [1…10000, step 1] |
| <a id="indicator-obv"></a>`OBV` | OBV | separate | — |
| <a id="indicator-vpvr"></a>`VPVR` | VPVR | overlay | rows (number) = 24 [4…200, step 1]; valueArea (number) = 70 [1…100, step 1]; dockLeft (boolean) = false |
| <a id="indicator-avwap"></a>`AVWAP` | AVWAP | overlay | anchor (number) = 0 [0…8640000000000000, step 1] |
| <a id="indicator-emv"></a>`EMV` | EMV | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-force"></a>`FORCE` | FORCE | separate | period (number) = 13 [1…10000, step 1] |
| <a id="indicator-chaikin"></a>`CHAIKIN` | CHAIKIN | separate | fast (number) = 3 [1…10000, step 1]; slow (number) = 10 [1…10000, step 1] |
| <a id="indicator-mfi"></a>`MFI` | MFI | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-cmf"></a>`CMF` | CMF | separate | period (number) = 20 [1…10000, step 1] |
| <a id="indicator-adl"></a>`ADL` | ADL | separate | — |
| <a id="indicator-klinger"></a>`KLINGER` | KLINGER | separate | fast (number) = 34 [1…10000, step 1]; slow (number) = 55 [1…10000, step 1]; signal (number) = 13 [1…10000, step 1] |
| <a id="indicator-netvol"></a>`NETVOL` | NETVOL | separate | — |
| <a id="indicator-pvo"></a>`PVO` | PVO | separate | fast (number) = 12 [1…10000, step 1]; slow (number) = 26 [1…10000, step 1]; signal (number) = 9 [1…10000, step 1] |
| <a id="indicator-pvt"></a>`PVT` | PVT | separate | — |
| <a id="indicator-rollvwap"></a>`ROLLVWAP` | ROLLVWAP | overlay | minutes (number) = 1440 [1…100800, step 1] |
| <a id="indicator-vwrsi"></a>`VWRSI` | VWRSI | separate | period (number) = 14 [1…10000, step 1] |
| <a id="indicator-vindex"></a>`VINDEX` | VINDEX | separate | initial (number) = 1000 [0.01…1000000000, step 0.01] |
| <a id="indicator-rvoltime"></a>`RVOLTIME` | RVOLTIME | separate | days (number) = 10 [1…365, step 1] |

### Moving averages

| ID | Name | Pane | Inputs |
| --- | --- | --- | --- |
| <a id="indicator-sma"></a>`SMA` | SMA | overlay | period (number) = 20 [1…10000, step 1]; source (source) = close |
| <a id="indicator-ema"></a>`EMA` | EMA | overlay | period (number) = 20 [1…10000, step 1]; source (source) = close |
| <a id="indicator-alma"></a>`ALMA` | ALMA | overlay | period (number) = 9 [1…10000, step 1]; offset (number) = 0.85 [0…1, step 0.01]; sigma (number) = 6 [0.1…20, step 0.1] |
| <a id="indicator-kama"></a>`KAMA` | KAMA | overlay | period (number) = 10 [1…10000, step 1]; fast (number) = 2 [1…10000, step 1]; slow (number) = 30 [1…10000, step 1] |
| <a id="indicator-wma"></a>`WMA` | WMA | overlay | period (number) = 20 [1…10000, step 1]; source (source) = close |
| <a id="indicator-hma"></a>`HMA` | HMA | overlay | period (number) = 20 [2…10000, step 1]; source (source) = close |
| <a id="indicator-dema"></a>`DEMA` | DEMA | overlay | period (number) = 20 [1…10000, step 1]; source (source) = close |
| <a id="indicator-tema"></a>`TEMA` | TEMA | overlay | period (number) = 20 [1…10000, step 1]; source (source) = close |
| <a id="indicator-vwma"></a>`VWMA` | VWMA | overlay | period (number) = 20 [1…10000, step 1]; source (source) = close |
| <a id="indicator-rma"></a>`RMA` | RMA | overlay | period (number) = 14 [1…10000, step 1]; source (source) = close |
| <a id="indicator-mcginley"></a>`MCGINLEY` | MCGINLEY | overlay | period (number) = 14 [1…10000, step 1]; k (number) = 0.6 [0.1…1, step 0.1]; source (source) = close |
| <a id="indicator-zlema"></a>`ZLEMA` | ZLEMA | overlay | period (number) = 20 [1…10000, step 1]; source (source) = close |
| <a id="indicator-twap"></a>`TWAP` | TWAP | overlay | — |
| <a id="indicator-median"></a>`MEDIAN` | MEDIAN | overlay | period (number) = 21 [1…10000, step 1]; source (source) = close |
| <a id="indicator-alligator"></a>`ALLIGATOR` | ALLIGATOR | overlay | jaw (number) = 13 [1…10000, step 1]; teeth (number) = 8 [1…10000, step 1]; lips (number) = 5 [1…10000, step 1]; jawShift (number) = 8 [0…100, step 1]; teethShift (number) = 5 [0…100, step 1]; lipsShift (number) = 3 [0…100, step 1] |

### Bands & channels

| ID | Name | Pane | Inputs |
| --- | --- | --- | --- |
| <a id="indicator-boll"></a>`BOLL` | BOLL | overlay | period (number) = 20 [1…10000, step 1]; deviation (number) = 2 [0.1…20, step 0.1]; source (source) = close |
| <a id="indicator-linreg"></a>`LINREG` | LINREG | overlay | period (number) = 20 [2…10000, step 1]; deviation (number) = 2 [0.1…10, step 0.1] |
| <a id="indicator-kelt"></a>`KELT` | KELT | overlay | period (number) = 20 [1…10000, step 1]; atrPeriod (number) = 20 [1…10000, step 1]; multiplier (number) = 2 [0.1…20, step 0.1] |
| <a id="indicator-donch"></a>`DONCH` | DONCH | overlay | period (number) = 20 [1…10000, step 1] |
| <a id="indicator-ichimoku"></a>`ICHIMOKU` | Ichimoku | overlay | conversion (number) = 9 [1…10000, step 1]; base (number) = 26 [1…10000, step 1]; span (number) = 52 [1…10000, step 1] |
| <a id="indicator-envelopes"></a>`ENVELOPES` | ENVELOPES | overlay | period (number) = 20 [1…10000, step 1]; percent (number) = 2 [0…100, step 0.1]; source (source) = close |
| <a id="indicator-stderr"></a>`STDERR` | STDERR | overlay | period (number) = 21 [3…10000, step 1]; multiplier (number) = 2 [0.1…10, step 0.1] |
| <a id="indicator-ckstop"></a>`CKSTOP` | CKSTOP | overlay | period (number) = 10 [1…10000, step 1]; stopPeriod (number) = 9 [1…10000, step 1]; multiplier (number) = 1 [0.1…10, step 0.1] |
| <a id="indicator-vstop"></a>`VSTOP` | VSTOP | overlay | period (number) = 20 [1…10000, step 1]; multiplier (number) = 2 [0.1…10, step 0.1] |
| <a id="indicator-chandelier"></a>`CHANDELIER` | CHANDELIER | overlay | period (number) = 22 [1…10000, step 1]; multiplier (number) = 3 [0.1…10, step 0.1] |

### Support / resistance

| ID | Name | Pane | Inputs |
| --- | --- | --- | --- |
| <a id="indicator-pivot"></a>`PIVOT` | PIVOT | overlay | method (number) = 0 [0…2, step 1]; weekly (boolean) = false |
| <a id="indicator-fractals"></a>`FRACTALS` | FRACTALS | overlay | left (number) = 2 [1…10000, step 1]; right (number) = 2 [1…10000, step 1] |
| <a id="indicator-autofib"></a>`AUTOFIB` | AUTOFIB | overlay | left (number) = 2 [1…10000, step 1]; right (number) = 2 [1…10000, step 1] |
| <a id="indicator-donchwidth"></a>`DONCHWIDTH` | DONCHWIDTH | separate | period (number) = 20 [1…10000, step 1] |

### Wallet / on-chain

| ID | Name | Pane | Inputs |
| --- | --- | --- | --- |

<a id="drawings"></a>

## Drawing tools


| Rail group | Picker name / serialized ID |
| --- | --- |
| lines | 趋势线 |
| lines | 水平线 |
| lines | 垂直线 |
| lines | 射线 |
| lines | 延长线 |
| lines | 水平射线 |
| lines | 交叉线 |
| lines | 信息线 |
| lines | 趋势角 |
| lines | 路径 |
| lines | 折线 |
| lines | 曲线 |
| lines | 双曲线 |
| lines | 不相交通道 |
| lines | 平顶底通道 |
| fib | 斐波那契 |
| fib | 平行通道 |
| fib | 安德鲁斯叉 |
| fib | 斐波扩展 |
| fib | 斐波时间 |
| fib | 江恩扇 |
| fib | 江恩箱 |
| fib | 希夫叉 |
| fib | 改良希夫叉 |
| fib | 内叉 |
| fib | 叉形扇 |
| fib | 斐波速度扇 |
| fib | 斐波速度弧 |
| fib | 斐波圆 |
| fib | 趋势斐波时间 |
| fib | 斐波通道 |
| fib | 斐波楔形 |
| fib | 江恩正方 |
| fib | 斐波螺旋 |
| fib | 固定比例江恩方 |
| fib | 锚定VWAP |
| patterns | 艾略特推动浪 |
| patterns | 艾略特调整浪 |
| patterns | XABCD谐波 |
| patterns | ABCD形态 |
| patterns | 三驱动 |
| patterns | 头肩形态 |
| patterns | 三角整理 |
| patterns | Cypher形态 |
| patterns | 艾略特三角浪 |
| patterns | 艾略特组合浪 |
| patterns | 周期线 |
| patterns | 正弦线 |
| patterns | 时间周期弧 |
| patterns | 艾略特三组合浪 |
| patterns | 矩形整理 |
| shapes | 矩形 |
| shapes | 椭圆 |
| shapes | 三角形 |
| shapes | 画笔 |
| shapes | 荧光笔 |
| shapes | 圆形 |
| shapes | 旋转矩形 |
| shapes | 圆弧 |
| annotation | 文字 |
| annotation | 气泡标注 |
| annotation | 价格标签 |
| annotation | 价格便签 |
| annotation | 旗标 |
| annotation | 注释框 |
| icons | 箭头 |
| icons | 箭头标记 |
| icons | 向上箭头 |
| icons | 向下箭头 |
| icons | 向左箭头 |
| icons | 向右箭头 |
| icons | 勾号 |
| icons | 叉号 |
| icons | 星标 |
| icons | 双向箭头 |
| measure | 测量 |
| measure | 多头仓位 |
| measure | 空头仓位 |
| measure | 日期范围 |
| measure | 日期价格范围 |
| measure | 回归趋势 |
| measure | 预测轨迹 |
| measure | 价格投射 |
| measure | K线复制 |
| measure | 回归置信通道 |
| measure | 价格范围 |
| measure | 固定范围成交量分布 |
| measure | 锚定成交量分布 |
| measure | 区间最大回撤 |
| measure | 区间分位带 |

<a id="providers"></a>

## Market data providers


| ID | Provider | Asset classes | Intervals |
| --- | --- | --- | --- |
| twelve | Twelve Data | stock, etf, forex, commodity, crypto, index | 1m, 5m, 15m, 1h, 4h, 1d, 1w |
| alpha | Alpha Vantage | stock, etf, forex, commodity | 1d, 1w |
| massive | Massive | stock, etf, forex, crypto, index | 1d, 1w |
| finnhub | Finnhub | stock, forex, crypto | 1m, 5m, 15m, 1h, 1d |

<a id="themes"></a>

## Workspace themes


| ID | Picker label | Default scheme |
| --- | --- | --- |
| a | 石墨终端 | dark |
| b | 行情手札 | light |
| c | 夜航 | dark |

Scheme choices · default, light, dark

<a id="layouts"></a>

## Layout presets


| ID | Rows × columns | Panes |
| --- | --- | --- |
| 1 | 1 × 1 | 1 |
| 2 | 1 × 2 | 2 |
| 2-rows | 2 × 1 | 2 |
| 3-cols | 1 × 3 | 3 |
| 3-rows | 3 × 1 | 3 |
| 3-left | 2 × 2 | 3 |
| 3-right | 2 × 2 | 3 |
| 3-top | 2 × 2 | 3 |
| 3-bottom | 2 × 2 | 3 |
| 4 | 2 × 2 | 4 |
| 4-cols | 1 × 4 | 4 |
| 4-rows | 4 × 1 | 4 |
| 4-left | 3 × 2 | 4 |
| 4-top | 2 × 3 | 4 |
| 6 | 2 × 3 | 6 |
| 8 | 2 × 4 | 8 |
| 16 | 4 × 4 | 16 |

<a id="gallery-scenes"></a>

## Gallery capture index


Capture IDs describe scenes to record. The capture manifest lists successful images and reasons for skipped scenes.

| ID | Scene |
| --- | --- |
| style-candles | Candles |
| style-hollow | Hollow candles |
| style-bars | Bars |
| style-line | Line |
| style-area | Area |
| style-heikin-ashi | Heikin Ashi |
| indicator-sma | SMA |
| indicator-ema | EMA |
| indicator-boll | BOLL |
| indicator-rsi | RSI |
| indicator-macd | MACD |
| indicator-vol | VOL |
| layout-4 | Four-pane workspace |
| layout-3-left | One plus two panes |
| theme-light | light mode |
| theme-dark | dark mode |
| drawing-trend | Trend line |
| drawing-fibonacci | Fibonacci retracement |
| drawing-rectangle | Rectangle |
| perpetual | BTC perpetual (archived snapshot) |
| pine | Moving-average script (Lumen Script) |
| wallet | Wallet markers (synthetic trades) |
| crypto | Crypto workspace (recorded bars) |
| dex | DEX pool (archived snapshot) |
| providers-forex | forex provider settings |
| providers-stock | stock provider settings |
| mobile | Mobile chart |
| alerts | Local alerts |
| paper | Paper trading ticket |
