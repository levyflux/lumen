// Keys are authored labels. Column three overrides legacy bilingual Chinese copy.
export const zh=Object.create(null),en=Object.create(null);
export function registerMessages(rows){
 for(const row of rows.split('\n')){
  const [key,english,chinese=key]=row.split('|');
  zh[key]=chinese;en[key]=english;
 }
}
registerMessages(`参数|Parameters
多入|LE
多出|LX
空入|SE
空出|SX
移除|Remove
鲸鱼|Large trades
自定义标签|Custom tags
上轨|Upper band
下轨|Lower band
中轨|Middle band
柱|Histogram
值|Value
回归|Regression
转换|Conversion
基准|Base
先行 A +26|Leading A +26
先行 B +26|Leading B +26
迟行值 −26|Lagging value −26
上升趋势|Uptrend
下降趋势|Downtrend
带宽 %|Bandwidth %
中线|Midline
上升止损|Rising stop
下降止损|Falling stop
前值|Previous value
看涨背离|Bullish divergence
看跌背离|Bearish divergence
可见|Visible
当前K线|Current bar
{period} 净 {metric}|{period} net {metric}
买{n}/卖{m}|{n} buys / {m} sells
总Σ{raw}|Total Σ{raw}
总计 Σ {raw}|Total Σ {raw}
{n}笔未估值|{n} unvalued trades
副图|Indicator pane
本段累计成交量差|Cumulative volume delta
已隐藏|Hidden
未提供|Unavailable
显隐|Toggle visibility
显隐 {raw}|Toggle visibility {raw}
参数 {raw}|Parameters {raw}
上|Upper
中|Middle
下|Lower
多仓|Longs
空仓|Shorts
多 {raw}|Long {raw}
空 {raw}|Short {raw}
买 限价 {raw}|Buy limit {raw}
卖 限价 {raw}|Sell limit {raw}
买 止损 {raw}|Buy stop {raw}
卖 止损 {raw}|Sell stop {raw}
模拟强平 {raw}|Simulated liquidation {raw}
{kind} 新价格 {raw}|{kind} new price {raw}
点|points
数据源未提供|Unavailable from source
样本不足|Insufficient samples
当前时段无样本|No samples in this interval
无早于 {raw} 的数据|No data before {raw}
采集中…|Collecting…
持仓量 OI|Open interest|持仓量
主图单位|Price units
年化|Annualized
返回单图|Return to single chart
起点|Start
左肩|Left shoulder
颈1|Neck 1
头|Head
颈2|Neck 2
右肩|Right shoulder
终点|End
时间周期弧 · {raw}|Time cycles · {raw}
矩形整理 · 水平匹配|Rectangle · Levels match
矩形整理 · 水平不匹配|Rectangle · Levels differ
OHLC量能估算 · 无成交量|OHLC estimate · No volume
OHLC估算 POC {raw}|OHLC estimated POC {raw}|OHLC 估算量峰价 {raw}
最大回撤 · 无正价格样本|Maximum drawdown · No positive prices
收盘最大回撤 {raw}|Close drawdown {raw}
分位带 · 无样本|Quantile band · No samples
回归趋势 · 需至少3根K线|Regression trend · Requires at least 3 bars
价格/柱 {raw}|Price per bar {raw}
VWAP · 无成交量|VWAP · No volume
选择不超过200根真实K线后放置|Select up to 200 bars before placing
GHOST · 本地复制|Local bar copy|本地复制
波段交替|Alternating waves
非交替波段|Non-alternating waves
双击编辑注释|Double-click to edit note
至少3根样本|At least 3 bars required
均值置信带 · 正态近似95%|Mean confidence band · 95% normal approximation
比例匹配|Ratios match
比例不符|Ratios differ
预测|Forecast
投射 {raw}|Projection {raw}
标注|Annotation
Lumen · 行情工作台|Lumen · Market workspace
off|Off|关闭
共 {n} 根 K 线|{n} bars
已加载 {n} 根 K 线|{n} bars loaded
加载行情…|Loading market data…
买|Buy
卖|Sell
开盘|Open
收盘|Close
部分时段无成交|No trades in some periods
{n} 段数据缺口|{n} data gaps
所选区间暂无 K 线|No bars in the selected range
数据源暂不可用|Data source temporarily unavailable
暂无成交数据|No trade data
最低|Low
最高|High
品种|Symbol
24 小时涨跌|24-hour change
本地模拟|Local simulation
快速搜索|Quick search
历史导航|History navigator
区间涨跌幅|Visible change
可见 K 线 {n} 根|{n} bars
24 小时最低|24h low
24 小时最高|24h high
放大主图|Maximize price chart
还原副图|Restore panes
搜索指标、绘图、钱包或操作|Search indicators, drawings, wallets or actions
图表操作搜索|Chart command search
查无结果，请尝试其他关键词|No matches. Try another keyword.
选择结果|Select
执行操作|Run
快捷操作加载失败，请重试|Could not load quick actions. Try again.
图表类型|Chart type
图表视图|Chart view
切换钱包标记|Toggle wallet markers
线形图|Line chart
面积图|Area chart
普通蜡烛|Candlesticks
空心蜡烛图|Hollow candles
美国线|OHLC bars
平均蜡烛|Heikin Ashi
图表恢复默认范围|Reset visible range
前往最新|Go to latest
指标周期超出允许范围|Period outside the allowed range
指标已添加|Indicator added
已定位 K 线，当前未显示该成交标记|Bar located. This trade marker is hidden.
图表操作失败，请重试|Chart action failed. Try again.
K 线周期|Chart interval
K 线回放|Bar replay
指标|Indicators
指标目录|Indicator catalog
兼容指标与数据源|Legacy indicators and data sources
常用六项|Six common studies
清空指标|Clear indicators
勾选可组合。下拉切换单项。|Check multiple studies or select one from the list.
主图叠加|Overlay
关闭|Close
唐奇安通道|Donchian channel
肯特纳通道|Keltner channel
已选 {n} 项|Selected: {n}
独立窗格|Separate pane
技术指标|Technical indicators
EMA 20 · 副图|EMA 20 · Separate pane
订单流与链上|Order flow and on-chain
主动买卖量|Taker volume
累计成交量差|Cumulative volume delta
资金池流动性|Pool liquidity
永续合约|Perpetual futures
未平仓量|Open interest
资金费率|Funding rate
多空强平量|Liquidations
账户多空比|Long/short account ratio
回到最新 K 线|Go to latest bar
画线工具|Drawing tools
图表设置|Chart settings
外观|Appearance
关闭图表设置|Close chart settings
钱包标记|Wallet markers
钱包标记动效|Wallet marker animations
显示或隐藏钱包标记 (W)|Toggle wallet markers (W)
提醒|Alerts
头像显示|Avatar display
头像买卖筛选|Filter avatars by trade side
全部|All
仅买入|Buys only
仅卖出|Sells only
隐藏地址与恢复|Hidden addresses and restore
图表极简模式|Minimal chart
钱包流|Wallet flow
插件工具|Plugin tools
工作台风格|Workspace theme
石墨终端|Graphite
行情手札|Market journal
夜航|Night flight
涨跌配色|Up/down colors
绿 / 红|Green / red
蓝 / 橙 · 色盲友好|Blue / orange · Colorblind-friendly
明暗模式|Color scheme
跟随风格|Follow theme
浅色|Light
深色|Dark
行情明细|Market details
明细|Details
绘图|Drawings
画线工具栏|Drawing toolbar
平移|Pan
线条|Lines
斐波与通道|Fibonacci and channels
形状与文字|Shapes and text
测量与仓位|Measurements and positions
对象树|Object tree
绘图对象树|Drawing object tree
磁吸|Magnet
磁吸 · Ctrl/Cmd 临时启用|Magnet · Hold Ctrl/Cmd temporarily
删除全部绘图|Delete all drawings
清空|Clear
撤销|Undo
重做|Redo
行情图表|Price chart
行情图|Market chart
价格图表|Price chart
在十字线价格设提醒|Create alert at crosshair price
设提醒|Set alert
收起图例|Collapse legend
收起或展开图例|Toggle legend
展开或收起 OHLC 图例|Toggle OHLC legend
正在载入图表…|Loading chart…
指标显隐|Indicator visibility
当前蜡烛指标读数|Indicator values for this bar
返回主图 ↑|Back to price ↑
正在载入…|Loading…
浏览副图 ↓|Browse panes ↓
仓位测算|Position sizing
关闭仓位测算|Close position sizing
账户 USDC|Account USDC
风险 %|Risk %
所选标注|Selected drawing
水平线设提醒|Set horizontal line alert
颜色|Color
绘图颜色|Drawing color
蓝|Blue
涨色|Up color
跌色|Down color
主文字色|Text color
指标色|Indicator color
线型|Line style
绘图线型|Drawing line style
实线|Solid
虚线|Dashed
仓位测算设置|Position sizing settings
测算|Calculate
删除所选标注|Delete selected drawing
删除|Delete
关闭行情明细|Close market details
所选 K 线|Selected bar
收盘在本根振幅中的位置|Close within bar range
低|Low
高|High
可见区间|Visible range
市场观察|Market watch
钱包成交|Wallet trades
显示或隐藏钱包成交标记|Toggle wallet trade markers
标记|Markers
钱包筛选|Wallet filter
全部钱包|All wallets
成交方向|Trade side
全部方向|Both sides
买入|Buy
卖出|Sell
最近 {n} / {m} 笔|Recent: {n} / {m}
暂无成交记录|No trades yet
标注文字|Annotation text
取消|Cancel
保存|Save
历史范围|History range
专注|Focus
回放|Replay
导出|Export
附加 MA 20|Add MA 20
6 小时|6 hours
1 天|1 day
百分比价格轴|Percentage price scale
对数价格轴|Log price scale
缩小|Zoom out
放大|Zoom in
复位|Reset
搜索品种|Search symbols
暂无行情|No market data
触摸绘图工具|Touch drawing tools
更多|More
周期|Interval
图表菜单|Chart menu
24 小时|24 hours
趋势|Trend
成交量|Volume
自定义|Custom
自选导入/导出|Import/export watchlist
十字线|Crosshair
{n} 图|{n} charts
{n} 列|{n} columns
{n} 行|{n} rows
{label}不透明度 %|{label} opacity %
{label}继承默认|Inherit default {label}
显示 {n} / {m}|Showing {n} / {m}
添加 {name}|Add {name}
收藏 {name}|Favorite {name}
取消收藏 {name}|Unfavorite {name}
同步 {label}|Sync {label}
图 {n} 交易对|Chart {n} symbol
图 {n} 周期|Chart {n} interval
图 {n} 同步组|Chart {n} sync group
最大化 / 还原图 {n}|Maximize / restore chart {n}
趋势线|Trend line
水平线|Horizontal line
垂直线|Vertical line
射线|Ray
延长线|Extended line
折线|Polyline
斐波那契|Fibonacci retracement
平行通道|Parallel channel
矩形|Rectangle
文字|Text
箭头|Arrow
箭头标记|Arrow marker
测量|Measure
多头仓位|Long position
空头仓位|Short position
拖动锚点 {n}|Drag anchor {n}
形状|Shapes
本根|This bar
移除 {name}|Remove {name}
复制价格 {name}|Copy price {name}
宿主行情|Host feed
K线 / 折线|Candles / line
多图布局|Chart layouts
钱包事件|Wallet events
截图|Screenshot
全屏|Fullscreen
数据来源与示例操作|Data sources and demo actions
真实 1m 聚合|Aggregated from 1m bars
列分隔条 {n}|Column separator {n}
行分隔条 {n}|Row separator {n}
自选|Watchlist
自选行情|Watchlist
脚本|Scripts
{n} 个品种|{n} symbols
选择第一点|Select the first point
选择第二点 · Esc 取消|Select the second point · Esc to cancel
选择第三点 · Esc 取消|Select the third point · Esc to cancel
在主图选择位置|Choose a position on the main chart
点击设置入场 · 拖动 TP / SL|Click to set entry · Drag TP / SL
显示|Show
隐藏|Hide
设置|Settings
缩放|Zoom
开|Open
收|Close
open|Open|开盘
low|Low|最低
close|Close|收盘
已添加{name}|Added {name}
已选中{name}|Selected {name}
左右键平移并逐根查看，Shift 加方向键快速平移，＋／－ 缩放。Enter 按当前收盘价放点。触屏双指缩放，单指拖动平移。选画线工具后在价格区放置端点，Esc 取消。平移工具可选择并拖动标注或端点。Delete 删除所选，Ctrl 或 Cmd 加 Z 撤销，加 Shift 重做。Alt+H 水平线、Alt+T 趋势线、Alt+F 斐波那契、Alt+R 重置、Alt+Shift+R 射线。右键打开图表菜单。|Use the arrow keys to pan one bar, hold Shift to pan faster, and use + or − to zoom. Enter places a point at the close. Pinch to zoom and drag to pan. Click the price area to draw, Esc to cancel. In pan mode drag a drawing or its endpoints. Delete removes the selection. Ctrl/Cmd+Z undoes, add Shift to redo. Alt+H adds a horizontal line, Alt+T a trend line, Alt+F a Fibonacci retracement, Alt+R resets, and Alt+Shift+R adds a ray. Right-click for chart actions.
true|On|开
false|Off|关
搜索失败 · {error}|Search failed · {error}
指标载入失败 · {error}|Could not load indicators · {error}`);
