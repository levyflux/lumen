import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {runDrawCount,countingContext} from '../tools/draw-count.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {createPlotStyle,observePlotLegend} from '../src/render-cache.mjs';
import {createAppearanceRenderer} from '../src/appearance-renderer.mjs';
import {appearanceOptions} from '../src/appearance-options.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));

for(const embedded of [true,false]){
  test('10k pan reuses theme tokens and legend offsets in '+(embedded?'embedded':'standalone')+' draw',async()=>{
    let offsets=0,tokens=0,layouts=0;
    const result=await runDrawCount(root,{candles:10000,visible:180,trades:0,
      prepareFrame(s,{doc,node}){
        s.embedded=embedded;
        if(!embedded)s.ma=true; // Three overlays exercise the wrapped legend reserve.
        doc.defaultView.ResizeObserver=class{observe(){} disconnect(){}};
        const style=doc.defaultView.getComputedStyle;
        doc.defaultView.getComputedStyle=s.getComputedStyle=el=>{
          const declaration=style(el);
          return {getPropertyValue(name){tokens++;return declaration.getPropertyValue(name);}};
        };
        for(const [id,key] of [['chart-legend','offsetTop'],['chart-legend','offsetHeight'],['study-values','offsetHeight']]){
          Object.defineProperty(node(id),key,{get(){offsets++;return 20;}});
        }
        const layout=s.indicatorPaneLayout;
        s.indicatorPaneLayout=(...args)=>{layouts++;return layout(...args);};
      },
      beforeRedraw(){
        assert.ok(tokens>0);assert.equal(layouts,1);
        if(!embedded)assert.ok(offsets>0);
        offsets=tokens=layouts=0;
      }
    });
    assert.equal(result.dom.reads.getComputedStyle??0,0);
    assert.equal(tokens,0);assert.equal(offsets,0);assert.equal(layouts,0);
  });
}

test('extras-off zoom paints the new range and publishes its bounds in the same frame',async()=>{
  let state;
  const r=await runDrawCount(root,{candles:10000,visible:180,trades:0,
    prepareFrame(s){
      state=s;s.fx=null;
      s.appearance.view=createAppearanceRenderer(appearanceOptions({
        status:{symbol:false,ohlc:false,change:false,indicators:false,volume:false},
        scales:{lastPrice:'value',indicatorChips:false},canvas:{watermark:false}
      }),s.canvas);
    },
    beforeRedraw(s){s.span=100;}
  });
  assert.equal(r.dom.reads.getComputedStyle??0,0);
  const view=state.canvas.lumenView;
  assert.equal(view.span,100);assert.equal(Number(state.plotStack.dataset.visibleCandles),100);
  assert.equal(Number(state.plotStack.dataset.plotBottom),view.bottom);
  assert.equal(state.$('range-date').textContent,state.getTimeWindow(view.start,view.end,view.plotWidth,0).dates);
});

test('body theme, inherited host style and media changes reach the next candle paint',async()=>{
  for(const trigger of ['theme','host','media']){
    let state,ink='before',deliver,redraws=0,reads=0;
    const observed=new Map(),media=new Map();
    await runDrawCount(root,{candles:110,visible:90,trades:0,scenario:'idle',
      prepareFrame(s,{doc}){
        const css=doc.defaultView.getComputedStyle(doc.body);
        state=s;s.fx=null;s.tradeLayer=null;s.schedule=()=>redraws++;
        doc.defaultView.MutationObserver=class{
          constructor(callback){deliver=callback;}
          observe(node,options){observed.set(node,options.attributeFilter);}
        };
        doc.defaultView.matchMedia=query=>{
          const events=new EventTarget();media.set(query,events);return events;
        };
        doc.defaultView.getComputedStyle=s.getComputedStyle=()=>{
          reads++;return {getPropertyValue:key=>key==='--up'||key==='--down'?ink:css.getPropertyValue(key)};
        };
      },
      beforeRedraw(s,{doc}){
        assert.equal(s.canvas.lumenView.priceInk,'before');
        ink='after';redraws=reads=0;
        if(trigger==='media'){
          media.get('(prefers-color-scheme: dark)').dispatchEvent(new Event('change'));
        }else{
          const node=trigger==='theme'?s.body:doc.host,attributeName=trigger==='theme'?'data-theme':'style';
          assert.ok(observed.get(node)?.includes(attributeName));
          if(trigger==='host')node.style.setProperty('--up',ink);
          else node.dataset.theme='b';
          deliver([{target:node,attributeName}]);
        }
        assert.ok(redraws>0);
      }
    });
    assert.equal(reads,1);
    assert.equal(state.canvas.lumenView.priceInk,'after');
  }
});

test('pending synchronous theme edits and explicit appearance invalidation refresh the snapshot',()=>{
  const {doc}=createCountingDOM([],countingContext);
  const win=doc.defaultView;
  let pending=[],ink='first',reads=0,disconnected=false;
  win.MutationObserver=class{
    observe(){} takeRecords(){return pending.splice(0);} disconnect(){disconnected=true;}
  };
  win.getComputedStyle=()=>{reads++;return {getPropertyValue:()=>ink};};
  const theme=createPlotStyle(doc.body,()=>{});
  assert.equal(theme.read().color('study-1'),'first');
  ink='preview';theme.invalidate();
  assert.equal(theme.read().fullPalette[4],'preview');
  pending.push({target:doc.host,attributeName:'style'});ink='screenshot';
  theme.flush();assert.equal(theme.read().colors.up,'screenshot');
  assert.equal(reads,3);
  theme.destroy();assert.ok(disconnected);
});

test('wrapped standalone legend and disappearing summary update offsets on resize delivery',()=>{
  const {doc,node}=createCountingDOM([],countingContext);
  let resized,scheduled=0;
  const observed=[];
  doc.defaultView.ResizeObserver=class{
    constructor(callback){resized=callback;} observe(el){observed.push(el);} disconnect(){}
  };
  const legend=node('chart-legend'),summary=node('study-values');
  legend.offsetTop=10;legend.offsetHeight=42;summary.offsetHeight=18;
  const bounds=observePlotLegend(doc,()=>scheduled++);
  assert.deepEqual(observed,[legend,summary]);
  assert.deepEqual(bounds.read(),{top:10,height:42,summary:true});
  resized();assert.equal(scheduled,0);
  legend.offsetHeight=67;summary.offsetHeight=0;resized();
  assert.equal(scheduled,1);assert.deepEqual(bounds.read(),{top:10,height:67,summary:false});
  legend.offsetTop=6;bounds.invalidate();assert.equal(bounds.read().top,6);
  bounds.destroy();
});
