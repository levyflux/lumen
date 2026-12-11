# Lumen Script · lumen1

rc.37 adds opt-in/detected **Pine-inspired compatible SUBSET** paste COMPAT, not full Pine, not affiliated with TradingView. Most community scripts will not run unmodified. Original source is preserved; source-map diagnostics and safe partial execution are explicit. [Mappings, limits and original corpus](pine-compat.md). Use `//@version=lumen1` for native mode. `chart.scripts.analyze(source)` / read-only `script.analyze` produce reports without adding scripts.

**Pine-inspired subset; NOT compatible with TradingView Pine Script; Pine scripts will generally not run unmodified.** This is a bounded indicator/strategy subset, not JavaScript, full Pine execution or a general-purpose plugin. No signup/API key/service is involved. It only sees validated chart/optional-feed OHLCV columns, timestamps, broker state and its own variables. No network, filesystem, DOM, globals or arbitrary host calls are exposed.

Open **⋯ → Lumen Script…**, or **指标 → 我的脚本 → 打开 Lumen Script 编辑器**. The same editor works in live cards, direct demos and the standalone workspace. Native dialog keyboard focus containment/Escape, mobile bottom sheet, line numbers/highlighting and line/column diagnostics use no editor dependency. Ctrl/Cmd+Enter saves/adds or updates the active script. Templates, edit/duplicate/delete, copy, `.lumen.txt` export, pasted text and file import are local only. Import does not run JavaScript.

```text
//@version=lumen1
indicator("RSI with bands", overlay=false)
length = input.int(14, title="Length", minval=2, maxval=200)
r = ta.rsi(close, length)
p = plot(r, title="RSI", color=color.blue, linewidth=2)
a = hline(70, title="Upper", color=color.red)
b = hline(30, title="Lower", color=color.green)
fill(a, b, color=color.new(color.blue, 92))
```

## Grammar and series

Optional first header is `//@version=lumen1`; Pine version headers are rejected. Exactly one literal-name `indicator("name", overlay=true|false)` and at least one `plot`/`hline`/`plotshape`/`plotchar` are required. Newlines or semicolons separate statements. `//` comments and ASCII identifiers are supported; strings can contain Unicode text. There are no Unicode identifier escapes, regex literals, object/array literals, imports, arbitrary member access or function-valued variables.

- Sources: `open high low close volume hl2 hlc3 ohlc4 time bar_index`. Time is UTC Unix milliseconds; bar_index starts at0. Source history never reads beyond the current bar.
- `x[n]` means n **bars back**, not array/property indexing. n must be a non-negative integer within the lookback cap. Before available history it returns `na`. Computed expressions and function arguments can use history too. Function/expression call-site samples are recorded when evaluated, before later same-bar reassignment; a branch that was not evaluated has no invented expression sample.
- `na` is numeric NaN. `na(x)` tests it; `nz(x, replacement=0)` replaces it. Arithmetic/comparison, `and/or/not` (or `&&/||/!`) and `?:` are supported. NaN comparisons are false; boolean conversion accepts only booleans and finite nonzero numbers. No implicit object/string-to-number coercion or truthy host objects. Bounded string+string concatenation is supported (256-character result cap).
- `x = expression` binds a bar series. `x := expression` requires an existing binding. A normal binding unassigned in a branch is NaN for that bar; it does not silently carry forward.
- `var total = 0` initializes once at its first executed bar; `total := total + 1` persists state. Indicator recalculation replays loaded bars deterministically, including replacing a live last bar.
- **Braces**, not indentation: `if condition { ... } else { ... }`. Outside functions, ordinary bindings remain script-global; `for` counters are lexical scalars (shadow/restore outer bindings). `for i = a to b by step { ... }` uses inclusive safe-integer bounds and a nonzero integer step (default +1; use negative `by` to descend). `while condition { ... }`, `break` and `continue` work with hard iteration limits; there is no `do` or recursion. Loop counters do not create historical series across bars. Declare accumulators before loops; use `:=` to update them.
- Functions: `f(x) => ta.ema(x, 5)`, `f(x) => { y=x+1; y }`, or a 4-space indented block after `=>`. The last statement must be an expression/tuple and is the returned value. Parameters and assignments are local per call site and cannot write chart-global bindings. `var` locals persist per call site, including skipped calls; historical samples for skipped bars remain NaN. Functions have at most16 parameters, cannot be nested or recurse, cannot declare outputs/inputs, and use separate state for each call site. Direct/mutual cycles are rejected at compile time. Mixing tabs/spaces or misaligned body indentation produces positioned INDENT errors. Controls inside an indented function still use braces; indentation is not an alternate global if/for grammar.
- Tuples: `[macd, signal, histogram] = ta.macd(close, 12, 26, 9)`. Tuple size must match. Tuples are not JavaScript arrays exposed for property access.

Declarations, `input.*`, plot/hline/fill/bgcolor and alertcondition are direct top-level calls/bindings. TA parameters must remain constant during one run. TA calls inside branches have missing samples where their source bindings were not assigned; there is no invented backfill. Metadata (plot title/color/style/width) must stay constant over a run; reapply the source to change legend metadata. This subset does not support per-bar plot colors.

## Built-ins

| Functions | Signature / convention |
| --- | --- |
| math.abs/sqrt/log/exp/round/floor/ceil/sign | One numeric argument |
| math.pow | Two numeric arguments |
| math.min/max | 2–16 arguments |
| math.avg/sum | 1–16 numeric arguments; sum is a scalar sum, **not Pine's rolling sum** |
| ta.sma/ema/rma/wma/vwma/hma/rsi | `(source, length)` → existing SMA/EMA/RMA/WMA/VWMA/HMA/RSI definition |
| ta.macd | `(source, fast, slow, signal)` → `[macd,signal,histogram]` from MACD |
| ta.stoch | `(close, high, low, length=14)` → existing raw %K with configurable length (default14), not a selectable slow/full stochastic |
| ta.atr | `(length)` → existing ATR; `ta.tr()` uses the shared true-range helper |
| ta.cci/mfi | `(source,length)` → existing CCI/MFI, using supplied typical-price source and original base-volume interpretation |
| ta.obv | `()` → existing OBV; supplied volume-basis behavior is retained |
| ta.bb | `(source,length,deviation=2)` → `[middle,upper,lower]` from BOLL |
| ta.stdev | `(source,length)` → existing population STDDEV |
| ta.roc/mom | `(source,length)` → existing ROC/MOM |
| ta.vwap | `(source=hlc3)` → existing UTC-day VWAP; quote volume converts using original close, not a rewritten source |
| ta.supertrend | `(multiplier,length)` → `[line,direction]`; existing SUPER up/down series, direction−1 up/+1 down |
| ta.highest/lowest | `(source,length)` complete finite window |
| ta.change | `(source,lag=1)` |
| ta.crossover/crossunder/cross | `(a,b)` with previous-bar comparison; false during missing history |
| ta.rising/falling | `(source,length)`: current value above/below **all** previous n values, not n consecutive changes |
| ta.barssince | `(condition)`: NaN before first true |
| ta.valuewhen | `(condition,source,occurrence=0)`, bounded history search |
| ta.pivothigh/pivotlow | `(source,left,right)`: strict extrema, **emitted at confirmation time**, not backdated |

Mapped algorithms use registry runners, not copied substitute formulas. Only definitions still marked as built-ins may execute; a host replacement/removal fails closed rather than calling arbitrary custom JavaScript through ta.*. The additional history/cross/confirmation primitives are independently tested. Existing seeds, warm-up, volume basis and NaN conventions apply; consult [indicator definitions and external audit](indicators.md). Changing chart timeframe changes the input bars and recomputes the script. Empty source buckets stay empty.

### Inputs and outputs

`input.int/float/bool/string/source(defval, title="…", minval=…, maxval=…)`. Positional title or named defval are accepted. Numeric bounds must be finite; int inputs use integer steps. String inputs are at most256 characters. Source input choices are open/high/low/close/volume (derived sources such as hlc3 can be written directly in the source). Generated input keys are `input_0`, `input_1`, etc.; the existing indicator settings render them. Input changes persist and recompute. Unsupported keys/types/ranges fail explicitly.

- `plot(series, title="…", color=color.blue, linewidth=1, style=plot.style_line)`: line, histogram, columns, circles, area or stepline. Histogram/columns are zero-based; area is a continuous filled path with NaN gaps.
- `hline(price,title="…",color=color.gray,linestyle=hline.style_dashed)`: solid/dashed/dotted. It participates in the pane domain like an ordinary registered output.
- Assign plot/hline handles, then `fill(a,b,color=color.new(color.blue,90))`. These handles are opaque; they are not host objects available for member access. Both edges must be declared before use.
- `bgcolor(condition ? color.new(color.green,95) : na)` paints the pane background. Colors: red/green/blue/orange/yellow/purple/white/gray/black/aqua. `color.new(c,transp)` accepts transparency0–100. Only bounded hex colors reach canvas; no CSS URL or HTML injection.
- `plotshape(cond, title="…", style=shape.triangleup, location=location.belowbar, color=color.green, size=size.small, text="B")`. Styles: triangleup, triangledown, circle, square, diamond, xcross, cross, arrowup, arrowdown, labelup, labeldown. Locations: abovebar/belowbar (offset from high/low), top/bottom (pane-relative), absolute (first argument is a numeric price, including zero). Size: tiny/small/normal/large. Text is plain canvas text, ≤32 characters. Metadata stays constant during a run. Shapes have legend entries and wallet-protection bounds; no hit testing. Offscreen/protected-legend marks are skipped.
- `plotchar(cond, char="x", title="…", location=location.top, color=color.orange)`: same placement/size; character whitelist is one ASCII letter/digit or `- + * x ^ v ! ?`. No arbitrary glyph/font/image or HTML support. Paths are grouped per declaration; text sets one font per paint, not per mark. Shapes/characters count toward the 2,000-mark run cap (exceeding it raises a positioned error; no silent truncation).
- `alertcondition(cond, title="…", message="…")` declares an opt-in client-side signal; `alert("message", alert.freq_once_per_bar_close)` may be called inside if/loop blocks. Frequencies: alert.freq_once_per_bar_close, alert.freq_once_per_bar, alert.freq_once. Alert title/message/frequency are bounded constants. See semantics below. Drawings, user rendering code and strategies are not script outputs.

## API / persistence

```js
const key = chart.scripts.add(source, {inputs:{input_0:20}}); // sync key; lazy queue
await chart.scripts.ready(); // registration/restore and queued validation, not Worker completion
chart.scripts.list(); // saved key/name/source/inputs/error/ready/indicator snapshots
await chart.scripts.update(key, editedSource, {inputs:{input_0:14}});
const check = await chart.scripts.compile(source); // syntax/whitelist diagnostics, no registration/storage mutation
const text = await chart.scripts.export(key); // import: add(text), or use editor/file picker
await chart.scripts.open(key);
await chart.scripts.alerts.set(key, 0, {enabled:true, mode:'once_per_bar_close'});
chart.scripts.alerts.list(); // durable settings/status, separate from price alerts
await chart.scripts.remove(key);
```

Compile checks syntax/whitelists, not all data-dependent types or runtime budgets. Use `chart.scripts.list()[i].ready/error` to observe async computation. `add` returns before the lazy module loads: await ready() to observe queued validation failures; after reporting one, later reads can recover. Runtime quota failures leave NaN outputs, preserve the chart, mark the toolbar and editor with line/column diagnostics, and remain visible in list(). A later corrected source can be applied. The limit is on **all loaded input bars**, not a secretly cropped visible window. Source/inputs and optional per-condition alert settings/status/watermarks persist under additive version1 `lumen.scripts.v1:<indicator chart scope>`; invalid saved scripts remain editable. Managed registry instances are transient: the script store restores source first and recomputes after reload; no executable code or function is serialized. Custom script cards in My scripts edit the managed instance rather than adding unmanaged duplicates. Generic JS custom indicator registration remains available separately.

Agent commands: `{cmd:"script.add",source,inputs?}`, `{cmd:"script.list"}`, `{cmd:"script.remove",key}`. JSON schemas validate size/types; read-only bridges reject add/remove/arming. Alert commands: `{cmd:"script.alerts.list"}` and `{cmd:"script.alerts.set",key,condition:0,enabled:true,mode:"once"}`. Agent calls never request Notification permission. Available on direct Chart facade and `<lumen-chart>` through the existing exec route. The iframe SDK's smaller legacy API is not extended with these methods.

## Sandbox and resource limits

Own lexer → parser → private AST → tree-walking interpreter. No eval, new Function, Function constructor, user dynamic imports or property/call lookup on host objects. All identifiers/calls resolve to script bindings, source columns or a fixed whitelist. `constructor`, `prototype`, `__proto__`, globals, coercion hooks, regex literals and Unicode-escaped identifiers are rejected. Even strings such as `"con"+"structor"` cannot turn history indexing into property access. Source/name/highlighting/error text uses textContent, not innerHTML. This is a deliberately small interpreter, **not a formal security proof or isolation from already-trusted host JavaScript**.

| Budget | Value |
| --- | ---: |
| Source / lines / string | 16,384 UTF-16 code units /600 /256 |
| Tokens / AST nodes / nesting | 6,000 /2,000 /48 |
| Functions / params per function | 32 /16; no recursion |
| Global variables / function-series slots | 128 combined runtime slots, including HTF copies |
| Expression-history series / inputs / plots including hlines | 128 /32 /16 |
| Fill calls / bgcolor calls / alertcondition + alert call sites | 16 /1 /16 |
| Shape/char call sites / marks per run | 16 /2,000 |
| Loop iterations per loop / total per bar / loop nesting | 1,000 /5,000 /8 |
| TA call sites/instances (combined main + HTF) | 32 |
| Distinct security request contexts / nested requests | 2 /0 |
| Loaded bars / history lookback | 5,000 /2,000 |
| Operations per bar timestamp / per run | 20,000 /2,000,000, combined main + HTF; aggregation preparation also charged |
| Cooperative run deadline | 250ms, checked every64 interpreter operations and at completion |
| Scripts per chart | 4 |

The existing backtest Worker delivery pattern is reused with a separate module Worker entry, `direct-script-worker.mjs`. Source and bounded packed columns cross structured-clone messages; the Worker compiles source itself, never evaluates code strings. Live registered indicators stay synchronous: they return NaN while pending, receive a completed result, invalidate that one instance and repaint. Stale jobs terminate; stale replies are ignored. Host watchdogs terminate a Worker after5s startup or1.2s execution. Existing main-thread backtest behavior is unchanged.

If module Workers are unavailable/blocked, execution falls back to the same interpreter on the main thread with the same quotas. **The fallback deadline is cooperative, not hard preemption:** native bounded TA helper work finishes before the next budget check. Source size/depth/count limits, bounded windows/bar count and recursion prohibition and loop iteration caps also apply. Prefer module Workers for untrusted input. This is not a Worker-per-frame: jobs only start when script/data/inputs change; no script loaded adds no render callback, Worker or rAF work. Worker math is a separate optional response and included in total sizes.

## Script notifications (rc.32)

The editor's saved-script rows expose a **bell per condition/call site** and a trigger-mode selector. These opt-in settings also appear in the existing **⋯ → 提醒** list with script name/title, plain-text message, created time, status and disable/re-arm. Notifications use the existing browser Notification/toast UI, not a second network service. Browser permission is requested only by a user bell/re-arm action (the same one-time permission policy as price alerts); API callers can pass `requestNotification:true` only in their own user gesture. Otherwise an in-page toast is used. No server, background delivery, email or webhook exists.

- **Default `once_per_bar_close`:** an explicitly live successor bar confirms the prior bar's close. `alertcondition` fires on false→true transitions, once per bar; a continuously true condition must become false before another transition. It does not use a wall-clock timer or fabricate a closing bar across gaps. `once` uses the same close semantics and disarms after its first trigger. Re-arm retains the last-fired bar watermark.
- **`once_per_bar`:** evaluate the latest live bar, including replacements. A false→true transition can notify once at most in that bar. `alert()` represents an explicit call: it can fire on successive eligible bars even if called every bar, subject to its selected frequency and dedupe watermark. It is never invoked as arbitrary host code.
- Only the existing public `bar` event with `historical:false` authorizes a live sample. `setData`/backfill/reconnect history (`historical:true`) clears pending authorizations and establishes a new baseline. Replay buffers updates through the existing public route and cannot authorize historical notifications. Initial calculation, enabling, source/input reapplication and reload seed state without replaying old signals. Script source edits clear its alert settings, so edited conditions must be explicitly enabled again. Input changes reset the signal baseline.
- Worker results may coalesce live updates; up to32 pending bar authorizations are kept, and newly closed authorized bars in a result are processed in order. Missed intermediate *intrabar* ticks are not reconstructed. This is a bounded client indicator engine, not a durable alert server. The page must stay open and supplied with live bar events; stale/out-of-order timestamps are ignored. Stored trigger times/watermarks prevent reload/reconnect duplicates.
- `chart.scripts.alerts.set(key, conditionIndex, {enabled,mode,requestNotification?})` returns a Promise with saved settings. `list()` returns detached records; `condition` is the zero-based declaration/call index. Disabling remains visible in the alert list. Script alerts intentionally do not masquerade as a price level or draw a fake price-alert line.

## Verification

`tests/scripting31.test.mjs` covers every advertised ta call against existing outputs or independent primitive fixtures, base/quote volume, UTC sessions, history/var/if/functions/tuples/inputs/styles, errors and attack inputs. `scripts-api31.test.mjs` checks persistence, import/export, input updates, rollback, NaN errors, stale Worker cancellation, fallback and agent read-only schemas. `script-editor31.test.mjs` checks diagnostics and inert HTML-like source text. No browser ran inside the sandbox.

External capture: run `npm start`, then `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev19-capture.mjs`. It writes dev19-editor-error.png, dev19-script.png and dev19-mobile.png, checking template → error → apply → Worker result/legend → reload → mobile sheet, with no page/console errors. See `examples/scripting/` for the template sources. Browser/CSP/visual checks remain external.

rc.32: `tests/scripting32.test.mjs`, `script-alerts-api32.test.mjs` and the shipped-Worker test cover loops, budgets/positioned errors, escapes inside loops, batched shape/char geometry, configurable Stoch, alert transitions/deduplication, host-event authorization, persistence, editor bells and agent read-only validation. No script loaded adds no render/rAF work.

External rc.32 capture: `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev20-capture.mjs` after `npm start`. All data and triggering bars are local. It checks shapes → enable bell → existing alert list → one toast → reload persistence → mobile sheet, and writes dev20-shapes.png, dev20-alert.png, dev20-fired.png and dev20-mobile.png.

## Higher timeframes: request.security (rc.33)

```text
//@version=lumen1
indicator("HTF filter", overlay=true)
length = input.int(20, minval=1, maxval=200)
hourly = request.security("60", ta.ema(close, length))
plot(hourly, title="Hourly EMA", style=plot.style_stepline)
```

Supported forms are `(timeframe, expression)`, `(symbol, timeframe, expression)`, or named `symbol=syminfo.tickerid, timeframe="60", expression=...`. Options `lookahead=barmerge.lookahead_off|lookahead_on` and `gaps=barmerge.gaps_off|gaps_on` are named. Do not duplicate/mix positional timeframe/expression with named equivalents. Source symbol defaults to `syminfo.tickerid` (current chart). Without a hook, explicit symbol text must exactly match the chart symbol; other symbols raise **“other symbols need datafeed support”**. rc.34 adds optional getSecurityBars below; it is not invoked unless a host implements it. Existing feed/transport behavior is unchanged.

Timeframes are positive integer **minute strings** (`"5"`, `"15"`, `"60"`, `"240"`) or `"D"`/`"W"` (integer D/W multiples also supported). They must be >= chart interval and exact integer multiples. Source bars must align inside the UTC target buckets; a phase-shifted/straddling source bar cannot be split from OHLCV and raises SECURITY_ALIGNMENT rather than inventing data. There are no lower-TF arrays, session calendars, calendar months or exchange-local boundaries. Fixed UTC day buckets start at00:00; UTC week buckets start Monday. Chart interval is passed as indicator metadata; standalone direct interpreter callers without it use timestamp-difference GCD (or1m for a single bar).

**No-lookahead contract:** use information available at the chart bar's **opening timestamp**, identically for historical and live data. A 10:00–11:00 hourly value first appears at the 11:00 chart bar, never at10:59. Equal-TF requests therefore see the preceding completed source bar. This intentionally conservative rule is one base bar later than historical close-bar alignment in many Pine examples; it does **not** expose a developing realtime HTF value. It has a prefix guarantee: the off result at i cannot depend on any bars >i. Warm-up is in **HTF bars**: EMA20 on1h over1m data needs20 completed hours before a value; the short67-bar demo cannot provide it. The dev21 capture uses a clearly labelled1,800-bar synthetic fixture.

- `gaps_off` carries the latest completed, observed HTF value. Empty HTF buckets are never synthesized. OHLCV comes only from already-loaded real/sample source bars; missing minutes stay missing, and a first bucket may contain only the loaded portion of its history.
- `gaps_on` returns a value only on a chart bar whose **opening time equals the HTF close/confirmation boundary** (11:00 in the example). All other bars return NaN. If that boundary bar is absent, the value is not backdated/emitted later.
- Explicit `lookahead_on` maps the final loaded bucket value to the bucket's beginning: **it repaints and leaks historical future data**. An in-progress final bucket uses only its currently loaded partial data and can repaint as more bars arrive. Combined gaps_on emits only at that bucket's exact opening boundary. It is for deliberate visualization, not causal signals/backtests.
- Expressions run in the same interpreter over packed HTF OHLCV, with their own TA/function state. Pure source/TA expressions, tuples and functions reading independent source/input/global bindings work. Only the expression's dependency closure is recomputed. Parent-call locals, another security result (including indirect dependencies), nested requests and output/alert side effects inside an HTF expression are rejected. A function may be *called by* an HTF expression; calling security on a caller-local parameter does not capture that parameter as an HTF series.
- At most **2 distinct request contexts** per script: call-site/function path + normalized timeframe + expression. The OHLCV resample is cached once per normalized timeframe within the immutable data-job version, even when two expressions use it. Jobs recompute on data/input/timeframe changes, not on every canvas frame. The main script and HTF contexts share total ops, wall-clock start, per-timestamp operation costs, TA instances, history slots and binding slots. Existing bar/lookback/loop/source quotas still apply. Cooperative fallback remains cooperative; the Worker watchdog is unchanged.

## Multi-line function example (rc.33)

```text
indicator("Local bands", overlay=true)
bands(src, n) =>
    var calls = 0
    calls := calls + 1
    center = ta.ema(src, n)
    width = ta.atr(n)
    [center + width, center - width]
[upper, lower] = bands(close, 14)
plot(upper)
plot(lower)
```

Use exactly4 leading spaces relative to the function header; deeper brace controls use multiples of4 spaces. Comments/blank lines are allowed. The function's final expression is mandatory (no return keyword/implicit return from a final if block). Each syntactic call site has separate local series and persistent vars. Declarations in brace if/loop blocks are local to the function; lexical for counters are still limited to the loop. Recursion is rejected, not depth-limited. Tuple values are bounded to16 elements and do not expose general JavaScript arrays/property access.

Verification adds `tests/scripting33.test.mjs` (UTC OHLCV, partial/gapped buckets, causal prefix/future-mutation property, repaint opt-in, signatures, quotas, function scope/var/tuple/indentation and sandbox attempts), and `tests/script-worker33.test.mjs` (actual shipped Worker vs main fallback equality). External `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev21-capture.mjs` produces the dev21 captures. No browser runs in the sandbox.

## rc34: script strategies

**Pine-inspired subset, NOT compatible with TradingView Pine Script. All execution, persistence, alerts and exports remain client-side; there is no server or cross-device service.**

`strategy("name", initial_capital=10000, default_qty_type=strategy.fixed, default_qty_value=1, commission_type=strategy.commission.percent, commission_value=0, pyramiding=0)` declares a strategy. Quantity modes: `fixed` units, `cash` notional, `percent_of_equity` percent of marked equity at fill. Explicit positive `qty` overrides the default. Commission `percent` uses percentage points (0.1 means0.1%) on each side, or `cash_per_order` charges one fixed fee per order. Pyramiding0 permits one lot;1–10 permits that many concurrent same-side lots. Opposite entries reverse. No margin, capital sufficiency, borrowing costs, spread or slippage simulation is implied.

- `strategy.entry(id, strategy.long|strategy.short, qty?, limit?, stop?)`
- `strategy.close(id)` / `strategy.close_all()`
- `strategy.exit(id, from_entry?, stop?, limit?, profit?, loss?)`; omitted `from_entry` covers all entries. `profit`/`loss` are positive ticks relative to each fill; tick size is1/priceScale (fallback.01).
- `strategy.position_size`, `.equity`, `.netprofit` are causal series; equity includes unrealized P&L; netprofit is realized cash change including entry fees already paid.

**Signals see the signal bar close. Market orders fill at the NEXT loaded bar OPEN, never the signal close.** Resting orders become eligible from the next bar. Limits allow favorable opening gaps; stops fill at adverse gap opens. When a bracket's stop and target are both touched in the same bar, STOP is assumed FIRST. No intrabar path/tick precision is claimed. Stop-limit entries activate at the stop and become limit-eligible from the following bar (conservative; no same-bar activation/fill). Reissuing an id replaces its pending order, including activation state. Eligible entries are processed before exits at each bar. Exit orders are not position reservations/OCA groups. There is no final forced liquidation: open positions and unrealized equity remain in the result; win rate/profit factor/average/largest trade use closed trades. The existing JavaScript `chart.backtest` retains its separately documented signal-close model.

`await chart.scripts.backtest(key)` recomputes/awaits the current script result, presents it through the existing backtest panel, equity pane and protected trade markers, and returns serializable stats/trades/equity/openPositions. `chart.exec({cmd:'script.backtest',key})` is denied by read-only bridges. The editor's strategy row has **运行策略回测**. The trade tab has sortable, virtualized rows and a local CSV download. Templates: **MA cross strategy**, **Breakout with stop/limit**. No broker orders are sent.

Broker limits:64 pending orders,5,000 closed trades,10,000 fills, pyramiding≤10. Order submission/processing/fills consume the existing per-bar/total interpreter budget. Strategies run in the same bounded module Worker (cooperative main-thread fallback if Worker unavailable); no new script globals or host property access. Explicit `lookahead_on` is rejected for strategies. All previous source/AST/bar/time/history/loop quotas still apply. Orders left on the last bar remain unfilled. Sharpe uses the shared complete-UTC-day statistic: risk-free0, sample daily standard deviation and √365; fewer than2 complete days returns null/— with `insufficient periods`. Missing/partial days are excluded; no intraday annualization. Drawdown still uses each bar’s equity. See the exact completeness/zero-variance rules in [backtest methodology](backtest.md).

## Optional security history from a datafeed

`getSecurityBars({symbol,resolution,from,to}) -> Promise<Bar[]>` is optional on the chart's current datafeed. `resolution` is canonical `"5"`, `"60"`, `"D"`, `"W"`, etc.; times are UTC milliseconds and open-aligned, `from/to` inclusive. It is never called without implementation or without a security expression. A feed that implements it supplies **all** requested contexts, including chart-symbol HTF, instead of local aggregation. Otherwise current-symbol aggregation continues unchanged; other symbols report a diagnostic. The local demo supports its own symbol and **BTC SYNTHETIC** using local data only.

Results:≤5,000 sorted unique plain OHLCV records, finite primitive numbers, valid OHLC/volume, requested bounds, exact UTC bucket alignment; no filling or interpolation. Getter-bearing/nonplain records, holes, oversized or malformed results fail with a script diagnostic. Validated plain arrays are transferred to the Worker and validated again there. Host feeds are trusted application code; validation is not a sandbox for malicious JavaScript executing inside a host hook. Hooks time out after10s; errors leave the chart working. Cache scope is feed identity + `(symbol,resolution,data version)`; changing source bars or historical feed data invalidates it. The bounded discovery evaluation shares the same interpreter limits and discovers at most2 contexts. Requests conditional on values from another requested context are not supported; unresolved runtime contexts produce a diagnostic.

Mapping is identical to local aggregation: a chart bar at open time T sees only HTF bars whose open+resolution≤T. Thus a partially loaded final HTF bucket is hidden, `gaps_on` emits only at an exact HTF-end chart-open boundary, and absent source periods remain absent. Indicator-only `lookahead_on` explicitly opts into repainting. Higher/equal integral chart resolutions only; no LTF or calendar-month resolution. Prefix/no-lookahead guarantees assume the host provides the same historical source observations for the same period, not a provider retrospectively revising history. No new network endpoints or existing live gateway code paths are involved.

External rc.34 capture: `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev22-capture.mjs` after `npm start`. Local synthetic data only; checks source-hook mapping, strategy panel/CSV, new drawing selection/flyout clearance and390px editor bounds. Screenshots require the owner's external Chromium run.

## rc.41 Pine COMPAT additions

The lazy Pine-compatible subset now includes bounded reference arrays/for-in and
canvas labels, lines, boxes and small tables; `chart.scripts.list()[i].objects`
returns cloned plain render records. See [Pine compatibility](pine-compat.md) for
exact method lists, FIFO/element quotas, first-value EMA semantics and varip live
snapshot limits. Native `//@version=lumen1` keeps the existing indicator math.
Pine-inspired compatible SUBSET, not full Pine; not affiliated with TradingView;
most community scripts will not run unmodified. No server or network is added.
