import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {INTERVALS,aggregateBars,sampleContexts} from '../examples/live-markets/timeframes.mjs';
const source=readFileSync(new URL('../examples/live-markets/live.mjs',import.meta.url),'utf8');
const controller=source.slice(source.indexOf("const marketIds=['spot','perp'];"),source.indexOf('const visibleRanges='));
const base=Date.UTC(2026,11,3),row={time:base,open:100,high:102,low:99,close:101,volume:3};
function harness(preferences=[]){
 const stored=new Map(preferences),requests=[],cards={},changes={},charts=[0,1].map(()=>({calls:[],rows:[],loading:true,
  setData(rows,_title,options){this.rows=rows;this.calls.push(options.intervalMs);},setLoading(value){this.loading=value;},setHistoryNote(value){this.note=value;},setMetrics(value){this.metrics=value;}}));
 for(const id of ['spot','perp']){
  const buttons=Object.keys(INTERVALS).map(interval=>({dataset:{timeframe:interval},setAttribute(key,value){this[key]=value;}}));
  cards[id+'-card']={querySelectorAll:()=>buttons};changes[id+'-change']={};
 }
 const data={spot:[row],bars:[row],contexts:[],swaps:[]};
 const state=runInNewContext(controller+'\n({selected,showTimeframe,refreshPerp})',{
  INTERVALS,aggregateBars,sampleContexts,plots:charts,prev:data,
  $:id=>cards[id]||changes[id],localStorage:{getItem:key=>stored.get(key),setItem:(key,value)=>stored.set(key,value)},
  utc:time=>new Date(time).toISOString().slice(11,19),same:(a,b)=>JSON.stringify(a)===JSON.stringify(b),
  bars:(chart,_old,rows)=>{chart.rows=rows;},markers:()=>{},
  fetch:url=>new Promise(resolve=>requests.push({url,resolve})),AbortSignal
 });
 const click=(id,interval)=>cards[id+'-card'].querySelectorAll().find(b=>b.dataset.timeframe===interval).onclick();
 const respond=(index,interval,rows=[row])=>requests[index].resolve({ok:true,json:async()=>({interval,intervalMs:INTERVALS[interval],bars:rows})});
 return {stored,requests,charts,state,click,respond,data};
}
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));};
test('rapid timeframe switching never installs a stale response or clears the previous image',async()=>{
 const h=harness();h.state.showTimeframe(1,[row],h.data);const chart=h.charts[1];
 h.click('perp','5m');assert.equal(chart.loading,true);assert.equal(chart.rows[0],row);
 h.click('perp','15m');assert.equal(h.requests.length,1,'requests serialize while the old request finishes');
 h.respond(0,'5m');await flush();assert.equal(h.requests.length,2);assert.match(h.requests[1].url,/15m/);
 assert.deepEqual(chart.calls,[60000],'superseded 5m response is not installed');assert.equal(chart.loading,true);
 h.respond(1,'15m');await flush();assert.deepEqual(chart.calls,[60000,900000]);assert.equal(chart.loading,false);
 assert.equal(h.stored.get('lumen.timeframe.v1:perp'),'15m');
});
test('returning to 1m while a higher-timeframe request runs restores source bars and ignores the late result',async()=>{
 const h=harness();h.state.showTimeframe(1,[row],h.data);
 h.click('perp','5m');h.click('perp','1m');assert.equal(h.charts[1].loading,false);
 h.respond(0,'5m');await flush();assert.deepEqual(h.charts[1].calls,[60000]);assert.equal(h.state.selected[1],'1m');
 h.state.showTimeframe(1,[],h.data);assert.equal(h.charts[1].loading,true);assert.equal(h.charts[1].rows[0],row,'empty response retains last image under skeleton');
});
test('timeframe preferences are validated independently and spot uses only available source buckets',()=>{
 const h=harness([['lumen.timeframe.v1:spot','1d'],['lumen.timeframe.v1:perp','bad']]);
 assert.equal(h.state.selected[0],'1d');assert.equal(h.state.selected[1],'1m');
 h.click('spot','5m');assert.deepEqual(h.charts[0].calls,[300000]);assert.equal(h.charts[0].rows.length,1);
 assert.match(h.charts[0].note,/仅有 1 根历史 K 线/);assert.match(h.charts[0].note,/链上数据自 00:00 UTC 起/);
 assert.equal(h.requests.length,0,'spot switching never issues new unverified chain requests');
});
