import { createChart } from '/lumen/sdk.mjs';

export function mount(root, rows, { width, height }) {
  const chart = createChart(root, { url: '/lumen/index.html', label: 'BENCH', height: 900, intervalMs: 60_000 });
  const frame = root.querySelector('iframe');
  const colors = [];
  let surface;
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    const style = doc.createElement('style');
    style.textContent = `#plot { width:${width}px !important;height:${height}px !important;min-width:0!important; }`;
    doc.head.append(style);
    surface = doc.querySelector('#plot');
    const settings = ['overlay', 'study'];
    for (const id of settings) {
      const select = doc.getElementById(id);
      select.value = '关闭';
      select.dispatchEvent(new Event('change'));
    }
    const computed = frame.contentWindow.getComputedStyle(doc.body);
    colors.push(...['--up','--down'].map(key => computed.getPropertyValue(key).trim()));
  }, { once: true });
  chart.setData(rows);
  const initialTime = rows[0].time;
  const date = time => new Date(time).toISOString().slice(5, 19).replace('T', ' ');
  const l10n = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const getRowIndex = dateText => (Date.parse(new Date(initialTime).getUTCFullYear()+'-'+dateText.replace(' ', 'T')+'Z')-initialTime)/60_000;
  const quote = () => frame.contentDocument?.querySelector('#quote')?.textContent;
  return {
    candlestickColors: () => colors,
    surface: () => surface,
    plotWidth: () => surface.clientWidth - 72,
    layers: () => [surface],
    range() {
      const text = frame.contentDocument?.querySelector('#range-date')?.textContent;
      if (!text) return null;
      const [left,right] = text.replace(/ UTC$/, '').split(' — ');
      const from = getRowIndex(left), to = getRowIndex(right);
      return Number.isFinite(from) && Number.isFinite(to) ? { from, to } : null;
    },
    update: candle => chart.update(candle),
    last: () => quote(),
    expected: row => l10n.format(row.close),
    timeCheck(row) {
      return frame.contentDocument?.querySelector('#info time')?.textContent===date(row.time)+' UTC';
    },
  };
}
