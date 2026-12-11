import test from 'node:test';
import assert from 'node:assert/strict';
import {mountAlertControls} from '../src/alert-controls.mjs';
import {rectsOverlap,createProtectedRectRegistry} from '../src/marker-placement.mjs';
function ui(Notification,records=new Map()){
 const nodes=new Map();
 class Node{constructor(){this.children=[];this.dataset={};this.hidden=true;this.textContent='';}append(...items){this.children.push(...items);}replaceChildren(...items){this.children=items;}setAttribute(key,value){this[key]=value;}}
 const win={Notification,localStorage:{getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v)}};
 const doc={defaultView:win,createElement:()=>new Node()};
 const root={getElementById(id){if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);}};
 const registry=createProtectedRectRegistry();
 const control=mountAlertControls({root,body:{ownerDocument:doc},scope:'ETH-test',registry,storage:win.localStorage,redraw(){},formatPrice:p=>p.toFixed(2),currentPrice:()=>100});
 return {control,root,registry};
}
test('notification permission is requested only by first create action; history cannot notify; denied/default falls back to toast',()=>{
 let requests=0;class Notification{static permission='default';static requestPermission(){requests++;return Promise.resolve('denied');}}
 const {control,root}=ui(Notification),time=Date.now()+100;
 try{
  assert.equal(requests,0);control.baseline(100);assert.equal(requests,0);
  const row=control.createAt(101);assert.ok(row);assert.equal(requests,1);control.createAt(110);assert.equal(requests,1);
  assert.equal(control.liveTick({source:'backfill',time,price:105}).length,0);assert.equal(root.getElementById('alert-toast').hidden,true);
  assert.equal(control.liveTick({source:'live',time:time+1,receivedAt:time+2,price:105}).length,1);assert.equal(root.getElementById('alert-toast').hidden,false);assert.match(root.getElementById('alert-toast').textContent,/101.00/);
  assert.equal(control.liveTick({source:'live',time:time+3,price:105}).length,0);assert.equal(requests,1);
 }finally{control.destroy();}
});
test('already granted notification permission delivers once without a new permission prompt',()=>{
 const sent=[];class Notification{static permission='granted';static requestPermission(){assert.fail('must not prompt');}constructor(title,options){sent.push({title,options});}}
 const {control,root}=ui(Notification);
 try{control.baseline(100);control.createAt(99);control.liveTick({source:'live',time:Date.now()+100,price:98});assert.equal(sent.length,1);assert.match(sent[0].options.body,/下穿 99.00/);assert.equal(root.getElementById('alert-toast').hidden,true);}
 finally{control.destroy();}
});

test('rendered alert chips avoid existing value tags and register their actual line/chip bounds',()=>{
 const {control,registry}=ui(undefined),ctx={save(){},restore(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},roundRect(){},fill(){},fillText(){}};
 try{
  control.baseline(100);control.createAt(101);
  const occupied=[{left:300,right:370,top:71,bottom:89}];
  const output=control.draw(ctx,{width:300,axisRight:372,top:0,bottom:200,y:()=>80,color:v=>v},occupied);
  assert.equal(output.tags.length,1);assert.ok(occupied.every(tag=>!rectsOverlap(tag,output.tags[0],2)));
  assert.deepEqual(registry.rects().map(r=>r.kind),['alert-line','alert-chip']);
  assert.deepEqual(registry.rects()[1],output.tags[0]);
 }finally{control.destroy();}
 assert.equal(registry.rects().length,0);
});

test('crosshair creation uses displayed price precision so touch levels have no hidden sub-cent fraction',()=>{
 const {control}=ui(undefined);try{control.baseline(100);assert.equal(control.createAt(101.004).price,101);}finally{control.destroy();}
});

test('actual re-arm and delete button handlers synchronously refresh rows without calling a shadowed DOM node',()=>{
 const {control,root}=ui(undefined);
 try{
  control.baseline(100);const alert=control.createAt(101);control.liveTick({source:'live',time:Date.now()+100,price:102});
  const oldRow=root.getElementById('alert-list').children[0];assert.equal(oldRow.dataset.status,'triggered');
  assert.doesNotThrow(()=>oldRow.children[4].onclick());
  const armed=root.getElementById('alert-list').children[0];assert.notEqual(armed,oldRow);assert.equal(armed.dataset.status,'armed');assert.equal(armed.children[4].disabled,true);
  assert.equal(control.list().find(row=>row.id===alert.id).status,'armed');
  assert.doesNotThrow(()=>armed.children[5].onclick());assert.equal(control.list().length,0);assert.equal(root.getElementById('alert-list').children[0].textContent,'暂无提醒 · Alt+A 设置十字线价格');
 }finally{control.destroy();}
});
test('a triggered row restored from localStorage can re-arm through its button and persist the new state',()=>{
 const records=new Map(),first=ui(undefined,records);let id;
 try{first.control.baseline(100);id=first.control.createAt(101).id;first.control.liveTick({source:'live',time:Date.now()+100,price:102});}finally{first.control.destroy();}
 const reload=ui(undefined,records);
 try{
  reload.control.baseline(102);const row=reload.root.getElementById('alert-list').children[0];assert.equal(row.dataset.status,'triggered');
  assert.doesNotThrow(()=>row.children[4].onclick());assert.equal(reload.root.getElementById('alert-list').children[0].dataset.status,'armed');
  const saved=JSON.parse(records.get('lumen.price-alerts.v1:ETH-test')).alerts.find(row=>row.id===id);assert.equal(saved.status,'armed');assert.equal(saved.triggeredAt,null);
 }finally{reload.control.destroy();}
});
test('public alert methods reuse live-only rules without requesting notification permission',()=>{
 let requested=0;class Notice{static permission='default';static requestPermission(){requested++;return Promise.resolve('denied');}}
 const {control}=ui(Notice);try{control.baseline(100);const row=control.createAt(101,'up',{requestNotification:false});assert.equal(row.condition,'up');assert.equal(requested,0);assert.equal(control.setCondition(row.id,'down'),true);assert.equal(control.rearm(row.id),true);assert.equal(control.remove(row.id),true);assert.deepEqual(control.list(),[]);}finally{control.destroy();}
});
