import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreLayout,createLayoutSync} from '../src/layout-model.mjs';
class Chart extends EventTarget{times=[];ranges=[];inspectTime(t){this.times.push(t);this.dispatchEvent(new CustomEvent('crosshair',{detail:t===null?null:{time:t}}));}exec(command){this.ranges.push(command);this.dispatchEvent(new CustomEvent('range',{detail:{from:command.from,to:command.to}}));return Promise.resolve({ok:true});}}
test('layout persistence is versioned, detached and rejects unknown symbols/invalid layout',()=>{
 const defaults=[{symbol:'ETH',interval:'1m'}],saved={version:1,layout:4,syncRange:true,cells:[{symbol:'BTC',interval:'5m'},{symbol:'FAKE',interval:'??'}]},state=restoreLayout(JSON.stringify(saved),defaults,['ETH','BTC']);assert.equal(state.layout,4);assert.equal(state.cells[0].symbol,'BTC');assert.deepEqual(state.cells[1],defaults[0]);assert.deepEqual(restoreLayout(JSON.stringify(state),defaults,['ETH','BTC']),state);state.cells[0].symbol='mutated';assert.equal(saved.cells[0].symbol,'BTC');assert.equal(restoreLayout({...saved,version:999},defaults,['ETH']).layout,1);assert.equal(restoreLayout('bad',defaults,['ETH']).layout,1);
});
test('time-aligned crosshair including clear propagates once and hidden cached charts cannot originate sync',()=>{
 const a=new Chart(),b=new Chart(),old=new Chart();let entries=[{chart:a},{chart:b}];const sync=createLayoutSync({entries:()=>entries});sync.attach(a,0);sync.attach(b,1);sync.attach(old,0);a.inspectTime(1000);assert.deepEqual(b.times,[1000]);a.inspectTime(null);assert.deepEqual(b.times,[1000,null]);old.inspectTime(2000);assert.deepEqual(b.times,[1000,null]);sync.focus(1);b.inspectTime(3000);assert.equal(a.times.at(-1),3000);sync.destroy();a.inspectTime(4000);assert.equal(b.times.at(-1),3000);
});
test('optional range sync never feeds asynchronous target/clamped ranges back into the source',async()=>{
 const a=new Chart(),b=new Chart(),sync=createLayoutSync({entries:()=>[{chart:a},{chart:b}]});sync.attach(a,0);sync.attach(b,1);a.dispatchEvent(new CustomEvent('range',{detail:{from:1000,to:9000}}));assert.equal(b.ranges.length,0);sync.setRangeSync(true);a.dispatchEvent(new CustomEvent('range',{detail:{from:1000,to:9000}}));await Promise.resolve();assert.equal(b.ranges.length,1);assert.equal(a.ranges.length,0);b.dispatchEvent(new CustomEvent('range',{detail:{from:0,to:10000}}));assert.equal(a.ranges.length,0);sync.destroy();
});
test('showing a cell under a stationary pointer cannot steal the explicit range-sync source',async()=>{
 const {attachLayoutFocus}=await import('../src/layout-model.mjs');const node={};let active=0;attachLayoutFocus(node,()=>active=1);node.onpointerenter?.({});assert.equal(active,0);node.onpointermove({movementX:0,movementY:0});assert.equal(active,0);node.onpointermove({movementX:2,movementY:0});assert.equal(active,1);active=0;node.onpointerdown({});assert.equal(active,1);active=0;node.onfocusin({});assert.equal(active,1);
});
