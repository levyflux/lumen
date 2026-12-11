# Paper trading / 模拟交易 — no real funds · rc.40

Pure client-side simulation. **No real orders, wallet connection, keys, signing,
RPC, exchange API or server.** It works only in this browser. This is not a broker
or a prediction of attainable execution. Open `examples/demo/?crypto=1` locally.

```js
const chart = new Lumen.Chart(el, {datafeed, crypto:{paper:true,mode:'live'}});
await chart.paper.open();
await chart.paper.place({side:'buy',type:'limit',price:1600,quantity:1,tp:1650,sl:1570});
await chart.paper.close(.5); // partial close; requires a position
const account=await chart.paper.state();
const csv=await chart.paper.csv();
```

All API calls are asynchronous lazy facades. Available methods: open, place,
cancel(id), close(quantity?), closeAll, reverse, setProtection({tp,sl}), reset,
state, export/import(JSON), csv. Price lines for entry/TP/SL/liquidation/pending
orders use the existing protected overlay API. Levels can be edited through
setProtection and the rc.40 confirmation-based label handles below. Order tickets support
quantity, USD notional or equity-percent sizing, buy/sell, market/limit/stop and
TP/SL. Positions/orders/history are local tabs; history downloads CSV with formula
prefix escaping. Reset in UI requires confirmation. API/agent reset is explicit.

## Deterministic fill model

- A market order fills immediately at the currently known last mark with adverse
  slippage. A limit/stop waits for **subsequent** public updates; never inspect
  already-observed OHLC extremes to fill a newly placed order.
- A new bar's revealed OHLC range may fill pending orders. Subsequent updates in
  the same bar use the new close plus only newly extended high/low extremes;
  already-observed extremes may predate the order and cannot fill it. New history/load/reload/backfill only establishes a
  baseline and never executes an order. This deliberately cannot reconstruct a
  true tick path from cumulative candle updates.
- Limits fill at their limit, or the new open if favorably gapped through. Stops
  fill at their trigger or a worse gapped open. Limit fills are maker, markets /
  stops / protection exits are taker. Default maker0.05%, taker0.1%, slippage0%;
  API settings are fractions, UI settings are percentages. Slippage never makes a
  limit execution violate its limit. Entry and exit fees are charged per side.
- Existing liquidation/SL checks precede TP (a nearer SL wins before liquidation
  unless the new open already gaps past liquidation); SL wins when both levels are touched
  in the same newly revealed bar. After an entry, protection uses that bar's range
  with the same conservative SL-first rule. TP/SL is OCO on the whole position.
  Real intrabar ordering cannot be inferred and is not claimed.
- One net position per chart/symbol. Same-side entries use weighted average entry;
  opposite orders reduce/net, excess reverses. Partial exits allocate entry fees
  proportionally. Realized history P&L is net of both fees; equity includes open
  unrealized P&L and all charged fees. Non-finite/invalid prices and insufficient
  margin reject with a reason. No funding, interest or borrow charges.
- Optional1–100× isolated simulation: margin=entry notional/leverage. Simplified
  liquidation is entry×(1−1/leverage) for long, entry×(1+1/leverage) for short,
  **zero maintenance margin**. Gap liquidation gross loss is capped at allocated
  margin; fees remain additional. This is not any exchange's liquidation model.

Replay consumes only newly revealed cursor bars from the existing public replay
and bar events. Start/seek establishes a baseline; forward step processes the newly
revealed bar. Buffered future/live updates never fill during replay. Rewinding or
exiting does **not** undo the simulated account: reset before a fresh experiment.

## Storage / limits / events

State is per chart scope+feed symbol in `lumen.paper.v1:` localStorage; a small
per-scope enabled flag allows lazy restoration. Storage can fail under browser
quota/private mode. Export provides portable local JSON. Schema1 imports whitelist
fields, reject malformed/non-finite values before mutation and cap source at2MiB,
orders/history at10000 each; export/reset when full. No silent history truncation.
UI starting balance/fee/slippage settings apply on confirmed reset.

`paper` events have `{type,state,order?,trade?}` (`fill`, `order`, `position`,
`reset`, `mark`). The Chart facade forwards them. Agent commands: paper.state
(read-only), paper.place {order}, paper.cancel {id}, paper.close {quantity?},
paper.reset {initialBalance?}; readOnly rejects mutations. No script/network order
execution is added. No paper module, timers or overlay is loaded on untouched
charts without options or existing saved state.

## rc.40 ticket / calculator / editing

Desktop opens a328px right dock and reserves actual workspace width; closing
restores it. The chart keeps at least360px allocation (including its axis), or
uses a bottom sheet in narrow containers. A host ResizeObserver reads the host,
not the shrunken plot, with an idempotent budget; there is no frame feedback loop.
Mobile/coarse-pointer sheets reuse the shared55%/44px/280px price-region rules.

The default interface uses Chinese labels/statuses in the repository's existing
local-dictionary pattern (no global translation runtime exists). `crypto.locale`
can choose `zh` or `en` for primary paper labels/statuses. The mandated bilingual
Paper trading / 模拟交易 and No real funds / 无真实资金 remain visible.

Price input/display uses optional feed.info().minMove or priceScale, else a
magnitude-based step. Optional qtyStep/minQty govern quantity; absent metadata
uses a conservative decimal step derived from price magnitude. These are UI
conventions, not a claim about any exchange's lot size. Free typing is retained;
blur/submit normalizes price/quantity. Account fill arithmetic keeps full precision.

Risk USD / risk % modes require SL and derive a quantity (floored to qtyStep)
whose estimated SL loss **including entry+exit fees and adverse slippage** fits the
risk budget. Calculator shows quantity, notional, margin, net loss/reward and R:R.
`est.` preview uses current price or requested limit/stop, slippage and maker/taker
settings; actual gaps or netting can change cost/margin. Quote/notional previews
are not guaranteed future fills. API sizeMode remains quantity/usd/percent; risk
modes compile to an ordinary quantity order, so existing clients are compatible.

Canvas labels show signed P&L and target P&L, with quantity and symbol. Drag the
TP/SL or pending-order **label handle** (44px touch hit strip); it does not capture
pan gestures elsewhere. Entry is read-only. A live rounded price is preview-only;
release retains ✓确认 / ✕取消. Confirm validates through the same paper account.
Esc cancels. Handles are disabled while a drawing tool is active. Labels avoid
legend/recent-candle UI boxes; if no safe label rectangle is available, the line
remains and the ticket/API can edit it.

Additive methods: `await chart.paper.modify(id,{price})` for a pending order,
`await chart.paper.undo()` for the latest line modification. TP/SL still use
setProtection. A20-entry, per-account in-memory modification history never
rewinds trades/cash or resurrects filled orders. Confirmed line edits arm Ctrl/Cmd+Z;
a subsequent chart/drawing gesture restores drawing undo ownership. The panel
undo button remains available. Reset/import/symbol switch clears the history.
Agent commands paper.modify / paper.undo obey readOnly. Changes persist through
the existing schema1 account, with no wallet, order network or transport change.

rc.40 fix-up: pointer move/up fill and position the confirmation UI synchronously
before making it visible. The handle follows the rounded preview immediately;
canvas invalidation is coalesced once per animation frame, with an explicit final
request on pointerup. Cancel/destroy clears queued work. Confirmation flips/clamps
within the price pane and avoids the legend, rail, recent candles and last-price
band; no empty top-left placeholder is ever deliberately exposed.

rc.40 capture regression fix: legend clearance considers horizontal overlap and
price-pane bounds, so an off-plot vertical tool rail cached as a legend cannot
push drag coordinates past the pane. Drag floors are always bounded. Rendering
never blank-hides all handles; a captured handle retains its element/visibility
through redraws and account updates. Own paper-handle/custom-line rectangles are
not placement blockers. Handle identity is kind+order ID, not a row-array index.
