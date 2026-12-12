import assert from 'node:assert/strict';
import test from 'node:test';
import {createChartBinding} from '../lib/binding.mjs';

class FakeChart {
  constructor(container, options) { this.container = container; this.options = options; this.calls = []; this.ready = Promise.resolve(this); }
  setData(...args) { this.calls.push(['setData', ...args]); }
  setTrades(rows) { this.calls.push(['setTrades', rows]); }
  setTheme(theme) { this.calls.push(['setTheme', theme]); }
  destroy() { this.calls.push(['destroy']); }
}
const bars = [{time: 1704067200000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 3}];
const more = [...bars, {time: 1704067260000, open: 1.5, high: 2, low: 1, close: 1.8, volume: 2}];

test('mount passes options, height and theme, then loads the first series with a fresh view', () => {
  const container = {};
  const {chart} = createChartBinding(container, {data: bars, title: 'A', theme: 'light', options: {intervalMs: 60_000}, height: 320}, FakeChart);
  assert.equal(chart.container, container);
  assert.deepEqual(chart.options, {intervalMs: 60_000, height: 320, theme: 'light'});
  assert.deepEqual(chart.calls, [['setData', bars, 'A', undefined]]);
});

test('height defaults to 480 and theme is omitted when not given', () => {
  const {chart} = createChartBinding({}, {}, FakeChart);
  assert.deepEqual(chart.options, {height: 480});
  assert.deepEqual(chart.calls, []);
});

test('a refreshed array keeps the view; a new title resets it; unchanged props do nothing', () => {
  const binding = createChartBinding({}, {data: bars, title: 'A'}, FakeChart);
  binding.chart.calls.length = 0;
  binding.update({data: bars, title: 'A'});
  assert.deepEqual(binding.chart.calls, []);
  binding.update({data: more, title: 'A'});
  binding.update({data: more, title: 'B'});
  assert.deepEqual(binding.chart.calls, [['setData', more, 'A', {preserveView: true}], ['setData', more, 'B', undefined]]);
});

test('trades and theme are applied only when they change', () => {
  const trades = [{time: 1704067200000, side: 'buy', wallet: '0xabc', price: 1}];
  const binding = createChartBinding({}, {theme: 'dark'}, FakeChart);
  binding.update({trades, theme: 'dark'});
  binding.update({trades, theme: 'dark'});
  binding.update({trades, theme: 'light'});
  assert.deepEqual(binding.chart.calls, [['setTrades', trades], ['setTheme', 'light']]);
});

test('destroy is idempotent and later updates are ignored', () => {
  const binding = createChartBinding({}, {}, FakeChart);
  binding.destroy();
  binding.destroy();
  binding.update({data: bars, title: 'A', theme: 'light'});
  assert.deepEqual(binding.chart.calls, [['destroy']]);
});

test('framework entries export the component without loading a DOM', async () => {
  for (const name of ['react', 'vue']) {
    const mod = await import('lumen-ohlcv/' + name);
    assert.deepEqual(Object.keys(mod), ['LumenChart'], name);
    assert.ok(mod.LumenChart, name);
  }
});
