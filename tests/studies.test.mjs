import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {studies}=await import(process.env.LUMEN_STUDIES?pathToFileURL(resolve(process.env.LUMEN_STUDIES)):new URL('../src/studies.js',import.meta.url));

const bars = rows => Float64Array.from(rows.flat());
const first = series => series.findIndex(Number.isFinite);
const values = (result, id, at) => Array.from(result[id], series => series[at]);
const approximately = (actual, expected) => assert.ok(
  Math.abs(actual - expected) < 1e-9, `expected ${expected}, got ${actual}`,
);

test('linear trend has documented warmups, channel levels and directional values', () => {
  const rows = Array.from({ length: 50 }, (_, i) => [100+i,102+i,99+i,100+i,1]);
  const data = studies(bars(rows), rows.length);
  const warmups = {
    DONCH:[19,19,19], KELT:[19,19,19], STOCHRSI:[29,31], CCI:[19], MFI:[14], WR:[13], ADX:[27,14,14],
  };
  for (const [id, warmup] of Object.entries(warmups)) {
    assert.deepEqual(Array.from(data[id], first), warmup, id);
  }
  assert.deepEqual(values(data, 'DONCH', 19), [121, 110, 99]);
  assert.deepEqual(values(data, 'KELT', 19), [115.5, 109.5, 103.5]);
  assert.equal(first(data.SUPER[1]), 9);
  assert.equal(first(data.SUPER[0]), 19);
  assert.deepEqual(values(data, 'SUPER', 9), [NaN, 118.5]);
  assert.deepEqual(values(data, 'SUPER', 19), [110.5, NaN]);
  approximately(values(data,'CCI',19)[0], 9.5/(.015*5));
  approximately(values(data,'WR',13)[0], -12.5);
  assert.equal(values(data,'MFI',14)[0], 100);
  assert.deepEqual(values(data,'STOCHRSI',31), [50,50]);
  const [adx, plusDI, minusDI] = values(data,'ADX',27);
  approximately(adx, 100);
  approximately(plusDI, 100/3);
  assert.equal(minusDI, 0);
});

test('flat low-price candles leave stable finite neutral outputs', () => {
  const rows = Array.from({ length: 42 }, () => [.1,.1,.1,.1,1]);
  const data = studies(bars(rows), rows.length, { time:i=>i*60000 });
  const inScope = ['VWAP','SUPER','DONCH','KELT','STOCHRSI','CCI','MFI','WR','ADX'];
  for (const id of inScope) assert(data[id].every(series => series.length===rows.length), id);
  assert.deepEqual(values(data,'STOCHRSI',41), [50,50]);
  assert.deepEqual(values(data,'CCI',41), [0]);
  assert.deepEqual(values(data,'MFI',41), [50]);
  assert.deepEqual(values(data,'WR',41), [-50]);
  assert.deepEqual(values(data,'ADX',41), [0,0,0]);
  approximately(values(data,'VWAP',41)[0], .1);
});

test('VWAP resets at midnight UTC, weights base and quote separately, and skips zero size', () => {
  const rows = [[2,2,2,2,4],[4,4,4,4,4],[6,6,6,6,0],[8,8,8,8,0],[10,10,10,10,5]];
  const midnight = Date.UTC(2026, 11, 2);
  const time = i => midnight + (i-3)*5000;
  const base = studies(bars(rows), rows.length, { time }).VWAP[0];
  const quote = studies(bars(rows), rows.length, { time, volumeBasis:'quote' }).VWAP[0];
  assert.deepEqual(Array.from(base), [2,3,3,NaN,10]);
  approximately(quote[1], 8/3);
  assert.equal(quote[2], quote[1]);
  assert.equal(first(quote.slice(3)), 1);
  assert.equal(quote[4], 10);
  assert.equal(first(studies(bars(rows), rows.length).VWAP[0]), -1);
  const noVolume = rows.map(row=>[...row.slice(0,4),0]);
  assert.equal(first(studies(bars(noVolume), noVolume.length, { time }).VWAP[0]), -1);
});

test('MFI uses quote volume directly and zero flow stays neutral', () => {
  const rows = [[2,2,2,2,0],[4,4,4,4,3],[2,2,2,2,3]];
  while (rows.length < 20) rows.push([2,2,2,2,0]);
  const base = studies(bars(rows), rows.length);
  const quote = studies(bars(rows), rows.length, { volumeBasis:'quote' });
  approximately(values(base,'MFI',14)[0], 200/3);
  assert.equal(values(quote,'MFI',14)[0], 50);
  assert.equal(values(base,'MFI',18)[0], 50);
});

test('direction flips and breakout gaps update following lines', () => {
  const rows = Array.from({ length: 55 }, (_, i) => {
    const close = i<25?100+i:130-(i-24)*5;
    return [close,close+1,close-1,close,1];
  });
  const data = studies(bars(rows), rows.length);
  assert(Number.isFinite(data.SUPER[0][24]));
  assert(Number.isFinite(data.SUPER[1][32]));
  assert(Number.isNaN(data.SUPER[0][32]));
  assert(data.ADX[2][40]>data.ADX[1][40]);
  assert(data.WR[0][40]<-90);
  assert(data.CCI[0][40]<0);
  assert(data.MFI[0][40]===0);
  assert(data.STOCHRSI[0].slice(29).some(value=>value<20));
});
