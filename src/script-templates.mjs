export const scriptTemplates={
 'RSI with bands':`//@version=lumen1
indicator("Script RSI bands", overlay=false)
length = input.int(14, title="RSI Length", minval=2, maxval=200)
r = ta.rsi(close, length)
p = plot(r, title="RSI", color=color.blue, linewidth=2)
upper = hline(70, title="Overbought", color=color.red, linestyle=hline.style_dashed)
lower = hline(30, title="Oversold", color=color.green, linestyle=hline.style_dashed)
fill(upper, lower, color=color.new(color.blue, 92))`,
 'MA cross with alert':`//@version=lumen1
indicator("Script MA cross", overlay=true)
fastLength = input.int(5, title="Fast", minval=1, maxval=200)
slowLength = input.int(20, title="Slow", minval=1, maxval=500)
fast = ta.ema(close, fastLength)
slow = ta.ema(close, slowLength)
plot(fast, title="Fast", color=color.green)
plot(slow, title="Slow", color=color.orange)
plotshape(ta.crossover(fast, slow), title="Cross up", style=shape.triangleup, location=location.belowbar, color=color.green)
alertcondition(ta.crossover(fast, slow), "MA cross up", "Fast crossed above slow")`,
 'Swing high/low shapes':`//@version=lumen1
indicator("Script Swing shapes", overlay=true)
left = input.int(3, title="Left / Right", minval=1, maxval=30)
ph = ta.pivothigh(high, left, left)
pl = ta.pivotlow(low, left, left)
plotshape(not na(ph), title="Swing high confirmed", style=shape.triangledown, location=location.abovebar, color=color.red, text="H")
plotshape(not na(pl), title="Swing low confirmed", style=shape.triangleup, location=location.belowbar, color=color.green, text="L")
alertcondition(not na(ph), "Swing high", "Swing high confirmed on the current bar")`,
 'Bollinger squeeze':`//@version=lumen1
indicator("Script Bollinger squeeze", overlay=false)
n = input.int(20, title="Length", minval=2, maxval=200)
[middle, upper, lower] = ta.bb(close, n, 2)
width = 100 * (upper - lower) / middle
p = plot(width, title="Width %", color=color.purple, style=plot.style_area)
h = hline(2, title="Squeeze threshold", color=color.orange)
fill(p, h, color=color.new(color.purple, 90))`,
 'HTF trend filter (request.security)':`//@version=lumen1
indicator("HTF trend filter", overlay=true)
htf = request.security("60", ta.ema(close, 20), lookahead=barmerge.lookahead_off)
plot(htf, title="HTF EMA 20", color=color.orange, linewidth=2, style=plot.style_stepline)`,
 'Multi-line function example':`//@version=lumen1
indicator("Multi-line bands", overlay=true)
length = input.int(14, title="Length", minval=2, maxval=200)
bands(src, n) =>
    var samples = 0
    samples := samples + 1
    mean = ta.ema(src, n)
    spread = ta.atr(n)
    [mean + spread, mean - spread]
[upper, lower] = bands(close, length)
u = plot(upper, title="Upper", color=color.green)
l = plot(lower, title="Lower", color=color.purple)
fill(u, l, color=color.new(color.blue, 94))`,
 'MA cross strategy':`//@version=lumen1
strategy("MA cross strategy", initial_capital=10000, default_qty_type=strategy.percent_of_equity, default_qty_value=20, commission_type=strategy.commission.percent, commission_value=0.1)
fast = ta.ema(close, 5)
slow = ta.ema(close, 20)
plot(fast, title="Fast", color=color.green)
plot(slow, title="Slow", color=color.orange)
if ta.crossover(fast, slow) { strategy.entry("L", strategy.long) }
if ta.crossunder(fast, slow) { strategy.close("L") }`,
 'Breakout with stop/limit':`//@version=lumen1
strategy("Breakout with stop/limit", initial_capital=10000, default_qty_value=1)
resistance = ta.highest(high, 12)[1]
plot(resistance, title="Previous resistance", color=color.orange)
if strategy.position_size == 0 and close > resistance { strategy.entry("L", strategy.long) }
if strategy.position_size > 0 { strategy.exit("Protection", "L", stop=close * 0.98, limit=close * 1.04) }`,
};
