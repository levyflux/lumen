// Adapts a callback datafeed written for TradingView's Charting Library JS API
// (onReady / resolveSymbol / getBars / subscribeBars / unsubscribeBars) to the
// Lumen datafeed contract (info / history / subscribe). The source feed is the
// host's own object; nothing here talks to TradingView.

let nextGuid = 0;

/** Converts a resolution string such as '1', '240', '1S', 'D' or '1W' to a Lumen interval, or null. */
export function resolutionToInterval(resolution) {
  const match = /^(\d*)([SDW]?)$/.exec(String(resolution).trim());
  if (!match || (match[1] === '' && match[2] === '')) return null;
  const count = match[1] === '' ? 1 : Number(match[1]);
  if (!Number.isSafeInteger(count) || count <= 0) return null;
  if (match[2] === 'S') return count + 's';
  if (match[2] === 'D') return count + 'd';
  if (match[2] === 'W') return count + 'w';
  // Plain numbers are minutes; hours are written in minutes (240 = 4h).
  return count % 60 === 0 ? count / 60 + 'h' : count + 'm';
}

function toCandle(bar) {
  // The source API makes volume optional; Lumen requires it, so a missing volume becomes 0.
  return {time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: bar.volume ?? 0};
}

/**
 * Resolves `symbol` on the source feed and returns a Lumen datafeed.
 * options.intervals restricts or orders intervals; options.priceScale overrides symbolInfo.pricescale;
 * options.label overrides the displayed symbol.
 */
export async function fromChartingLibraryDatafeed(source, symbol, options = {}) {
  for (const name of ['onReady', 'resolveSymbol', 'getBars', 'subscribeBars', 'unsubscribeBars'])
    if (typeof source?.[name] !== 'function') throw TypeError('Source datafeed requires ' + name + '()');
  const config = await new Promise((resolve, reject) => {
    try { source.onReady(resolve); } catch (error) { reject(error); }
  });
  const symbolInfo = await new Promise((resolve, reject) => {
    try {
      source.resolveSymbol(symbol, resolve, reason => reject(reason instanceof Error ? reason : Error('resolveSymbol failed: ' + reason)), {});
    } catch (error) { reject(error); }
  });

  const resolutions = symbolInfo.supported_resolutions ?? config?.supported_resolutions ?? [];
  const byInterval = new Map();
  for (const resolution of resolutions) {
    const interval = resolutionToInterval(resolution);
    if (interval && !byInterval.has(interval)) byInterval.set(interval, String(resolution));
  }
  const intervals = options.intervals ? options.intervals.filter(interval => byInterval.has(interval)) : [...byInterval.keys()];
  if (!intervals.length) throw RangeError('No supported resolution of ' + symbol + ' maps to a Lumen interval (months and ticks are not supported)');
  const info = {
    symbol: options.label ?? symbolInfo.ticker ?? symbolInfo.name ?? String(symbol),
    priceScale: options.priceScale ?? symbolInfo.pricescale,
    intervals
  };
  const requested = new Set();

  return {
    info: () => ({...info, intervals: [...info.intervals]}),
    async history({interval, from, to, limit}) {
      const resolution = byInterval.get(interval);
      if (!resolution) throw RangeError('Unsupported interval ' + interval);
      const firstDataRequest = !requested.has(interval);
      requested.add(interval);
      // Lumen passes inclusive milliseconds; the source API takes [from, to) in seconds.
      const periodParams = {from: Math.floor(from / 1000), to: Math.floor(to / 1000) + 1, countBack: limit, firstDataRequest};
      const bars = await new Promise((resolve, reject) => {
        try {
          source.getBars(symbolInfo, resolution, periodParams, (rows, meta) => resolve(meta?.noData && !rows?.length ? [] : rows ?? []),
            reason => reject(reason instanceof Error ? reason : Error('getBars failed: ' + reason)));
        } catch (error) { reject(error); }
      });
      return bars.filter(bar => bar.time >= from && bar.time <= to).slice(-limit).map(toCandle);
    },
    subscribe({interval}, onBar) {
      const resolution = byInterval.get(interval);
      if (!resolution) throw RangeError('Unsupported interval ' + interval);
      const guid = 'lumen-' + ++nextGuid;
      let active = true;
      source.subscribeBars(symbolInfo, resolution, bar => { if (active) onBar(toCandle(bar)); }, guid, () => {});
      return () => {
        if (!active) return;
        active = false;
        source.unsubscribeBars(guid);
      };
    }
  };
}
