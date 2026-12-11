import { createChart } from '/lumen/sdk.mjs';

export function mount(root, rows, { width, height }) {
  const chart = createChart(root, { url: '/lumen/index.html', label: 'BENCH', height: 900, intervalMs: 60_000 });
  const frame = root.querySelector('iframe');
  const colors = [];
  let viewport, canvas;
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    const style = doc.createElement('style');
    // Constrain the viewport, not the expanded canvas. Six normal panes may
    // overflow vertically and must remain reachable via the product scroll.
    style.textContent = `#plot-scroll { width:${width}px !important;height:${height}px !important;min-width:0!important; }`;
    doc.head.append(style);
    viewport = doc.querySelector('#plot-scroll');
    canvas = doc.querySelector('#plot');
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
    surface: () => viewport,
    plotWidth: () => canvas.clientWidth - 72,
    layers: () => [canvas],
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
    studies() {
      const doc = frame.contentDocument;
      const canvasRect = canvas.getBoundingClientRect();
      const viewportRect = viewport.getBoundingClientRect();
      return {
        paneCount: Number(doc.querySelector('#plot-stack').dataset.panes),
        viewport: [viewportRect.width, viewportRect.height],
        fullCanvas: [canvasRect.width, canvasRect.height],
        scrollHeight: viewport.scrollHeight,
        scrollTop: viewport.scrollTop,
        labels: [...doc.querySelectorAll('[data-study-labels="panes"] [data-series][data-pane]')].map(node => {
          const rect = node.getBoundingClientRect();
          return {
            key: node.dataset.series,
            name: node.getAttribute('aria-label'),
            shown: node.getAttribute('aria-pressed') === 'true',
            readout: node.getAttribute('aria-description'),
            compactValue: node.querySelector('.series-readout')?.textContent,
            geometry: [rect.left-canvasRect.left,rect.top-canvasRect.top,rect.width,rect.height],
            inViewport: rect.top >= viewportRect.top && rect.bottom <= viewportRect.bottom,
          };
        }),
      };
    },
  };
}
