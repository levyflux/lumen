import test from 'node:test';
import assert from 'node:assert/strict';
import {createAlertBook,crossesAlert,inferAlertDirection,createAlertProtection} from '../src/price-alerts.mjs';
import {createProtectedRectRegistry,placeMarkers,rectsOverlap} from '../src/marker-placement.mjs';
import {createAlertFeed} from '../examples/live-markets/alert-feed.mjs';
import {createAlertStreamConsumer} from '../examples/live-markets/alert-stream.mjs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
test('up/down/touch crossings include gap jumps and reject invalid prices/directions',()=>{
 assert.equal(inferAlertDirection(101,100),'up');assert.equal(inferAlertDirection(99,100),'down');assert.equal(inferAlertDirection(100,100),'touch');
 for(const [a,b,kind] of [[99,101,'up'],[101,99,'down'],[99,101,'touch'],[101,99,'touch'],[99,100,'touch']])assert.ok(crossesAlert(a,b,100,kind));
 for(const [a,b,kind] of [[99,98,'up'],[101,102,'down'],[100,101,'touch'],[NaN,101,'up'],[99,101,'unknown']])assert.equal(crossesAlert(a,b,100,kind),false);
});
test('alerts trigger once per arm on live ticks only, ignore backfill and pre-arm observations, and retain fired time',()=>{
 let at=100;const book=createAlertBook('ETH',{storage:store(),now:()=>at});book.baseline(90);const alert=book.add(100);
 assert.equal(book.observe({source:'history',time:101,price:110}).length,0);assert.equal(book.current,90);
 assert.equal(book.observe({source:'replay',time:102,price:110}).length,0);
 assert.equal(book.observe({source:'live',time:99,price:110}).length,0);
 let fired=book.observe({source:'live',time:103,receivedAt:104,price:110});assert.equal(fired.length,1);assert.equal(fired[0].triggeredAt,104);
 assert.equal(book.observe({source:'live',time:105,price:90}).length,0);assert.equal(book.observe({source:'live',time:106,price:120}).length,0);
 at=200;book.baseline(90);assert.ok(book.rearm(alert.id));assert.equal(book.observe({source:'live',time:150,price:120}).length,0);
 assert.equal(book.observe({source:'live',time:201,price:120}).length,1);assert.equal(book.observe({source:'live',time:200,price:80}).length,0);
});
test('per-symbol versioned persistence keeps triggered status, editable condition and explicit re-arm separate',()=>{
 const s=store();let at=100;const book=createAlertBook('spot',{storage:s,now:()=>at});book.baseline(100);const row=book.add(99,'down');
 book.observe({source:'live',time:101,price:98});const loaded=createAlertBook('spot',{storage:s,now:()=>at});assert.equal(loaded.list()[0].status,'triggered');
 loaded.baseline(100);loaded.setCondition(row.id,'touch');assert.equal(loaded.list()[0].status,'triggered');at=200;loaded.rearm(row.id);assert.equal(loaded.list()[0].armedAt,200);
 assert.equal(createAlertBook('perp',{storage:s}).list().length,0);assert.equal(loaded.observe({source:'live',time:201,price:99}).length,1);
 loaded.remove(row.id);assert.equal(createAlertBook('spot',{storage:s}).list().length,0);
 assert.equal(loaded.add(0),null);assert.equal(loaded.add(Infinity),null);
 s.setItem('lumen.price-alerts.v1:bad','{"version":99,"alerts":[]}');assert.equal(createAlertBook('bad',{storage:s}).list().length,0);
});
test('alert line and bell chip register protected rectangles and unregister after deletion',()=>{
 const registry=createProtectedRectRegistry(),protection=createAlertProtection(registry);
 const rects=[{left:0,right:300,top:100,bottom:104,kind:'alert-line'},{left:300,right:370,top:93,bottom:111,kind:'alert-chip'}];
 protection.update(rects);assert.equal(registry.rects().length,2);rects[0].top=999;assert.equal(registry.rects()[0].top,100);
 const [placed]=placeMarkers([{key:1,x:150,wickY:90,side:'buy',size:24}],{bounds:{left:0,top:0,right:300,bottom:180},edgeBounds:{left:0,top:184,right:300,bottom:210},slotWidth:8,protectedRects:registry.rects()});
 assert.ok(registry.rects().every(rect=>!rectsOverlap(placed.box,rect)));protection.update([]);assert.equal(registry.rects().length,0);protection.destroy();
});
test('ephemeral feed excludes initial/reconnect replay and duplicates without modifying input or journal data',()=>{
 let at=1000;const feed=createAlertFeed(()=>at),rows=[{time:900,price:100,id:1}];feed.push('perp',rows,r=>r.id);assert.equal(feed.view().events.length,0);
 feed.ready('perp',true);feed.push('perp',rows,r=>r.id);assert.equal(feed.view().events.length,0);
 at=1010;const live={time:1005,price:101,id:2};feed.push('perp',[live,live],r=>r.id);assert.equal(feed.view().events.length,1);
 feed.ready('perp',false);at=2000;feed.ready('perp',true);feed.push('perp',[live],r=>r.id);assert.equal(feed.view().events.length,1);
 at=2010;feed.push('perp',[{time:2005,price:102,id:3}],r=>r.id);assert.equal(feed.view().events.length,2);assert.notEqual(feed.view().events[0].epoch,feed.view().events[1].epoch);assert.equal(rows[0].time,900);
});
test('browser consumer rebaselines on first load, disconnect, epoch changes and missed polling windows',()=>{
 let at=1000,bases=[],ticks=[];const feed=createAlertFeed(()=>at);feed.ready('spot',true);
 const consumer=createAlertStreamConsumer('spot',{baseline:p=>bases.push(p),tick:e=>ticks.push(e),now:()=>at});consumer.read(feed.view(),90);assert.equal(bases.length,1);
 at=1010;feed.push('spot',[{time:1005,price:110,id:1}],r=>r.id);consumer.read(feed.view(),110);consumer.read(feed.view(),110);assert.equal(ticks.length,1);
 consumer.disconnect();at=1020;feed.push('spot',[{time:1015,price:80,id:2}],r=>r.id);consumer.read(feed.view(),80);assert.equal(ticks.length,1);assert.equal(bases.at(-1),80);
 feed.ready('spot',false);at=1030;feed.ready('spot',true);at=1040;feed.push('spot',[{time:1035,price:120,id:3}],r=>r.id);consumer.read(feed.view(),120);assert.equal(ticks.length,1);
 at=10000;feed.push('spot',[{time:9995,price:130,id:4}],r=>r.id);consumer.read(feed.view(),130);assert.equal(ticks.length,1);assert.equal(bases.at(-1),130);
});

test('successful unchanged HTTP polls keep a quiet market continuous so its next live gap jump is not discarded',()=>{
 let at=1000;const feed=createAlertFeed(()=>at),ticks=[];feed.ready('spot',true);
 const consumer=createAlertStreamConsumer('spot',{baseline(){},tick:e=>ticks.push(e),now:()=>at});consumer.read(feed.view(),90);
 for(let n=0;n<5;n++){at+=2000;consumer.heartbeat();}
 at+=100;feed.push('spot',[{time:at-1,price:110,id:1}],r=>r.id);consumer.read(feed.view(),110);assert.equal(ticks.length,1);
});
