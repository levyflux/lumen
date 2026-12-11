# Bar replay · rc.28

The direct/facade/element chart can replay **already loaded history**. It does not fetch extra history, fabricate candles, simulate an exchange or trigger alerts from historical ticks. The legacy iframe/standalone simulator retains its smaller existing playback API; the new sessions are on `mountChart`, `Chart` and `<lumen-chart>`.

Click **K 线回放** in the chart toolbar (in the ⋯ menu on mobile), then click a real candle with the scissors cursor. Escape cancels picking. The control strip reserves space beneath the canvas: repick, play/pause, next bar, speed, real-time and exit. Shift+→ advances a bar. Speeds are 0.1–10 bars/second; 1× = 1 bar/s. At the end of the original loaded history playback pauses. Both Real-time and Exit restore the latest buffered source state.

```js
await chart.replay.start(Date.UTC(2026, 11, 3, 7));
await chart.replay.step();
await chart.replay.play(2); // 2 bars/s, not a market-data speed claim
await chart.replay.pause();
await chart.replay.stop();
chart.addEventListener('replay', ({detail}) => console.log(detail));
```

Methods return promises of `{active, playing, speed, index, time, visible, total}`; events add `action` (`cursor`, `play`, `pause`, `stop`). `time` is the last revealed candle's timestamp; `index` is zero-based. A time between samples selects the previous observed bar. A time before the loaded history rejects; empty history rejects. No gap is filled.

Replay freezes a source snapshot when it starts. Only that snapshot's prefix reaches the workspace and its study engine; future legacy trades, wallet flow and auxiliary metric samples are excluded. A revealed bar includes its complete OHLCV and trades before the next interval boundary: this is **bar-close replay**, not intrabar tick reconstruction. OHLCV is exactly the loaded snapshot; a currently open source bar can still be partial, and its later live changes remain buffered until exit. Ichimoku's mathematical projection from known bars is still a projection, not leaked source candles. Existing drawings with future anchors/vertices are withheld, including their protected bounds; originals stay in storage, and all shapes return on exit. Existing backtest results are cleared at entry; new backtests read only the revealed prefix.

The live subscription is never stopped or modified. Incoming public `update`, `setData`, trade/flow and metric writes are buffered separately, including corrections to the tail. Even at the end of playback they do not change the frozen replay history. On stop, the latest buffered source state is applied once; buffered alert ticks never fire retroactively, and the alert baseline is restored to the latest valid live price. Switching datafeed/timeframe ends replay first. Destroy cancels timers/listeners and discards the view session. User indicators, wallet filters, drawings and receipts retain their existing storage/verification paths.

Agent commands: `replayStart {time}`, `replayStep`, `replayPlay {speed?}`, `replayPause`, `replayStop`. These are mutations and are rejected by `agentBridge.readOnly`. No timers or extra draws run while the feature is unused.

External validation (no Chromium in the coding sandbox):

```sh
npm start
LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev11-capture.mjs
```

The dev16 section asserts a true prefix count, Shift+→, buffered live-tail restoration, reserved control geometry and keyboard symbol search. `docs/dev16-replay.png` uses the offline recorded demo. `docs/dev16-vpvr.png` deliberately uses a **labelled synthetic multi-day fixture** so daily pivot segments are visible; it is not additional on-chain history.
