# Local JSON chart control · rc.14

`mountChart`, `new Lumen.Chart` and a connected `<lumen-chart>` expose `exec(command): Promise<JSON>`. This API drives the existing chart models; it does not place orders, broadcast wallet transactions, evaluate code or fetch arbitrary URLs. Legacy iframe `createChart` keeps its existing data-only API.

```js
const chart = new Lumen.Chart(el, {datafeed: myFeed, interval:'1m'});
await chart.ready;
await chart.exec({cmd:'setTimeframe', interval:'5m'});
await chart.exec({cmd:'addIndicator', id:'SMA', params:{period:20}});
const state = await chart.exec({cmd:'getState'});
```

All commands return `{ok:true,data}` or `{ok:false,error:{code,message,path}}`. Unknown commands/fields, non-JSON values, non-finite numbers, invalid enums and unsafe object keys are rejected. Inputs are cloned at submission, commands run sequentially, and errors do not break the next command. `listCommands` returns JSON Schema 2020-12 per command, with an `x-lumen-readOnly` annotation. Price ordering and `from <= to` are semantic checks in addition to the schemas. There is no eval, scripting language or arbitrary callback command.

| Command | Fields beyond cmd | Result |
|---|---|---|
| getState | none | symbol, canonical interval, visible range/count, indicator instances, drawing snapshot, alerts, lastPrice |
| listCommands | none | schema map |
| setTimeframe | interval: 1m/5m/15m/1h/4h/1d | state after the actual feed/host load |
| setRange | bars, optional end (exclusive candle index), **or** from/to UTC milliseconds | bounded visible range; missing buckets stay missing |
| scrollToTime | time in UTC milliseconds | nearest existing window, clamped to history |
| addIndicator | id, optional params | instance key |
| removeIndicator | key | removed boolean |
| updateIndicator | key, params | instances |
| drawLine | kind: trendline/horizontal/ray/rectangle; points: [[time,price],…]; optional color/style | drawing index and row; horizontal takes 1 point, others 2 |
| removeDrawing | index | removed boolean; later indexes shift |
| placePosition | side: long/short, time/endTime, entry/tp/sl; optional account/risk | drawing index and row |
| setAlert | price, optional condition: up/down/touch | real persisted alert; direction inferred if omitted |
| removeAlert | id | removed boolean |
| setTheme | theme: dark/light/default | theme |
| screenshot | optional type: image/png,image/jpeg,image/webp and quality 0–1 | canvas data URL, same semantics as synchronous screenshot() |

Drawing colors are token names `accent/up/down/ink/study-3`; styles are `solid/dashed`. Prices must be positive finite values; timestamps are safe UTC milliseconds. Position TP/SL must bracket entry in the selected direction. Defaults are account 10,000 USDC and risk 1%; size = account × risk/100 ÷ abs(entry−SL). This is an analysis tool, not an executable order. Drawing/alert/indicator persistence remains per chart scope/symbol. Timeframe persistence is owned by the host (the live workspace already persists it).

A datafeed supplies real higher-timeframe history. A host-managed chart can provide `onTimeframe(interval): Promise<void>` to drive its existing data path; the live workspace does this through its real timeframe buttons. Without a datafeed or this handler, the command returns UNSUPPORTED_INTERVAL **before clearing any data**. The recorded agent example aggregates only the checked-in real candle fixture; sparse periods remain sparse and SMA warm-up values remain missing.

## Optional postMessage bridge

Disabled by default. Enable explicitly when mounting:

```js
const chart = new Lumen.Chart(el, {
  agentBridge:{id:'spot', origin:['http://127.0.0.1:4180'], readOnly:true}
});
await chart.ready;
window.postMessage({type:'lumen:agent', chart:'spot', id:'request-1',
  command:{cmd:'getState'}}, location.origin);
// reply: {type:'lumen:agent:result', chart:'spot', id:'request-1', result:{…}}
```

Use the allowed receiving page's exact origin; the example is same-window/same-origin. Parents may target the child window instead. Wildcards, opaque/null origins, credentials and path-bearing origins are rejected. The target chart id is mandatory to avoid driving both live cards. Replies go only to event.source with the checked exact origin. Destroy removes the listener; an import completing after destroy cannot attach one. Set the custom element's `agentBridge` property **before connection** (no automatic HTML attribute bridge).

`agentBridge:{readOnly:true}` also restricts direct exec calls to getState/listCommands/screenshot, even with no message origins configured. Origin trust is not user authentication: same-origin scripts already have access to the chart. Never allow an untrusted origin just to make a local tool work. Notifications are never requested by agent-created alerts; regular live-only alert triggering/permission behavior is unchanged.

## Local agent example and CLI

Built-in Node HTTP + SSE relay; no dependency, external listener or account:

```sh
node examples/agent/relay.mjs
# Open http://127.0.0.1:4180/ and leave the page open.
# In another terminal:
node examples/agent/cli.mjs '{"cmd":"getState"}'
node examples/agent/cli.mjs '{"cmd":"setTimeframe","interval":"5m"}'
node examples/agent/cli.mjs '{"cmd":"addIndicator","id":"SMA","params":{"period":20}}'
```

Codex/Claude-style tools can run the CLI and consume its JSON stdout; failure exits nonzero. There is no bundled LLM service or LLM API key. LUMEN_AGENT_PORT / LUMEN_AGENT_URL select a different loopback port. `LUMEN_AGENT_READ_ONLY=1 node examples/agent/relay.mjs` enforces read-only mode in the relay **and** page.

The relay binds only 127.0.0.1, validates Host/Origin, sends no permissive CORS headers and requires a generated local-session capability on command/result requests. The CLI retrieves that capability automatically; it is not an external provider API key. A foreign web page cannot read it through CORS. Treat local processes as trusted; this example is not a remotely exposed multi-user service. The relay validates commands before forwarding, has bounded pending requests/timeouts, never replays disconnected commands and serves only project examples/public modules. One active page consumes commands. Stop with Ctrl+C; no server starts merely by importing Lumen.

Alternatively `npm start` and open `/examples/agent/` for page-only buttons/direct exec with no relay requests. The example is labelled recorded market data plus synthetic wallets, never live performance evidence.

## Limits / future work

Simplified bar-close backtest/grid sweep now ships; no intrabar model or advanced optimizer. No Pine execution or autonomous trading. The built-in library has **100 distinct indicators**. `addIndicator` waits for deferred built-in registration/validation before reporting success; custom registered ids are also accepted. See the [catalog and math limits](indicators.md), including +26/−26 Ichimoku display displacement. Browser screenshots and relay/interaction evidence are generated externally with `node tools/agent-browser.mjs`.

### Built-in addIndicator ids (rc.29)

- Moving averages: `SMA EMA WMA HMA DEMA TEMA VWMA`.
- Trend/overlays: `BOLL KELT DONCH ICHIMOKU SUPER SAR PIVOT`.
- Momentum: `RSI MACD STOCH STOCHRSI CCI WR ROC MOM AO TRIX UO`.
- Strength/volatility: `ATR ADX AROON HV BBMETRICS`.
- Volume/flow: `VOL OBV MFI CMF ADL VWAP`.

The original set above is retained; the complete 100-id catalog (including the 64 later additions) is in [indicators.md](indicators.md). The count is algorithms, not output counts. For example, `{"cmd":"addIndicator","id":"SUPER","params":{"period":10,"multiplier":3}}` adds Supertrend. `listCommands` describes the command envelope; indicator parameter names/defaults come from the catalog. See [backtest assumptions and agent commands](backtest.md).

### rc.16 simulation commands

`{cmd:'backtest',strategy:'EMA_CROSS',params:{fast:3,slow:8},fees:{bps:5},slippage:2,initialCapital:10000,size:1}` returns the ledger/equity/stats JSON and opens the local result panel. `{cmd:'sweep',strategy:'EMA_CROSS',grid:{fast:[3,5],slow:[13,21]}}` returns cells/stats. Strategies are ids registered by the trusted host, never code strings. Both are blocked by read-only mode. Fees accept fraction numbers or explicit bps/fraction objects. [Full model and cancellation rules](backtest.md).

### Appearance (rc.26)

`{cmd:'setAppearance', appearance:{symbol:{style:'hollow'},scales:{mode:'log'}}}` awaits the supported `chart.applyOptions` API and returns the accepted patch as JSON. `listCommands` includes the nested appearance schema; unknown keys/colors/ranges fail validation with a field path. It is a mutation and is disabled by readOnly mode. See [settings](settings.md) for all groups, persistence and HA's display-only behavior.

## rc.28 replay commands

`replayStart {time}`, `replayStep`, `replayPlay {speed?:0.1..10}`, `replayPause`, `replayStop` call the public lazy replay API and return serializable state. All five are mutations rejected in readOnly mode. Replay uses complete bar-close prefixes, not tick reconstruction. Incoming source writes are buffered until stop; no historical tick triggers an alert. See [replay](replay.md).


## Lumen Script commands (rc.32)

`{cmd:"script.add",source,inputs?:{input_0:14}}` registers a bounded local indicator and returns its key; `{cmd:"script.list"}` returns saved scripts and error/ready states; `{cmd:"script.remove",key}` removes one. Add/remove are blocked by readOnly; sources pass the Lumen Script parser, never JavaScript eval. Script text ≤16,384 UTF-16 code units. Registration is queued; computation is asynchronous in a module Worker. `{cmd:"script.alerts.list"}` reads configured script alerts; `{cmd:"script.alerts.set",key,condition:0,enabled:true,mode:"once"}` enables a condition (mode optional: once_per_bar_close / once_per_bar / once). Setting/arming is blocked by readOnly; commands never request browser permission. Alerts use explicit live-bar events after a no-fire baseline, the existing local notification/toast UI and persistent dedupe watermarks. No server delivery. [Language and security boundary](scripting.md).

rc.34: `{cmd:"script.backtest",key}` runs/presents a saved `strategy()` source and returns trades/equity/stats. It is denied in readOnly mode; all orders are local simulation only, not broker actions. [Next-open model and caps](scripting.md#rc34-script-strategies).
