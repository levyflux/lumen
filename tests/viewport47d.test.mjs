import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createUIRectCache} from '../src/render-cache.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext,runDrawCount} from '../tools/draw-count.mjs';

function resizeFixture(doc,canvas,viewport,onChange){
  const win=doc.defaultView,events=new EventTarget();
  let deliver;
  win.addEventListener=events.addEventListener.bind(events);
  win.removeEventListener=events.removeEventListener.bind(events);
  win.ResizeObserver=class{constructor(fn){deliver=fn;}observe(){}unobserve(){}disconnect(){}};
  win.MutationObserver=class{observe(){}disconnect(){}};
  const cache=createUIRectCache({root:doc,canvas,viewport,selector:'.chart-legend',onChange});
  const report=(node,width,height)=>({target:node,contentRect:{width,height}});
  return {cache,deliver,report,resize:()=>events.dispatchEvent(new Event('resize'))};
}

test('first mobile plot after window resize uses live pane geometry before ResizeObserver catches up',async()=>{
  let fixture,state,redraws=0;
  await runDrawCount(fileURLToPath(new URL('../',import.meta.url)),{
    candles:200,visible:60,trades:2,
    prepareFrame(s,{doc}){
      state=s;s.tradeLayer=null;s.fx=null;
      const {canvas,plotScroll}=s;
      canvas.clientHeight=plotScroll.clientHeight=349;
      fixture=resizeFixture(doc,canvas,plotScroll,()=>redraws++);
      s.uiGeometry=fixture.cache;
      fixture.deliver([fixture.report(plotScroll,1600,349),fixture.report(canvas,1600,349)]);
    },
    beforeRedraw(s){
      const {canvas,plotScroll}=s;
      canvas.clientWidth=plotScroll.clientWidth=374;
      canvas.clientHeight=plotScroll.clientHeight=483;
      s.body.dataset.mobile='true';
      redraws=0;fixture.resize();
      // Chromium can deliver just one entry from a previous layout here.
      fixture.deliver([fixture.report(canvas,374,349)]);
    }
  });
  const v=state.canvas.lumenView;
  assert.equal(v.width,374);assert.equal(v.height,483);
  assert.equal(v.top,8);
  // Compact wallet pane 104px, axis/rail 50px, volume 8% and its 7px gap.
  assert.equal(v.bottom,483-104-50-(483-104-50-8)*.08-7);
  assert.ok(v.bottom-v.top>=280);
  assert.ok(redraws>0);
  fixture.cache.destroy();
});

test('resize schedules a draw even before exclusion boxes exist and stable pan/zoom reads no client sizes',()=>{
  const {doc,node}=createCountingDOM([],countingContext);
  const viewport=node('plot-scroll'),canvas=node('plot');
  let redraws=0,reads=0,height=540,extraPaneHeight=0;
  for(const el of [viewport,canvas]){
    Object.defineProperty(el,'clientWidth',{get:()=>{reads++;return 390;}});
    Object.defineProperty(el,'clientHeight',{get:()=>{reads++;return height+(el===canvas?extraPaneHeight:0);}});
  }
  const {cache,deliver,report,resize}=resizeFixture(doc,canvas,viewport,()=>redraws++);
  deliver([report(viewport,390,540)]);assert.ok(redraws>0);
  const sample=()=>[cache.readSize(viewport).height,cache.readSize(canvas).height];
  assert.deepEqual(sample(),[540,540]);cache.read();
  reads=0;for(let i=0;i<120;i++)sample();assert.equal(reads,0);
  redraws=0;resize();assert.ok(redraws>0);
  height=480;assert.deepEqual(sample(),[480,480]);
  // A container-only change can reach the observer without a window event.
  redraws=0;height=420;deliver([report(canvas,390,420)]);
  assert.ok(redraws>0);assert.deepEqual(sample(),[420,420]);
  redraws=0;deliver([report(canvas,390,420)]);assert.equal(redraws,0);
  // The last delivered height is still 420 when a resize goes out and back.
  resize();height=460;assert.deepEqual(sample(),[460,460]);
  redraws=0;height=420;deliver([report(canvas,390,420)]);
  assert.ok(redraws>0);assert.deepEqual(sample(),[420,420]);redraws=0;
  // The pane-height CSS variable can change the canvas again in the same draw.
  extraPaneHeight=170;assert.equal(cache.readSize(canvas,true).height,590);reads=0;
  assert.deepEqual(sample(),[420,590]);assert.equal(reads,0);
  cache.destroy();resize();assert.equal(redraws,0);
});

test('a warm pan through renderFrame reuses both client boxes',async()=>{
  let reads=0,cache;
  await runDrawCount(fileURLToPath(new URL('../',import.meta.url)),{
    candles:10000,visible:160,trades:0,
    prepareFrame(s,{doc}){
      s.tradeLayer=null;s.fx=null;
      for(const el of [s.canvas,s.plotScroll]){
        for(const key of ['clientWidth','clientHeight']){
          const value=el[key];
          Object.defineProperty(el,key,{get(){reads++;return value;}});
        }
      }
      cache=resizeFixture(doc,s.canvas,s.plotScroll,()=>{}).cache;s.uiGeometry=cache;
    },
    beforeRedraw(){assert.ok(reads>=4);reads=0;}
  });
  assert.equal(reads,0);
  cache.destroy();
});
