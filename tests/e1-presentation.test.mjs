import test from 'node:test';
import assert from 'node:assert/strict';
import {ticks as reference} from 'd3-array';
import {ticks} from '../src/nice-ticks.mjs';
import {numericMetrics} from '../src/numeric-font.mjs';
import {placeMarkers,rectsOverlap} from '../src/marker-placement.mjs';
import {markerTradeLabel} from '../src/marker-label.mjs';
test('local 1-2-5 axis ticks agree with reference across positive/negative, fractional, reverse and short ranges',()=>{
 for(const [a,b]of [[0,1],[-100,100],[1590,1615],[.0001,.0009],[.1,.3],[100,1],[10,10],[793800,796700]])for(const n of [0,1,2,3,5,8,10])assert.deepEqual(ticks(a,b,n),reference(a,b,n),a+','+b+','+n);
});
test('canvas numeric font is measured once and proportional defaults use tabular sans fallback',()=>{
 let calls=0;const ctx={font:'before',measureText(c){calls++;return {width:this.font.includes('Arial')?6:c==='1'?4:7};}};const a=numericMetrics(ctx,'e1-test-sans',11);assert.ok(a.font.includes('Arial'));assert.equal(a.digitWidth,6);assert.equal(ctx.font,'before');const count=calls;assert.equal(numericMetrics(ctx,'e1-test-sans',11),a);assert.equal(calls,count);
});
test('marker labels use real USD only when all fills have it; missing quantities never become fake USD',()=>{
 assert.equal(markerTradeLabel([{side:'buy',usd:1200,quantity:'2'}]),'B +$1.2K');assert.equal(markerTradeLabel([{side:'sell',quantity:'3.4'}]),'S −3.40');assert.equal(markerTradeLabel([{side:'buy',quantity:null}]),'');assert.equal(markerTradeLabel([{side:'buy',usd:100,quantity:'1'},{side:'buy',quantity:'2'}]),'B +3.00');
});
test('label pass never changes portrait placement and hides labels before sacrificing avatars',()=>{
 const markers=[{key:'a',x:100,wickY:100,side:'buy',size:24,labelWidth:80}],options={bounds:{left:0,top:0,right:250,bottom:200},edgeBounds:{left:0,top:200,right:250,bottom:226},slotWidth:10,protectedRects:[]};
 const [a]=placeMarkers(markers,options),[plain]=placeMarkers(markers.map(({labelWidth,...m})=>m),options);assert.equal(a.x,plain.x);assert.equal(a.y,plain.y);assert.ok(a.labelBox);
 const protectedRects=[a.labelBox,{left:0,right:plain.face.left-4,top:plain.face.top,bottom:plain.face.bottom}],b=placeMarkers(markers,{...options,protectedRects})[0];assert.equal(b.mode,'avatar');assert.equal(b.x,plain.x);assert.equal(b.y,plain.y);assert.equal(b.labelBox,undefined);assert.ok(!protectedRects.some(r=>rectsOverlap(b.box,r)));
});
