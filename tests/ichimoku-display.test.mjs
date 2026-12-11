import test from 'node:test';
import assert from 'node:assert/strict';
import {createIchimokuDisplay,ichimokuFuture} from '../src/ichimoku-display.mjs';
import {extendedIndicators} from '../src/indicator-extended.mjs';
import {drawIndicator} from '../src/indicator-renderer.mjs';
test('Senkou A/B shift +26, Chikou −26, source arrays and candle count remain unchanged',()=>{
 const raw={conversion:Array.from({length:60},(_,i)=>i),base:Array(60).fill(2),spanA:Array.from({length:60},(_,i)=>100+i),spanB:Array.from({length:60},(_,i)=>200+i),lagging:Array.from({length:60},(_,i)=>300+i)},before=structuredClone(raw),display=createIchimokuDisplay(),out=display(raw);assert.deepEqual(raw,before);assert.equal(out.spanA.length,86);assert.ok(out.spanA.slice(0,26).every(Number.isNaN));assert.equal(out.spanA[26],100);assert.equal(out.spanA[85],159);assert.equal(out.spanB[85],259);assert.equal(out.lagging[0],326);assert.equal(out.lagging[33],359);assert.ok(out.lagging.slice(34).every(Number.isNaN));assert.equal(display(raw),out);
 const updated={...raw,spanA:[...raw.spanA]};updated.spanA[59]=999;assert.equal(display(updated).spanA[85],999);assert.equal(out.spanA[85],159);
});
test('future whitespace exists only when a displaced value is actually defined',()=>{
 assert.equal(ichimokuFuture({spanA:Array(20).fill(NaN),spanB:Array(20).fill(NaN)}),0);assert.equal(ichimokuFuture({spanA:[NaN,10],spanB:[NaN,NaN]}),26);
});
test('renderer draws future cloud vertices and back-shifted Chikou while historical clips stay bounded',()=>{
 const def=extendedIndicators().find(d=>d.id==='ICHIMOKU'),raw=Object.fromEntries(def.outputs.map(o=>[o.key,Array(60).fill(10)])),paths=[];let points=[];const ctx={save(){},restore(){},beginPath(){points=[];},rect(){},clip(){},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},closePath(){},fill(){paths.push([...points]);},stroke(){paths.push([...points]);}};
 drawIndicator(ctx,def,raw,{start:0,end:60,x:i=>i,y:v=>v,top:0,bottom:100,width:100,step:1,color:()=> '#fff'});assert.ok(paths.flat().some(p=>p[0]===85),'last Senkou sample at N-1+26');assert.ok(paths.flat().some(p=>p[0]===33),'last Chikou at N-1-26');
 paths.length=0;drawIndicator(ctx,def,raw,{start:0,end:40,x:i=>i,y:v=>v,top:0,bottom:100,width:40,step:1,color:()=> '#fff'});assert.ok(paths.flat().every(p=>p[0]<40),'historical viewport does not allocate future whitespace');
});
test('cloud fills history and future in up/down colors, splitting at crossings and retaining warm-up gaps',async()=>{
 const {drawIchimokuCloud}=await import('../src/ichimoku-display.mjs'),fills=[];let points=[];const ctx={beginPath(){points=[];},moveTo(...p){points.push(p);},lineTo(...p){points.push(p);},closePath(){},fill(){fills.push({ink:this.fillStyle,alpha:this.globalAlpha,points:[...points]});}};
 const n=176,a=Array.from({length:n},(_,i)=>i<77?NaN:i<130?12:8),b=Array(n).fill(10);drawIchimokuCloud(ctx,a,b,{start:0,end:n,x:i=>i,y:v=>v,color:n=>n});assert.deepEqual([...new Set(fills.map(f=>f.ink))],['up','down']);assert.ok(fills.every(f=>f.alpha===.1));assert.ok(fills.flatMap(f=>f.points).every(([x])=>x>=77));assert.ok(fills.some(f=>f.points.some(([x])=>x<150)));assert.ok(fills.some(f=>f.points.some(([x])=>x===175)));assert.ok(fills.some(f=>f.points.some(([x])=>x===129.5)));assert.equal(ctx.globalAlpha,1);
});
