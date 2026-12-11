# Drawing tools

Current rc.45 catalog: **90 distinct tools** (82 retained +8 additions). Geometry/interaction modules remain lazy; the small anchor-count catalog is eager for validation/restore. No drawing tools render or allocate per-frame state when unused.

Drawings use the existing chart model and time/price anchors. They are local annotations, not orders or verified trades. Their fill/label/handle bounds and position TP/SL zones remain protected from wallet portraits.

- **Lines**: trendline, horizontal, vertical, ray and extended line. Extended lines reach both plot boundaries.
- **Fib & channels**: Fibonacci retracement with 0, .236, .382, .5, .618, .786 and 1, price labels and subdued band fills. Parallel channel uses three clicks: baseline start, baseline end, then channel width. Esc cancels an unfinished sequence.
- **Shapes & text**: rectangle, inline text/note (160 characters), arrow line, one-click arrow marker. Enter commits text, Esc cancels; double-click an unlocked note or choose Edit Text to edit it inline.
- **Measure & position**: price range/measure reports signed price change, percentage, bars and elapsed minutes; long/short position retains the existing account/risk calculator. Bar count follows the chart time coordinates, so gaps are not fabricated into candles.

Rail groups open keyboard-accessible flyouts (arrows/Home/End/Esc). Each chart scope remembers its last tool per group. The same groups work inside the mobile settings sheet. The existing numbered shortcuts and Alt+F continue to select real tools.

Magnet is a rail toggle; Ctrl/Cmd enables it temporarily. It snaps only to the nearest available O/H/L/C within 12 CSS pixels. Shift constrains a drag/second point to horizontal, vertical or 45 degrees in screen space. Neither changes source candles.

Click a drawing to select it. Unlocked drawings show round anchor handles and a compact 28px single-row icon toolbar above the selected bounding box (flipped below or safely clamped inside the price pane): color swatch, 1–4px width, solid/dashed, lock/unlock and delete (plus existing position/alert actions). Drag the body or a handle; locked drawings remain selectable but cannot be dragged. Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z cover create, move, handle/style/lock edit and deletion. Del removes the selection. Host input editing retains normal keys.

Modern per-symbol storage is `lumen.drawings.v3.*`. On first open it migrates the corresponding v2 snapshot, otherwise the older v1 embedded entries; originals are retained. Empty v3 snapshots are tombstones and cannot resurrect legacy drawings. Legacy standalone v1 scope storage remains readable. `chart.drawings.export()` returns `{version:3,drawings:[...]}`; import accepts versions 2 and 3. Invalid shape/style data is rejected before replacement.

The toolbar avoids the latest-price band and key protected UI. Flyouts attach to the actual rail button and avoid the legend, with icons, names and shortcut hints.

Sparse optional tuple fields are canonical JSON values in memory as well as storage: a styled Fib has `null` in its unused fourth slot, not an unstable `undefined` hole. v2 migration uses the same normalization.

Tool rendering and the flyout/editor UI load in `direct-drawing-extras-*.mjs` only when required. The synchronous drawing API/model remains available before that chunk loads. No drawing tools call network providers.

External screenshots (no Chromium run in the coding sandbox):

```sh
npm start
# another terminal
LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev11-capture.mjs
```

This includes `docs/dev13-drawings.png` (real Fib/channel/text/measure gestures, round handles, style toolbar) and `docs/dev13-rail.png` (remembered grouped flyout), plus persistence and wallet-protection assertions.

### rc.23 polish and persistence fix

The selected toolbar is a single 28px icon row (native keyboard-accessible color/width/style selectors, lock and delete). It uses the full selected drawing bounds, prefers above, flips below or clamps to a safe price-pane position, and avoids the latest-price band. If the pane has no safe space it hides instead of covering protected information. Rail flyouts use the actual rail button coordinates and avoid the legend; entries include the shared icons, names and real shortcut hints. The dev13 capture asserts toolbar height/bounds/price-band clearance, note text visibility and flyout placement.

Tuple normalization now runs on edit, replace and migration/load, before storage or export. Unused sparse fields of a styled Fib become `null` in memory, matching their JSON-restored form. No storage schema bump beyond v3 is needed; v2 migration is retained.

## rc.27: 28 tools and object editing

14 existing tools remain. The 14 additions (no pan/select counted as drawing) are: horizontal ray, cross line, info line, trend angle, Andrews pitchfork, trend-based Fib extension, Fib time zones, ellipse, triangle, freehand brush, callout, price label, date range, date-and-price range. Vertical line already existed.

Pitchfork, Fib extension and triangle take three clicks. A pitchfork's median ray starts at A through midpoint(B,C), with parallel outer rays from B/C. Fib extension projects C + ratio×(B−A); time zones use 0,1,2,3,5,8,13,21 multiples of the two time anchors. Angles are screen-space degrees, and range bars count interval periods (not invented candles). Brush records a drag in data coordinates after deterministic 1.5 CSS-pixel path simplification. All tools retain raw time/price anchors across pan/zoom/reload.

Double-click any drawing for a transactional native settings dialog: palette color, width, solid/dashed, text (notes/callouts), and comma-separated Fib levels. Cancel leaves the shape unchanged. The object-tree rail button opens a modal list with show/hide, lock, up/down, settings and delete. Reorder is one undoable operation. Hidden drawings are neither painted nor hit-tested nor marker-protected; locked drawings stay selectable. Existing v3 storage adds optional `hidden` and `levels` style fields and typed tuple payloads without renaming keys; v2 migration and canonical null tuple slots remain supported.

Shift+drag in Select gives a temporary measure; it is not saved or added to undo history and disappears on the next plot click. `?` opens shortcut help. New shortcuts all use Alt+Shift: H horizontal ray, C cross, I info, G angle, P pitchfork, E extension, Z time zones, O ellipse, T triangle, B brush, N callout, Q price label, D date range, M date-price range. Alt+Shift+R remains ray. Existing Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, Esc, Delete and tool shortcuts remain. Host text fields retain ordinary editing keys. Price-axis vertical drag and double-click auto reset remain unchanged.

The lazy dialogs use native modal focus containment and Escape. Compact appearance swatches are 28×20 pixels with a separate 0–100% alpha field; changes retain preview/OK/Cancel semantics. Geometry from each extra drawing participates in wallet-marker protection. Rendered line/fill bounds are conservative; dense drawings can intentionally collapse avatars to edge ticks rather than cover tools.

The existing dev11 capture command additionally writes `docs/dev15-vpvr.png`, `docs/dev15-drawings.png`, `docs/dev15-objecttree.png`, `docs/dev15-shortcuts.png`, including anchor-click, object visibility, double-click settings and mobile swatch assertions. No browser was launched in the coding sandbox.

### rc.28 auxiliary UI

Object-tree up/down chevrons have explicit tooltips and disabled first/last actions. Shortcut help groups General, Navigation, Drawing tools, Drawings editing, Wallet/Agent into searchable sections with key caps and two columns (one column on mobile). It lists actual bindings and states that agent control uses the explicit API, not a global keyboard hotkey. During bar replay, stored objects with future anchors/path points are withheld from painting, hit-testing and wallet protection; they return unchanged on exit.

## rc.30 — 53 tools (28 retained + 25 additions)

The seven lazy rail groups are Lines, Fib/Gann, Patterns, Forecast/measure, Shapes, Annotation and Icons. Empty categories are not duplicated. All 25 additions use the same drawing book, canonical schema-3 JSON, selected round handles, 6px hit-test path, object tree, hide/lock/style controls and undo/redo as the existing 28. New definitions/geometry/input controls are in `drawing-expanded*.mjs`, imported only with drawing tools; no default-frame work is added. One numeric font is set for the complete drawing layer, not switched per segment/shape. Flyouts scroll when necessary and retain legend non-intersection.

| Group | Added tools | Input / geometry |
| --- | --- | --- |
| Lines | Path, Polyline, Quadratic curve, Double curve | Path/polyline: 2–512 user points, Enter or double-click finishes; Backspace removes a pending point. Path ends with an arrow. Curve: 3 control points; double curve: 4 cubic Bézier control points. Each point has its own handle. |
| Fib/Gann | Gann fan, Gann box | 2 anchors. Fan baseline defines 1:1; ratios 1:8 through 8:1 are relative to that baseline, **not a claim of absolute price/time square scaling**. Box has quarter divisions and diagonals. |
| Patterns | Elliott impulse, Elliott correction, XABCD harmonic, ABCD, Three drives, Head and shoulders, Triangle pattern, Cycle lines, Sine line | Respectively 6/4/5/4/7/7/6/2/2 clicks. Manual labels, not automatic detectors or claims that a shape satisfies Elliott/harmonic trading rules. Harmonics show live absolute price-leg ratios; undefined denominators display “—”. Cypher is deferred rather than shipping an XABCD alias. |
| Forecast/measure | Regression trend | Two timestamps select **loaded actual closes**; OLS index regression with ±1 population residual standard deviation. Fewer than 3 bars shows an explicit note. Anchor prices are input handles, but fitted prices come from the source bars; changing a time endpoint changes the sampled interval. No candles are fabricated. |
| Annotation | Price note, Flag | One click followed by inline text (Enter commits, Esc cancels). Price note includes the current anchor price. Flag is vector geometry. |
| Icons | Up/down/left/right arrow, Check, Cross, Star | One click; entirely vector strokes/fills, no emoji, stickers or network images. |

Existing horizontal ray/cross line/info line, pitchfork, fib extension/time zones, freehand brush, date/date-price range, anchored text/callout, long/short positions are retained rather than counted twice. Long/short presets still expose draggable entry/width/TP/SL, R:R and account/risk sizing; zone readouts now show signed profit/loss %, points and price-precision ticks (not a claim of an exchange-specific tick-size lookup).

With a new tool active, click the required anchors; the hint reports progress. Magnet or Ctrl/Cmd snaps to nearest collected OHLC. Shift constrains relative to the previous point in screen coordinates; editing handles retains the existing Shift constraint. Escape returns to Select. Select mode keeps existing pan, pinch and drawing-body dragging. No model points are lost on reload; optional tuple slots are canonical JSON nulls. New extra-anchor lists occupy tuple slot 3 after the first two anchors, so old v1/v2 migration and schema-3 APIs remain compatible.

External capture: `npm start`, then `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev18-capture.mjs`. Produces `docs/dev18-drawings.png` and `docs/dev18-position.png`, checking live creation/handle drag/undo/redo/reload, no-occlusion, menu-versus-legend boundaries and mobile tool access. Browser execution is external; Node geometry/serialization tests do not substitute for screenshots.


### rc.30 follow-up: curve versus polyline

`曲线` is a quadratic Bézier: first/last points are endpoints and the middle point controls the tangent/curvature. `双曲线` is a cubic Bézier with two interior controls. Interior control points need not lie on the curve. Both use64 small segments; the renderer and all handles use the same time/price projection. No algorithm correction was justified by the reviewed screenshot: the sharp V at x≈.40–.55 in the lower price pane is the separate `折线` deliberately drawn later in dev18, not the curve at x≈.13–.40.

`tests/drawing30.test.mjs` now pins explicit midpoints, smooth distributed curvature and actual renderer submissions for both curves. `dev18-capture.mjs` includes both curves and compares original click/handle coordinates and rendered boxes to **analytic derivative-extrema bounds**, immediately and before the screenshot. A V drawn in the lower pane fails that assertion. Browser screenshots remain externally executed; the product geometry is unchanged.


## rc.33 — 18 additional tools

| Group | Added tools | Anchors / behavior |
| --- | --- | --- |
| Forks | 希夫叉, 改良希夫叉, 内叉, 叉形扇 | 3; price-only half-shift / time+price half-shift / inside median / ratio fan |
| Fib | 斐波速度扇, 斐波速度弧, 斐波圆 | 2; paired price/time fans, half-arcs, concentric circles |
| Fib | 趋势斐波时间, 斐波通道, 斐波楔形 | 3; time projections from third anchor, parallel offsets, wedge arcs |
| Gann | 江恩正方 | 2; equal CSS-pixel sides with eighth divisions and diagonals |
| Shapes | 圆形, 旋转矩形, 圆弧, 荧光笔 | center+radius / edge+perpendicular third point / three-point circular arc / freehand drag |
| Patterns | Cypher形态 | 5; actual AB/XA, XC/XA and CD/XC ratios with match/fail label |
| Forecast | 预测轨迹, 价格投射 | 3; manual forecast path with cone, or translated reference leg |

All use the same schema3 anchor tuples, round handles, body/anchor dragging, magnet/constrained input, undo/redo, lock/hide/style and object-tree ordering. Existing v2→v3 migration remains valid (no schema bump is needed for additive tool ids). Rendering uses batched segments and the existing once-per-layer font. Wallet protection uses the full geometry/fill/label bounds; highlighter bounds include stroke width. New flyout items reuse the existing SVG icons and keyboard menu navigation; layout retains geometric legend avoidance. No extra unadvertised shortcuts are assigned.

Fork conventions vary across platforms. Lumen explicitly defines Schiff origin `(A.time, mid(A.price,B.price))`, modified Schiff origin `mid(A,B)` with median toward `mid(B,C)`, and inside origin `mid(A,B)` toward C with inner tines at mid(A,C)/mid(B,C). This is a geometric annotation, not a claim of exact platform/template equivalence. Circles/arcs/Gann squares use the projected screen metric and change appearance with zoom/log scaling; every anchor stays in time/price coordinates. Collinear arc anchors safely fall back to a polyline.

Cypher uses [TradingView's public guide](https://www.tradingview.com/support/solutions/43000791680-cypher-harmonic-pattern-drawing-tool/): B retraces .382–.618 XA, C extends1.13–1.414 XA, D retraces .786 XC. Lumen displays a match when swing orientation is valid and D is within ±.02 ratio units of .786; it always shows actual ratios, including a clear failure label. This is a manual ratio check, not a pattern detector or trading signal.

Existing tools are not counted again: fib time zones, brush, callout, price note/label, anchored time-price text, date/date-price range, long/short positions, triangle/three-drives. As of rc.33 these were deferred; rc.34 adds spiral, fixed-ratio Gann, bars-pattern and anchored VWAP below. Viewport-anchored text remains deferred. No aliases are added to reach90. Forecast/projection objects are user hypotheses; they do not fabricate observed candles or submit orders.

## rc.34: exact catalog82 (71 +11)

New tools reuse the same schema3 model, per-anchor/body editing, magnet, snap, undo/redo, styles, lock/hide, object tree and protected wallet-placement bounds; geometry remains lazy. No aliases were added to reach90.

| Tool | Anchors | Definition / limits |
| --- | --- | --- |
| 斐波螺旋 |2| two turns, golden-ratio radius growth per quarter-turn; bounded192 segments |
| K线复制 |3| reference range A/B, projected origin C; captures at most200 loaded real OHLCV bars, immutable local snapshot; ghost drawing never enters market data |
| 固定比例江恩方 |2| price units per candle (default1, editable), fixed data ratio independent of screen-pixel square |
| 锚定VWAP |1| actual source-bar typical price times base volume, cumulative from anchor; quote volume converted to base using close; ignores zero-volume periods and updates on data revision |
| 艾略特三角浪 |6|0/A/B/C/D/E with alternation check and boundary segments; manual annotation, no detector |
| 艾略特组合浪 |4|0/W/X/Y, manual combo path; WXYXZ deferred |
| 注释框 |2| bounded text inside a rectangle, editable in drawing settings |
| 不相交通道 |4| two independent boundary segments with midpoint segment/fill |
| 平顶底通道 |3| sloping A/B boundary and horizontal C boundary |
| 回归置信通道 |2| OLS mean confidence band,1.96 residual-SE normal approximation (not Student-t); at least3 bars |
| 价格范围 |2| vertical price delta/percent bracket; differs from existing time-price measurement |

Existing tools were checked and retained rather than duplicated: brush/highlighter, double curve, callout, price label, signpost, arrow marker, triangle, Fib time zones, date/date-price ranges and long/short positions. Viewport-pinned text, WXYXZ and flat regression aliases remain deferred. Drawings are local hypotheses, not trading orders.

## rc.45 B — exact catalog90

本轮不联网：核对的是本地已有实现及本轮提供的 TradingView 官方工具候选清单，未重新核验官网的最新工具列表。日期范围/日期价格范围、趋势斐波扩展/时间、信息线/趋势角/十字线/延长线/水平射线、Gann正方、锚定VWAP、文字/注释及多空仓位均已存在，未换名再计数。最后两项为明确标注的Lumen统计扩展，**不冒称TradingView官方工具**。

| 新增工具 | 组 / 锚点 | 几何和数据定义 |
|---|---|---|
| 固定范围成交量分布 | 预测与测量 /2 | 两时间锚定真实bar区间；24个线性价格桶，OHLC低高区间按相交价格长度分配各bar的原始volume。POC为最大桶中点；相邻桶向较大一侧扩展到至少70%量，平量优先上方。固定区间结束后不随新bar延长。 |
| 锚定成交量分布 | 预测与测量 /1 | 同一明确估算模型，从一个时间锚持续到最新已加载/已揭示bar；live source revision变化时更新。它不是现有锚定VWAP：输出是价格桶量分布而不是加权均价曲线。 |
| 时间周期弧 | 形态与周期 /2 | 两锚确定周期的屏幕宽度、第二锚为弧底线；重复上半椭圆弧（每弧32段、可见区最多100弧）。不同于原有垂直等距周期线与单一正弦线。 |
| 艾略特三组合浪 | 形态与周期 /6 | 手工标注0-W-X-Y-X-Z；现有双组合0-W-X-Y仍保留。不是自动识别或交易信号。 |
| 双向箭头 | 图标与箭头 /2 | 同一数据线段两端都有方向箭头；不同于现有单向箭头线和单点箭头标记。 |
| 矩形整理 | 形态与周期 /4 | 四个依次摆动的时间/价格锚，两组高/低点均值构成阻力/支撑；组内差≤区间高度5%且高>低时标注水平匹配。不同于两点几何矩形；不声称预测突破。 |
| 区间最大回撤（Lumen） | 预测与测量 /2 | 真实区间收盘的运行峰值到后续谷值，显示最大百分比/价格损失和实际峰谷连线；非正峰值不计算百分比。不是任意锚价的价格范围。 |
| 区间分位带（Lumen） | 预测与测量 /2 | 真实区间收盘的Q10/Q25/Q50/Q75/Q90，排序后rank=(n-1)q线性插值，填充Q25–Q75。不同于均值±σ、OLS回归及其置信带。 |

成交量分布始终显示 **OHLC估算**，没有逐笔/逐价证据，不标成真实bid/ask、主动买卖或订单流。volume沿用源的base/quote单位（未提供量时明确无成交量）；不发明缺口bar。直方图宽度≤plot25%，VA内约30%/外约18%填充，POC/VA线可见；图形边界与标签参加既有钱包避让。统计采样按source revision缓存，拖动/样式/隐藏/锁定/对象树/撤销重做及schema3往返复用原模型；回放只采样已揭示bars。

原有日期/日期价格范围现在显示实际bar索引间隔及区间原始volume总和，跳过休市日期不计为虚假bar。多空仓位继续使用原账户风险/止损距离数量和R:R公式，未重复新增/计数。新几何、统计及输入逻辑全在lazy drawing chunk；仅小型锚点数目录用于同步校验。冷启动/API导入会加载真实painter，复杂绘图不再先冒充一条临时直线。

### 完整90项（每项仅属于一组）

- **线条（15）**：趋势线、水平线、垂直线、射线、延长线、水平射线、交叉线、信息线、趋势角、路径、折线、曲线、双曲线、不相交通道、平顶底通道。
- **斐波与江恩（21）**：斐波那契、平行通道、安德鲁斯叉、斐波扩展、斐波时间、江恩扇、江恩箱、希夫叉、改良希夫叉、内叉、叉形扇、斐波速度扇、斐波速度弧、斐波圆、趋势斐波时间、斐波通道、斐波楔形、江恩正方、斐波螺旋、固定比例江恩方、锚定VWAP。
- **形态与周期（15）**：艾略特推动浪、艾略特调整浪、XABCD谐波、ABCD形态、三驱动、头肩形态、三角整理、Cypher形态、艾略特三角浪、艾略特组合浪、周期线、正弦线、时间周期弧、艾略特三组合浪、矩形整理。
- **形状（8）**：矩形、椭圆、三角形、画笔、荧光笔、圆形、旋转矩形、圆弧。
- **文字与标注（6）**：文字、气泡标注、价格标签、价格便签、旗标、注释框。
- **图标与箭头（10）**：箭头、箭头标记、向上箭头、向下箭头、向左箭头、向右箭头、勾号、叉号、星标、双向箭头。
- **预测与测量（15）**：测量、多头仓位、空头仓位、日期范围、日期价格范围、回归趋势、预测轨迹、价格投射、K线复制、回归置信通道、价格范围、固定范围成交量分布、锚定成交量分布、区间最大回撤、区间分位带。

外部截图：`LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev33-capture.mjs`（先运行`npm start`）。新增`dev33-drawings-new.png`包含全部8项和选中控制点；`dev33-drawings-mobile.png`用CDP触摸、拇指工具表实际放置双向箭头。连同原5张共7张，股票shot检查图例资产pill和涨跌混合的确定性mock。此处未启动浏览器，截图/手感验收仍需外部执行。
