// Framework-neutral chart lifecycle shared by the React and Vue components.
// Options and height are read once at mount; data, title, trades and theme update in place.
import {Chart} from './lumen.mjs';

export function createChartBinding(container, props = {}, ChartClass = Chart) {
  const {options = {}, height = 480, theme} = props;
  const chart = new ChartClass(container, {...options, height, ...(theme ? {theme} : {})});
  let current = {theme};
  let destroyed = false;

  function update(next = {}) {
    if (destroyed) return;
    if (next.theme && next.theme !== current.theme) chart.setTheme(next.theme);
    if (next.data && (next.data !== current.data || next.title !== current.title)) {
      // Keep the user's zoom when the same series refreshes; reset it for a new series.
      const sameSeries = current.data !== undefined && next.title === current.title;
      chart.setData(next.data, next.title, sameSeries ? {preserveView: true} : undefined);
    }
    if (next.trades && next.trades !== current.trades) chart.setTrades(next.trades);
    current = {data: next.data, title: next.title, trades: next.trades, theme: next.theme ?? current.theme};
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    chart.destroy();
  }

  update(props);
  return {chart, update, destroy};
}
