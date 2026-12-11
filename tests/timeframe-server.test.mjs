import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {liveServer} from '../examples/live-markets/serve.mjs';
test('timeframe route validates intervals, serves the browser aggregator and contains upstream failures',async()=>{
 const calls=[],server=liveServer({candles:async interval=>{calls.push(interval);if(interval==='4h')throw Error('injected upstream failure');return {interval,intervalMs:300000,bars:[{time:0,open:1,high:2,low:1,close:2,volume:1}]};}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  for(const query of ['', '?interval=3m','?interval=constructor'])assert.equal((await fetch(base+'/api/candles'+query)).status,400);
  assert.equal(calls.length,0);
  const response=await fetch(base+'/api/candles?interval=5m');assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal((await response.json()).bars.length,1);assert.deepEqual(calls,['5m']);
  assert.equal((await fetch(base+'/api/candles?interval=4h')).status,503);
  const module=await fetch(base+'/timeframes.mjs');assert.equal(module.status,200);assert.match(module.headers.get('content-type'),/javascript/);
  assert.match(await module.text(),/export function aggregateBars/);
  const chunk=(await readdir(new URL('../dist/',import.meta.url))).find(name=>/^direct-optional-editors-.+\.mjs$/.test(name));assert.ok(chunk);
  const lazy=await fetch(base+'/dist/'+chunk);assert.equal(lazy.status,200);assert.match(lazy.headers.get('content-type'),/javascript/);assert.match(await lazy.text(),/mountIndicatorPicker/);
  assert.equal((await fetch(base+'/dist/direct-optional-editors.mjs/../../package.json')).status,404);
  assert.deepEqual(calls,['5m','4h'],'static UI requests never contact market history');
 }finally{await new Promise(resolve=>server.close(resolve));}
});
