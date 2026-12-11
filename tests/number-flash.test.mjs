import test from 'node:test';
import assert from 'node:assert/strict';
import {flashNumberChange} from '../src/number-flash.mjs';
function surface(reduce=false){
 const calls=[];let canceled=0;
 const node={ownerDocument:{defaultView:{matchMedia:()=>({matches:reduce}),getComputedStyle:()=>({getPropertyValue:key=>key==='--up'?'green':'red'})}},animate(frames,options){calls.push({frames,options});return {cancel(){canceled++;}};}};
 return {node,calls,canceled:()=>canceled};
}
test('numeric updates flash only the background for 120ms, using the change direction',()=>{
 const {node,calls,canceled}=surface();
 flashNumberChange(node,'1,594.98','1,594.99');
 assert.deepEqual(calls[0].options,{duration:120,easing:'linear'});
 assert.ok(calls[0].frames[0].backgroundColor.includes('green'));
 assert.ok(calls[0].frames.every(frame=>Object.keys(frame).join()==='backgroundColor'));
 flashNumberChange(node,'1,594.99','1,594.97');assert.ok(calls[1].frames[0].backgroundColor.includes('red'));assert.equal(canceled(),1);
 flashNumberChange(node,'999.00','1K');assert.ok(calls[2].frames[0].backgroundColor.includes('green'));
});
test('initial values, unchanged numbers and reduced motion never animate',()=>{
 const normal=surface();flashNumberChange(normal.node,'—','2.00');flashNumberChange(normal.node,'2.00','2.00');flashNumberChange(normal.node,'2.0','2.00');
 assert.equal(normal.calls.length,0);
 const reduced=surface(true);flashNumberChange(reduced.node,'1.00','2.00');assert.equal(reduced.calls.length,0);
});
test('explicit chart animations:false also disables the legacy number tint',()=>{
 const {node,calls}=surface();node.getRootNode=()=>({host:{dataset:{lumenAnimations:'off'}}});flashNumberChange(node,'1','2');assert.equal(calls.length,0);
});
