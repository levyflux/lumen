import assert from 'node:assert/strict';
import test from 'node:test';
import {createStudyCache,studies} from '../src/studies.js';

function makeCandle(index) {
  const close = 110 + Math.sin(index / 6) * 8 + Math.cos(index / 3) * 5 + index / 10;
  return [close - 1, close + 3, close - 3, close, (index % 9 + 1) * 5];
}

function read(series) {
  return Array.from(series, line => Array.from(line));
}

test('RSI and MACD match fresh batch values after repeated replacements and appends', () => {
  let count = 40;
  let candles = new Float64Array(90 * 5);
  for (let i = 0; i < count; i++) candles.set(makeCandle(i), i * 5);
  const cache = createStudyCache();
  cache.reset(candles, count);

  function check(keys) {
    const expected = studies(candles, count);
    for (const key of keys) assert.deepEqual(read(cache.get(key)), read(expected[key]), key);
  }

  check(['RSI', 'MACD']);
  for (const shifted of [50, 7]) {
    candles.set(makeCandle(shifted), (count - 1) * 5);
    cache.update(candles, count, count - 1);
    check(['RSI', 'MACD']);
  }

  const previousCount = count;
  const grown = new Float64Array(180 * 5);
  grown.set(candles);
  candles = grown;
  candles.set(makeCandle(58), (count - 1) * 5);
  for (let i = 0; i < 6; i++) {
    candles.set(makeCandle(count), count * 5);
    count++;
  }
  cache.update(candles, count, previousCount - 1);
  check(['RSI']);

  // MACD catches up after being unselected across a replacement and an append.
  candles.set(makeCandle(61), (count - 1) * 5);
  cache.update(candles, count, count - 1);
  candles.set(makeCandle(74), count * 5);
  cache.update(candles, count + 1, count);
  count++;
  check(['RSI', 'MACD']);
});
