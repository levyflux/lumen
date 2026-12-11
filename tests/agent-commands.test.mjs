import test from 'node:test';
import assert from 'node:assert/strict';
import {createAgentExecutor,validateCommand,commandSchemas} from '../src/agent-commands.mjs';
import {checkedAgentBridge,attachAgentBridge} from '../src/agent-bridge.mjs';
import {createDrawingBook} from '../src/drawings.mjs';
import {createIndicatorCollection} from '../src/indicator-registry.mjs';
import {createAlertBook} from '../src/price-alerts.mjs';
function fixture(readOnly=false){
 let interval='1m',theme='dark',closed=false,range={from:1000,to:600000,bars:10,count:100},lastPrice=100;
 const drawings=createDrawingBook(),indicators=createIndicatorCollection({storage:undefined,scope:'agent-test'}),book=createAlertBook('agent-test',{storage:undefined});book.baseline(100);
 const chart={ready:Promise.resolve(),info:{intervals:['1m','5m']},drawings:{export:()=>({version:2,drawings:structuredClone(drawings.rows)}),import:b=>drawings.replace(b.drawings)},indicators,alerts:{create:book.add,remove(id){const has=book.list().some(a=>a.id===id);book.remove(id);return has;}},async setInterval(value){await Promise.resolve();interval=value;},setVisibleRange(value){range={...range,bars:value.bars};},setTheme(value){theme=value;},screenshot:()=> 'data:image/png;base64,AA=='};
 const state=()=>({symbol:'ETH',interval,range,indicators:indicators.list(),drawings:chart.drawings.export(),alerts:book.list(),lastPrice});
 const exec=createAgentExecutor({chart,state,scrollToTime:time=>{range={...range,to:time};},timeRange:(from,to)=>{range={...range,from,to};},closed:()=>closed,readOnly});
 return {exec,state,chart,get theme(){return theme;},close(){closed=true;indicators.destroy();}};
}
test('every agent command uses the existing model, returns JSON and serializes asynchronous operations',async()=>{
 const f=fixture(),x=async c=>{const r=await f.exec(c);assert.equal(r.ok,true,JSON.stringify(r));assert.doesNotThrow(()=>JSON.stringify(r));return r.data;};
 try{
  assert.equal((await x({cmd:'getState'})).symbol,'ETH');assert.deepEqual(Object.keys(await x({cmd:'listCommands'})).sort(),Object.keys(commandSchemas).sort());
  const setting=f.exec({cmd:'setTimeframe',interval:'5m'}),following=f.exec({cmd:'getState'});assert.equal((await setting).ok,true);assert.equal((await following).data.interval,'5m');
  await x({cmd:'setRange',bars:30});assert.equal(f.state().range.bars,30);await x({cmd:'setRange',from:2000,to:5000});assert.equal(f.state().range.from,2000);await x({cmd:'scrollToTime',time:3000});assert.equal(f.state().range.to,3000);
  const {key}=await x({cmd:'addIndicator',id:'SMA',params:{period:20}});await x({cmd:'updateIndicator',key,params:{period:5}});assert.equal(f.state().indicators[0].params.period,5);await x({cmd:'removeIndicator',key});assert.equal(f.state().indicators.length,0);
  for(const kind of ['trendline','horizontal','ray','rectangle'])await x({cmd:'drawLine',kind,points:kind==='horizontal'?[[1000,100]]:[[1000,100],[3000,110]]});
  assert.equal(f.state().drawings.drawings.length,4);await x({cmd:'removeDrawing',index:1});assert.equal(f.state().drawings.drawings.length,3);
  for(const side of ['long','short'])await x({cmd:'placePosition',side,time:1000,endTime:2000,entry:100,tp:side==='long'?110:90,sl:side==='long'?95:105});assert.equal(f.state().drawings.drawings.length,5);
  const alert=await x({cmd:'setAlert',price:110,condition:'up'});assert.equal(f.state().alerts.length,1);await x({cmd:'removeAlert',id:alert.id});assert.equal(f.state().alerts.length,0);
  await x({cmd:'setTheme',theme:'light'});assert.equal(f.theme,'light');assert.match(await x({cmd:'screenshot'}),/^data:image/);
 }finally{f.close();}
});
test('validation rejects unknown keys, non-JSON input, malformed anchors and invalid positions without mutations',async()=>{
 const f=fixture();try{
  const bad=[{},null,{cmd:'eval',code:'alert(1)'},{cmd:'getState',extra:true},{cmd:'setRange'},{cmd:'setRange',bars:1,from:0,to:1},{cmd:'setRange',from:2,to:1},{cmd:'drawLine',kind:'ray',points:[[1,2]]},{cmd:'placePosition',side:'long',time:1,endTime:2,entry:100,tp:90,sl:95},{cmd:'setAlert',price:NaN},{cmd:'addIndicator',id:'SMA',params:{period:()=>20}},{cmd:'setTheme',theme:'hack'},{cmd:'screenshot',quality:2},{cmd:'scrollToTime',time:Infinity}];
  for(const input of bad){const r=await f.exec(input);assert.equal(r.ok,false,JSON.stringify(input));assert.equal(typeof r.error.path,'string');}
  assert.equal(f.state().drawings.drawings.length,0);assert.equal((await f.exec({cmd:'setTimeframe',interval:'1d'})).error.code,'UNSUPPORTED_INTERVAL');assert.equal((await f.exec({cmd:'removeDrawing',index:100})).error.code,'NOT_FOUND');
  assert.equal((await f.exec({cmd:'addIndicator',id:'SMA',params:{period:-1}})).error.code,'OPERATION_FAILED');f.chart.info=undefined;assert.equal((await f.exec({cmd:'setTimeframe',interval:'5m'})).error.code,'UNSUPPORTED_INTERVAL');
  const schemas=await f.exec({cmd:'listCommands'});schemas.data.getState.additionalProperties=true;assert.equal(commandSchemas.getState.additionalProperties,false);
 }finally{f.close();}
});
test('read-only mode and destroyed charts reject writes; command argument snapshots cannot change while queued',async()=>{
 const writable=fixture();try{const command={cmd:'setTheme',theme:'light'},p=writable.exec(command);command.theme='dark';await p;assert.equal(writable.theme,'light');}finally{writable.close();}
 const f=fixture(true);try{for(const cmd of ['getState','listCommands','screenshot'])assert.equal((await f.exec({cmd})).ok,true);assert.equal((await f.exec({cmd:'setTheme',theme:'light'})).error.code,'READ_ONLY');}finally{f.close();}assert.equal((await f.exec({cmd:'getState'})).error.code,'DESTROYED');
});
test('opt-in message bridge checks exact origin, target chart and source, and detaches cleanly',async()=>{
 for(const origin of [['*'],['null'],['https://ok.test/path'],null])assert.throws(()=>checkedAgentBridge({origin}));
 const win=new EventTarget(),sent=[],source={postMessage:(...args)=>sent.push(args)},options=checkedAgentBridge({origin:['https://ok.test'],readOnly:true});let calls=0;
 const release=attachAgentBridge({window:win,options,id:'spot',exec:async c=>{calls++;return {ok:true,data:c};},closed:()=>false});
 const dispatch=(origin,chart='spot')=>{const event=new Event('message');Object.assign(event,{origin,source,data:{type:'lumen:agent',chart,id:'1',command:{cmd:'getState'}}});win.dispatchEvent(event);};
 dispatch('https://bad.test');dispatch('https://ok.test','perp');assert.equal(calls,0);dispatch('https://ok.test');await new Promise(r=>setTimeout(r,0));assert.equal(calls,1);assert.equal(sent[0][1],'https://ok.test');release();dispatch('https://ok.test');assert.equal(calls,1);
 assert.equal(validateCommand(JSON.parse('{"cmd":"getState","__proto__":{}}')).ok,false);
});
