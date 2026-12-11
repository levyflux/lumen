# Passive stale-data status / true interval chips · rc.40

Enable `crypto:{stale:true,mode:'live'}` on a direct mount/Chart. It observes existing
public bar events, never transport internals. Elapsed time is since the last
received non-historical bar update, not the old timestamp of loaded history.
Default threshold is max(3×selected interval,30000ms) below1h; at1h and above it is10 minutes; configure a positive custom
threshold with `stale:{threshold:…}` (milliseconds). The status sleeps until the threshold, then updates once per
second only while visible. Suppressed modes have no timer. New public updates clear it immediately; initial
history and reload establish no alert/trade. It is informational, not an alarm.

`mode:'offline'|'paused'` and replay (playing or paused) suppress the badge. The
static demo is explicitly offline and never falsely reports a stale live feed.
Hosts must set the mode for deliberately static data; the client cannot infer a
market's trading calendar. `chart.configureCrypto(options)` updates this lazy UI.
No background polling, reconnect or data-layer behavior is modified.

`crypto:{intervals:true}` shows1s/1m/5m/15m/1h/4h/1D chips. Only declared
`feed.info().intervals` load. **1s additionally requires**
`capabilities:{subMinute:true}`; otherwise it is disabled with an explanation.
No1s bars are generated from1m. Optional `intervalSources:{'1m':'native',
'5m':'aggregated'}` labels provenance; missing metadata is honestly “数据源声明”,
not an assertion of native/aggregated history. The demo marks1m as recorded source
and higher intervals as local aggregation. Existing host-managed interval controls
remain unchanged on charts without this opt-in feature.

rc.40 formatter reports actual elapsed time: `数据停滞 45s`, `数据停滞 2m10s`.
A custom subsecond threshold reports `<1s` rather than a fabricated whole second
or `0s`. Defaults:1s→30s,1m→3m,5m→15m,15m→45m,1h/4h/1D→10m.
The long-interval cap detects a stopped live update stream rather than waiting
multiple candle periods. Hosts that intentionally publish only closed hourly or
daily bars should configure a suitable threshold or paused/static mode.
New public events hide the badge immediately. Dev28 advances only Date.now on
local synthetic data to show a real elapsed gap; it does not shorten a threshold
to40ms or freeze animation/layout clocks.
