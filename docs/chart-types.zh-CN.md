# 图表类型与功能

[English](chart-types.md)

本页从注册表生成。选择器名称、工具 ID 和参数保留应用中的拼写。

<a id="styles"></a>

## 主图样式


| ID | 选择器标签 |
| --- | --- |
| <a id="style-candles"></a>`candles` | 蜡烛 |
| <a id="style-hollow"></a>`hollow` | 空心 |
| <a id="style-bars"></a>`bars` | OHLC |
| <a id="style-line"></a>`line` | 线 |
| <a id="style-area"></a>`area` | 面积 |
| <a id="style-heikin-ashi"></a>`heikin-ashi` | Heikin Ashi |

<a id="indicators"></a>

## 指标


输入列显示注册的默认值，及定义中提供的范围和步长。VOL 为成交量指标。

### 趋势

| ID | 名称 | 窗格 | 输入参数 |
| --- | --- | --- | --- |
| <a id="indicator-zigzag"></a>`ZIGZAG` | ZigZag · 收盘反转 | overlay | deviation (number) = 5 [0.1…100, 步长 0.1] |
| <a id="indicator-vortex"></a>`VORTEX` | 涡旋 Vortex | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-elder"></a>`ELDER` | 艾尔德力量 Elder-Ray | separate | period (number) = 13 [1…10000, 步长 1] |
| <a id="indicator-bop"></a>`BOP` | 多空力量平衡 BOP | separate | — |
| <a id="indicator-chop"></a>`CHOP` | 震荡指数 Choppiness | separate | period (number) = 14 [2…10000, 步长 1] |
| <a id="indicator-super"></a>`SUPER` | 超级趋势 Supertrend | overlay | period (number) = 10 [1…10000, 步长 1]; multiplier (number) = 3 [0.1…20, 步长 0.1] |
| <a id="indicator-sar"></a>`SAR` | 抛物线转向 Parabolic SAR | overlay | acceleration (number) = 0.02 [0.001…1, 步长 0.001]; maximum (number) = 0.2 [0.001…1, 步长 0.001] |
| <a id="indicator-adx"></a>`ADX` | 趋向指标 ADX / DMI | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-aroon"></a>`AROON` | 阿隆 Aroon | separate | period (number) = 25 [1…10000, 步长 1] |
| <a id="indicator-chopzone"></a>`CHOPZONE` | 震荡区域 Chop Zone | separate | ema (number) = 34 [1…10000, 步长 1]; period (number) = 30 [2…10000, 步长 1] |
| <a id="indicator-correl"></a>`CORREL` | 相关系数 Correlation / Trend Strength | separate | period (number) = 20 [1…10000, 步长 1]; lag (number) = 1 [1…10000, 步长 1]; timeTrend (boolean) = false |
| <a id="indicator-lrslope"></a>`LRSLOPE` | 线性回归斜率 Linear Regression Slope | separate | period (number) = 14 [2…10000, 步长 1] |
| <a id="indicator-bbtrend"></a>`BBTREND` | 布林趋势 BBTrend | separate | fast (number) = 20 [2…10000, 步长 1]; slow (number) = 50 [2…10000, 步长 1]; deviation (number) = 2 [0.1…10, 步长 0.1] |
| <a id="indicator-er"></a>`ER` | Kaufman 效率比 Efficiency Ratio | separate | period (number) = 10 [1…10000, 步长 1] |
| <a id="indicator-vhf"></a>`VHF` | 垂直水平过滤 VHF | separate | period (number) = 28 [2…10000, 步长 1] |

### 动量与振荡

| ID | 名称 | 窗格 | 输入参数 |
| --- | --- | --- | --- |
| <a id="indicator-rsi"></a>`RSI` | 相对强弱 RSI | separate | period (number) = 14 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-macd"></a>`MACD` | MACD | separate | fast (number) = 12 [1…10000, 步长 1]; slow (number) = 26 [1…10000, 步长 1]; signal (number) = 9 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-stoch"></a>`STOCH` | 随机指标 Stochastic | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-fisher"></a>`FISHER` | 费雪变换 Fisher | separate | period (number) = 9 [1…10000, 步长 1] |
| <a id="indicator-dpo"></a>`DPO` | 去趋势价格 DPO | separate | period (number) = 20 [1…10000, 步长 1] |
| <a id="indicator-ppo"></a>`PPO` | 百分比价格振荡 PPO | separate | fast (number) = 12 [1…10000, 步长 1]; slow (number) = 26 [1…10000, 步长 1]; signal (number) = 9 [1…10000, 步长 1] |
| <a id="indicator-tsi"></a>`TSI` | 真实强弱 TSI | separate | fast (number) = 13 [1…10000, 步长 1]; slow (number) = 25 [1…10000, 步长 1] |
| <a id="indicator-cmo"></a>`CMO` | Chande 动量振荡 CMO | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-rvi"></a>`RVI` | 相对活力 RVI | separate | period (number) = 10 [1…10000, 步长 1] |
| <a id="indicator-stochrsi"></a>`STOCHRSI` | 随机相对强弱 StochRSI | separate | rsiPeriod (number) = 14 [1…10000, 步长 1]; period (number) = 14 [1…10000, 步长 1]; k (number) = 3 [1…10000, 步长 1]; d (number) = 3 [1…10000, 步长 1] |
| <a id="indicator-cci"></a>`CCI` | 顺势指标 CCI | separate | period (number) = 20 [1…10000, 步长 1] |
| <a id="indicator-wr"></a>`WR` | 威廉指标 Williams %R | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-roc"></a>`ROC` | 变动率 ROC | separate | period (number) = 12 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-mom"></a>`MOM` | 动量 Momentum | separate | period (number) = 10 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-ao"></a>`AO` | 动量震荡 Awesome Oscillator | separate | fast (number) = 5 [1…10000, 步长 1]; slow (number) = 34 [1…10000, 步长 1] |
| <a id="indicator-trix"></a>`TRIX` | 三重平滑变动率 TRIX | separate | period (number) = 15 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-uo"></a>`UO` | 终极振荡 Ultimate Oscillator | separate | fast (number) = 7 [1…10000, 步长 1]; middle (number) = 14 [1…10000, 步长 1]; slow (number) = 28 [1…10000, 步长 1] |
| <a id="indicator-crsi"></a>`CRSI` | Connors RSI 康纳斯相对强弱 | separate | rsiPeriod (number) = 3 [1…10000, 步长 1]; streakPeriod (number) = 2 [1…10000, 步长 1]; rankPeriod (number) = 100 [1…10000, 步长 1] |
| <a id="indicator-coppock"></a>`COPPOCK` | Coppock Curve 科波克曲线 | separate | fast (number) = 11 [1…10000, 步长 1]; slow (number) = 14 [1…10000, 步长 1]; period (number) = 10 [1…10000, 步长 1] |
| <a id="indicator-kst"></a>`KST` | Know Sure Thing 确然指标 | separate | roc1 (number) = 10 [1…10000, 步长 1]; roc2 (number) = 15 [1…10000, 步长 1]; roc3 (number) = 20 [1…10000, 步长 1]; roc4 (number) = 30 [1…10000, 步长 1]; sma1 (number) = 10 [1…10000, 步长 1]; sma2 (number) = 10 [1…10000, 步长 1]; sma3 (number) = 10 [1…10000, 步长 1]; sma4 (number) = 15 [1…10000, 步长 1]; signal (number) = 9 [1…10000, 步长 1] |
| <a id="indicator-stc"></a>`STC` | Schaff Trend Cycle 沙夫趋势周期 | separate | fast (number) = 23 [1…10000, 步长 1]; slow (number) = 50 [1…10000, 步长 1]; period (number) = 10 [1…10000, 步长 1]; alpha (number) = 0.5 [0.01…1, 步长 0.01] |
| <a id="indicator-cog"></a>`COG` | Ehlers Center of Gravity 重心 | separate | period (number) = 10 [1…10000, 步长 1] |
| <a id="indicator-smi"></a>`SMI` | Stochastic Momentum Index 随机动量 | separate | period (number) = 10 [1…10000, 步长 1]; smooth (number) = 3 [1…10000, 步长 1]; signal (number) = 3 [1…10000, 步长 1] |
| <a id="indicator-rci"></a>`RCI` | Rank Correlation Index 排序相关 | separate | period (number) = 9 [2…10000, 步长 1] |
| <a id="indicator-accel"></a>`ACCEL` | Accelerator Oscillator 加速振荡 | separate | fast (number) = 5 [1…10000, 步长 1]; slow (number) = 34 [1…10000, 步长 1]; period (number) = 5 [1…10000, 步长 1] |
| <a id="indicator-pmo"></a>`PMO` | Price Momentum Oscillator 价格动量振荡 | separate | first (number) = 35 [2…10000, 步长 1]; second (number) = 20 [2…10000, 步长 1]; signal (number) = 10 [1…10000, 步长 1] |
| <a id="indicator-rsidiv"></a>`RSIDIV` | RSI Divergence 已确认背离 | separate | period (number) = 14 [1…10000, 步长 1]; left (number) = 5 [1…10000, 步长 1]; right (number) = 5 [1…10000, 步长 1] |
| <a id="indicator-adrbars"></a>`ADRBARS` | Advance/Decline Ratio 单品种涨跌柱 | separate | period (number) = 14 [1…10000, 步长 1] |

### 波动率

| ID | 名称 | 窗格 | 输入参数 |
| --- | --- | --- | --- |
| <a id="indicator-atr"></a>`ATR` | 平均真实波幅 ATR | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-hv"></a>`HV` | 历史波动率 Historical Volatility | separate | period (number) = 20 [2…10000, 步长 1]; annualization (number) = 252 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-bbmetrics"></a>`BBMETRICS` | 布林 %B / Bandwidth | separate | period (number) = 20 [1…10000, 步长 1]; deviation (number) = 2 [0.1…20, 步长 0.1]; source (source) = close |
| <a id="indicator-adr"></a>`ADR` | 平均日波幅 Average Daily Range · 已收盘 UTC | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-mass"></a>`MASS` | Mass Index 梅斯指标 | separate | ema (number) = 9 [1…10000, 步长 1]; period (number) = 25 [1…10000, 步长 1] |
| <a id="indicator-rvolat"></a>`RVOLAT` | Relative Volatility Index 相对波动率 | separate | period (number) = 10 [2…10000, 步长 1]; smooth (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-stddev"></a>`STDDEV` | 标准差 Standard Deviation | separate | period (number) = 20 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-ulcer"></a>`ULCER` | Ulcer Index 溃疡指数 | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-chaikinv"></a>`CHAIKINV` | Chaikin Volatility 蔡金波动率 | separate | ema (number) = 10 [1…10000, 步长 1]; period (number) = 10 [1…10000, 步长 1] |

### 成交量

| ID | 名称 | 窗格 | 输入参数 |
| --- | --- | --- | --- |
| <a id="indicator-vwap"></a>`VWAP` | 成交量加权均价 VWAP · UTC | overlay | — |
| <a id="indicator-vol"></a>`VOL` | 成交量 Volume + MA | separate | period (number) = 20 [1…10000, 步长 1] |
| <a id="indicator-obv"></a>`OBV` | 能量潮 OBV | separate | — |
| <a id="indicator-vpvr"></a>`VPVR` | 可见区间成交量分布 VPVR | overlay | rows (number) = 24 [4…200, 步长 1]; valueArea (number) = 70 [1…100, 步长 1]; dockLeft (boolean) = false |
| <a id="indicator-avwap"></a>`AVWAP` | 锚定 VWAP · 点击选起点 | overlay | anchor (number) = 0 [0…8640000000000000, 步长 1] |
| <a id="indicator-emv"></a>`EMV` | 简易波动 EMV | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-force"></a>`FORCE` | 力量指数 EFI | separate | period (number) = 13 [1…10000, 步长 1] |
| <a id="indicator-chaikin"></a>`CHAIKIN` | Chaikin 振荡 | separate | fast (number) = 3 [1…10000, 步长 1]; slow (number) = 10 [1…10000, 步长 1] |
| <a id="indicator-mfi"></a>`MFI` | 资金流量指标 MFI | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-cmf"></a>`CMF` | 蔡金资金流 Chaikin Money Flow | separate | period (number) = 20 [1…10000, 步长 1] |
| <a id="indicator-adl"></a>`ADL` | 累积派发 Accumulation / Distribution | separate | — |
| <a id="indicator-klinger"></a>`KLINGER` | Klinger Oscillator 克林格成交量 | separate | fast (number) = 34 [1…10000, 步长 1]; slow (number) = 55 [1…10000, 步长 1]; signal (number) = 13 [1…10000, 步长 1] |
| <a id="indicator-netvol"></a>`NETVOL` | 净成交量 Net Volume · 柱方向估算 | separate | — |
| <a id="indicator-pvo"></a>`PVO` | Percentage Volume Oscillator 成交量振荡 | separate | fast (number) = 12 [1…10000, 步长 1]; slow (number) = 26 [1…10000, 步长 1]; signal (number) = 9 [1…10000, 步长 1] |
| <a id="indicator-pvt"></a>`PVT` | Price Volume Trend 量价趋势 | separate | — |
| <a id="indicator-rollvwap"></a>`ROLLVWAP` | Rolling VWAP 滚动时间加权成交价 | overlay | minutes (number) = 1440 [1…100800, 步长 1] |
| <a id="indicator-vwrsi"></a>`VWRSI` | Volume-weighted RSI 成交量加权强弱 | separate | period (number) = 14 [1…10000, 步长 1] |
| <a id="indicator-vindex"></a>`VINDEX` | Positive / Negative Volume Index 正负量指数 | separate | initial (number) = 1000 [0.01…1000000000, 步长 0.01] |
| <a id="indicator-rvoltime"></a>`RVOLTIME` | Relative Volume at Time 同 UTC 时段相对量 | separate | days (number) = 10 [1…365, 步长 1] |

### 移动平均

| ID | 名称 | 窗格 | 输入参数 |
| --- | --- | --- | --- |
| <a id="indicator-sma"></a>`SMA` | 简单移动平均 SMA | overlay | period (number) = 20 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-ema"></a>`EMA` | 指数移动平均 EMA | overlay | period (number) = 20 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-alma"></a>`ALMA` | Arnaud Legoux MA | overlay | period (number) = 9 [1…10000, 步长 1]; offset (number) = 0.85 [0…1, 步长 0.01]; sigma (number) = 6 [0.1…20, 步长 0.1] |
| <a id="indicator-kama"></a>`KAMA` | Kaufman 自适应均线 | overlay | period (number) = 10 [1…10000, 步长 1]; fast (number) = 2 [1…10000, 步长 1]; slow (number) = 30 [1…10000, 步长 1] |
| <a id="indicator-wma"></a>`WMA` | 加权移动平均 WMA | overlay | period (number) = 20 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-hma"></a>`HMA` | Hull 移动平均 HMA | overlay | period (number) = 20 [2…10000, 步长 1]; source (source) = close |
| <a id="indicator-dema"></a>`DEMA` | 双重指数均线 DEMA | overlay | period (number) = 20 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-tema"></a>`TEMA` | 三重指数均线 TEMA | overlay | period (number) = 20 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-vwma"></a>`VWMA` | 成交量加权均线 VWMA | overlay | period (number) = 20 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-rma"></a>`RMA` | Wilder 平滑均线 RMA | overlay | period (number) = 14 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-mcginley"></a>`MCGINLEY` | McGinley Dynamic 动态均线 | overlay | period (number) = 14 [1…10000, 步长 1]; k (number) = 0.6 [0.1…1, 步长 0.1]; source (source) = close |
| <a id="indicator-zlema"></a>`ZLEMA` | 零延迟 EMA ZLEMA | overlay | period (number) = 20 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-twap"></a>`TWAP` | 时间加权均价 TWAP · UTC | overlay | — |
| <a id="indicator-median"></a>`MEDIAN` | 滚动中位数 Median | overlay | period (number) = 21 [1…10000, 步长 1]; source (source) = close |
| <a id="indicator-alligator"></a>`ALLIGATOR` | Williams Alligator 威廉鳄鱼 | overlay | jaw (number) = 13 [1…10000, 步长 1]; teeth (number) = 8 [1…10000, 步长 1]; lips (number) = 5 [1…10000, 步长 1]; jawShift (number) = 8 [0…100, 步长 1]; teethShift (number) = 5 [0…100, 步长 1]; lipsShift (number) = 3 [0…100, 步长 1] |

### 通道与带

| ID | 名称 | 窗格 | 输入参数 |
| --- | --- | --- | --- |
| <a id="indicator-boll"></a>`BOLL` | 布林带 Bollinger Bands | overlay | period (number) = 20 [1…10000, 步长 1]; deviation (number) = 2 [0.1…20, 步长 0.1]; source (source) = close |
| <a id="indicator-linreg"></a>`LINREG` | 线性回归通道 | overlay | period (number) = 20 [2…10000, 步长 1]; deviation (number) = 2 [0.1…10, 步长 0.1] |
| <a id="indicator-kelt"></a>`KELT` | 肯特纳通道 Keltner | overlay | period (number) = 20 [1…10000, 步长 1]; atrPeriod (number) = 20 [1…10000, 步长 1]; multiplier (number) = 2 [0.1…20, 步长 0.1] |
| <a id="indicator-donch"></a>`DONCH` | 唐奇安通道 Donchian | overlay | period (number) = 20 [1…10000, 步长 1] |
| <a id="indicator-ichimoku"></a>`ICHIMOKU` | 一目均衡表 Ichimoku | overlay | conversion (number) = 9 [1…10000, 步长 1]; base (number) = 26 [1…10000, 步长 1]; span (number) = 52 [1…10000, 步长 1] |
| <a id="indicator-envelopes"></a>`ENVELOPES` | 均线包络 Envelopes | overlay | period (number) = 20 [1…10000, 步长 1]; percent (number) = 2 [0…100, 步长 0.1]; source (source) = close |
| <a id="indicator-stderr"></a>`STDERR` | 标准误差带 Standard Error Bands | overlay | period (number) = 21 [3…10000, 步长 1]; multiplier (number) = 2 [0.1…10, 步长 0.1] |
| <a id="indicator-ckstop"></a>`CKSTOP` | Chande Kroll Stop | overlay | period (number) = 10 [1…10000, 步长 1]; stopPeriod (number) = 9 [1…10000, 步长 1]; multiplier (number) = 1 [0.1…10, 步长 0.1] |
| <a id="indicator-vstop"></a>`VSTOP` | 波动率止损 Volatility Stop | overlay | period (number) = 20 [1…10000, 步长 1]; multiplier (number) = 2 [0.1…10, 步长 0.1] |
| <a id="indicator-chandelier"></a>`CHANDELIER` | 吊灯止损 Chandelier Exit | overlay | period (number) = 22 [1…10000, 步长 1]; multiplier (number) = 3 [0.1…10, 步长 0.1] |

### 支撑与阻力

| ID | 名称 | 窗格 | 输入参数 |
| --- | --- | --- | --- |
| <a id="indicator-pivot"></a>`PIVOT` | 标准枢轴 Pivot · UTC 日/周 | overlay | method (number) = 0 [0…2, 步长 1]; weekly (boolean) = false |
| <a id="indicator-fractals"></a>`FRACTALS` | Williams Fractals 威廉分形 · 已确认 | overlay | left (number) = 2 [1…10000, 步长 1]; right (number) = 2 [1…10000, 步长 1] |
| <a id="indicator-autofib"></a>`AUTOFIB` | Confirmed Pivot Fib 枢轴斐波回撤 | overlay | left (number) = 2 [1…10000, 步长 1]; right (number) = 2 [1…10000, 步长 1] |
| <a id="indicator-donchwidth"></a>`DONCHWIDTH` | Donchian Width 唐奇安宽度 | separate | period (number) = 20 [1…10000, 步长 1] |

### 钱包/链上

| ID | 名称 | 窗格 | 输入参数 |
| --- | --- | --- | --- |

<a id="drawings"></a>

## 绘图工具


| 工具组 | 选择器名称 / 序列化 ID |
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

## 行情源


| ID | 供应商 | 资产类别 | 周期 |
| --- | --- | --- | --- |
| twelve | Twelve Data | 股票, ETF, 外汇, 商品现货, 加密, 指数 | 1m, 5m, 15m, 1h, 4h, 1d, 1w |
| alpha | Alpha Vantage | 股票, ETF, 外汇, 商品现货 | 1d, 1w |
| massive | Massive | 股票, ETF, 外汇, 加密, 指数 | 1d, 1w |
| finnhub | Finnhub | 股票, 外汇, 加密 | 1m, 5m, 15m, 1h, 1d |

<a id="themes"></a>

## 工作台主题


| ID | 界面名称 | 默认模式 |
| --- | --- | --- |
| a | 石墨终端 | dark |
| b | 行情手札 | light |
| c | 夜航 | dark |

可选明暗模式 · default, light, dark

<a id="layouts"></a>

## 布局预设


| ID | 行 × 列 | 窗格数 |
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

## 画廊取景索引


以下 ID 描述待拍摄的场景。截图运行后的 manifest 记录实际图片及跳过原因。

| ID | 场景 |
| --- | --- |
| style-candles | 蜡烛 |
| style-hollow | 空心 |
| style-bars | OHLC |
| style-line | 线 |
| style-area | 面积 |
| style-heikin-ashi | Heikin Ashi |
| indicator-sma | 简单移动平均 SMA |
| indicator-ema | 指数移动平均 EMA |
| indicator-boll | 布林带 Bollinger Bands |
| indicator-rsi | 相对强弱 RSI |
| indicator-macd | MACD |
| indicator-vol | 成交量 Volume + MA |
| layout-4 | 四窗格工作区 |
| layout-3-left | 一大两小窗格 |
| theme-light | 浅色模式 |
| theme-dark | 深色模式 |
| drawing-trend | 趋势线 |
| drawing-fibonacci | 斐波那契 |
| drawing-rectangle | 矩形 |
| perpetual | BTC 永续（归档快照） |
| pine | 均线脚本（Lumen Script） |
| wallet | 钱包标记（合成交易样本） |
| crypto | 加密工作区（录制行情） |
| dex | DEX 池（归档快照） |
| providers-forex | 外汇行情源设置 |
| providers-stock | 股票行情源设置 |
| mobile | 移动视图 |
| alerts | 本地提醒 |
| paper | 模拟交易面板 |
