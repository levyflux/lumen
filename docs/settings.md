# Chart appearance · rc.26

The **gear / 图表设置** button opens the chart settings dialog. The plot context menu's **外观设置…** opens the same dialog. The existing **⋯ / 外观** menu retains wallet/alert/indicator controls and workspace themes. On mobile, settings use a native modal bottom sheet. Tabs support arrow/Home/End keys; Tab stays inside; Escape cancels and restores focus. Chart shortcuts do not run behind the modal.

Edits preview immediately. **取消** / Escape / close restores the full appearance snapshot without saving. **确定** applies and saves; **恢复默认** previews defaults and is persisted only after OK. Theme choice remains with the existing workspace theme control. Settings live in `lumen.chart-appearance.v2:<scope>` using drawingScope, markerScope or the page scope. Give reused mounts a stable, distinct scope. Partial v1 appearance records fill new defaults; the old workspace v1 theme/palette remains inherited from its existing controller without changing its persistence. Malformed records fall back safely.

```js
import {mountChart} from './dist/direct.mjs';
const chart = mountChart(container, {drawingScope:'ETH:main', appearance:{
  symbol:{style:'hollow', upBody:'#089981', downBody:'#f23645'},
  scales:{mode:'log'}
}});
await chart.ready;
await chart.applyOptions({appearance:{canvas:{verticalGrid:true, fontSize:12}}});
// Also available on new Lumen.Chart(...) and a connected <lumen-chart>.
await chart.exec({cmd:'setAppearance', appearance:{wallet:{avatarSize:'L'}}});
```

`applyOptions` returns a Promise resolving to the chart after lazy settings/render code loads. Unknown sections/fields or invalid values reject with an option path. Patches merge with the committed state; an external applyOptions cancels an open unsaved preview before applying. Invalid patches leave the preview unchanged. The agent command returns serializable JSON and rejects writes in readOnly mode. The iframe `createChart` SDK retains its smaller legacy data API; its chart page has the settings UI.

| Section | Fields / values | Defaults |
|---|---|---|
| symbol | style: candles / hollow / bars / line / area / heikin-ashi; upBody/downBody, upBorder/downBorder, upWick/downWick; body/border/wick | candles; colors inherit; body/wick on, border off |
| status | symbol, ohlc, change, indicators, volume | all on; affects status rows, not source data or volume bars |
| scales | mode: auto / log / percent / indexed; invert; lastPrice: value / value-countdown / off; indicatorChips; timeFormat: 12h / 24h; timezone: UTC / local | auto; normal; value-countdown; chips on; 24h UTC |
| canvas | background: solid / gradient; color, gradientColor; horizontalGrid, verticalGrid, gridColor; crosshairStyle: solid/dashed/dotted, crosshairColor; watermark; fontSize | solid/inherit; horizontal on, vertical off; dashed/inherit; watermark off; axis font 11 |
| wallet | avatarSize: S / M / L; amounts; whaleUsd | M, on, null (inherit the host wallet-flow threshold) |

Colors are `#RRGGBB` / `#RRGGBBAA` or null to inherit; the color picker edits RGB and the **继承** button clears an override. Font size is an integer 10–14. The whale portrait-emphasis threshold is nonnegative USD or null; wallet-flow group filtering retains its independent host options. M preserves the existing 24px desktop / 22px mobile ordinary portraits; S scales by .75 and L by 1.25, including whale sizing. All sizes/amount labels still obey protection/collapse rules. Body/border/wick controls apply to candle/OHLC geometry; line/area use the up-body color. Selecting hollow enables an outline unless border:false is explicit; it can then be disabled independently.

Percent and indexed labels use the **first visible real close** as reference (indexed = 100). Log requires positive visible prices; nonpositive data retain the existing linear fallback. Inversion also transforms drawing/position coordinates and keeps protected wick rectangles ordered. Timezone/12h options format time-axis and crosshair labels; UTC bucket alignment and underlying timestamps do not change. Expired/offline bars do not show a countdown. Hiding the price chip does not hide the last-price line; indicatorChips controls technical/OI/funding/volume value chips, not drawing/alert tags.

Heikin Ashi is **display-only**: HA close = mean(raw O/H/L/C), first HA open = mean(raw O/C), subsequent HA open = mean(previous HA O/C), HA high/low include HA open/close. No source bars are fabricated or replaced. Trades, receipt verification, alerts, indicators and the OHLC readout keep the actual prices. Display buffers are cached by source/revision; ordinary filled candles with log/percent scales still use the optimized existing painter. Custom hollow/border/line/area styles have pixel-bounded LOD. Browser performance still needs the owner's external perf2 run; local canvas-count equivalence is not a CPU timing result.

Capture outside the implementation sandbox:

```sh
npm start
# Another terminal:
LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev11-capture.mjs
```

Writes `docs/dev14-settings.png`, `docs/dev14-hollow-light.png`, `docs/dev14-log.png` in addition to existing dev11/dev12/dev13 captures. It checks the mobile modal and Cancel persistence too. No Chromium was launched in the implementation sandbox.
