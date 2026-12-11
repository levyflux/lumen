Open `/examples/demo/` using `npm start`, then ⋯ → Lumen Script, or 指标 → 我的脚本 → 编辑器. Import `rsi.lumen.txt`, or choose any of the six editor templates. Sources run locally with the chart's loaded bars; no separate feed or network service. Use `chart.scripts` from the demo console for the API. [Language, limits and deliberate incompatibilities](../../docs/scripting.md).

`Swing high/low shapes` uses confirmation-time pivots with batched marks. Enable a condition using its editor bell; the selector defaults to close notifications. Notifications require new explicitly live bars supplied by the host (the offline page does not stream on its own). Loops are bounded; this is not Pine compatible.

rc.33 adds HTF trend filter (local request.security) and Multi-line function example. HTF EMA20 on1h requires20 completed hours of1m history; it stays NaN on the short recorded fixture. See dev21 capture for a labelled longer synthetic fixture.

rc.34 local strategy templates: [MA cross](ma-cross-strategy.lumen.txt), [breakout bracket](breakout-strategy.lumen.txt). Paste/import in Lumen Script, save, then choose 运行策略回测. Orders fill NEXT bar open (resting stop/limit touch; stop first if ambiguous), not signal close. No broker/network action; [full limits](../../docs/scripting.md#rc34-script-strategies).
