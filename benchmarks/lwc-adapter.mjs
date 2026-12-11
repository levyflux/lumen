const up = '#30bd6f', down = '#e85565';
const candles = row => ({time: row.time/1000, open: row.open, high: row.high, low: row.low, close: row.close});
const volumes = row => ({time: row.time/1000, value: row.volume, color: row.close>=row.open ? '#1b6d42' : '#842e37'});

export function mount(root, rows, { width, height, visible }) {
  const { createChart, CandlestickSeries, HistogramSeries } = globalThis.LightweightCharts;
  const chart = createChart(root, {
    width, height,
    attributionLogo: false,
    layout: { attributionLogo: false, background: {color:'#10161e'}, textColor:'#a1a9b5' },
    grid: { vertLines:{color:'#232a34'}, horzLines:{color:'#232a34'} },
    crosshair: { mode:0 },
    rightPriceScale: { minimumWidth:72, scaleMargins:{ top:.03, bottom:.145 } },
    timeScale: { rightOffset:0, timeVisible:true, secondsVisible:true },
    handleScroll: { mouseWheel:false, pressedMouseMove:true, horzTouchDrag:false, vertTouchDrag:false },
    handleScale: { mouseWheel:true, axisPressedMouseMove:false, pinch:false },
  });
  const series = chart.addSeries(CandlestickSeries, {
    upColor:up, downColor:down, wickUpColor:up, wickDownColor:down,
    borderVisible:false, lastValueVisible:true, priceLineVisible:true,
  });
  const volume = chart.addSeries(HistogramSeries, {
    priceScaleId:'',priceFormat:{type:'volume'},priceLineVisible:false,lastValueVisible:false,
  });
  volume.priceScale().applyOptions({ scaleMargins:{ top:.85, bottom:.033 } });
  series.setData(rows.map(candles));
  volume.setData(rows.map(volumes));
  chart.timeScale().setVisibleLogicalRange({ from:rows.length-visible-.5, to:rows.length-.5 });
  const adapter = {
    candlestickColors: () => [up,down],
    surface: () => root,
    layers: () => [...root.querySelectorAll('canvas')].filter(canvas => canvas.clientWidth>width/2),
    plotWidth: () => chart.timeScale().width(),
    range() {
      const bounds = chart.timeScale().getVisibleLogicalRange();
      return bounds && { from:Math.ceil(bounds.from), to:Math.floor(bounds.to) };
    },
    update(row) { series.update(candles(row)); volume.update(volumes(row)); adapter.lastTime=row.time/1000; },
    lastTime:rows.at(-1).time/1000,
    last: () => series.dataByIndex(chart.timeScale().timeToIndex(adapter.lastTime))?.close,
    expected: row => row.close,
    timeCheck: row => chart.timeScale().timeToIndex(row.time/1000)!==null
      && series.dataByIndex(chart.timeScale().timeToIndex(row.time/1000))?.time===row.time/1000,
  };
  return adapter;
}
