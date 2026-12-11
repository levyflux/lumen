import test from 'node:test';
import assert from 'node:assert/strict';
import {createPluginHost} from '../src/plugins.mjs';
import {createOverlayLayer,drawPluginOverlay,validateOverlay} from '../src/plugin-overlays.mjs';
import {createProtectedRectRegistry,placeMarkers,rectsOverlap} from '../src/marker-placement.mjs';
function pen(){return {save(){},restore(){},beginPath(){},rect(){},clip(){},fillRect(){},setLineDash(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){},fillText(){},measureText:()=>({width:20})};}
const view={from:0,to:120000,width:200,top:0,bottom:100,low:0,high:10,project:([time,price])=>({x:time/600,y:100-price*10}),color:()=>''};
test('plugin lifetime owns layers, markers, toolbar and event subscriptions; dispose is idempotent',()=>{
 let disposed=0;const live=new Set(),listeners=new Map(),resource=()=>{const id={};live.add(id);return ()=>{live.delete(id);disposed++;};};
 const host=createPluginHost({addOverlay:resource,addToolbarButton:resource,on:(type,cb)=>{listeners.set(type,cb);return ()=>listeners.delete(type);}});
 const item=host.use({id:'test',setup(api){api.addOverlay({draw(){return [];}});api.addMarkers([]);api.addToolbarButton({label:'Tool',onClick(){}});api.on('bar',()=>{});return resource();}});
 assert.equal(live.size,4);assert.deepEqual(host.list(),['test']);assert.throws(()=>host.use({id:'test',setup(){}}),/already/);assert.ok(listeners.has('bar'));item.dispose();item.dispose();assert.equal(live.size,0);assert.equal(disposed,4);assert.equal(listeners.size,0);assert.deepEqual(host.list(),[]);host.destroy();assert.throws(()=>host.use({id:'late',setup(){}}),/destroyed/);
});
test('failed plugin setup and invalid event release already-owned resources',()=>{
 let count=0;const host=createPluginHost({addOverlay:()=>{count++;return ()=>count--;},addToolbarButton:()=>()=>{},on:()=>()=>{}});
 assert.throws(()=>host.use({id:'bad',setup(api){api.addMarkers([]);api.on('unknown',()=>{});}}),/invalid event/);assert.equal(count,0);assert.deepEqual(host.list(),[]);host.destroy();
});
test('declarative time-price zones/markers and custom paint publish protection; removal releases it',()=>{
 const registry=createProtectedRectRegistry(),layer=createOverlayLayer({registry,schedule(){}});
 const stop=layer.add({zones:[{from:[0,7],to:[60000,3],color:'accent'}],markers:[{time:90000,price:2,label:'Event'}]},'sample');
 const rects=layer.draw(pen(),view);assert.equal(rects.length,2);assert.equal(registry.rects().length,2);assert.equal(registry.rects()[0].kind,'plugin-zone');
 const markers=placeMarkers([{key:'wallet',side:'buy',x:50,wickY:60,size:24}],{bounds:{left:0,right:200,top:0,bottom:100},edgeBounds:{left:0,right:200,top:100,bottom:124},slotWidth:10,protectedRects:registry.rects()});
 for(const marker of markers.filter(m=>!m.hidden))assert.ok(registry.rects().every(r=>!rectsOverlap(marker.box,r)));
 stop();assert.equal(registry.rects().length,0);layer.destroy();
 const custom=drawPluginOverlay(pen(),{draw(){}},view);assert.deepEqual(custom,[{left:0,right:200,top:0,bottom:100,kind:'plugin-custom'}]);
 assert.throws(()=>validateOverlay({markers:[{time:NaN,price:2}]}),/anchors/);assert.throws(()=>validateOverlay({zones:[{from:[0,2],to:[1,3],opacity:3}]}),/opacity/);
});
