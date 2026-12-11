import { mountChart } from '/lumen/direct.mjs';

export function mount(root, rows, { width, height }) {
  const chart = mountChart(root, { label: 'BENCH', height: 900, intervalMs: 60_000 });
  const workspaceRoot = chart.element.shadowRoot;
  const workspace = workspaceRoot.querySelector('.lumen-workspace');
  const style = document.createElement('style');
  style.textContent = `#plot { width:${width}px !important;height:${height}px !important;min-width:0!important; }`;
  workspaceRoot.append(style);
  const surface = workspaceRoot.querySelector('#plot');
  for (const id of ['overlay', 'study']) {
    const select = workspaceRoot.getElementById(id);
    select.value = '关闭';
    select.dispatchEvent(new Event('change'));
  }
  const computed = getComputedStyle(workspace);
  const colors = ['--up', '--down'].map(key => computed.getPropertyValue(key).trim());
  chart.setData(rows);
  const initialTime = rows[0].time;
  const date = time => new Date(time).toISOString().slice(5, 19).replace('T', ' ');
  const l10n = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const getRowIndex = dateText => (Date.parse(new Date(initialTime).getUTCFullYear()+'-'+dateText.replace(' ', 'T')+'Z')-initialTime)/60_000;
  return {
    candlestickColors: () => colors,
    surface: () => surface,
    plotWidth: () => surface.clientWidth - 72,
    layers: () => [surface],
    range() {
      const text = workspaceRoot.getElementById('range-date')?.textContent;
      if (!text) return null;
      const [left,right] = text.replace(/ UTC$/, '').split(' — ');
      const from = getRowIndex(left), to = getRowIndex(right);
      return Number.isFinite(from) && Number.isFinite(to) ? { from, to } : null;
    },
    update: candle => chart.update(candle),
    last: () => workspaceRoot.getElementById('quote')?.textContent,
    expected: row => l10n.format(row.close),
    timeCheck(row) {
      return workspaceRoot.querySelector('#info time')?.textContent===date(row.time)+' UTC';
    },
  };
}
