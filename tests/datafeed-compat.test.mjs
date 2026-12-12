import assert from 'node:assert/strict';
import test from 'node:test';
import {fromChartingLibraryDatafeed, resolutionToInterval} from 'lumen-ohlcv/datafeed-compat';
import {checkedFeedInfo} from '../src/datafeeds.mjs';

const later = fn => setTimeout(fn, 0);
const t0 = 1704067200000;
const bar = (i, step = 60_000) => ({time: t0 + i * step, open: 10 + i, high: 12 + i, low: 9 + i, close: 11 + i, volume: 5});

function sourceFeed({symbolInfo = {}, config = {supported_resolutions: ['1', '5', '60', '240', '1D', '1W', '1M', '10T']}, bars = []} = {}) {
  const calls = [], ticks = new Map();
  return {
    calls, ticks,
    onReady(cb) { calls.push(['onReady']); later(() => cb(config)); },
    resolveSymbol(name, onResolve, onError) {
      calls.push(['resolveSymbol', name]);
      later(() => name === 'MISSING' ? onError('unknown_symbol') : onResolve({name, ticker: 'EX:' + name, pricescale: 100, ...symbolInfo}));
    },
    getBars(info, resolution, periodParams, onResult, onError) {
      calls.push(['getBars', resolution, periodParams]);
      later(() => resolution === '5' ? onError('boom') : bars.length ? onResult(bars, {noData: false}) : onResult([], {noData: true}));
    },
    subscribeBars(info, resolution, onTick, guid) { calls.push(['subscribeBars', resolution, guid]); ticks.set(guid, onTick); },
    unsubscribeBars(guid) { calls.push(['unsubscribeBars', guid]); ticks.delete(guid); }
  };
}

test('resolution strings map to Lumen intervals; months and ticks do not', () => {
  const cases = {'1': '1m', '15': '15m', '60': '1h', '90': '90m', '240': '4h', '1S': '1s', '30S': '30s', 'D': '1d', '1D': '1d', 'W': '1w', '2W': '2w', '1M': null, '10T': null, '': null, '0': null, 'abc': null};
  for (const [input, expected] of Object.entries(cases)) assert.equal(resolutionToInterval(input), expected, input);
});

test('info comes from the resolved symbol and passes Lumen validation', async () => {
  const feed = await fromChartingLibraryDatafeed(sourceFeed(), 'ETHUSD');
  assert.deepEqual(feed.info(), {symbol: 'EX:ETHUSD', priceScale: 100, intervals: ['1m', '5m', '1h', '4h', '1d', '1w']});
  assert.deepEqual(checkedFeedInfo(feed), feed.info());
});

test('symbol resolutions win over the configuration; options filter, relabel and rescale', async () => {
  const source = sourceFeed({symbolInfo: {supported_resolutions: ['1', '60', 'D']}});
  const feed = await fromChartingLibraryDatafeed(source, 'ETHUSD', {intervals: ['1d', '1m', '4h'], label: 'ETH / USD', priceScale: 10000});
  assert.deepEqual(feed.info(), {symbol: 'ETH / USD', priceScale: 10000, intervals: ['1d', '1m']});
});

test('setup fails clearly for a missing method, an unknown symbol or no usable resolution', async () => {
  await assert.rejects(fromChartingLibraryDatafeed({onReady() {}}, 'X'), /requires resolveSymbol/);
  await assert.rejects(fromChartingLibraryDatafeed(sourceFeed(), 'MISSING'), /unknown_symbol/);
  await assert.rejects(fromChartingLibraryDatafeed(sourceFeed({config: {supported_resolutions: ['1M', '1T']}}), 'X'), /No supported resolution/);
});

test('history converts milliseconds to a [from, to) range in seconds and marks the first request per interval', async () => {
  const bars = [bar(0), bar(1), {...bar(2), volume: undefined}, bar(3)];
  const source = sourceFeed({bars});
  const feed = await fromChartingLibraryDatafeed(source, 'ETHUSD');
  const from = bar(1).time, to = bar(2).time;
  const rows = await feed.history({interval: '1m', from, to, limit: 300});
  assert.deepEqual(rows, [bar(1), {...bar(2), volume: 0}]);
  await feed.history({interval: '1m', from, to, limit: 1});
  const requests = source.calls.filter(c => c[0] === 'getBars');
  assert.deepEqual(requests[0], ['getBars', '1', {from: from / 1000, to: to / 1000 + 1, countBack: 300, firstDataRequest: true}]);
  assert.equal(requests[1][2].firstDataRequest, false);
  assert.deepEqual(await feed.history({interval: '1m', from, to, limit: 1}), [{...bar(2), volume: 0}]);
});

test('noData returns no bars and source errors reject the load', async () => {
  const feed = await fromChartingLibraryDatafeed(sourceFeed(), 'ETHUSD');
  assert.deepEqual(await feed.history({interval: '1m', from: t0, to: t0 + 600_000, limit: 10}), []);
  await assert.rejects(feed.history({interval: '5m', from: t0, to: t0 + 600_000, limit: 10}), /getBars failed: boom/);
  await assert.rejects(feed.history({interval: '2h', from: t0, to: t0, limit: 1}), /Unsupported interval/);
});

test('each subscription owns a listener id, forwards ticks and unsubscribes once', async () => {
  const source = sourceFeed();
  const feed = await fromChartingLibraryDatafeed(source, 'ETHUSD');
  const got = [];
  const stopA = feed.subscribe({interval: '1h'}, row => got.push(['a', row]));
  const stopB = feed.subscribe({interval: '1h'}, row => got.push(['b', row]));
  const [guidA, guidB] = source.calls.filter(c => c[0] === 'subscribeBars').map(c => c[2]);
  assert.notEqual(guidA, guidB);
  source.ticks.get(guidA)({...bar(0), volume: undefined});
  stopA(); stopA();
  assert.deepEqual(source.calls.filter(c => c[0] === 'unsubscribeBars'), [['unsubscribeBars', guidA]]);
  source.ticks.get(guidB)(bar(1));
  stopB();
  assert.deepEqual(got, [['a', {...bar(0), volume: 0}], ['b', bar(1)]]);
});
