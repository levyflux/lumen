import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';

const productionModule = new URL('../lib/market-metrics.mjs', import.meta.url);
const siblingModule = new URL('./market-metrics.mjs', import.meta.url);
const { MARKET_METRIC_KEYS, validateMetrics, alignMetrics } = await import(
  existsSync(productionModule) ? productionModule : siblingModule
);

const start = Date.UTC(2026, 11, 2);
const series = (unit, ...points) => ({ unit, points: points.map(([time, value]) => ({ time, value })) });

test('accepts every known series, normalizes units and owns the snapshot', () => {
  const input = Object.fromEntries(MARKET_METRIC_KEYS.map(key => [
    key, key === 'FUNDING' ? series(' % ', [start, -.05]) : series(' USD ', [start, 0]),
  ]));
  const snapshot = validateMetrics(input);
  assert.deepEqual(Object.keys(snapshot), [
    'OI', 'FUNDING', 'TAKER_BUY', 'TAKER_SELL', 'LIQ_LONG', 'LIQ_SHORT', 'LIQUIDITY', 'LONG_SHORT',
  ]);
  assert.deepEqual(snapshot.FUNDING, series('%', [start, -.05]));
  assert.deepEqual(snapshot.OI, series('USD', [start, 0]));
  input.OI.points[0].value = 99;
  input.FUNDING.points.push({ time: start + 5000, value: 25 });
  assert.equal(snapshot.OI.points[0].value, 0);
  assert.equal(snapshot.FUNDING.points.length, 1);
  assert.deepEqual(validateMetrics({}), {});
});

test('aligns millisecond opens exactly and keeps missing bars as NaN', () => {
  const input = validateMetrics({
    OI: series('USD', [start + 10_000, 0], [start + 4999, 17], [start, 100]),
    FUNDING: series('%', [start + 5000, -.025]),
    LIQUIDITY: series('USD'),
  });
  const barTimes = new Float64Array([start - 5000, start, start + 5000, start + 10_000, start + 15_000]);
  assert.deepEqual(alignMetrics(input, barTimes), {
    OI: [[NaN, 100, NaN, 0, NaN]],
    FUNDING: [[NaN, NaN, -.025, NaN, NaN]],
    LIQUIDITY: [[NaN, NaN, NaN, NaN, NaN]],
  });
  assert.deepEqual(alignMetrics(input, []), { OI: [[]], FUNDING: [[]], LIQUIDITY: [[]] });
});

test('rejects invalid shape, unknown series, missing unit, duplicate times and invalid numbers', () => {
  for (const bad of [null, [], 'funding', new Date()]) {
    assert.throws(() => validateMetrics(bad), /object/);
  }
  assert.throws(() => validateMetrics({ TOTAL:series('USD') }), /Unknown market metric/);
  assert.throws(() => validateMetrics({ OI:{ points:[] } }), /requires a unit/);
  assert.throws(() => validateMetrics({ OI:{ unit:'USD' } }), /points must be an array/);
  assert.throws(() => validateMetrics({ OI:{ unit:'USD', points:[null] } }), /must be an object/);
  assert.throws(() => validateMetrics({ FUNDING:series('bps', [start, 5]) }), /requires the % unit/);
  assert.throws(() => validateMetrics({ LIQ_LONG:series('USD', [start, -5]) }), /non-negative/);
  assert.throws(() => validateMetrics({ FUNDING:series('%', [start, Infinity]) }), /finite/);
  assert.throws(() => validateMetrics({ LIQ_SHORT:series('USD', [start, NaN]) }), /finite/);
  assert.throws(() => validateMetrics({ LONG_SHORT:series('ratio', [start, '1']) }), /finite/);
  assert.throws(() => validateMetrics({ OI:series('USD', [start + .5, 5]) }), /millisecond/);
  assert.throws(() => validateMetrics({ OI:series('USD', [8.64e15 + 1, 5]) }), /millisecond/);
  assert.throws(() => validateMetrics({ OI:series('USD', [start, 5], [start, 6]) }), /duplicate timestamp/);
});
