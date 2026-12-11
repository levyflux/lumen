export const MARKET_METRIC_KEYS = Object.freeze([
  'OI', 'FUNDING', 'TAKER_BUY', 'TAKER_SELL', 'LIQ_LONG', 'LIQ_SHORT', 'LIQUIDITY', 'LONG_SHORT',
]);

const isRecord = value => Object.prototype.toString.call(value) === '[object Object]';

export function validateMetrics(input) {
  if (!isRecord(input)) throw new TypeError('Market metrics must be an object');
  const metrics = {};
  for (const [key, series] of Object.entries(input)) {
    if (!MARKET_METRIC_KEYS.includes(key)) throw new RangeError(`Unknown market metric: ${key}`);
    if (!isRecord(series)) throw new TypeError(`${key} must be a metric series`);
    const unit = typeof series.unit === 'string' ? series.unit.trim() : '';
    if (!unit || (key === 'FUNDING' && unit !== '%')) {
      throw new RangeError(`${key} requires ${key === 'FUNDING' ? 'the % unit' : 'a unit'}`);
    }
    if (!Array.isArray(series.points)) throw new TypeError(`${key} points must be an array`);

    const times = new Set();
    const points = [];
    for (const [index, point] of series.points.entries()) {
      if (!isRecord(point)) throw new TypeError(`${key} point ${index} must be an object`);
      const { time, value } = point;
      if (!Number.isSafeInteger(time) || Math.abs(time) > 8.64e15) {
        throw new RangeError(`${key} point ${index} requires a Unix millisecond timestamp`);
      }
      if (!Number.isFinite(value) || (key !== 'FUNDING' && value < 0)) {
        throw new RangeError(`${key} point ${index} requires a finite ${key === 'FUNDING' ? 'percentage' : 'non-negative value'}`);
      }
      if (times.has(time)) throw new RangeError(`${key} has duplicate timestamp ${time}`);
      times.add(time);
      points.push({ time, value });
    }
    metrics[key] = { unit, points };
  }
  return metrics;
}

// The SDK validates points before transport. Missing candle opens are plot gaps.
export function alignMetrics(input, barTimes) {
  const times = Array.from(barTimes);
  const aligned = {};
  for (const [key, { points }] of Object.entries(input)) {
    const byTime = new Map(points.map(({ time, value }) => [time, value]));
    aligned[key] = [times.map(time => byTime.get(time) ?? NaN)];
  }
  return aligned;
}
