import test from 'node:test';
import assert from 'node:assert/strict';
import {candleColumns,lineSamples,denseWalletBins,createCandleLODCache} from '../src/dense-series.mjs';
import {identiconData,paintIdenticon} from '../src/identicon.mjs';
import {zoomWindow,drawCandles} from '../src/chart-series.mjs';
import {placeMarkers,rectsOverlap} from '../src/marker-placement.mjs';
import {createPerfRecorder} from '../src/perf-hooks.mjs';
import {instrumentSource,buildPerfRoot} from '../tools/perf2-build.mjs';
import {cpuSummary} from '../tools/perf2.mjs';

test('dense candles retain exact first open, extrema, final close and volume per pixel',()=>{
 const bars=new Float64Array([10,14,8,12,2,12,16,11,15,3,15,17,9,10,4]);
 const rows=candleColumns(bars,0,3,i=>i*.4);
 assert.deepEqual(rows,[{pixel:0,first:0,last:2,open:10,high:17,low:8,close:10,volume:9}]);
 assert.deepEqual(candleColumns(bars,1,3,i=>i),[{pixel:1,first:1,last:1,open:12,high:16,low:11,close:15,volume:3},{pixel:2,first:2,last:2,open:15,high:17,low:9,close:10,volume:4}]);
});
test('dense line samples preserve extrema, chronology and missing-data breaks',()=>{
 assert.deepEqual(lineSamples([2,9,-4,3,NaN,5,4],0,7,i=>i*.1),[0,1,2,3,null,5,6]);
});
test('whole-series zoom has no artificial 500-bar cap and remains clamped',()=>{
 for(const count of [2000,5000,100000]){const next=zoomWindow({count,end:count,span:90,target:Infinity,fraction:.5,margin:3});assert.equal(next.span,count);assert.equal(next.end,count);assert.equal(zoomWindow({...next,count,target:1,fraction:.5}).span,10);}
});
test('identicons avalanche the whole address, preserve determinism and distinct smooth palettes',()=>{
 const addresses=Array.from({length:24},(_,i)=>'0x'+'0'.repeat(38)+i.toString(16).padStart(2,'0'));
 const rows=addresses.map(identiconData);assert.equal(new Set(rows.map(r=>r.seed)).size,24);assert.ok(new Set(rows.map(r=>r.hue)).size>20);assert.ok(new Set(rows.map(r=>JSON.stringify(r.stops))).size>20);
 assert.deepEqual(identiconData(addresses[0]),rows[0]);for(const r of rows)assert.equal(r.stops.length,3);
 const calls=[],canvas={width:20,height:20,getContext:()=>({createLinearGradient(){return {addColorStop(){}};},beginPath(){},arc(){},fill(){},set fillStyle(v){calls.push(v);},fillRect(...r){calls.push(r);}})};assert.equal(paintIdenticon(canvas,addresses[0]),canvas);assert.deepEqual(calls[1],[0,0,20,20]);
});
test('dense canvas targets fail closed against protected axes and preserve stable placement',()=>{
 const markers=[{key:'all-fills',x:80,wickY:60,side:'buy',size:24,forceEdge:true,edgeWidth:20}],opts={bounds:{left:0,top:0,right:200,bottom:80},edgeBounds:{left:0,top:80,right:200,bottom:106},slotWidth:.2,protectedRects:[]};
 const p=placeMarkers(markers,opts);assert.equal(p[0].mode,'edge');assert.deepEqual(placeMarkers(markers,opts),p);
 const protectedRects=[{left:0,top:0,right:200,bottom:106}];assert.equal(placeMarkers(markers,{...opts,protectedRects})[0].hidden,true);
 assert.ok(!p.filter(v=>!v.hidden).some(v=>opts.protectedRects.some(r=>rectsOverlap(v.box,r))));
});
test('perf recorder reports actual CPU durations, nested phases and unregisters charts',()=>{
 let time=0;const p=createPerfRecorder(()=>time++);p.measure('draw',()=>p.measure('markers',()=>{}));assert.deepEqual(p.snapshot().markers,{count:1,medianMs:1,p95Ms:1,maxMs:1,totalMs:1});assert.equal(p.snapshot().draw.medianMs,3);const release=p.attach({},{});assert.equal(p.charts.length,1);release();assert.equal(p.charts.length,0);p.reset();assert.deepEqual(p.snapshot(),{});
});
test('baseline instrumentation wraps draw paths but does not rewrite view limits',()=>{
 const source='  function draw(){ return 500; }\n  observer.observe(canvas);';const output=instrumentSource(source,'app.js');assert.ok(output.includes("measure('draw'"));assert.ok(output.includes('return 500'));assert.ok(output.includes('attach(canvas'));
 const marker=instrumentSource('  function render(a){return a;}','markers.js');assert.ok(marker.includes("measure('markers'"));assert.ok(marker.includes('return a;'));
});
test('CPU summary reports leaf self time without inventing inclusive time',()=>{
 const r=cpuSummary({nodes:[{id:1,callFrame:{functionName:'draw',url:'test',lineNumber:2}},{id:2,callFrame:{functionName:'place',url:'test',lineNumber:4}}],samples:[1,2,2],timeDeltas:[1000,2000,3000]});assert.equal(r.sampledSelfMs,6);assert.equal(r.topSelfTime[0].function,'place');assert.equal(r.topSelfTime[0].selfMs,5);
});

test('dense wallet bins bound display targets but retain every original fill reference',()=>{
 const buckets=Array.from({length:10000},(_,bar)=>({bar,side:bar%2?'buy':'sell',trades:[{key:bar}]})),bins=denseWalletBins(buckets,i=>i/10,1000);assert.ok(bins.size<=50);assert.equal([...bins.values()].reduce((n,b)=>n+b.trades.length,0),10000);assert.equal(bins.values().next().value.trades[0],buckets[0].trades[0]);assert.equal([...denseWalletBins(buckets,i=>i-9000,100).values()].reduce((n,b)=>n+b.trades.length,0),100);
});

test('dense candle cache invalidates same-buffer live updates and viewport changes',()=>{
 const bars=new Float64Array([1,2,0,1,2,1,3,0,2,3]),read=createCandleLODCache(),x=i=>i*.4;const a=read(bars,0,2,x,0);assert.equal(read(bars,0,2,x,0),a);bars[6]=9;const b=read(bars,0,2,x,1);assert.notEqual(a,b);assert.equal(b[0].high,9);assert.notEqual(read(bars,1,2,x,1),b);
});
test('subpixel candle renderer bounds canvas submissions by pixel count',()=>{
 const bars=Float64Array.from(Array.from({length:10000},(_,i)=>[10,12,9,11,1]).flat());let strokes=0,fills=0;const ctx={beginPath(){},moveTo(){},lineTo(){},stroke(){strokes++;},fillRect(){fills++;}};drawCandles(ctx,bars,0,10000,i=>i/10,v=>v,.1,'green','red');assert.equal(strokes,1);assert.equal(fills,1000);
});
