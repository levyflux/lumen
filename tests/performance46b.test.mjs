import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {runDrawCount} from '../tools/draw-count.mjs';
import {createCandleLODCache,candleColumns} from '../src/dense-series.mjs';
import {providerFixture33} from '../tools/dev33-fixtures.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
test('10k pan stays within the pre-B canvas submissions and setters',async()=>{
 for(const [visible,max] of [[90,1123],[2000,17408],[5000,24600]]){
  const frame=await runDrawCount(root,{candles:10000,trades:0,visible,reduced:false});
  assert.ok(Object.values(frame.total).reduce((a,b)=>a+b,0)<=max);
  assert.equal(frame.allocations.scratchBuffers,0);
 }
});

test('warm dense candle windows reuse each column and retain exact OHLCV',()=>{
 const n=10000,bars=Float64Array.from({length:n*5},(_,i)=>Math.sin(i)),read=createCandleLODCache(true);
 const x=i=>i/4,first=read(bars,0,8000,x,0),slots=first.slice();
 const next=read(bars,100,8100,x,1);
 assert.equal(first,next);
 assert.deepEqual(next,candleColumns(bars,100,8100,x));
 assert.ok(next.every((column,i)=>column===slots[i]));
});

test('EUR/USD has reproducible minute returns, pullbacks, session volatility and small wicks',()=>{
 const args=['EUR/USD',Date.UTC(2026,0,1,23,59),1440];
 const {values}=providerFixture33(...args);
 assert.deepEqual(values,providerFixture33(...args).values);
 let asia=0,overlap=0,up=0,down=0;
 values.forEach((r,i)=>{
  if(i)assert.equal(r.open,values[i-1].close);
  const body=+r.close-r.open;
  up+=body>0;down+=body<0;
  if(i<7*60)asia+=Math.abs(body);
  if(i>=12*60&&i<17*60)overlap+=Math.abs(body);
  assert.ok(+r.high>Math.max(+r.open,+r.close)&&+r.high-Math.max(+r.open,+r.close)<0.000031);
  assert.ok(+r.low<Math.min(+r.open,+r.close)&&Math.min(+r.open,+r.close)-r.low<0.000031);
 });
 assert.ok(up>300&&down>300);
 assert.ok(overlap/5>2*asia/7);
});
