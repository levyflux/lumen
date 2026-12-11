import test from 'node:test';import assert from 'node:assert/strict';
import {createKinetic,flickVelocity} from '../src/kinetic.mjs';
import {panWindow,drawCandles,collectCandleProtection} from '../src/chart-series.mjs';
import {APPEARANCE_DEFAULTS,appearanceOptions,readAppearance,saveAppearance,migrateAppearance} from '../src/appearance-options.mjs';
import {heikinAshi,createAppearanceRenderer} from '../src/appearance-renderer.mjs';
import {mountChartAppearance} from '../src/chart-appearance.mjs';
import {countingContext} from '../tools/draw-count.mjs';import {createCountingDOM} from '../tools/dom-count.mjs';
import {createCoordinateMap} from '../src/drawing-model.mjs';
import {validateCommand,createAgentExecutor} from '../src/agent-commands.mjs';

test('16-step mouse pans land at exact pixel/slot displacement for slow and event-batched delivery, with bounds and span preserved',()=>{
 for(const cadence of [2,8,16,32])for(const delta of [-300,300]){
  const s={count:300,span:44,end:180,width:620,margin:3},slot=s.width/(s.span+3),origin=s.end;let time=0,seq=0;const frames=new Map(),api=createKinetic({read:()=>s,pan:end=>s.end=end,zoom(){},allowed:()=>true,request:fn=>{frames.set(++seq,fn);return seq;},cancel:id=>frames.delete(id),now:()=>time});
  api.input('start',0,'mouse');for(let i=1;i<=16;i++){time+=cadence;api.input('move',delta*i/16);s.end=panWindow({count:s.count,end:origin,span:s.span,deltaX:delta*i/16,slotWidth:slot});}api.input('end');
  assert.equal(s.end,Math.max(44,Math.min(300,Math.round(origin-delta/slot))));assert.equal(s.span,44);assert.equal(frames.size,0);assert.equal(api.active,false);
 }
});
test('genuine accelerating mouse flicks and brisk touch releases coast; stale/slow/reduced motion do not',()=>{
 const drag={startX:0,startTime:0,pointerType:'mouse',samples:[{x:20,time:100},{x:100,time:120},{x:180,time:140}]};assert.equal(flickVelocity(drag,140),2);assert.equal(flickVelocity(drag,240),0);
 assert.equal(flickVelocity({...drag,pointerType:'touch',samples:[{x:0,time:0},{x:60,time:40}]},40),1.5);
 assert.equal(flickVelocity({...drag,samples:[{x:150,time:100},{x:180,time:140}]},140),0);
 let time=0,id=0;const q=new Map(),s={count:300,span:44,end:180,width:620,margin:3};let allowed=true;
 const api=createKinetic({read:()=>s,pan:end=>s.end=end,zoom(){},allowed:()=>allowed,request:fn=>{q.set(++id,fn);return id;},cancel:i=>q.delete(i),now:()=>time});
 for(const reduced of [false,true]){allowed=!reduced;api.input('start',0,'mouse');for(const p of drag.samples){time=p.time;api.input('move',p.x);}api.input('end');assert.equal(q.size,reduced?0:1);api.input('stop');time=0;assert.equal(q.size,0);}
});
test('appearance patches validate every section without mutating defaults, and report clear option paths',()=>{
 const next=appearanceOptions({symbol:{style:'hollow',upBody:'#00ff00'},scales:{mode:'log'},wallet:{whaleUsd:25000},canvas:{fontSize:14}});assert.equal(next.symbol.style,'hollow');assert.equal(next.symbol.downBody,null);assert.equal(APPEARANCE_DEFAULTS.symbol.style,'candles');assert.equal(appearanceOptions({},next).wallet.whaleUsd,25000);
 for(const bad of [{x:{}},{canvas:{fontSize:15}},{canvas:{fontSize:10.5}},{symbol:{body:1}},{symbol:{upBody:'url(secret)'}},{wallet:{whaleUsd:-1}},{scales:{mode:'fake'}},{scales:null},JSON.parse('{"__proto__":{}}')])assert.throws(()=>appearanceOptions(bad),/appearance\./);
});
test('versioned per-card persistence round-trips and migrates v1 without overwriting unrelated scopes',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 saveAppearance(store,'spot',appearanceOptions({scales:{mode:'log'}}));saveAppearance(store,'perp',appearanceOptions({symbol:{style:'bars'}}));assert.equal(readAppearance(store,'spot').scales.mode,'log');assert.equal(readAppearance(store,'perp').symbol.style,'bars');assert.equal(JSON.parse(m.get('spot')).version,2);
 assert.equal(migrateAppearance({version:1,appearance:{symbol:{style:'line'}}}).symbol.style,'line');assert.equal(migrateAppearance({colors:'accessible'}).symbol.upBody,null);m.set('bad','{');assert.equal(readAppearance(store,'bad'),undefined);
});
test('Heikin Ashi hand fixture uses recursive previous HA open/close, preserves volume/raw source and invalidates only on data revision',()=>{
 const bars=new Float64Array([10,14,8,12,2,12,18,10,16,3,16,17,13,14,4]),before=bars.slice(),out=heikinAshi(bars);assert.deepEqual(Array.from(out),[11,14,8,11,2,11,18,10,14,3,12.5,17,12.5,15,4]);assert.deepEqual(bars,before);
 const r=createAppearanceRenderer(appearanceOptions({symbol:{style:'heikin-ashi'}}),{clientWidth:500}),a=r.bars(bars,3,1);assert.equal(r.bars(bars,3,1),a);bars[13]=16;const b=r.bars(bars,3,2);assert.equal(a,b);assert.equal(b[13],15.5);
 const cache={},one=createAppearanceRenderer(appearanceOptions({symbol:{style:'heikin-ashi'}}),{},cache),first=one.bars(bars,3,2),two=createAppearanceRenderer(appearanceOptions({symbol:{style:'heikin-ashi',upBody:'#123456'}}),{},cache);assert.equal(two.bars(bars,3,2),first);
});
test('log/percent configuration retains optimized default candle submissions; dense custom styles remain pixel bounded',()=>{
 const bars=Float64Array.from(Array.from({length:10000},(_,i)=>[100,102,99,101+i%2,1]).flat()),v={start:0,end:10000,x:i=>i*.1,y:n=>400-Math.log(n)*40,step:.1,top:0,bottom:500};
 for(const mode of ['log','percent']){const a=countingContext(),b=countingContext(),r=createAppearanceRenderer(appearanceOptions({scales:{mode}}),{clientWidth:1000});r.candles(a.ctx,bars,v,'green','red');drawCandles(b.ctx,bars,0,10000,v.x,v.y,.1,'green','red');assert.deepEqual(a.counts,b.counts);}
 for(const style of ['hollow','bars','line','area']){const c=countingContext(),r=createAppearanceRenderer(appearanceOptions({symbol:{style}}),{clientWidth:1000});r.candles(c.ctx,bars,v,'green','red');assert.ok((c.counts.stroke||0)<=2002);assert.ok((c.counts.fillRect||0)<=1000);}
});
test('hollow rise has an outline instead of a filled body, color/toggle options affect actual canvas submissions',()=>{
 const bars=new Float64Array([10,12,9,11,1]),v={start:0,end:1,x:()=>20,y:n=>100-n,step:10,top:0,bottom:100};
 const c=countingContext('plot',{trace:true}),r=createAppearanceRenderer(appearanceOptions({symbol:{style:'hollow',upBorder:'#123456'}}),{clientWidth:200});r.candles(c.ctx,bars,v,'green','red');assert.equal(c.counts.fillRect||0,0);assert.equal(c.counts.strokeRect,1);assert.ok(c.ctx.paintCalls.some(c=>c.method==='strokeRect'&&c.strokeStyle==='#123456'));assert.equal(c.ctx.strokeStyle,'#000000');
 const noBorder=countingContext(),noOutline=createAppearanceRenderer(appearanceOptions({symbol:{style:'hollow',border:false}}),{clientWidth:200});noOutline.candles(noBorder.ctx,bars,v,'green','red');assert.equal(noBorder.counts.strokeRect||0,0);
 const hidden=countingContext(),off=createAppearanceRenderer(appearanceOptions({symbol:{body:false,border:false,wick:false}}),{clientWidth:200});off.candles(hidden.ctx,bars,v,'green','red');assert.equal(hidden.counts.fillRect||0,0);assert.equal(hidden.counts.stroke||0,0);
});
test('indexed/percent/UTC 12h labels, invert coordinate round trip and hidden chips preserve genuine data values',()=>{
 const r=createAppearanceRenderer(appearanceOptions({scales:{mode:'indexed',timeFormat:'12h',lastPrice:'off',indicatorChips:false}}),{});assert.equal(r.axis(110,100,String),'110.00');assert.equal(r.axis(110,0,String),'—');assert.equal(r.time(Date.UTC(2026,0,1)), '12:00 AM');
 const p=createAppearanceRenderer(appearanceOptions({scales:{mode:'percent'}}),{});assert.equal(p.axis(110,100,String),'10.00%');
 const rows=[{kind:'price',value:110},{kind:'indicator-price',value:105},{kind:'crosshair-price',value:110}];assert.deepEqual(r.chips(rows,100,String).map(r=>r.kind),['crosshair-price']);assert.equal(rows[0].value,110);
 const map=createCoordinateMap({times:[0,60000],step:10,top:200,bottom:0,low:100,high:200,scale:Math.log,unscale:Math.exp});const point=[30000,150],pixel=map.project(point),back=map.unproject(pixel);assert.ok(Math.abs(back[1]-150)<1e-10);assert.equal(back[0],30000);assert.ok(map.project([0,100]).y<map.project([0,200]).y);
});
test('actual dialog live preview cancels without persistence, OK saves, Reset previews defaults and scope survives remount',async()=>{
 const contexts=[],dom=createCountingDOM(contexts,countingContext),m=new Map();dom.doc.defaultView.localStorage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const api=mountChartAppearance({root:dom.doc,body:dom.doc.body,canvas:dom.node('plot'),key:'spot',redraw(){},onScale(){}});
 assert.throws(()=>api.applyOptions({bad:{}}),/Expected \{appearance\}/);
 await api.open();const dialog=dom.doc.body.querySelector('.appearance-dialog'),tab=dialog.querySelector('[data-settings-tab=symbol]');tab.onkeydown({key:'ArrowRight',preventDefault(){}});assert.equal(dialog.querySelector('[data-settings-tab=status]').getAttribute('aria-selected'),'true');dialog.querySelector('[data-settings-tab=status]').onkeydown({key:'Home',preventDefault(){}});const confirm=dialog.querySelector('[data-settings-ok]');confirm.focus();dialog.onkeydown({key:'Tab',shiftKey:false,preventDefault(){},stopPropagation(){}});assert.equal(dom.doc.activeElement.getAttribute('aria-label'),'取消并关闭');let input=dom.doc.body.querySelector('[data-appearance-field="symbol.style"]');input.value='hollow';input.oninput();assert.equal(api.view.options.symbol.style,'hollow');assert.equal(m.size,0);
 dom.doc.body.querySelector('[data-settings-cancel]').click();assert.equal(api.view,undefined);assert.equal(m.size,0);
 await api.open();input=dom.doc.body.querySelector('[data-appearance-field="symbol.style"]');input.value='area';input.oninput();dom.doc.body.querySelector('[data-settings-ok]').click();assert.equal(readAppearance(dom.doc.defaultView.localStorage,'spot').symbol.style,'area');
 await api.open();dom.doc.body.querySelector('[data-settings-reset]').click();assert.equal(api.view,undefined);dom.doc.body.querySelector('[data-settings-cancel]').click();assert.equal(api.view.options.symbol.style,'area');
 await api.open();input=dom.doc.body.querySelector('[data-appearance-field=\"symbol.style\"]');input.value='hollow';input.oninput();assert.throws(()=>api.applyOptions({appearance:{canvas:{fontSize:99}}}));assert.ok(dom.doc.body.querySelector('.appearance-dialog'));assert.equal(api.view.options.symbol.style,'hollow');api.applyOptions({appearance:{canvas:{fontSize:12},scales:{mode:'log'}}});assert.equal(dom.node('log-short').getAttribute('aria-pressed'),'true');assert.equal(dom.doc.body.querySelector('.appearance-dialog'),null);assert.equal(api.view.options.symbol.style,'area');assert.equal(api.view.options.canvas.fontSize,12);api.destroy();
 const restored=mountChartAppearance({root:dom.doc,body:dom.doc.body,canvas:dom.node('plot'),key:'spot',redraw(){},onScale(){}});assert.equal(restored.view.options.symbol.style,'area');restored.destroy();
});
test('agent setAppearance strictly validates fields, invokes only the supported API and respects readOnly',async()=>{
 assert.equal(validateCommand({cmd:'setAppearance',appearance:{symbol:{style:'hollow'}}}).ok,true);const invalid=validateCommand({cmd:'setAppearance',appearance:{canvas:{fontSize:99}}});assert.equal(invalid.ok,false);assert.match(invalid.error.path,/fontSize/);
 let count=0;const chart={ready:Promise.resolve(),async applyOptions(o){count++;assert.equal(o.appearance.scales.mode,'log');}};
 const writable=createAgentExecutor({chart,state:()=>({})}),readonly=createAgentExecutor({chart,state:()=>({}),readOnly:true});assert.equal((await writable({cmd:'setAppearance',appearance:{scales:{mode:'log'}}})).ok,true);assert.equal((await readonly({cmd:'setAppearance',appearance:{scales:{mode:'log'}}})).error.code,'READ_ONLY');assert.equal(count,1);
});

test('displayed HA/inverted candles reserve their actual bodies and ordered wick bounds',()=>{
 const ha=heikinAshi(new Float64Array([10,14,8,12,1])),recent=[],candles=[];collectCandleProtection(ha,0,1,1,()=>10,v=>v,20,1,14,recent,candles);assert.equal(candles[0].top,10);assert.equal(candles[0].bottom,12);assert.equal(candles[1].top,8);assert.equal(candles[1].bottom,14);assert.equal(candles[0].right-candles[0].left,16);assert.equal(recent.length,1);
});

test('appearance gradient reuses its native resource until dimensions, DPR or inherited panel color changes',()=>{
 let d=1,gradients=0;const ctx={getTransform:()=>({a:d}),createLinearGradient(){gradients++;return {addColorStop(){}};},fillRect(){}},r=createAppearanceRenderer(appearanceOptions({canvas:{background:'gradient'}}),{});
 r.background(ctx,500,300,'#111111');r.background(ctx,500,300,'#111111');assert.equal(gradients,1);d=2;r.background(ctx,500,300,'#111111');assert.equal(gradients,2);r.background(ctx,500,300,'#ffffff');assert.equal(gradients,3);r.background(ctx,600,300,'#ffffff');assert.equal(gradients,4);
});
