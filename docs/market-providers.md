# 股票、外汇和文件行情

## 先选离线或实时

打开[示例与启动指南](getting-started.md#example-directory)。默认使用录制行情；导入本机 CSV / JSON 也无需 key。需要在线服务时，在「行情源」选择服务商，输入自己的 key 并保存，然后选择该账号获准访问的品种和周期。

默认配置把 key 保存在当前来源的 localStorage。IndexedDB 用于缓存历史行情。查询或订阅时，浏览器直接向选中的服务商发送认证信息。同源脚本可读取本地凭据；不要把 key 放入源码、测试、截图、日志或问题报告。清除面板凭据或调用 `manager.keys.remove(id)` 删除本地副本；已泄露的 key 还需在服务商处撤销。[安全政策](../SECURITY.md)

这是**可选、全客户端**扩展。没有代理、服务器、抓取、签名、真实交易或内置 API key。
打开 `npm start` 的 `/examples/market-providers/`，点击「行情源」。默认仅加载本机录制文件，
没有 key 不请求服务商。现有加密货币 ETH gateway/WS/校验/恢复路径不变。

## 免费权限与官方端点

下表的套餐/CORS 信息来自本轮 owner 提供的官方文档查阅与带 `Origin` 的 curl 响应验证；
本次实现只运行 mock，没有联网复核或用真实 key 验收。套餐/CORS 可随服务商变化。
`Access-Control-Allow-Origin` 是浏览器直连能力，不是再分发或商业使用授权。

|provider|实现|免费额度与限制|CORS 验证记录（owner 提供）|
|---|---|---|---|
|[Twelve Data](https://twelvedata.com/docs)|`/symbol_search`、`/time_series`、可选 `/market_state`；官方 quote WS|Basic 8 credits/分钟、800/UTC日。股票/ETF/外汇/商品现货/crypto，实际符号与权限由源决定。WS 是 trial：1连接、最多8个试用符号；本适配器每实例最多1条连接/1个符号，不自动重连。|`api.twelvedata.com`，ACAO `*`|
|[Alpha Vantage](https://www.alphavantage.co/documentation/)|`SYMBOL_SEARCH`，股票日/周K，`FX_DAILY/FX_WEEKLY`|25次/天；`TIME_SERIES_INTRADAY` premium，不伪装免费分钟K。日线使用 compact 最近100根；周线返回源提供的真实周K。HTTP200 `Information/Note` 按配额/权限错误处理。|`www.alphavantage.co/query`，ACAO `*`|
|[Massive](https://massive.com/docs)|`/v3/reference/tickers`、`/v2/aggs/ticker/.../range/...` 日/周K；外汇 `C:EURUSD`、指数 `I:...` 按套餐|Stocks Basic：日终、2年历史、5次/分钟。当日数据20:15 ET前可能403 NOT_AUTHORIZED；Currencies Basic 也是日终，指数/其他资产须有对应授权。只用 `api.massive.com`，不同时打原 Polygon 域名。|`api.massive.com`/`api.polygon.io`，回显请求 Origin|
|[Finnhub](https://finnhub.io/docs/api)|`/search`、可选 `/stock/market-status`、官方成交WS；付费用户可尝试 `/stock/candle`|60次/分钟且30次/秒；免费实时WS最多50符号，本适配器每feed一个符号。免费 candle403时明确显示「需付费套餐」，不会当空历史。可以勾选最近导入文件作为历史（必须同符号同周期），叠加真实成交。|`finnhub.io/api/v1`，ACAO `*`|

[Twelve 条款](https://twelvedata.com/terms)、[Finnhub 条款](https://finnhub.io/terms)：免费个人/内部使用，
不代表可用于公开商业展示/转售。另见 [AV 条款](https://www.alphavantage.co/terms_of_service/)、
[Massive 条款](https://massive.com/terms)。用户需自行确认账户/交易所授权，UI 保留官方链接。

**期货缺口**：尚未核实到免费、允许浏览器直连的期货 OHLCV。期货走 CSV/JSON。
本轮没有猜测/实现 Massive 付费期货专用端点；已实现的指数 agg 仍取决于套餐。
Twelve 的 XAU/USD 等若源提供 OHLC，可标为「商品现货」，不当成期货合约。
AV 商品基准（WTI 等）价格点不具备 OHLC，当前不转换成虚假K线，返回明确数据不可用错误。
这不是全交易所/全资产覆盖承诺。

## 接入 API（显式加载，不进首图）

```js
import { createMarketProviders, createProviderFeed } from './lib/market-providers.mjs';
const providers = await createMarketProviders();
// key 必须来自用户输入，示例不内置 key。
providers.keys.set('twelve', keyInput.value);
keyInput.value = '';
const provider = await providers.get('twelve');
const feed = await createProviderFeed(provider, {
  symbol: 'AAPL', assetClass: 'stock', timeZone: 'America/New_York', live: false
});
await chart.setDatafeed(null); // release old public feed subscription
await chart.setInterval('1m');
await chart.setDatafeed(feed, { from, to, limit: 300 });
```

`MarketProvider`：`id/name/assetClasses/needsKey/limits/intervals`、
`search(query,{assetClass,signal})`、`history({symbol,interval,from,to,signal})`、
可选 `subscribe(symbol,interval,onBar,{onStatus,seed}) → unsubscribe`、`session(symbol)`。
所有时间为 UTC 毫秒；只保留实际返回的合法 OHLCV，按时间排序、同时间最后记录胜出。
没有 volume 的 FX quote 记为0（未提供成交量，不代表实际零成交），不插值/补桶。
`session()` 在历史完成后返回 exchange timezone 元数据；未加载之前只有声明的默认值。
`get().test()` 只发一次轻量 search（消耗本地/服务商配额），不自动测试全部服务商。

`src/market-providers/index.mjs` 另导出同步 `createProviderFeed`、
`registerProviderFeed`（复用原 `registerDatafeed`，返回 id/feed/dispose）、
`createProviderSearch`（250ms防抖、AbortController、世代丢弃、按provider限速队列）。
不同provider的同一符号保留来源，单源拒绝不阻断其他结果。

`mountMarketProviders({chart,container,header,onLayout})` 在宿主提供的 dock 挂载面板，
并通过现有 plugin toolbar 安装「行情源」按钮。宿主 `onLayout` 负责为dock预留空间；
示例的手机 sheet ≤45dvh（且≤55%），图表格至少280px，不遮挡价格轴。
无此显式调用的现有页面不出现新按钮/请求/定时器/绘制开销。
关闭或销毁时宿主也应销毁 chart，终止其当前 datafeed 订阅；manager.close 释放新provider的WS。

## 交易时段与时区

实际 bars 的索引等距，周末、假日和休市缺口**压缩**，不创建空白日或假K线。
新 UI 的时间轴/十字线时间标签支持交易所 IANA 时区、UTC、用户本地时区；
原始 UTC 时间戳不改写。夏令时按 `Intl.DateTimeFormat` 的日期偏移解析。
DST 回拨重叠的本地时刻无法仅凭无偏移文本消歧，导入建议给ISO UTC/显式偏移。

已知 US Eastern 股票/ETF 正常时段09:30–16:00；盘前/盘后有真实 bars 时可切换显示，淡色背景区分。
非美股不假定美股日历，不凭空推断全球节假日；优先保留源的实际数据。
`sessionInfo` 可接收宿主已知 holidayDates；缺省不自造节假日。日/周K不被盘前过滤误删。

## 本地导入与大文件

CSV：文件选择或粘贴，表头不区分大小写，别名 time/date/datetime/timestamp、o/h/l/c/v；
支持BOM、CRLF、双引号、转义引号、引号内换行。JSON：OHLCV对象数组，或 `{"bars":[...]}` /
`{"candles":[...]}`（数组须为第一个且唯一成员）。不执行表达式/公式。日期接受Unix秒、毫秒、ISO，
无时区的日期/时间按用户指定IANA时区解释。错误报告行号（JSON为记录序号）、去重数、错误总数。
无效行不变成0价；未提供volume用0；错误详情最多展示1000条并明确提示剩余条数，**数据不静默截断**。

输入安全上限256MiB，每行/对象64KiB、CSV最多128列；超限显式拒绝。没有行数/50条等业务上限。
按64KiB扫描、逐记录JSON.parse；≥256KiB自动使用独立 ES module Worker，解析及最终排序在Worker执行，结果用可转移的Float64Array传回，再分批恢复Bar对象，避免百万对象同步structured-clone。
无Worker时分块异步回退（最终排序仍在主线程）；Worker120秒保护，失败不静默重试。
本次Node大样本/worker模拟测试不能证明所有手机的百万行体验，外部可再测内存。
导入只声明原有周期，不从1m假造1s或其他周期。

## 限额、缓存与隐私

- 每provider的token bucket加滚动窗口硬限制（避免初始突发+补充超过服务商每分钟/秒上限）：Twelve8/min+800/UTC日、AV25/UTC日、Massive5/min、Finnhub60/min+30/sec。
  扣次在发出前（失败请求也可能计费），计数按key指纹持久化；多标签页非原子，仅作保守本地预算，源端额度最终权威。
- 429遵守Retry-After，默认最多重试2次；若等待超过60秒直接报等待时间。日额度耗尽不重复重试，显示UTC次日恢复时间。
  AUTH、PREMIUM不重试。网络/CORS在浏览器无法精确区分，提示两种可能，不误报key无效。
- key仅存localStorage（`lumen.providers.keys.v1:*`）；输入保存后清空、显示 `••••`+末4位。
  不写进源码、日志、测试fixture/截图或错误。官方API要求query key/WS query token，因此浏览器网络面板和服务商必然可见；不能隐藏于本机恶意脚本/同源XSS。不要共享浏览器profile。
- IndexedDB仅缓存真实bars+session元数据，按provider/symbol/interval并验证请求覆盖区间（同一桶），TTL60秒；无IDB退回内存。
  缓存不保存key、请求URL或原始响应。请求统一credentials:omit/no-referrer，只有官方https/wss主机。
- 新WS不自动重连；被trial/套餐拒绝时有状态提示。此选择不涉及或改变原ETH WS恢复机制。

## 外部截图（全部mock，无真实key/外网）

```sh
npm start
LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev33-capture.mjs
```

page.route拦截官方请求并返回自制fixtures；结果 `dev33-results.json` 包含
passed/errors/foreignRequests/mockRequests/shots；预期5张 dev33 截图。B的绘图截图仅预留，不在本轮加入。
