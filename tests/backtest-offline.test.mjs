import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {alignedSynthetic,syntheticFeed,gridCells} from '../examples/backtest/offline-data.mjs';
import {createIndicatorRunner,loadBuiltinIndicators} from '../src/indicator-registry.mjs';
test('offline grid has distinct real-supported combinations; long synthetic cloud fixture is explicit and leaves recorded bars untouched',async()=>{
 const record=JSON.parse(await readFile(new URL('../examples/demo/data/candles.json',import.meta.url))),original=structuredClone(record),csv=await readFile(new URL('../examples/plugins/sample.csv',import.meta.url),'utf8'),fixture=alignedSynthetic(csv,record.bars[0].time),feed=syntheticFeed(fixture);assert.equal(new Set(gridCells.map(c=>c.symbol+c.interval)).size,4);assert.ok(fixture.bars.length>=150);assert.match(feed.info().symbol,/synthetic/);for(const c of gridCells.filter(c=>c.symbol.startsWith('CSV')))assert.ok(feed.info().intervals.includes(c.interval));assert.deepEqual(record,original);
 await loadBuiltinIndicators();const runner=createIndicatorRunner('ICHIMOKU');runner.setData({bars:Float64Array.from(fixture.bars.flatMap(b=>[b.open,b.high,b.low,b.close,b.volume])),length:fixture.bars.length,time:i=>fixture.bars[i].time});const out=runner.definition.display(runner.get()),n=fixture.bars.length;assert.ok(out.spanA.slice(0,n).some((v,i)=>Number.isFinite(v)&&Number.isFinite(out.spanB[i])));assert.ok(out.spanA.slice(n).some(Number.isFinite));
});
