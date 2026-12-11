import assert from 'node:assert/strict';
import test from 'node:test';
import { createChart } from '../lib/sdk.mjs';

const origin = 'https://lumen.test';
const candle = (time, close = 3) => ({ time, open: 3, high: 8, low: 1, close, volume: 7 });

function mount(t) {
  const host = new EventTarget();
  const frames = new Map();
  const messages = [];
  let sequence = 0;
  const frame = {
    style: {},
    contentWindow: {
      postMessage(message, target, transfer = []) {
        assert.equal(target, origin);
        messages.push(structuredClone(message, { transfer }));
      },
    },
    remove() {},
  };
  const globals = {
    window: host,
    location: new URL(origin),
    document: { createElement: () => frame },
    requestAnimationFrame(draw) {
      frames.set(++sequence, draw);
      return sequence;
    },
    cancelAnimationFrame(id) { frames.delete(id); },
  };
  const previous = new Map();
  for (const [key, value] of Object.entries(globals)) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  let chart;
  t.after(() => {
    try {
      chart?.destroy();
    } finally {
      for (const [key, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
    }
  });
  chart = createChart({ append() {} }, { label: 'TEST' });
  function ready(candleDeltas, source = frame.contentWindow) {
    const event = new Event('message');
    Object.assign(event, { origin, source, data: { type: 'lumen:ready', candleDeltas } });
    host.dispatchEvent(event);
  }
  function flush() {
    for (const [id, draw] of frames) {
      frames.delete(id);
      draw();
    }
    return messages.splice(0);
  }
  return { chart, ready, flush, frames };
}

test('negotiates a packed snapshot and sends one coalesced tail per frame', t => {
  const { chart, ready, flush, frames } = mount(t);
  chart.setData([candle(100), candle(200)]);
  chart.update(candle(200, 4));
  ready(true, {});
  assert.deepEqual(flush(), []);

  ready(true);
  const [bootstrap, trades] = flush();
  assert.equal(bootstrap.type, 'lumen:snapshot');
  assert.equal(bootstrap.count, 2);
  assert.equal(bootstrap.resetView, true);
  assert.deepEqual([...bootstrap.times.slice(0, 2)], [100, 200]);
  assert.deepEqual([...bootstrap.values.slice(0, 10)], [3, 8, 1, 3, 7, 3, 8, 1, 4, 7]);
  assert.deepEqual(trades, { type: 'lumen:trades', trades: [] });

  chart.update(candle(200, 5));
  chart.update(candle(200, 6));
  chart.update(candle(300));
  chart.update(candle(300, 4));
  chart.update(candle(400));
  assert.equal(frames.size, 1);
  assert.deepEqual(flush(), [
    { type: 'lumen:tail', from: 1, rows: [candle(200, 6), candle(300, 4), candle(400)] },
  ]);

  chart.update(candle(400, 4));
  chart.setData([candle(1000), candle(2000)], 'NEW');
  chart.update(candle(3000));
  const [replacement, ...other] = flush();
  assert.equal(replacement.label, 'NEW');
  assert.equal(replacement.count, 3);
  assert.deepEqual([...replacement.times.slice(0, 3)], [1000, 2000, 3000]);
  assert.ok(other.every(message => message.type !== 'lumen:tail'));
});

test('falls back to the legacy rows message and refreshes the snapshot on iframe reload', t => {
  const { chart, ready, flush } = mount(t);
  chart.setData([candle(100), candle(200)]);
  ready();
  const [legacy] = flush();
  assert.equal(legacy.type, 'lumen:data');
  assert.deepEqual(legacy.rows, [candle(100), candle(200)]);

  chart.update(candle(200, 4));
  assert.deepEqual(flush(), [{ ...legacy, rows: [candle(100), candle(200, 4)], resetView: false }]);

  ready(true);
  const [reloaded] = flush();
  assert.equal(reloaded.type, 'lumen:snapshot');
  assert.equal(reloaded.count, 2);
  assert.equal(reloaded.values[8], 4);
  assert.equal(reloaded.resetView, true);

  chart.update(candle(300, 5));
  assert.deepEqual(flush(), [{ type: 'lumen:tail', from: 2, rows: [candle(300, 5)] }]);
});
