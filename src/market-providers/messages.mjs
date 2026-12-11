// Loaded with the optional provider settings. Registered in the same locale
// service as the chart, including when the example imports the unbundled entry.
export const rows=`行情源|Market data sources
关闭行情源面板|Close market data source panel
关闭行情源|Close market data sources
API key 只存本机 localStorage；请求由浏览器直连官方端点。免费额度、权限及 CORS 由服务商决定。|API keys stay in localStorage on this device. The browser contacts official endpoints directly. Providers set quotas, access rights and CORS policies.
API key 与套餐（仅存本机）|API keys and plans (stored on this device)
保存 key|Save key
删除 key|Delete key
测试连接|Test connection
{raw} key 已保存到本机|{raw} key saved on this device
{raw} key 已删除|{raw} key removed
{raw} 连接成功（已消耗1次请求/credit）|Connected to {raw} (used one request/credit)|{raw} 连接成功（已消耗 1 次请求额度）
未配置|Not configured
官方条款|Official terms
官方 API 文档|Official API documentation
行情 provider|Market data provider|数据提供商
资产类别|Asset class
跨资产符号搜索|Search across asset classes
跨已配置源搜索|Search configured providers
行情代码|Market symbol
行情周期|Market interval
显示时区|Display time zone
交易所时区|Exchange time zone
用户本地时区|Local time zone
显示盘前盘后|Show pre-market and after-hours
启用官方实时成交流|Enable official live trade stream
Finnhub 叠加最近导入历史|Overlay the last imported history on Finnhub
加载行情|Load market data
部分源不可用：{raw}|Some providers are unavailable: {raw}
{n} 根真实K线|{n} source bars
无插值；休市按实际K线压缩|No interpolation. Market closures are compressed using observed bars.
请先导入所需周期的文件历史，再启用叠加|Import a history file at the required interval before enabling the overlay
符号（保持官方格式）|Symbol (use official format)
周期（不合成）|Interval (no synthetic bars)
轴与读数时区|Axis and readout time zone
时段|Session
实时（仅Twelve trial / Finnhub）|Live trades (Twelve trial / Finnhub only)|实时（仅 Twelve 试用套餐和 Finnhub）
Finnhub 免费无历史：使用文件历史|Finnhub free plan has no history. Use imported history.
无 key：CSV / JSON OHLCV 导入|Import CSV / JSON OHLCV without an API key
行情文件|Market data file
粘贴 OHLCV|Paste OHLCV
导入格式|Import format
导入符号|Import symbol
文件时区|File time zone
导入资产类别|Import asset class
导入周期|Import interval
校验并导入|Validate and import
解析 {n} 行…|Parsing {n} rows…
{n} 根|{n} bars
行{n}:{reason}|Row {n}: {reason}
另{n}条错误（报告只展示前1000条，数据未静默截断）|{n} further errors (only the first 1000 are shown; data was not silently truncated)
格式|Format
符号|Symbol
资产|Asset
时区（IANA，如 America/New_York）|Time zone (IANA, e.g. America/New_York)
原始K线周期|Source bar interval
期货：免费浏览器K线源未核实。用CSV/JSON导入；本轮不猜测付费期货端点。|Futures: no verified free browser bar feed. Import CSV/JSON. No unverified paid endpoints are used.
Basic：8 credits/分钟、800/UTC日；个人/内部使用。WebSocket 为 trial：1连接、最多8个试用符号。|Basic: 8 credits/minute, 800 per UTC day. Personal/internal use. WebSocket trial: one connection, up to 8 trial symbols.|基础套餐：每分钟 8 次、每 UTC 日 800 次；供个人或内部使用。WebSocket 试用限 1 个连接、8 个品种。
免费25次/天。仅日线/周线；分钟历史需付费。商品是现货/基准，不是期货合约。|Free: 25 requests/day. Daily and weekly bars only. Minute history requires payment. Commodities are spot or benchmark prices, not futures.
免费日终、2年历史、5次/分钟；当日数据20:15 ET前可能403。指数/额外资产取决于套餐；期货请导入文件。|Free: end-of-day bars, two years of history, 5 requests/minute. Same-day access may return 403 before 20:15 ET. Index and additional asset coverage depends on plan. Import futures from a file.
免费60次/分钟且30次/秒；个人/内部使用，WS最多50符号。历史K线需付费，可用其他源/CSV历史叠加成交。|Free: 60 requests/minute and 30/second for personal/internal use. WebSocket supports up to 50 symbols. Historical bars require payment. Overlay trades on another feed or CSV history.
股票|Stocks
外汇|Forex
商品现货|Spot commodities
商品|Commodity
期货|Futures
加密|Crypto
指数|Indices
行情|Market data
限制与条款|Limits and terms
本机示例|Local example
跨资产行情|Cross-asset market data
文件行情|File data
交易时段压缩|Market closures compressed
套餐决定|Plan-dependent
日终|End of day
延迟|Delayed
文件快照|File snapshot
CSV/JSON 本机导入|Local CSV/JSON import
源未声明实时权限/延迟|Provider does not specify live access or delay
成交流 / 历史取决于套餐|Trade stream / history depends on plan
API key 无效或未配置，请在行情源设置中更新|API key invalid or missing. Update it in provider settings.
此资源需付费套餐或当前套餐未授权|A paid plan or additional entitlement is required
行情源额度已用尽，请等待额度恢复|Provider quota exhausted. Wait for the quota to reset.
请求过快，请稍后重试|Rate limit reached. Retry later.
网络或浏览器 CORS 拒绝连接；请检查官方服务与浏览器策略|Network or browser CORS policy blocked the connection. Check the provider service and browser policy.
该商品源只提供基准价格点，未提供OHLCV；请使用Twelve Data或文件导入|This provider supplies benchmark points without OHLCV. Use Twelve Data or import a file.
行情源返回的数据无效|Invalid data returned by provider
该行情源不支持所选周期（未合成虚假数据）|Provider does not support this interval. No synthetic bars were generated.
请求已取消|Request canceled
输入超过安全大小限制|Input exceeds the size limit
叠加历史必须与实时源的符号和周期完全一致|History and live feed must use the same symbol and interval
行情源配置无效|Invalid provider configuration
行情源操作失败|Provider operation failed
{n}秒后可重试|Retry after {n} seconds
列数与表头不一致|Column count differs from header
应为OHLCV对象|Expected an OHLCV object
时间或OHLCV数值无效（未填充/插值）|Invalid time or OHLCV value (no filling or interpolation)
本次达到5000根上限，请缩小区间请求更早数据|Reached the 5000-bar limit. Narrow the time range to request earlier bars.`;
