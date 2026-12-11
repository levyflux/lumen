import test from 'node:test';
import assert from 'node:assert/strict';
import {placeMarkers,rectsOverlap,createProtectedRectRegistry} from '../src/marker-placement.mjs';
const bounds={left:0,top:0,right:300,bottom:160},edgeBounds={left:0,top:164,right:300,bottom:188};
const marker={key:1,side:'buy',x:120,wickY:60,size:18,pillWidth:20};

test('placement avoids protected price bands, including the short stem and count pill',()=>{
 const protectedRects=[{left:0,top:54,right:300,bottom:66},{left:0,top:0,right:300,bottom:25}];
 const [placed]=placeMarkers([marker],{bounds,edgeBounds,protectedRects,slotWidth:12});
 assert.equal(placed.mode,'avatar');assert.ok(placed.y>60+18/2+8);
 assert.ok(protectedRects.every(rect=>!rectsOverlap(rect,placed.box)));
 assert.ok(placed.pill.left>=placed.face.right+3||placed.pill.right<=placed.face.left-3);
});

test('crowded charts collapse both sides to independent, nonoverlapping axis ticks',()=>{
 const blockers=[{...bounds}];
 const placed=placeMarkers([marker,{...marker,key:2,side:'sell'}],{bounds,edgeBounds,protectedRects:blockers,slotWidth:12});
 assert.ok(placed.every(p=>p.mode==='edge'&&!p.hidden));assert.ok(placed.every(p=>p.tickX===marker.x));
 assert.ok(placed.every(p=>blockers.every(r=>!rectsOverlap(p.box,r))));
 assert.equal(rectsOverlap(placed[0].box,placed[1].box),false);
});

test('placement is deterministic and keeps other markers clear',()=>{
 const markers=[marker,{...marker,key:2},{...marker,key:3,x:130,side:'sell',wickY:100}];
 const input={bounds,edgeBounds,protectedRects:[],slotWidth:12};
 const result=placeMarkers(markers,input);
 assert.deepEqual(result,placeMarkers(markers,input));
 assert.ok(result.every(p=>!p.hidden));
 for(let i=0;i<result.length;i++)for(let j=i+1;j<result.length;j++)assert.equal(rectsOverlap(result[i].box,result[j].box),false);
});

test('a reserved full canvas never causes an unsafe fallback to be drawn',()=>{
 const [result]=placeMarkers([marker],{bounds,edgeBounds,protectedRects:[{left:0,top:0,right:300,bottom:200}],slotWidth:12});
 assert.equal(result.mode,'edge');assert.equal(result.hidden,true);
});

test('future drawing zones can update, unregister and return copied snapshots',()=>{
 let count=0,zone={left:1,top:2,right:30,bottom:40};
 const registry=createProtectedRectRegistry(()=>count++);
 const remove=registry.register('position',()=>zone);
 const snapshot=registry.rects();snapshot[0].left=99;assert.equal(registry.rects()[0].left,1);
 zone={...zone,left:5};assert.equal(registry.rects()[0].left,5);
 assert.throws(()=>registry.register('broken',{left:NaN,top:0,right:0,bottom:0}),TypeError);
 assert.equal(registry.rects().length,1);remove();assert.deepEqual(registry.rects(),[]);assert.equal(count,2);
});


test('horizontal nudges stay within one slot after vertical candidates are exhausted',()=>{
 const blockers=[{left:100,top:0,right:140,bottom:160}];
 const [result]=placeMarkers([marker],{bounds,edgeBounds,protectedRects:blockers,slotWidth:60});
 assert.equal(result.mode,'avatar');assert.equal(result.x,marker.x-60);assert.ok(!rectsOverlap(result.box,blockers[0]));
 assert.ok(result.stem.to<=result.face.top);assert.ok(Math.hypot(result.stem.toX-result.stem.x,result.stem.to-result.stem.from)<=14+1e-9);
});
