import test from 'node:test';
import assert from 'node:assert/strict';
import {ease,motionAllowed,markerStyle,haloSafe,safeTrail,priceFlash,arrivalTracker} from '../src/effects-model.mjs';
import {placeMarkers,rectsOverlap} from '../src/marker-placement.mjs';
test('whale sizes use actual per-trade USD and threshold; unknown/merged-small/overflow/disabled stay ordinary',()=>{
 assert.deepEqual(markerStyle([{usd:100000}],false,100000),{size:30,pad:18,whale:true});assert.equal(markerStyle([{usd:100000}],true,100000).size,26);for(const rows of [[{}],[{usd:60000},{usd:60000}],[{usd:99999}]])assert.equal(markerStyle(rows,false,100000).whale,false);assert.equal(markerStyle([{usd:200000}],false,100000,false).size,24);assert.equal(markerStyle([{usd:200000}],false,100000,true,true).whale,false);
});
test('easing clamps endpoints, is monotone, and reduced-motion/animation flags disable motion',()=>{
 assert.equal(ease(-1),0);assert.equal(ease(2),1);assert.equal(ease(.5),.875);for(let i=1;i<=100;i++)assert.ok(ease(i/100)>=ease((i-1)/100));assert.equal(motionAllowed({},false),true);assert.equal(motionAllowed({},true),false);assert.equal(motionAllowed({animations:false},false),false);
});
test('trail geometry rejects crossings, proximity, and excessive length without over-rejecting clear diagonals',()=>{
 const r={left:40,right:60,top:40,bottom:60};assert.equal(safeTrail({x:0,y:50},{x:100,y:50},[r]),false);assert.equal(safeTrail({x:0,y:0},{x:100,y:100},[r]),false);assert.equal(safeTrail({x:0,y:0},{x:80,y:30},[r]),true);assert.equal(safeTrail({x:0,y:0},{x:200,y:0},[]),false);assert.equal(safeTrail({x:0,y:39.5},{x:100,y:39.5},[r]),false);
});
test('halo is reserved by placement before painting; crowded effects collapse safely',()=>{
 const blocked={left:100,right:200,top:30,bottom:80},bounds={left:0,right:300,top:0,bottom:170},options={bounds,edgeBounds:{left:0,right:300,top:175,bottom:200},protectedRects:[blocked],slotWidth:10},marker={key:'whale',side:'buy',x:150,wickY:80,size:30,effectPad:8};const [p]=placeMarkers([marker],options);assert.equal(p.mode,'avatar');assert.ok(!rectsOverlap(p.box,blocked));assert.ok(haloSafe(p.face,8,[blocked],{width:300,top:0,bottom:170}));const [edge]=placeMarkers([marker],{...options,protectedRects:[bounds]});assert.notEqual(edge.mode,'avatar');assert.equal(haloSafe({left:0,right:30,top:0,bottom:30},8,[],{width:300,top:0,bottom:170}),false);
});
test('price flash has no initial/same-value/replayed-history animation, expires after 500ms, and reverses direction',()=>{
 const p=priceFlash();p.observe(100,0);assert.equal(p.at(0),null);p.observe(100,10);assert.equal(p.at(10),null);p.observe(101,20);assert.equal(p.at(20).direction,'up');assert.ok(p.at(270).alpha<.2);assert.equal(p.at(520),null);p.observe(99,530);assert.equal(p.at(530).direction,'down');p.reset();p.observe(90,600);assert.equal(p.at(600),null);
});
test('arrival tracker ignores initial snapshots/replay duplicates/older backfill and consumes appended events once',()=>{
 const t=arrivalTracker(),a={time:1,wallet:'A',side:'buy',price:100,quantity:1};t.ingest([a]);assert.equal(t.take().size,0);const b={...a,time:2,tx:'new'};t.ingest([a,b]);assert.ok(t.take().has(t.key(b)));assert.equal(t.take().size,0);t.ingest([{...a,time:0},a,b]);assert.equal(t.take().size,0);t.reset();t.ingest([a,b]);assert.equal(t.take().size,0);
});
test('decoration renderer has no idle RAF, stops for wide views, and cancels on reduced-motion/destroy',async()=>{
 const {mountEffects}=await import('../src/effects.mjs');let time=0,id=0;const queued=new Map(),media={matches:false,addEventListener(){},removeEventListener(){}},context=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})}),node=()=>({style:{},dataset:{},setAttribute(){},append(){},remove(){},getContext:()=>context});const parent={append(){},addEventListener(){},removeEventListener(){},parentElement:{querySelector:()=>null}},host={parentElement:parent,dataset:{}},root={host,append(){},getElementById:()=>null};const win={matchMedia:()=>media,performance:{now:()=>time},devicePixelRatio:1,getComputedStyle:()=>({getPropertyValue:()=> '#fff'}),requestAnimationFrame(fn){queued.set(++id,fn);return id;},cancelAnimationFrame(i){queued.delete(i);},localStorage:{getItem(){},setItem(){}}},doc={defaultView:win,createElement:node},canvas={ownerDocument:doc,parentElement:parent,clientWidth:300,clientHeight:200};const api=mountEffects({root,body:{dataset:{}},canvas,settings:{effects:true,animations:true},onChange(){},scope:'test'}),view={span:90,start:0,intervalMs:60000,plotWidth:220,top:0,bottom:150,protectedRects:[],tags:[],markersVisible:true,end:20,count:20};api.frame(view,undefined,100);assert.equal(queued.size,0);time=1;api.frame(view,undefined,101);assert.equal(queued.size,1);api.frame({...view,span:2000},undefined,101);assert.equal(queued.size,0);time=2;api.frame(view,undefined,100);time=3;api.frame(view,undefined,101);assert.equal(queued.size,1);media.matches=true;api.configure({effects:true,animations:true});assert.equal(queued.size,0);api.destroy();assert.equal(queued.size,0);
});
test('filtering and restoring previously seen wallet events does not invent new arrivals',()=>{
 const tracker=arrivalTracker(),a={time:1,wallet:'A'},b={time:2,wallet:'B'};tracker.ingest([a,b]);tracker.take();tracker.ingest([a]);assert.equal(tracker.take().size,0);tracker.ingest([a,b]);assert.equal(tracker.take().size,0);tracker.ingest([]);tracker.ingest([b]);assert.equal(tracker.take().size,0);
});
