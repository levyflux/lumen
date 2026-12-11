# Multi-chart layouts · rc.40

Client-side only. No account, server, hosted alerts or synchronization service.
The existing `Lumen.mountLayout` host now supports17 presets:1;2 columns/rows;
3 columns/rows/left/right/top/bottom emphasis;4 grid/columns/rows/left/top emphasis;
6 (3×2),8 (4×2),16 (4×4). Presets are checked rectangular `rows/cols/areas`
descriptors. This extends the existing cell/model rather than a second chart engine.

Open `examples/layouts/` with `npm start` for offline synthetic ETH/BTC/SOL data.
The existing backtest workspace layout tab also uses these presets. Desktop has
flat count buttons and a layout popover. Mobile≤768px shows **one pane plus a pane
switcher**, not16 micro charts; layout dialogs use the shared44px grabber/compact
checkbox style,≤55dvh and a budget leaving a540px cell where the viewport permits.

```js
const layout=await Lumen.mountLayout(el,{
  feeds:{ETH:ethFeed,BTC:btcFeed}, // existing public datafeed contract
  layout:6,storageKey:'my-workspace',
  cells:[{symbol:'ETH',interval:'1m'},{symbol:'BTC',interval:'5m'}]
});
await layout.setLayout('3-left'); // or6 /8 /16 / a checked grid descriptor
await layout.setCell(0,{symbol:'BTC',interval:'15m'});
layout.setSync({crosshair:true,range:true,interval:false,symbol:false,drawings:false});
layout.setGroup(0,'A'); // A/B/C/off
await layout.maximize(0);await layout.maximize(null);
layout.focus(0);
const json=layout.export();
await layout.import(json,{mode:'replace'}); // or merge
layout.destroy();
```

Each pane has symbol, interval and group controls. Only host-provided feeds can
be selected; an imported unknown symbol is retained as an unmapped paused pane.
No feed, price or history is invented. Unsupported initial intervals fall back to
that feed's first actual interval; controls display the selected real interval.
Changing an existing pane to an unsupported interval rejects. Per-pane view ranges
are retained across hidden/show transitions; drawing/indicator/script scopes use
the stable pane+symbol mount identity and the existing persistence.

## Synchronization

Crosshair(default on), symbol, interval, visible time range and drawings are
independent global toggles. Only the focused pane originates updates. Groups must
match (`off` disables sync); drawings additionally require the same host symbol.
Changes are coalesced into one rAF; targets are muted for the duration of async
public API operations. `lumen:layout-sync` on the host root carries an origin ticket,
source/target indices and kind. Changing focus invalidates old queued work.

Targets use public inspectTime/setInterval/setDatafeed/exec and drawing
export/import. Hidden targets receive configuration changes without creating a
chart or subscription. Drawings mirror on edits/import/undo/redo via a drawing
book subscription; no per-frame polling is added. Exact timestamp alignment is
subject to each feed's actual buckets/history; the existing minimum visible range
still applies. No data-layer/transport/reconnect implementation is modified.

## Visibility and lifetime

IntersectionObserver, document visibility, maximize and the mobile pane switcher
own pane lifetime. A hidden/offscreen pane's Chart is destroyed, releasing its
public feed subscription, Worker, observers and rAF hooks. Showing it recreates
through the same Chart/datafeed APIs with the same persistence scope. It reloads
real history; it does not buffer hidden websocket data itself. The unchanged pane
in a1→4 switch retains its instance. A pending host-history request is disposed
immediately through Chart.destroy; a late result cannot resurrect the pane. An
arbitrary host Promise cannot itself be aborted by this API.

There is no idle layout frame loop.16-pane startup uses separate charts/feeds;
identical raw feed objects may be shared by the host but this round does not add
a shared live transport/cache. Renderer/pixel behavior in a default single chart
is unchanged. Range/source API calls may still incur their existing work.

## JSON / persistence

Layout schema version3 stores grid, normalized row/column weights, pane symbols,
intervals, groups, visible ranges and drawings per symbol, plus sync settings.
Version1(1/2/4) and version2(rc.38) records migrate. Unknown fields are dropped. Invalid grids, shapes,
unsafe dictionary keys and>4MiB imports reject before mutation. Maximum16 panes
is explicit; watchlist item count is independent and unlimited within file size.
Merge uses the incoming grid/config and unions drawings by pane+symbol, deduped
by normalized shape; replace uses incoming drawings. Export→import→export is
stable after view updates settle. Exports use fixed schema field order and sorted
symbol maps; live-appended ranges and drawing option insertion order do not change
the serialized key order. Pane/drawing arrays retain their meaningful order. Existing per-chart localStorage can still retain
other symbol drawings outside a single exported workspace.

`setSplits({rows:[...],cols:[...]})` applies normalized proportions; invalid UI
weights reset to equal shares. Imported weights are validated. Pointer/touch/keyboard splitter bars are available as described below. Tiny arbitrary custom grids
can have limited readable plotting space; presets and phone fallback avoid this.

The controller is also available as `layout.charts[n].layout`. Agent commands:
`layout.set {preset}`, `layout.export`, `layout.import {source,mode}`; mutations
respect readOnly. A chart not mounted in a layout returns `NO_LAYOUT`.

## Verification / performance

`node tools/dev26-capture.mjs` checks6/8/16, interval/crosshair sync,
maximize/disposal,80 imported symbols, export roundtrip and390px fallback/report.
`node tools/dev26-perf.mjs` writes `dev26-perf-results.json`:1/4/16
TTFD,100 forced CPU redraws per pane,120 rAF pan/zoom gestures with range sync
off/on, subscriptions and optional heap before/after5 layout cycles. It uses the
existing opt-in `?perf=1` hook, not a server. rAF FPS is vsync-capped and is not draw
CPU cost; CPU timings are synchronous submission, not GPU completion. Machine
note: set `LUMEN_MACHINE_NOTE`. No measured numbers are claimed before external
Chromium runs. Re-run existing perf2 for the default-path rc.18 comparison.

### rc.39 splitters and mobile menu

Schema **v3** retains v1/v2 migration and canonical export ordering. Desktop rows
and columns have slim splitters only where adjacent grid areas differ. Pointer
(mouse/touch) edits are coalesced into one rAF; track weights use integer-millionth
quantization with an exact unit sum. Keyboard: arrows 10px, Shift+arrows60px,
Home/End to the feasible minimum/maximum; double-click/double-tap resets that axis.
Touch separator hit strips are44px while their visible line is2px. Minimum track
targets are140px wide/100px high, relaxed proportionally when a dense grid cannot
fit those targets. A spanned large pane has no separator through its interior.

On≤768px, the toolbar is52px tall: one “布局 · N图” menu plus the pane switcher.
Preset/sync/group and import/export actions remain inside the shared capped sheet.
Splitters are hidden in the one-pane phone fallback and maximized view.
