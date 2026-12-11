import test from 'node:test';import assert from 'node:assert/strict';import {createCountingDOM} from '../tools/dom-count.mjs';import {countingContext} from '../tools/draw-count.mjs';import {createAlertBook} from '../src/price-alerts.mjs';import {mountAdvancedAlerts} from '../src/alert-advanced.mjs';import {mountScriptEditor} from '../src/script-editor.mjs';
function fixture(){const d=createCountingDOM([],countingContext),{doc,node}=d;doc.defaultView.fetch=async()=>({ok:true});const records=new Map(),storage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v)},book=createAlertBook('test',{storage});book.baseline(100);doc.body.append(node('price-alerts'),node('alert-list'));const state={input:{length:3,bars:Float64Array.from([100,101,99,100,10,100,101,99,100,10,100,101,99,100,10]),time:i=>i*60000,intervalMs:60000},drawings:[['趋势线',[0,99],[120000,99]]],symbol:'ETH',tick:.01},messages=[];const api=mountAdvancedAlerts({root:doc,body:doc.body,scope:'test',storage,book,context:()=>state,render(){},redraw(){},toast:t=>messages.push(t),notify:t=>messages.push(t),permission:()=>messages.push('permission')});return {...d,records,storage,book,state,messages,api};}
test('advanced price uses existing book, seeds on create, no permission from public API, fires once live',()=>{const f=fixture();try{const a=f.api.create({price:101,condition:'up',options:{kind:'price'}});assert.deepEqual(f.messages,[]);assert.equal(f.api.observe({source:'history',time:Date.now(),price:102}).length,0);assert.equal(f.api.observe({source:'live',time:Date.now(),price:102}).length,1);assert.equal(f.api.observe({source:'live',time:Date.now(),price:103}).length,0);assert.equal(f.book.list().find(r=>r.id===a.id).status,'triggered');assert.equal(f.messages.length,1);}finally{f.api.destroy();}});
test('drawing edits rebase without spurious crossing; next actual crossing fires',()=>{const f=fixture();try{f.api.create({price:100,condition:'up',options:{kind:'drawing',drawing:0,mode:'intrabar'}});f.state.drawings[0]=['趋势线',[0,101],[120000,101]];assert.equal(f.api.observe({source:'live',time:Date.now(),price:100}).length,0);assert.equal(f.api.observe({source:'live',time:Date.now(),price:102}).length,1);}finally{f.api.destroy();}});
test('indicator alert validates references and MA parameters before saving',()=>{const f=fixture();try{assert.throws(()=>f.api.create({price:100,options:{kind:'indicator',left:'price',right:{id:'EMA',params:{period:-1}}}}));assert.equal(f.book.list().length,0);const row=f.api.create({price:100,condition:'up',options:{kind:'indicator',mode:'intrabar',left:'price',right:{id:'EMA',params:{period:2}}}});assert.equal(row.options.kind,'indicator');assert.equal(f.api.observe({source:'live',time:Date.now(),price:101}).length,0);assert.equal(f.api.observe({source:'live',time:Date.now(),price:99}).length,0);assert.equal(f.api.observe({source:'live',time:Date.now(),price:102}).length,1);}finally{f.api.destroy();}});
test('import is atomic on validation failure, replace clears old alarms and preserves safe schema',()=>{const f=fixture();try{const a=f.api.create({price:101,condition:'up'});assert.throws(()=>f.api.import('{"version":2,"alerts":[{"price":102,"condition":"up"},{"price":0}]}',{mode:'replace'}));assert.equal(f.book.list()[0].id,a.id);f.api.import('{"version":2,"alerts":[{"price":102,"condition":"down"}]}',{mode:'replace'});assert.equal(f.book.list().length,1);assert.equal(f.book.list()[0].price,102);assert.equal(f.book.list()[0].status,'armed');}finally{f.api.destroy();}});
test('opening advanced UI populates real registry, keeps note plain and preserves host clock',async()=>{const f=fixture();try{await f.api.open();await new Promise(r=>setTimeout(r,10));assert.ok(f.doc.body.querySelector('.advanced-alert-dialog'));assert.equal(f.doc.body.querySelector('input[aria-label="价格 / 参考价格"]').value,'100');const note=f.doc.body.querySelector('.advanced-alert-note');assert.match(note.textContent,/tab is open/);}finally{f.api.destroy();}});
test('mobile code area is independent from saved-list scroll; template operations remain reachable',async()=>{const d=createCountingDOM([],countingContext),{doc}=d;doc.defaultView.matchMedia=()=>({matches:true});const api={list:()=>[],subscribe:()=>()=>{},compile:()=>({ok:true,diagnostics:[]}),alerts:{list:()=>[]}},ui=mountScriptEditor({root:doc,element:doc.body,api});try{ui.open();const dialog=doc.body.querySelector('.lumen-script-editor'),code=dialog.querySelector('.script-code'),saved=dialog.querySelector('.script-saved');assert.equal(dialog.querySelector('.script-editor-tools').open,false);assert.equal(code.parentElement,dialog);assert.equal(saved.parentElement,dialog);saved.scrollTop=100;assert.equal(code.scrollTop,0);}finally{ui.destroy();}});
test('indicator close mode default and event-time authorization reject reconnect replay',()=>{const f=fixture();try{const row=f.api.create({price:100,condition:'up',options:{kind:'indicator',left:'price',right:{id:'EMA',params:{period:2}}}});assert.equal(row.options.mode,'close');assert.deepEqual(f.api.observe({source:'live',time:row.armedAt-60000,price:200}),[]);assert.equal(f.book.list()[0].status,'armed');}finally{f.api.destroy();}});
test('advanced conditions consume a post-flush live bar, not history, and leave no idle frame',()=>{const f=fixture();try{f.api.create({price:101,condition:'up',options:{kind:'price',mode:'close'}});const append=close=>{const old=f.state.input.bars;f.state.input.bars=Float64Array.from([...old,close,close+1,close-1,close,10]);f.state.input.length++;};
 append(102);f.doc.host.dispatchEvent({type:'bar',detail:{historical:true,bar:{close:102}}});assert.equal(f.frames.size,0);assert.equal(f.messages.length,0);
 // First live successor closes102; an earlier close100 is the baseline.
 // History replacement seeded at100 (previous completed bar), so this is a real new closed crossing.
 append(103);f.doc.host.dispatchEvent({type:'bar',detail:{historical:false,bar:{close:103}}});assert.equal(f.frames.size,1);for(const[id,frame]of [...f.frames]){f.frames.delete(id);frame();}assert.equal(f.messages.length,1);assert.equal(f.frames.size,0);f.doc.host.dispatchEvent({type:'bar',detail:{historical:false,bar:{close:103}}});assert.equal(f.frames.size,0,'triggered condition adds no idle work');
 }finally{f.api.destroy();}});

test('new five-minute snooze schedules its full interval across a wall-clock tick',t=>{
 const f=fixture();t.after(()=>f.api.destroy());
 const row=f.api.create({price:101,condition:'up'});
 f.book.trigger(row.id,102,Date.now());
 let at=Date.now(),delay,fire;
 t.mock.method(Date,'now',()=>at++);
 t.mock.method(globalThis,'setTimeout',(callback,ms)=>{delay=ms;fire=callback;return 1;});
 f.api.alarm('snooze',row.id,5);
 assert.equal(delay,300000);
 assert.equal(f.book.list()[0].status,'triggered');
 fire();
 assert.equal(f.book.list()[0].status,'armed');
});

test('the Webhook disclosure localizes the browser and open-tab notices independently',async()=>{
 const {display,loadPanelMessages}=await import('../src/ui-i18n.mjs');
 const {WEBHOOK_NOTE,TAB_NOTE}=await import('../src/alert-options.mjs');
 const f=fixture();
 try{
  await Promise.all([loadPanelMessages(),f.api.open()]);
  const note=f.doc.body.querySelectorAll('.advanced-alert-note').find(n=>n.textContent.includes(WEBHOOK_NOTE));
  assert.ok(note);
  const tab=note.querySelector('span');
  assert.equal(tab.textContent,TAB_NOTE);
  assert.equal(note.textContent,WEBHOOK_NOTE+' '+TAB_NOTE);
  for(const lang of ['zh','en']){
   const text=display(lang,WEBHOOK_NOTE)+' '+display(lang,tab.textContent);
   if(lang==='en'){assert.doesNotMatch(text,/\p{Script=Han}/u);assert.match(text,/endpoint receives alert data/);assert.match(text,/tab is open/);}
   else{assert.match(text,/端点将收到提醒数据/);assert.match(text,/标签页打开/);assert.doesNotMatch(text,/Alerts|while this tab/);}
  }
 }finally{f.api.destroy();}
});
