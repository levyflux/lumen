import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {runDrawCount} from '../tools/draw-count.mjs';
import {createPluginHost} from '../src/plugins.mjs';
import {createOverlayLayer} from '../src/plugin-overlays.mjs';
import {createProtectedRectRegistry} from '../src/protected-rects.mjs';
import {createUIRectCache} from '../src/render-cache.mjs';
import {createIndicatorCollection} from '../src/indicator-registry.mjs';
import {mountAlertControls} from '../src/alert-controls.mjs';
import {createDrawingBook} from '../src/drawings.mjs';
import {mountPaperLines,paperLabelBox} from '../src/paper-lines.mjs';
import {createPaperEngine} from '../src/paper-engine.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
for(const change of ['first install','position replacement','drawing tool'])test('paper SL uses this draw after '+change,async()=>{
  let lines,plugins,button,state,expand,draws=0,scheduled=0;
  const engine=createPaperEngine();
  await runDrawCount(root,{candles:90,visible:60,trades:0,scenario:'idle',
    prepareFrame(s,{doc,node}){
      state=s;s.canvas.clientWidth=s.plotScroll.clientWidth=390;
      s.canvas.clientHeight=s.plotScroll.clientHeight=550;s.body.dataset.mobile='true';
      // On the short chart the bottom-pane legend occupies the future SL location.
      let legend={left:0,right:390,top:change==='drawing tool'?45:480,bottom:change==='drawing tool'?65:510,kind:'legend'};
      s.uiGeometry={read:()=>[legend]};
      expand=()=>{s.canvas.clientHeight=s.plotScroll.clientHeight=700;legend={...legend,top:625,bottom:650};};
      if(change==='drawing tool')node('tool').value='趋势线';
      const schedule=()=>scheduled++;
      s.protectedRegistry=createProtectedRectRegistry(schedule);
      s.overlayLayer=createOverlayLayer({registry:s.protectedRegistry,schedule,onError:e=>{throw e;}});
      plugins=createPluginHost({addOverlay:({draw},owner)=>s.overlayLayer.add({draw(ctx,v){draws++;return draw(ctx,v);}},owner)});
      lines=mountPaperLines({chart:{element:doc.body,info:{symbol:'ETH',priceScale:100},plugins},root:doc,getState:engine.state});
      const close=s.bars[(s.end-1)*5+3];engine.baseline({time:s.barTime(s.end-1),open:close,high:close,low:close,close,volume:1});
      if(change==='position replacement'){engine.place({side:'buy',quantity:1,sl:close-.1});lines.update();}
    },
    beforeRedraw(s,{doc,node}){
      // This is the first frame after the sheet closes. The last published view
      // still contains the smaller plot and its old legend and tool.
      expand();
      const {low,high}=s.canvas.lumenView.priceBounds;
      const price=Math.min(engine.state().last.close-.1,low+(high-low)*.46);
      node('tool').value='平移';draws=scheduled=0;
      if(change==='position replacement')engine.setProtection({sl:price});
      else engine.place({side:'buy',quantity:1,sl:price});
      lines.update();
      assert.ok(scheduled>0);
      button=doc.body.querySelector('[data-paper-kind=sl]');
    }
  });
  try{
    assert.equal(draws,1);
    const g=button.parentElement.geometry.find(row=>row.kind==='sl');
    assert.ok(g);assert.ok(g.y>state.canvas.lumenView.top+36&&g.y<state.canvas.lumenView.bottom-22);
    assert.equal(button.hidden,false);
    assert.equal(parseFloat(button.style.top),g.y-22);
    assert.match(button.textContent,/^SL /);
    assert.ok(state.canvas.lumenView.protectedRects.some(r=>r.kind==='paper-handle'));
    scheduled=0;lines.destroy();
    assert.equal(state.overlayLayer.count,0);assert.ok(scheduled>0);
    assert.equal(state.protectedRegistry.rects().length,0);
  }finally{plugins.destroy();}
});

test('mobile SL uses a free touch-sized interval when all preferred label positions intersect controls',()=>{
  const blocked=[{left:0,right:48,top:240,bottom:270},{left:185,right:320,top:242,bottom:264}];
  const box=paperLabelBox(320,250,8,520,blocked,true);
  assert.deepEqual(box,{left:50,right:183,top:228,bottom:272});
  assert.equal(paperLabelBox(320,250,8,520,[{left:0,right:300,top:240,bottom:260}],true),null);
});

for(const remove of [false,true])test('warm chart '+(remove?'removes':'adds')+' an indicator pane, drawing, alert and trade markers',async()=>{
  let state,key,alarm;
  function populate(s){
    const t=s.barTime(s.end-2),price=s.bars[(s.end-2)*5+3];
    key=s.indicatorCollection.add('RSI',{period:14});
    s.drawingBook.edit(0,['水平线',[t,price],[t,price]]);
    alarm=s.alerts.createAt(price,'touch',{requestNotification:false});
    s.tradeLayer.setTrades([{time:t,size:1,side:'buy',price,wallet:'A',id:'a'}]);
  }
  await runDrawCount(root,{candles:90,visible:60,trades:0,scenario:'idle',
    prepareFrame(s,{doc}){
      state=s;s.replayUntil=null;let rows;
      const collection=createIndicatorCollection({scope:'paper48e',storage:doc.defaultView.localStorage,onChange(){rows=undefined;}});
      collection.setData({bars:s.bars,length:s.count,intervalMs:s.hostInterval,time:s.barTime});
      s.indicatorCollection=collection;
      s.indicatorSnapshot=()=>({rows:rows??=collection.list()});
      s.registeredRow=id=>s.indicatorSnapshot().rows.find(row=>row.key===id);
      s.registeredDef=collection.definition;
      s.indicators=new Proxy({},{get:(_,id)=>{
        const def=collection.definition(id);
        return def?.outputs.map(o=>collection.get(id)[o.key]);
      }});
      s.drawingBook=createDrawingBook();
      s.protectedRegistry=createProtectedRectRegistry();
      s.alerts=mountAlertControls({root:doc,body:doc.body,scope:'paper48e',registry:s.protectedRegistry,
        redraw:s.schedule,formatPrice:s.formatPrice,currentPrice:()=>s.bars[(s.end-1)*5+3]});
      if(remove)populate(s);
    },
    beforeRedraw(s,{node}){
      assert.equal(s.canvas.lumenView.indicators.length,remove?1:0);
      if(remove){
        s.indicatorCollection.remove(key);s.alerts.remove(alarm.id);
        s.drawingBook.edit(0,null);s.tradeLayer.setTrades([]);
      }else populate(s);
      node('tool').value=remove?'平移':'趋势线';
    }
  });
  try{
    const v=state.canvas.lumenView,n=remove?0:1;
    assert.equal(v.indicators.length,n);assert.equal(+state.plotStack.dataset.panes||0,n);
    assert.equal(v.alerts.length,n);assert.equal(v.protectedRects.some(r=>r.kind==='alert-line'),!remove);
    assert.equal(v.drawings.length,n);assert.equal(v.tool,remove?'平移':'趋势线');
    assert.equal(v.markerPlacements.length,n);
  }finally{state.alerts.destroy();state.indicatorCollection.destroy();}
});

for(const move of [true,false])test(move?'host style changes reach the next draw before observation':'stable pan with an overlay reuses measured bounds and theme',async()=>{
  let state,cache,notifyStyle,legendTop=100,lastPlacement;
  const result=await runDrawCount(root,{candles:10000,visible:90,trades:0,
    prepareFrame(s,{doc,node}){
      state=s;
      doc.defaultView.MutationObserver=class{
        constructor(callback){this.callback=callback;}
        observe(el,options){if(el===doc.host&&options.attributeFilter.includes('data-theme'))notifyStyle=this.callback;}
        disconnect(){}
      };
      doc.defaultView.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
      const legend=node('chart-legend');
      legend.getBoundingClientRect=()=>({left:0,right:100,top:legendTop,bottom:legendTop+26,width:100,height:26});
      cache=createUIRectCache({root:doc,canvas:s.canvas,viewport:s.plotScroll,selector:'.chart-legend',onChange:s.schedule});
      s.uiGeometry=cache;
      s.overlayLayer=createOverlayLayer({registry:createProtectedRectRegistry(),schedule:s.schedule,onError:e=>{throw e;}});
      s.overlayLayer.add({draw(ctx,v){lastPlacement=v.placement;return [];}});
    },
    beforeRedraw(s,{doc}){
      assert.equal(lastPlacement.protectedRects.find(r=>r.kind==='legend').top,100);
      if(move){
        legendTop=190;
        notifyStyle([{target:doc.host,attributeName:'style'}]);
      }
    }
  });
  try{
    assert.equal(lastPlacement.protectedRects.find(r=>r.kind==='legend').top,legendTop);
    assert.equal(state.canvas.lumenView.protectedRects.find(r=>r.kind==='legend').top,legendTop);
    if(!move){
      assert.equal(result.dom.reads.getBoundingClientRect??0,0);
      assert.equal(result.dom.reads.getComputedStyle??0,0);
    }
  }finally{cache.destroy();}
});
