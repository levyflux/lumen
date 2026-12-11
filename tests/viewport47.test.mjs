import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCoordinateMap,fractionAtTime} from '../src/drawing-model.mjs';
import {candleProtection} from '../src/candle-protection.mjs';
import {collectCandleProtection} from '../src/chart-series.mjs';
import {mountLayoutUI} from '../src/layout-ui.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext} from '../tools/draw-count.mjs';

test('sequential and out-of-order projections agree with interpolation across market gaps',()=>{
 const times=Float64Array.of(100,110,120,320,330,340),options={times,left:-21,step:6,top:65,bottom:2,low:1,high:20,intervalMs:10,scale:Math.log,unscale:Math.exp};
 const map=createCoordinateMap(options);
 for(const t of [110,120,320,330,340,100,320,210,80,360,110,120]){
  const result=map.project([t,3]);
  assert.equal(result.x,-21+(fractionAtTime(times,t,10)+.5)*6);
  assert.equal(result.y,2-Math.log(3)/Math.log(20)*(2-65));
 }
});

test('unread candle geometry costs three projections and remains a snapshot after an in-place tick',()=>{
 const bars=Float64Array.from({length:300*5},(_,i)=>100+(i%9)),x=i=>i*3+.25;
 let projected=0;const y=n=>{projected++;return 300-n;};
 const a=candleProtection(bars,50,210,160,x,y,3,1.5,10,0,false);
 assert.equal(projected,6);
 const expected=[],recent=[];
 collectCandleProtection(bars,50,210,160,x,y,3,1.5,10,recent,expected);
 assert.deepEqual(a.recent,recent);
 bars[200*5]=222;
 const b=candleProtection(bars,50,210,160,x,y,3,1.5,10,1,false);
 assert.deepEqual(a.candles,expected);
 assert.equal(a.candles,a.candles);
 assert.notDeepEqual(b.candles,expected);
 const eager=candleProtection(bars,50,210,160,x,y,3,1.5,10,1,true);
 assert.deepEqual(eager.candles,b.candles);
});

test('direct workspace excludes standalone demo setup and the layout dialog loads on demand',async()=>{
 const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
 const {outputs}=JSON.parse(await read('dist/.build/bundle-metafile.json'));
 const workspace=Object.keys(outputs).find(key=>outputs[key].entryPoint==='post-paint:workspace');
 assert.doesNotMatch(await read(workspace),/\.buffer\(\)|Orbit|Moss/);
 const menu=Object.keys(outputs).find(key=>outputs[key].entryPoint==='src/layout-dialogs.mjs');
 assert.ok(menu);
 assert.ok(outputs['dist/direct-layout.mjs'].imports.some(i=>i.kind==='dynamic-import'&&i.path===menu));
});

test('the latest layout menu click wins during loading and teardown cancels a pending open',async()=>{
 const {doc}=createCountingDOM([],countingContext);
 doc.defaultView.matchMedia=()=>({matches:false});
 const root=doc.createElement('section'),toolbar=doc.createElement('nav');root.append(toolbar);
 toolbar.append(doc.createElement('output'));
 const mount=()=>mountLayoutUI({root,toolbar,container:root,api:{refreshVisibility(){},state:{sync:{}},panes:[]}});
 const ui=mount();await Promise.all([ui.picker(),ui.transfer()]);
 const dialogs=root.querySelectorAll('dialog');
 assert.equal(dialogs.length,1);assert.equal(dialogs[0].getAttribute('aria-label'),'布局与绘图导入导出');
 ui.destroy();const another=mount(),pending=another.transfer();another.destroy();await pending;
 assert.equal(root.querySelectorAll('dialog').length,0);
});

test('a same-size update after a data-bearing foundation paint starts handoff without another frame',async()=>{
 const {createFirstChartMount}=await import('../src/first-chart-runtime.mjs');
 const {doc,frames}=createCountingDOM([],countingContext),win=doc.defaultView,tasks=[];
 win.location={pathname:'/handoff'};win.CustomEvent=CustomEvent;
 win.ResizeObserver=class{observe(){}disconnect(){}};
 win.scheduler={postTask:fn=>tasks.push(fn)};
 win.matchMedia=()=>({matches:false});
 const make=doc.createElement.bind(doc);
 doc.createElement=tag=>{
  const el=make(tag);el.clientWidth=800;el.clientHeight=600;
  el.attachShadow=()=>el.shadowRoot=make('section');
  return el;
 };
 let loads=0,release;
 const mount=createFirstChartMount(()=>{loads++;return new Promise(resolve=>release=resolve);});
 const chart=mount(make('div'),{initialPanes:[]});
 const bar={time:1000,open:10,high:11,low:9,close:10,volume:1};
 chart.setData([bar]);const ready=chart.ready;
 for(const [id,render] of [...frames]){frames.delete(id);render();}
 assert.equal(loads,0);
 chart.update({...bar,close:11});
 assert.equal(frames.size,1);
 tasks.shift()();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(loads,1);assert.equal(chart.element.dataset.lumenPhase,'foundation');
 chart.destroy();release({});
 await assert.rejects(ready,/destroyed/i);
});
