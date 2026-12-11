import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {runDrawCount,countingContext} from '../tools/draw-count.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {mountEffects} from '../src/effects.mjs';
import {watchDrawingFlyout} from '../src/drawing-ui-layout.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));

test('actual idle frames issue no DOM writes or effect/portrait/anchor canvas submissions at narrow and wide ranges',async()=>{
 for(const visible of [90,2000]){
  const r=await runDrawCount(root,{visible,trades:2000,scenario:'idle'});
  assert.deepEqual(r.dom.writes,{});assert.equal(r.dom.reads.getAnimations||0,0);assert.equal(r.rafPending,0);
  for(const [name,calls]of Object.entries(r.byCanvas))if(name!=='plot')assert.deepEqual(calls,{},name);
 }
});
test('panned wide view bounds DOM mutations and keeps the accessible fill count/real member indices without eager receipt indexing',async()=>{
 const r=await runDrawCount(root,{visible:2000,trades:10000,inspect:true}),m=r.dom.scopes.markers;
 assert.ok(m.style<=90);assert.ok(m.dataset<=45);assert.ok(m.title<=45);assert.equal(m.replaceChildren||0,0);assert.equal(m.className||0,0);assert.equal(r.dom.reads.getAnimations||0,0);
 assert.equal(r.byCanvas['trade-anchors']?.stroke||0,0);assert.ok(r.integrity.length>50);
 for(const g of r.integrity){assert.ok(g.lazyMembers&&g.lazyPoints);assert.deepEqual(Array.from(g.points),Array.from(g.keys));assert.deepEqual(Array.from(g.members),Array.from({length:g.keys.length},(_,i)=>i));assert.equal(Number(g.count),g.keys.length);assert.ok(g.aria.includes(g.keys.length+' 笔成交'));}
});

function effectFixture(){
 const contexts=[],dom=createCountingDOM(contexts,label=>countingContext(label,{trace:true}),{reduced:false}),{doc,node}=dom;
 const api=mountEffects({root:doc,body:doc.body,canvas:node('plot'),settings:{effects:true,animations:true},scope:'unit',onChange(){}});
 const view={span:90,start:0,end:100,count:100,intervalMs:60000,plotWidth:1528,top:8,bottom:700,protectedRects:[],tags:[],markersVisible:true,markersFaded:false,priceText:'100.00',priceInk:'#089981'};
 return {contexts,dom,api,view,reset(){contexts.forEach(c=>c.reset());dom.reset();},sum(key){return contexts.reduce((n,c)=>n+(c.counts[key]||0),0);}};
}
test('static vignette is cached; idle skips painting, changed protection cuts fresh holes, and size invalidates physical bitmap',()=>{
 const f=effectFixture();f.api.frame(f.view,undefined,100);assert.equal(f.sum('createLinearGradient'),1);f.reset();
 f.api.frame({...f.view,protectedRects:[]},undefined,100);assert.equal(f.sum('drawImage'),0);assert.deepEqual(f.dom.stats.writes,{});
 const hole={left:40,right:90,top:50,bottom:80,kind:'drawing'};f.api.frame({...f.view,protectedRects:[hole]},undefined,100);
 assert.equal(f.sum('drawImage'),1);assert.equal(f.sum('createLinearGradient'),0);
 const overlay=f.contexts.find(c=>c.label==='lumen-effects');assert.ok(overlay.ctx.traceCalls.some(c=>c[0]==='clearRect'&&c.slice(1).join(',')==='39,49,52,32'));
 f.reset();f.dom.node('plot').clientWidth=1200;f.api.frame({...f.view,plotWidth:1128},undefined,100);assert.equal(f.sum('createLinearGradient'),1);
 f.reset();f.api.configure({effects:false});f.reset();f.api.frame(f.view,undefined,100);assert.equal(f.sum('drawImage'),0);
 f.api.configure({effects:true});assert.equal(f.sum('drawImage'),1);f.api.destroy();assert.equal(f.dom.frames.size,0);
});
test('wide effect frames do not repeatedly enumerate subtree animations; returning narrow repaints once',()=>{
 const f=effectFixture();f.api.frame({...f.view,span:2000},undefined,100);f.reset();
 for(let i=0;i<120;i++)f.api.frame({...f.view,span:2000},undefined,100);
 assert.deepEqual(f.dom.stats.writes,{});assert.equal(f.dom.stats.reads.getAnimations||0,0);assert.equal(f.sum('drawImage'),0);assert.equal(f.dom.frames.size,0);
 f.api.frame(f.view,undefined,100);assert.equal(f.sum('drawImage'),1);f.api.destroy();
});
test('a newly appended bar invalidates the old latest-window glow even when its price is unchanged',()=>{
 const f=effectFixture(),v={...f.view,tags:[{kind:'price',left:1528,right:1600,top:200,bottom:218}],protectedRects:[{kind:'last-price-band',left:0,right:1600,top:203,bottom:215}]};
 f.api.frame(v,undefined,100);assert.ok(f.sum('stroke')>0);f.reset();
 f.api.frame({...v,count:101},undefined,100);assert.equal(f.sum('drawImage'),1);assert.equal(f.sum('stroke'),0);f.reset();
 f.api.frame({...v,count:101},undefined,100);assert.equal(f.sum('drawImage'),0);f.api.destroy();
});
test('frozen visible pulses/price flashes still draw while portrait sprites and texture are reused',async()=>{
 const pulse=await runDrawCount(root,{visible:90,trades:2000,scenario:'pulse',reduced:false});
 assert.ok(pulse.total.arc>0);assert.ok(pulse.total.drawImage>0);assert.equal(pulse.total.createLinearGradient||0,0);assert.equal(pulse.rafPending,0);
 const price=await runDrawCount(root,{visible:90,trades:2000,scenario:'price',reduced:false});assert.ok(price.total.drawImage>0);assert.equal(price.total.createLinearGradient||0,0);assert.equal(price.rafPending,0);
});

test('flyout follows absolute legend row growth, new rows, hidden rows and viewport changes; closed observers stay idle',()=>{
 const frames=new Map(),observed=[],observers=[];let seq=0,blocked=0;
 class Observer{constructor(cb){this.cb=cb;this.closed=false;observers.push(this);}observe(n){observed.push(n);}disconnect(){this.closed=true;}}
 const win={ResizeObserver:Observer,MutationObserver:Observer,requestAnimationFrame:f=>{frames.set(++seq,f);return seq;},cancelAnimationFrame:i=>frames.delete(i),getComputedStyle:()=>({visibility:'visible'})};
 const rect=(left,top,right,bottom)=>({left,top,right,bottom,width:right-left,height:bottom-top});
 const legend={r:rect(8,8,300,70),getBoundingClientRect(){return this.r;}},row={r:rect(8,96,300,120),getBoundingClientRect(){return this.r;}},rows=[legend,row],parent={getBoundingClientRect:()=>rect(0,0,500,400)},menu={style:{},getBoundingClientRect:()=>rect(0,0,166,70)},canvas={ownerDocument:{defaultView:win},clientWidth:500,clientHeight:400};
 const api=watchDrawingFlyout({root:{querySelectorAll:s=>s.includes('.legend-row')?rows:[legend]},parent,menu,button:{getBoundingClientRect:()=>rect(0,90,32,118)},canvas,getView:()=>({width:canvas.clientWidth}),onBlocked:()=>blocked++});
 assert.equal(api.update(),true);assert.ok(Number.parseFloat(menu.style.top)>=row.r.bottom+4);assert.equal(menu.style.left,'36px');
 const flush=()=>{const held=[...frames.values()];frames.clear();held.forEach(f=>f());};
 row.r=rect(8,96,300,180);observers[0].cb();observers[0].cb();assert.equal(frames.size,1);flush();assert.ok(Number.parseFloat(menu.style.top)>=184);
 const added={r:rect(8,180,300,210),getBoundingClientRect(){return this.r;}};rows.push(added);observers[1].cb();flush();assert.ok(observed.includes(added));assert.ok(Number.parseFloat(menu.style.top)>=214);
 row.r=added.r=rect(0,0,0,0);canvas.clientWidth=390;observers[0].cb();flush();assert.equal(menu.style.top,'90px');assert.ok(Number.parseFloat(menu.style.left)+166<=390);
 canvas.clientHeight=60;observers[0].cb();flush();assert.equal(blocked,1);
 api.destroy();observers[0].cb();assert.equal(frames.size,0);assert.equal(api.update(),false);assert.ok(observers.every(o=>o.closed));assert.equal(blocked,1);
});
