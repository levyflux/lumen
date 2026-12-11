import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {runDrawCount,countingContext} from '../tools/draw-count.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {createUIRectCache} from '../src/render-cache.mjs';

function observe(doc,canvas,viewport,onChange){
  let deliver;
  doc.defaultView.ResizeObserver=class{
    constructor(callback){deliver=callback;}
    observe(){} unobserve(){} disconnect(){}
  };
  doc.defaultView.MutationObserver=class{observe(){} disconnect(){}};
  const cache=createUIRectCache({root:doc,canvas,viewport,onChange,selector:'.chart-legend'});
  return {cache,report(){deliver([canvas,viewport].map(target=>({
    target,contentRect:{width:target.clientWidth,height:target.clientHeight}
  })));}};
}

test('restoring the spot pane rebuilds OHLC and time for the same candle before hover',async()=>{
  const root=new URL('../',import.meta.url);
  const app=await readFile(new URL('src/app.js',root),'utf8');
  const frameSource=app.slice(app.indexOf('  function renderFrame(){'),app.indexOf('\n  function pan(target)'));
  let observer,render,state,info,time,readout,scheduled=false;
  const resize=width=>{
    state.plotScroll.clientWidth=state.canvas.clientWidth=width;
    observer.report();
    assert.ok(scheduled,'resize schedules the next draw');
    scheduled=false;
  };
  await runDrawCount(fileURLToPath(root),{
    candles:110,visible:90,trades:0,scenario:'idle',
    prepareFrame(s,{doc,node}){
      state=s;info=node('info');s.tradeLayer=null;s.fx=null;
      s.plotScroll.clientHeight=s.canvas.clientHeight=678;
      s.plotScroll.clientWidth=s.canvas.clientWidth=656;
      observer=observe(doc,s.canvas,s.plotScroll,()=>{scheduled=true;});
      s.uiGeometry=observer.cache;
      render=runInNewContext('('+frameSource+')',s);
    },
    beforeRedraw(){
      time=info.querySelector('time');assert.ok(time);
      readout=info.textContent;
      resize(48);render(); // Positive canvas size, but narrower than the price axis.
      assert.equal(info.textContent,'暂无行情');
      assert.equal(info.querySelector('time'),null);
      resize(656);
    }
  });
  assert.equal(state.canvas.lumenView.width,656);
  assert.equal(state.canvas.lumenView.count,110);
  assert.equal(info.querySelector('time'),time);
  assert.equal(info.textContent,readout);
  const latest=time.textContent;
  state.hover={x:275,y:180};render();
  assert.notEqual(time.textContent,latest);
  observer.cache.destroy();
});

test('a zero-size sample recovers before observer delivery and coalesced resize still requests a draw',()=>{
  const {doc,node}=createCountingDOM([],countingContext);
  const canvas=node('plot'),viewport=node('plot-scroll');
  let draws=0;
  const {cache,report}=observe(doc,canvas,viewport,()=>draws++);
  canvas.clientWidth=656;report();cache.read();
  for(const axis of ['clientWidth','clientHeight']){
    const previous=canvas[axis],key=axis==='clientWidth'?'width':'height';
    cache.invalidate();canvas[axis]=0;
    assert.equal(cache.readSize(canvas)[key],0);
    canvas[axis]=previous;
    assert.equal(cache.readSize(canvas)[key],previous);
    cache.invalidate();canvas[axis]=0;cache.readSize(canvas);
    canvas[axis]=previous;draws=0;report();
    assert.ok(draws>0);
    assert.equal(cache.readSize(canvas)[key],previous);
  }
  cache.destroy();
});
