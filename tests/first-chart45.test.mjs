import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {firstChartBytes} from '../tools/first-chart-bytes.mjs';
import {createFirstChartMount} from '../src/first-chart-runtime.mjs';
import {paintFirstChart,firstChartPaneSpace} from '../src/first-chart-paint.mjs';
import {stateCommand} from '../src/first-chart-state.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext} from '../tools/draw-count.mjs';
import {createWalletFlow} from '../src/wallet-flow.mjs';
import {createIndicatorCollection} from '../src/indicator-registry.mjs';
import {createDrawingBook} from '../src/drawings.mjs';
import {createAlertBook} from '../src/price-alerts.mjs';
const rows=Array.from({length:200},(_,i)=>({time:Date.UTC(2026,0,1)+i*60000,open:100+i/10,high:101+i/10,low:99+i/10,close:100.5+i/10,volume:i+10}));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(options={},load,installOwners){
 const d=createCountingDOM([],countingContext),win=d.doc.defaultView,idles=new Map(),storage=new Map();let sequence=0,loads=0,adopt,raw,disposed=0,subscriptions=0,unsubscriptions=0;const calls=[];
 win.location={pathname:'/first-test'};win.CustomEvent=class{constructor(type,{detail}={}){this.type=type;this.detail=detail;}};win.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 win.matchMedia=q=>({matches:options.mobile?(/max-width|coarse/.test(q)):false});win.ResizeObserver=class{constructor(fn){win.deliverResize=fn;}observe(){}disconnect(){}};win.requestIdleCallback=fn=>{idles.set(++sequence,fn);return sequence;};win.cancelIdleCallback=id=>idles.delete(id);win.setTimeout=win.requestIdleCallback;win.clearTimeout=win.cancelIdleCallback;
 const make=d.doc.createElement.bind(d.doc);d.doc.createElement=tag=>{const n=make(tag);n.clientWidth=options.mobile?390:1440;n.clientHeight=tag==='canvas'?600:640;n.attachShadow=()=>{const root=make('shadow-root');root.host=n;n.shadowRoot=root;root.getElementById=id=>{const find=x=>x.id===id?x:(x.children||[]).map(find).find(Boolean);return find(root)||null;};return root;};return n;};
 const container=d.doc.createElement('main');container.id='fixture';d.doc.body.append(container);
 function workspace(_,opts){adopt=opts.__bootstrap;const state=adopt.snapshot(),root=adopt.element.shadowRoot,plot=d.doc.createElement('canvas');plot.id='plot';plot.lumenView={alertCurrentPrice:adopt.models.alertBook?.current??adopt.alertBaseline,count:state.count,span:adopt.range?.bars||90};root.replaceChildren(plot);root.append(adopt.cover);
  const indicators=adopt.models.indicators||createIndicatorCollection({storage:win.localStorage,scope:'test'}),drawings=adopt.models.drawings||createDrawingBook(win.localStorage),alerts=adopt.models.alertBook||createAlertBook('fixture',{storage:win.localStorage}),flow=createWalletFlow({storage:win.localStorage});
  const scripts=adopt.models.scriptsQueue.map(row=>({...row,ready:true,name:'Queued script'}));
  const target={setData(...a){calls.push(['setData',...a]);},update(...a){calls.push(['update',...a]);},emit(type,detail){adopt.element.dispatchEvent(new win.CustomEvent(type,{detail}));},setPriceScale(value){calls.push(['scale',value]);},setTrades(value){calls.push(['trades',value]);},setLoading(){},setHistoryNote(){},setAlertBaseline(){}};
  raw={element:adopt.element,ready:adopt.historyReady(),interval:'1m',indicators,drawings:{export:()=>({version:3,drawings:structuredClone(drawings.rows)}),import:v=>drawings.replace(v.drawings),subscribe:drawings.subscribe},scripts:{list:()=>scripts,ready:async()=>scripts,add:()=>'',open:async key=>calls.push(['open-script',key])},walletFlow:flow,alerts:Object.assign(()=>alerts.list(),{list:alerts.list,create:alerts.add,remove:alerts.remove,rearm:alerts.rearm}),plugins:{use(plugin){let release;plugin.setup({addOverlay(spec){calls.push(['overlay',spec]);return release=()=>calls.push(['overlay-dispose']);},addToolbarButton(spec){calls.push(['button',spec.label]);return release=()=>{};}});return {dispose:()=>release?.()};}},setPaneVisible:(...a)=>calls.push(['pane',...a]),setLoading:()=>{},setHistoryNote:()=>{},fadeMarkers:()=>{},setTrades:target.setTrades,setMetrics:()=>{},registerProtectedRect:()=>()=>{},applyOptions:async value=>calls.push(['appearance',value]),exec:async cmd=>({ok:true,data:cmd.cmd==='getState'?{symbol:state.label,range:{bars:plot.lumenView.span}}:cmd.cmd}),update:target.update,setData:target.setData,setDatafeed:async()=>{},setVisibleRange:value=>plot.lumenView.span=value.bars,setInterval:async()=>{},destroy(){disposed++;indicators.destroy();adopt.controller.destroy();adopt.element.remove();root.replaceChildren();}};
  installOwners?.(raw);adopt.bind(target);return raw;
 }
 const mount=createFirstChartMount(async()=>{loads++;if(load)await load();return {mountChart:workspace};}),chart=mount(container,{height:640,initialPanes:[],...options});
 async function frame(){const work=[...d.frames];d.frames.clear();for(const [,fn]of work)fn();await tick();}
 async function settle(){for(let i=0;i<6;i++){await frame();const work=[...idles];idles.clear();for(const [,fn]of work)fn();await tick();}}
 return {...d,win,container,chart,mount,calls,storage,frame,settle,get loads(){return loads;},get adopt(){return adopt;},get raw(){return raw;},get disposed(){return disposed;},get subscriptions(){return subscriptions;},get unsubscriptions(){return unsubscriptions;}};
}

test('production first-paint graph is below75KB and excludes workspace/assets/agent/effects/UI imports',async()=>{
 const report=await firstChartBytes();assert.ok(report.beforePaint.gzipBytes<=75000,report.beforePaint.gzipBytes);assert.ok(report.core.gzipBytes<30000);const names=report.beforePaint.files.map(r=>r.file);for(const pattern of [/assets/,/workspace/,/agent/,/effects/,/editors/,/appearance/,/scripts-api/,/market-providers/])assert.ok(!names.some(n=>pattern.test(n)),pattern);
 const inputs=report.beforePaint.files.flatMap(r=>r.sourceModules);for(const path of ['src/app.js','src/markers.js','src/script-engine.mjs','src/agent-commands.mjs','src/alert-controls.mjs','src/drawing-renderer.mjs'])assert.ok(!inputs.includes(path),path);assert.ok(report.postPaintWorkspace.files.some(r=>/assets/.test(r.file)));
});
test('first frame uses production candle primitives; UI import waits for a real paint barrier, even if ready requested',async()=>{
 const f=fixture();f.chart.setData(rows,'TEST');const ready=f.chart.ready;assert.equal(f.loads,0);await f.frame();assert.equal(f.loads,0);assert.equal(f.chart.element.shadowRoot.getElementById('first-chart-canvas').lumenFoundationView.count,200);await f.frame();assert.equal(f.loads,1);await f.settle();await ready;assert.equal(f.loads,1);assert.equal(f.chart.element.dataset.lumenPhase,'ready');assert.equal(f.chart.element.shadowRoot.querySelectorAll('#first-chart-cover').length,0);f.chart.destroy();assert.equal(f.disposed,1);
});
test('getState, range, indicators, drawings, alerts and scripts work before UI and retain keys/state after handoff',async()=>{
 const f=fixture();f.chart.setData(rows,'TEST');f.chart.setVisibleRange({bars:30,end:120});const key=f.chart.indicators.add('SMA',{period:20}),source='indicator("Early")\nplot(close)',script=f.chart.scripts.add(source),row=['水平线',[rows[10].time,100],[rows[10].time,100],null,{color:'accent',style:'solid'}];f.chart.drawings.import({version:3,drawings:[row]});const alert=f.chart.alerts.create(123,'up');assert.ok(alert);const early=await f.chart.exec({cmd:'getState'});assert.equal(early.data.range.bars,30);assert.equal(early.data.lastPrice,120.4);assert.equal(early.data.indicators[0].key,key);assert.equal(f.loads,0);await f.settle();assert.equal(f.adopt.range.bars,30);assert.equal(f.adopt.range.end,120);assert.equal(f.chart.indicators.list()[0].key,key);assert.equal(f.chart.scripts.list()[0].key,script);assert.equal(f.chart.scripts.list()[0].source,source);assert.deepEqual(f.chart.drawings.export().drawings,[row]);assert.equal(f.chart.alerts.list()[0].id,alert.id);f.chart.destroy();
});
test('the same datafeed controller/subscription is adopted, history is not requested twice, tail after handoff routes to UI',async()=>{
 let histories=0,subscribes=0,unsubscribes=0,onBar;const feed={info:()=>({symbol:'MOCK',name:'Mock',priceScale:100,intervals:['1m']}),history:async()=>{histories++;return rows;},subscribe(_,fn){subscribes++;onBar=fn;return()=>unsubscribes++;}};const f=fixture({datafeed:feed});await tick();assert.equal(histories,1);assert.equal(subscribes,1);await f.settle();assert.equal(f.adopt.snapshot().times.length,0,'bootstrap buffers released after ownership transfer');assert.equal(histories,1);assert.equal(subscribes,1);assert.equal(f.chart.info.symbol,'MOCK');const last={...rows.at(-1),time:rows.at(-1).time+60000};onBar(last);assert.deepEqual(f.calls.find(r=>r[0]==='update')[1],last);f.chart.destroy();assert.equal(unsubscribes,1);
});
test('updates arriving while the workspace chunk loads are included in the adopted packed snapshot',async()=>{
 let release;const f=fixture({},()=>new Promise(resolve=>release=resolve));f.chart.setData(rows);await f.frame();await f.frame();await f.frame();for(let i=0;i<2;i++)await tick();// ready requests the queued import without advancing an idle timer
 const ready=f.chart.ready;await tick();const bar={...rows.at(-1),time:rows.at(-1).time+60000};f.chart.update(bar);release();await f.settle();await ready;assert.equal(f.raw.element.shadowRoot.getElementById('plot').lumenView.count,201);f.chart.destroy();
});
test('plugins set up once, overlay draws before UI, resources/events survive transfer and dispose exactly once',async()=>{
 const f=fixture();let setup=0,draws=0,events=0;f.chart.setData(rows);const handle=f.chart.plugins.use({id:'early',setup(api){setup++;api.addOverlay({draw(){draws++;return [];}});api.on('bar',()=>events++);api.addToolbarButton({label:'Test',onClick(){}});}});await f.frame();assert.equal(draws,1);await f.settle();assert.equal(setup,1);assert.ok(f.calls.some(r=>r[0]==='overlay'));assert.ok(f.calls.some(r=>r[0]==='button'));f.chart.element.dispatchEvent(new f.win.CustomEvent('bar',{detail:{}}));assert.equal(events,1);handle.dispose();handle.dispose();assert.equal(f.calls.filter(r=>r[0]==='overlay-dispose').length,1);f.chart.destroy();
});
test('appearance and other Promise APIs queue through the barrier, layout binding remains visible to native commands',async()=>{
 const f=fixture();const layout={export:()=> 'layout'};f.chart.layout=layout;const applying=f.chart.applyOptions({appearance:{status:{ohlc:false}}});assert.equal(f.loads,0);await f.settle();await applying;assert.equal(f.raw.layout,layout);assert.ok(f.calls.some(r=>r[0]==='appearance'));f.chart.destroy();
});
test('destroy before paint or during an import cancels initialization and releases the single feed',async()=>{
 const f=fixture();const pending=f.chart.ready;f.chart.destroy();await assert.rejects(pending,/destroyed/);await f.settle();assert.equal(f.loads,0);assert.equal(f.frames.size,0);
 let release;const g=fixture({},()=>new Promise(r=>release=r));g.chart.setData(rows);const ready=g.chart.ready;await g.frame();await g.frame();await g.frame();g.chart.destroy();release();await assert.rejects(ready,/destroyed/);assert.equal(g.raw,undefined);assert.equal(g.frames.size,0);
});
test('an empty mount can finish UI readiness before host setData (no ready/setData deadlock)',async()=>{const f=fixture(),ready=f.chart.ready;await f.settle();await ready;assert.equal(f.loads,1);f.chart.setData(rows);assert.equal(f.calls.at(-1)[0],'setData');f.chart.destroy();});
test('bad data/parameters still throw before UI; early getState rejects unknown fields and redacts webhook secrets',async()=>{
 const f=fixture();assert.throws(()=>f.chart.setData([rows[0],rows[0]]),/ordered/);assert.throws(()=>f.chart.update({time:0,close:NaN}),/finite|candle|time|open/i);assert.throws(()=>f.chart.setVisibleRange({bars:NaN}),/positive/);assert.equal((await f.chart.exec({cmd:'getState',extra:true})).ok,false);assert.equal(f.loads,0);f.chart.destroy();const value=stateCommand({cmd:'getState'},()=>({alerts:[{id:'1',options:{webhook:{url:'secret'},kind:'price'}}]}));assert.ok(!JSON.stringify(value).includes('secret'));assert.equal(stateCommand(JSON.parse('{"cmd":"getState","__proto__":{}}'),()=>({})).ok,false);
});
test('foundational pane allocation uses the exact collected-pane helper for360/390/768/1440 layouts',()=>{
 assert.deepEqual(firstChartPaneSpace(400,390,['OI','FUNDING']),{sizes:[64,64],total:128,extra:0});assert.equal(firstChartPaneSpace(608,1404,[]).total,0);assert.equal(firstChartPaneSpace(608,1404,['OI','FUNDING']).total,154);for(const w of [360,390,768,1440]){const x=firstChartPaneSpace(600,w,[]);assert.equal(x.extra,0);assert.equal(x.total,0);}
});
test('wide first-frame LOD bounds body operations per pixel; idle after hydration has no foundation rAF',async()=>{
 const d=createCountingDOM([],countingContext),canvas=d.node('plot'),bars=new Float64Array(rows.flatMap(r=>[r.open,r.high,r.low,r.close,r.volume])),times=Float64Array.from(rows,r=>r.time);canvas.clientWidth=180;canvas.clientHeight=600;const state={values:bars,times,count:200,end:200,span:200,intervalMs:60000};const view=paintFirstChart(canvas,state,{volume:false});assert.equal(view.span,200);assert.ok(canvas.context.counts.fillRect<180);const f=fixture();f.chart.setData(rows);await f.settle();assert.equal(f.frames.size,0);f.chart.destroy();
});
test('complete workspace still installs the original markup and model owners; launcher adopts supplied script ids',async()=>{
 const entry=await readFile(new URL('../src/direct-entry.js',import.meta.url),'utf8'),app=await readFile(new URL('../src/app.js',import.meta.url),'utf8'),launcher=await readFile(new URL('../src/script-launcher.mjs',import.meta.url),'utf8');assert.match(entry,/insertAdjacentHTML\('afterend',__WORKSPACE_HTML__\)/);assert.match(entry,/__bootstrap\?\.controller\|\|createDatafeedController/);assert.match(app,/bootstrapModels\?\.indicators\|\|createIndicatorCollection/);assert.match(app,/bootstrapModels\?\.drawings\|\|createDrawingBook/);assert.match(launcher,/a\.add\(row.source,row.inputs,row.key\)/);
});
test('all legacy toolbar/legend/sheet IDs still ship in the post-paint assets (no stripped accessibility controls)',async()=>{const {html}=await import('../dist/direct-assets.mjs');for(const id of ['plot','plot-stack','tool','tool-rail','tool-groups','public-indicators','script-editor','trade-detail','price-alerts','menu-close','mobile-sheet','info','subnote','chart-settings','alert-toast'])assert.match(html,new RegExp('\\bid=(?:"'+id+'"|'+id+'(?=[\\s>]))'),id);assert.match(html,/aria-label="指标"/);assert.match(html,/aria-label="外观"/);});
test('no first-frame diagnostic masquerades as the interactive canvas readiness contract',async()=>{const f=fixture();f.chart.setData(rows);await f.frame();const root=f.chart.element.shadowRoot;assert.equal(root.getElementById('plot'),null);assert.equal(root.getElementById('first-chart-canvas').lumenView,undefined);assert.equal((await f.chart.exec({cmd:'getState'})).data.range.count,200);await f.settle();assert.equal(root.getElementById('plot').lumenView.count,200);f.chart.destroy();});
test('readiness waits current datafeed work and hidden charts do not deadlock the UI gate',async()=>{const f=fixture();f.chart.setData(rows);f.chart.element.clientWidth=0;const canvas=f.chart.element.shadowRoot.getElementById('first-chart-canvas');canvas.clientWidth=0;const ready=f.chart.ready;await f.settle();await ready;assert.equal(f.loads,1);f.chart.destroy();});
test('workspace load failure keeps source models, reports an error and can retry without replacing the outer element',async()=>{let attempt=0;const f=fixture({},()=>{if(++attempt===1)throw Error('chunk unavailable');});const element=f.chart.element;f.chart.setData(rows);const ready=f.chart.ready,rejected=assert.rejects(ready,/chunk unavailable/);await f.frame();await f.frame();await f.frame();await rejected;assert.equal(f.chart.element,element);assert.equal((await f.chart.exec({cmd:'getState'})).data.range.count,200);const retry=f.chart.ready;await f.settle();await retry;assert.equal(f.loads,2);assert.equal(f.chart.element,element);f.chart.destroy();});
test('historical trade events are not replayed during UI adoption; script library lists retain synchronous return types',async()=>{const f=fixture();let trades=0;f.chart.addEventListener('trade',()=>trades++);f.chart.setData(rows);const values=[{time:rows[10].time,price:100,amount:1,side:'buy',wallet:'fixture'}];f.chart.setTrades(values);assert.equal(trades,1);assert.deepEqual(f.chart.scripts.libraries.list(),[]);assert.deepEqual(f.chart.scripts.alerts.list(),[]);await f.settle();assert.equal(trades,1);assert.equal(f.adopt.trades.length,1);assert.ok(!f.calls.some(r=>r[0]==='trades'),'adoption uses the already validated snapshot, not setTrades/event replay');f.chart.destroy();});
test('a slow datafeed does not prevent the placeholder UI from opening, but ready still waits for history',async()=>{let release;const feed={info:()=>({symbol:'SLOW',priceScale:100,intervals:['1m']}),history:()=>new Promise(r=>release=r),subscribe:()=>()=>{}};const f=fixture({datafeed:feed});let done=false;const ready=f.chart.ready.then(()=>done=true);await f.settle();assert.equal(f.loads,1);assert.ok(f.raw);assert.equal(done,false);release(rows);await f.settle();await ready;assert.equal(done,true);f.chart.destroy();});
test('pre-UI price alert levels use displayed precision, return removal booleans and infer from a live first bar',()=>{const f=fixture();f.chart.update(rows[0]);const alert=f.chart.alerts.create(101.23456);assert.equal(alert.price,101.23);assert.equal(alert.condition,'up');assert.equal(f.chart.alerts.remove(alert.id),true);assert.equal(f.chart.alerts.remove(alert.id),false);f.chart.destroy();});
test('backtest cancellation also cancels a run queued before the UI chunk exists',async()=>{const f=fixture();const work=f.chart.backtest({strategy:()=>{}}),rejected=assert.rejects(work,{name:'AbortError'});f.chart.backtest.cancel();await f.settle();await rejected;f.chart.destroy();});
test('foundation and full workspace share allocation-free-per-row validated packing, including timestamp rejection',async()=>{const {packCandles}=await import('../src/candle-buffer.mjs');let sets=0;const original=Float64Array.prototype.set;Float64Array.prototype.set=function(...args){sets++;return original.apply(this,args);};let packed;try{packed=packCandles(rows);}finally{Float64Array.prototype.set=original;}assert.equal(sets,0,'no temporary five-number array and native set call per input candle');assert.equal(packed.count,200);assert.equal(packed.times.length,216);assert.deepEqual([...packed.values.subarray(0,5)],[100,101,99,100.5,10]);assert.throws(()=>packCandles([rows[0],rows[0]]),/ordered/);assert.throws(()=>packCandles([{...rows[0],volume:-1}]),/OHLCV/);});
test('datafeed precision is already applied to foundational axes and alert levels before UI',async()=>{const feed={info:()=>({symbol:'PRECISION',priceScale:10000,intervals:['1m']}),history:async()=>rows,subscribe:()=>()=>{}};const f=fixture({datafeed:feed});await tick();const alert=f.chart.alerts.create(121.123456);assert.equal(alert.price,121.1235);await f.frame();const canvas=f.chart.element.shadowRoot.getElementById('first-chart-canvas');assert.equal(canvas.lumenFoundationView.priceText,'120.4000');assert.equal(f.loads,0);f.chart.destroy();});

test('live-markets baseline survives a history/timeframe replacement without an early alert API read',async()=>{
 const f=fixture();f.chart.setAlertBaseline(1662.25);f.chart.setData(rows,'WETH/USDC',{intervalMs:60000});f.chart.update(rows.at(-1));await f.settle();
 assert.equal(f.adopt.models.alertBook,undefined);assert.equal(f.adopt.alertBaseline,1662.25);
 assert.equal(f.raw.element.shadowRoot.getElementById('plot').lumenView.alertCurrentPrice,1662.25);f.chart.destroy();
});

test('empty Hyperliquid history rejects ready once; a successful fallback reuses the workspace',async()=>{
 const {createHyperliquidFeed}=await import('../examples/plugins/hyperliquid.mjs');
 let requests=0;
 const feed=createHyperliquidFeed({fetch:async()=>{requests++;return {ok:true,json:async()=>[]};},WebSocket:class{constructor(){throw Error('No live socket for empty history');}}});
 const f=fixture({datafeed:feed},undefined,raw=>{
  raw.setDatafeed=async replacement=>{raw.ready=replacement.history();await raw.ready;};
 });
 const failure=assert.rejects(f.chart.ready,/Hyperliquid returned no candles/);
 await f.settle();await failure;
 await f.chart.setDatafeed({history:async()=>rows});await f.chart.ready;
 assert.equal(f.loads,1);assert.equal(requests,1);f.chart.destroy();
});

// Public renderer contract from rc.44. Each invocation uses a valid fixture or
// a recording feature owner; heavyweight UI/worker behavior has its own tests.
test('rc.44 public calls and namespace serialization before and after workspace handoff',async()=>{
 const delegated={
  effects:'ready configure freeze replay',replay:'start step play pause stop',
  paper:'open modify undo place cancel close closeAll reverse setProtection reset state export import csv',
  watchlist:'list preview export import open',
  scripts:'update remove compile analyze ready open export import backtest',
  'scripts.libraries':'save remove','scripts.alerts':'set',
  alerts:'open createAdvanced configure export import setDefaults alarm',
  backtest:'sweep show register strategies present'
 };
 const paths=[],seen=[],get=(chart,path)=>path.split('.').reduce((o,k)=>o[k],chart);
 const stub=path=>function(){seen.push(path);return path;};
 const f=fixture({},undefined,raw=>{
  for(const [path,methods]of Object.entries(delegated)){
   const bits=path.split('.'),name=bits.pop(),parent=bits.reduce((o,k)=>o[k],raw);
   const api=parent[name]??=(path==='backtest'?stub(path):{});
   for(const method of methods.split(' '))api[method]=stub(path+'.'+method);
  }
  for(const path of ['indicators.ready','scripts.libraries.list','scripts.alerts.list','backtest.clear','backtest.cancel']){const [prefix,name]=[path.slice(0,path.lastIndexOf('.')),path.slice(path.lastIndexOf('.')+1)];get(raw,prefix)[name]=stub(path);}
  for(const name of ['searchSymbols','configureCrypto','screenshot','setTheme','setLoading','setHistoryNote','setAlertBaseline','pushAlertTick','inspectTime','protectedRects','fadeMarkers'])raw[name]=stub(name);
  raw.alerts.setCondition=stub('alerts.setCondition');
 });
 for(const [path,methods]of Object.entries(delegated))for(const m of methods.split(' '))paths.push(path+'.'+m);
 const chart=f.chart,early=Object.fromEntries(['effects','replay','paper','watchlist'].map(k=>[k,chart[k]]));
 function calls(){
  for(const k of Object.keys(early)){assert.equal(chart[k].toJSON,undefined);assert.equal(chart[k].then,undefined);JSON.stringify(chart[k]);}
  const promises=paths.filter(p=>p!=='backtest.sweep').map(p=>{const idx=p.lastIndexOf('.');return get(chart,p.slice(0,idx))[p.slice(idx+1)]();});
  promises.push(chart.backtest.sweep({}),chart.indicators.ready(),chart.searchSymbols('ETH'),chart.configureCrypto({}),chart.applyOptions({}));
  chart.setData(rows);chart.update(rows.at(-1));chart.setVisibleRange('all');chart.setTheme('dark');chart.setPaneVisible('VOL',true);
  chart.fadeMarkers(false);chart.inspectTime(rows[0].time);chart.setTrades([]);chart.setMetrics({});chart.setHistoryNote('');chart.setLoading(false);chart.protectedRects();chart.registerProtectedRect('test',{left:1,top:1,right:2,bottom:2})();
  chart.setAlertBaseline(100);chart.pushAlertTick({source:'live',time:1,price:100});const a=chart.alerts.create(99);chart.alerts();chart.alerts.list();chart.alerts.setCondition(a?.id,'down');chart.alerts.rearm(a?.id);chart.alerts.remove(a?.id);
  const ind=chart.indicators.add('SMA');chart.indicators.update(ind,{period:10});chart.indicators.list();chart.indicators.remove(ind);
  chart.drawings.import(chart.drawings.export());chart.drawings.subscribe(()=>{})();
  const listener=()=>{};chart.addEventListener('range',listener);chart.removeEventListener('range',listener);
  chart.plugins.use({id:'test',setup(){}});chart.plugins.list();chart.plugins.remove('test');
  chart.scripts.add('indicator("test")\nplot(close)');chart.scripts.list();chart.scripts.alerts.list();chart.scripts.libraries.list();
  const w=chart.walletFlow;w.addTrades([]);w.replaceTrades([]);w.setWatched([]);w.configure({enabled:false});w.setFilter({});w.list();w.filtered();w.clear();
  promises.push(chart.exec({cmd:'getState'}));return Promise.all(promises);
 }
 const pre=calls();await f.settle();await pre;for(const p of paths)assert.ok(seen.includes(p),p);
 seen.length=0;await calls();for(const p of paths)assert.ok(seen.includes(p),p);
 for(const k of Object.keys(early))assert.equal(chart[k],f.raw[k]);
 chart.backtest.clear();chart.backtest.cancel();await chart.backtest({});await chart.setDatafeed(null);await chart.setInterval('1m');await chart.ready;chart.screenshot();chart.destroy();
});

test('initial ResizeObserver delivery does not redraw a painted pane; a resized host redraws once',async()=>{
 const f=fixture();f.chart.setData(rows);await f.frame();
 const barrier=f.frames.size;f.win.deliverResize();assert.equal(f.frames.size,barrier);
 f.chart.element.clientWidth-=40;f.win.deliverResize();f.win.deliverResize();assert.equal(f.frames.size,barrier+1);
 await f.frame();assert.equal(f.chart.element.shadowRoot.getElementById('first-chart-canvas').lumenFoundationView.width,1364);
 f.chart.destroy();
});

test('sixteen panes share a post-render task and workspace import, with independent plots',async()=>{
 const f=fixture(),tasks=[],charts=[f.chart];
 f.win.scheduler={postTask(callback){tasks.push(callback);}};
 for(let i=1;i<16;i++)charts.push(f.mount(f.container,{initialPanes:[]}));
 for(const chart of charts)chart.setData(rows);
 const ready=Promise.all(charts.map(chart=>chart.ready));
 await f.frame();
 assert.equal(tasks.length,1);
 assert.equal(f.loads,0);
 tasks.shift()();
 await ready;
 assert.equal(f.loads,1);
 const plots=charts.map(chart=>chart.element.shadowRoot.getElementById('plot'));
 assert.equal(new Set(plots).size,16);
 assert.ok(plots.every(plot=>plot.lumenView.count===rows.length));
 charts.forEach(chart=>chart.destroy());
});

test('early feature calls reach their owners in order before the first idle callback',async()=>{
 const calls=[];
 const f=fixture({},undefined,raw=>{
  raw.alerts.open=()=>calls.push('open alert');
  raw.scripts.compile=source=>calls.push(source);
  raw.searchSymbols=query=>calls.push(query);
 });
 const results=Promise.all([f.chart.alerts.open(),f.chart.scripts.compile('compile script'),f.chart.searchSymbols('find feed')]);
 assert.deepEqual(calls,[]);
 await f.frame();await f.frame();await results;
 assert.deepEqual(calls,['open alert','compile script','find feed']);
 f.chart.destroy();
});

test('prepaint replacement follows the live default and retains an explicit end index',async()=>{
 const row=i=>({time:Date.UTC(2025,10,1,12,i),open:100+i,high:102+i,low:99+i,close:101+i,volume:5});
 const original=Array.from({length:160},(_,i)=>row(i));
 const replacement=[row(-1),...original,row(160)];
 for(const historical of [false,true]){
  const f=fixture();
  try{
   f.chart.setData(original,'TEST');
   if(historical)f.chart.setVisibleRange({bars:30,end:60});
   f.chart.setData(replacement,'TEST',{preserveView:true});
   await f.frame();
   const view=f.chart.element.shadowRoot.getElementById('first-chart-canvas').lumenFoundationView;
   assert.equal(f.loads,0);
   assert.equal(view.count,162);
   assert.equal(view.span,historical?30:90);
   assert.equal(view.end,historical?60:162);
   assert.equal(view.lastTime,historical?replacement[59].time:Date.UTC(2025,10,1,14,40));
   assert.equal(view.priceText,historical?'159.00':'261.00');
  }finally{f.chart.destroy();}
 }
});
