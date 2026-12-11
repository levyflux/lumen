import assert from 'node:assert/strict';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const sdkUrl = process.env.LUMEN_SDK
  ? pathToFileURL(process.env.LUMEN_SDK)
  : new URL('../lib/sdk.mjs', import.meta.url);
const { createChart } = await import(sdkUrl);
const origin = 'https://host.example';
const candle = (time, close=3) => ({ time, open:3, high:5, low:1, close, volume:6 });
const trade = (time, side='buy') => ({ time, side, wallet:'0xabc', avatar:undefined, price:3, amount:2 });

test('trade changes send no OHLC; data batching and ready/reload snapshots are preserved', t => {
  const globals = {};
  t.after(() => {
    for (const [key, descriptor] of Object.entries(globals)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  function stub(key, value) {
    globals[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable:true, value });
  }

  let nextId = 0;
  let removed = false;
  const callbacks = new Map();
  const messages = [];
  const frame = {
    style:{},
    contentWindow:{
      postMessage(message, destination) {
        assert.equal(destination, origin);
        messages.push(structuredClone(message));
      },
    },
    remove() { removed = true; },
  };
  const host = new EventTarget();
  stub('location', new URL(origin+'/host'));
  stub('document', { createElement(tagName) { assert.equal(tagName, 'iframe'); return frame; } });
  stub('window', host);
  stub('requestAnimationFrame', callback => { callbacks.set(++nextId, callback); return nextId; });
  stub('cancelAnimationFrame', id => callbacks.delete(id));
  function flush() {
    for (const [id, callback] of callbacks) {
      callbacks.delete(id);
      callback();
    }
    return messages.splice(0);
  }
  function ready(source=frame.contentWindow, eventOrigin=origin) {
    const event = new Event('message');
    Object.assign(event, { source, origin:eventOrigin, data:{ type:'lumen:ready' } });
    host.dispatchEvent(event);
  }

  const chart = createChart({ append:actual => assert.equal(actual, frame) }, { label:'TOKEN' });
  chart.setData([candle(10)], 'TOKEN', { volumeBasis:'quote', intervalMs:5000 });
  chart.setTrades([trade(11)]);
  assert.deepEqual(flush(), [], 'pre-ready changes wait for the chart');
  ready({}, origin);
  ready(frame.contentWindow, 'https://foreign.example');
  assert.deepEqual(flush(), [], 'ignore ready from a foreign frame or origin');

  ready();
  const [initialData, initialTrades] = flush();
  assert.deepEqual(initialData, { type:'lumen:data', rows:[candle(10)], label:'TOKEN',
    volumeBasis:'quote', intervalMs:5000, resetView:true });
  assert.deepEqual(initialTrades, { type:'lumen:trades', trades:[trade(11)] });

  chart.setTrades([trade(12)]);
  chart.setTrades([trade(13,'sell')]);
  assert.equal(callbacks.size, 1);
  assert.deepEqual(flush(), [{ type:'lumen:trades', trades:[trade(13,'sell')] }]);

  chart.update(candle(10,4));
  chart.update(candle(20,5));
  assert.throws(() => chart.update(candle(15)), /history corrections/);
  assert.deepEqual(flush(), [{ ...initialData, rows:[candle(10,4),candle(20,5)], resetView:false }]);

  chart.setData([candle(10),candle(20)], 'TOKEN', { preserveView:true });
  chart.setTrades([trade(13)]);
  const currentData = { ...initialData, rows:[candle(10),candle(20)], resetView:false };
  const currentTrades = { type:'lumen:trades', trades:[trade(13)] };
  assert.deepEqual(flush(), [currentData, currentTrades]);
  ready();
  assert.deepEqual(flush(), [{ ...currentData, resetView:true }, currentTrades]);

  chart.setData([candle(40)], 'OTHER', { preserveView:true });
  assert.deepEqual(flush(), [
    { ...initialData, rows:[candle(40)], label:'OTHER' }, { type:'lumen:trades', trades:[] },
  ]);
  chart.setTrades([trade(21)]);
  chart.destroy();
  ready();
  assert.deepEqual(flush(), []);
  assert.equal(removed, true);
});
