import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INTERVALS,intervalMs,aggregateBars,aggregateTrades,parseCandleSnapshot,sampleContexts} from '../examples/live-markets/timeframes.mjs';
import {createTimeframeHistory} from '../examples/live-markets/timeframe-history.mjs';
const MIN=60000,day=Date.UTC(2026,11,3);
const bar=(minute,o=100,c=o,v=1)=>({time:day+minute*MIN,open:o,high:Math.max(o,c)+2,low:Math.min(o,c)-2,close:c,volume:v});
const raw=(row,interval)=>({s:'ETH',i:interval,t:row.time,o:String(row.open),h:String(row.high),l:String(row.low),c:String(row.close),v:String(row.volume)});
test('UTC aggregation preserves OHLCV, sorted corrections and real gaps without mutating input',()=>{
 const rows=[bar(4,105,106,3),bar(0,100,103,1),bar(1,103,105,2),bar(15,110,109,4)];
 const saved=structuredClone(rows),result=aggregateBars(rows,'5m');
 assert.deepEqual(result,[{time:day,open:100,high:108,low:98,close:106,volume:6},bar(15,110,109,4)]);
 assert.deepEqual(rows,saved);assert.equal(result.length,2,'5m and 10m empty buckets stay absent');
 assert.equal(aggregateBars([bar(0),bar(0,200,201,7)],'5m')[0].volume,7,'a corrected minute replaces the old minute');
 for(const interval of Object.keys(INTERVALS)){
  const rows=aggregateBars([bar(-1),bar(0),bar(239),bar(240),bar(1440)],interval);
  assert.ok(rows.every(row=>row.time%INTERVALS[interval]===0));
 }
 assert.equal(aggregateBars([bar(-1),bar(0)],'1d').length,2,'daily UTC midnight boundary');
 assert.throws(()=>intervalMs('3m'),/Unsupported/);
});
test('real trades update OHLC and volume once, including equal-time trades and bucket rollover',()=>{
 const trades=[{time:day+4*MIN+59000,tid:1,price:101,amount:2},{time:day+4*MIN+59000,tid:2,price:103,amount:3},
  {time:day+5*MIN,tid:3,price:99,amount:.5}];
 const before=aggregateTrades(trades.slice(0,1),'5m'),updated=aggregateTrades([...trades,trades[0]],'5m');
 assert.equal(before[0].close,101);assert.equal(updated[0].close,103);assert.equal(updated[0].volume,5);
 assert.deepEqual(updated[1],{time:day+5*MIN,open:99,high:99,low:99,close:99,volume:.5});
});
test('candleSnapshot parser reads a recorded public ETH fixture without network and rejects invalid rows',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/hyperliquid-eth-5m-recorded.json',import.meta.url)));
 assert.equal(fixture.source,'https://api.hyperliquid.xyz/info');
 const rows=parseCandleSnapshot(fixture.response,'5m');assert.ok(rows.length>0);
 for(let i=0;i<rows.length;i++){
  const r=fixture.response[i];assert.deepEqual(rows[i],{time:r.t,open:+r.o,high:+r.h,low:+r.l,close:+r.c,volume:+r.v});
  assert.equal(rows[i].time%INTERVALS['5m'],0);
 }
 const first=fixture.response[0];
 for(const patch of [{s:'BTC'},{i:'1m'},{t:first.t+1},{h:'1'},{v:'-1'},{o:''},{c:'NaN'}])assert.throws(()=>parseCandleSnapshot([{...first,...patch}],'5m'));
 assert.throws(()=>parseCandleSnapshot({},'5m'));assert.deepEqual(parseCandleSnapshot([],'5m'),[]);
});
test('OI/funding take the actual last bucket sample, leave gaps empty and preserve source observations',()=>{
 const contexts=[{time:day+MIN,observed:day+MIN+5,oi:1,funding:.001},{time:day+4*MIN,observed:day+4*MIN+7,oi:2,funding:.002},
  {time:day+15*MIN,observed:day+15*MIN+2,oi:3,funding:-.001}];
 assert.deepEqual(sampleContexts(contexts,'5m'),[{...contexts[1],time:day},{...contexts[2],time:day+15*MIN}]);
 assert.equal(contexts[1].time,day+4*MIN);
});
test('higher timeframe history cache leaves 1m state intact, carries real live minutes and refreshes a bucket boundary',async()=>{
 let now=day+3*MIN+1000,calls=[];
 const source=[bar(0,100,101,10),bar(1,101,102,20),bar(2,102,103,30),bar(3,103,104,40)];
 const state={bars:structuredClone(source)};
 const info=async body=>{
  calls.push(body);const interval=body.req.interval;
  const rows=interval==='1m'?source:aggregateBars(source,interval);
  return rows.map(row=>raw(row,interval));
 };
 const history=createTimeframeHistory(state,info,()=>now);history.reconnect();
 history.observeTrades([{time:now,tid:1,price:104,amount:5}]);
 const original=JSON.stringify(state),first=await history.get('5m');
 assert.equal(first.bars[0].volume,100,'partial startup minute retains official volume, never snapshot + ticks');
 assert.equal(JSON.stringify(state),original);assert.equal(calls.length,2);
 await history.get('5m');assert.equal(calls.length,2,'coalesced TTL cache');
 now=day+4*MIN+1000;
 const live={time:now,tid:2,price:105,amount:7};history.observeTrades([live,live]);
 const updated=await history.get('5m');assert.equal(updated.bars[0].volume,107);assert.equal(updated.bars[0].close,105);assert.equal(calls.length,4,'TTL refresh after one minute');
 source.push(bar(4,105,105,7));now=day+5*MIN+500;
 history.observeTrades([{time:now,tid:3,price:106,amount:3}]);
 const next=await history.get('5m');assert.equal(next.bars.length,2);assert.equal(next.bars[0].volume,107);assert.equal(next.bars[1].time,day+5*MIN);assert.equal(next.bars[1].volume,3);
 assert.equal(calls.length,6,'new UTC bucket refreshes official history immediately');
 history.observeTrades([{time:day+4*MIN+2000,tid:4,price:108,amount:2}]);
 const late=await history.get('5m');assert.equal(late.bars[0].volume,107,'a late fill cannot replace an already confirmed venue minute with a partial accumulator');
 assert.equal((await history.get('1m')).bars.length,state.bars.length);assert.equal(calls.length,6,'1m uses the unchanged journal');
});
test('timeframe requests coalesce and a reconnect invalidates an in-flight generation',async()=>{
 let release,calls=0,now=day+3*MIN;
 const gate=new Promise(resolve=>{release=resolve;});
 const history=createTimeframeHistory({bars:[bar(0)]},async body=>{calls++;await gate;return [raw(bar(0),body.req.interval)];},()=>now);
 history.reconnect();const a=history.get('5m'),b=history.get('5m');
 assert.equal(calls,2);history.reconnect();release();
 const settled=await Promise.allSettled([a,b]);assert.ok(settled.every(r=>r.status==='rejected'));
 const recovered=await history.get('5m');assert.equal(recovered.bars.length,1);assert.equal(calls,4);
});
