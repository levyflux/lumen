import test from 'node:test';
import assert from 'node:assert/strict';
import {createBacktestAPI} from '../src/backtest-api.mjs';
import {createIndicatorCollection} from '../src/indicator-registry.mjs';
import {createAgentExecutor,validateCommand} from '../src/agent-commands.mjs';
function fixture(){let closed=false,destroyed=0,rendered=0,progress=0;const element=new EventTarget();element.ownerDocument={defaultView:{CustomEvent}};const rows=Array.from({length:1500},(_,i)=>({time:1000+i*60000,open:100,high:101,low:99,close:100,volume:2}));const api=createBacktestAPI({chart:{element},snapshot:()=>({rows,intervalMs:60000,volumeBasis:'base'}),closed:()=>closed,panelFactory:()=>({progress(){progress++;},result(){rendered++;},sweepResult(){rendered++;},error(){},clear(){},show(){},destroy(){destroyed++;}})});return {api,rows,element,get rendered(){return rendered;},get progress(){return progress;},get destroyed(){return destroyed;},close(){closed=true;api.destroy();}};}
test('backtest controller emits JSON results, cancels prior jobs, and cannot paint after destruction',async()=>{
 const f=fixture(),events=[];f.element.addEventListener('backtest',e=>events.push(e.detail));const first=assert.rejects(f.api.run({strategy:()=>{}}),{name:'AbortError'});await f.api.run({strategy:()=>{}});await first;assert.equal(f.rendered,1);assert.equal(events.length,1);assert.equal(events[0].equity.length,1500);const pending=f.api.run({strategy:()=>{}});f.close();await assert.rejects(pending,{name:'AbortError'});assert.equal(f.rendered,1);assert.equal(f.destroyed,1);
});
test('host registered closure uses cooperative sweep and readiness/errors remain observable',async()=>{
 const f=fixture();try{f.api.register('MY_STRATEGY',c=>{if(!c.i)c.long(c.params.n);});const result=await f.api.sweep({strategy:'MY_STRATEGY',grid:{n:[1,2]}});assert.equal(result.execution,'cooperative');assert.equal(f.rendered,1);assert.ok(f.api.strategies().includes('MY_STRATEGY'));await assert.rejects(f.api.run({strategy:'missing'}),/Unknown strategy/);}finally{f.close();}
});
test('temporary equity indicator instances never enter persisted preferences',()=>{
 const store=new Map(),c=createIndicatorCollection({scope:'transient',storage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});c.add('SMA');const key=c.add('EMA',{period:8},{persist:false});assert.equal(c.list().length,2);assert.equal(JSON.parse([...store.values()][0]).rows.length,1);c.remove(key);c.destroy();
});
test('agent backtest/sweep accept strategy ids and scalar JSON, reject code and respect read-only',async()=>{
 const called=[],chart={ready:Promise.resolve(),backtest:Object.assign(async o=>{called.push(o);return {stats:{netProfit:10}};},{sweep:async o=>({cells:[{params:o.grid.a[0]}]})})};const executor=createAgentExecutor({chart,state:()=>({}),closed:()=>false});assert.equal((await executor({cmd:'backtest',strategy:'EMA_CROSS',fees:{bps:5}})).ok,true);assert.deepEqual(called[0].fees,{bps:5});assert.equal((await executor({cmd:'sweep',grid:{a:[1,2]}})).ok,true);
 for(const cmd of [{cmd:'backtest',strategy:()=>{}},{cmd:'backtest',code:'return 1'},{cmd:'backtest',fees:{bps:1,fraction:.1}},{cmd:'sweep',grid:{}},{cmd:'sweep',grid:{a:[]}}])assert.equal(validateCommand(cmd).ok,false);
 const readOnly=createAgentExecutor({chart,state:()=>({}),readOnly:true});assert.equal((await readOnly({cmd:'backtest'})).error.code,'READ_ONLY');
});

test('history replacement cancels a pending run and destroys no source data',async()=>{
 const f=fixture();const pending=assert.rejects(f.api.run({strategy:()=>{}}),{name:'AbortError'});f.element.dispatchEvent(new CustomEvent('bar',{detail:{historical:true}}));await pending;assert.equal(f.rendered,0);assert.equal(f.rows.length,1500);f.close();
});
test('external cancellation during async result rendering rejects instead of emitting completion',async()=>{
 const element=new EventTarget();element.ownerDocument={defaultView:{CustomEvent}};let release,events=0;element.addEventListener('backtest',()=>events++);const controller=new AbortController(),api=createBacktestAPI({chart:{element},snapshot:()=>({rows:[{time:1000,open:100,high:101,low:99,close:100,volume:1}],intervalMs:60000}),closed:()=>false,panelFactory:()=>({progress(){},result(){return new Promise(r=>release=r);},error(){},destroy(){}})});const pending=assert.rejects(api.run({strategy:()=>{},signal:controller.signal}),{name:'AbortError'});while(!release)await new Promise(r=>setTimeout(r,0));controller.abort();release();await pending;assert.equal(events,0);api.destroy();
});
