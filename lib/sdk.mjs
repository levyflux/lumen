import {registerIndicator,unregisterIndicator,listIndicators,loadBuiltinIndicators,subscribeIndicators,isBuiltinIndicator} from '../src/indicator-registry.mjs';
import {validateMetrics} from './market-metrics.mjs';
import {checkedCandle,checkedTrades} from '../src/data-validation.mjs';
export {validateCandleValues,checkedCandle,tradeSource,checkedTrades} from '../src/data-validation.mjs';
// Serve index.html from the same origin as the host application.
export function createChart(container,{url='/lumen/dist/index.html',label='OHLCV',height=640,volumeBasis='base',intervalMs,drawingScope}={}){
  const page=new URL(url,location.href);
  if(page.origin!==location.origin||!/^https?:$/.test(page.protocol))throw Error('Serve the chart over same-origin HTTP(S)');
  if(typeof drawingScope==='string'&&drawingScope)page.searchParams.set('drawingScope',drawingScope);
  page.hash='embed';
  const frame=document.createElement('iframe');
  frame.lumenIndicatorDefinitions=()=>listIndicators();
  frame.lumenIndicatorIsBuiltin=id=>isBuiltinIndicator(id);
  const releaseIndicators=subscribeIndicators(()=>frame.contentWindow?.lumenSyncIndicators?.());
  frame.title=label;frame.style.cssText='display:block;width:100%;border:0';frame.height=String(height);
  let ready=false,destroyed=false,reset=true,scheduled=0,rows=[],trades=[],dirtyData=true,dirtyTrades=true,currentBasis=volumeBasis,currentInterval=intervalMs;
  let metrics=null,dirtyMetrics=false;
  let candleDeltas=false,tailFrom=Infinity,tailBridge=false,stream=0,sequence=0;
  function sendSnapshot(deliver){
    if(candleDeltas){
      sequence=0;
      const count=rows.length,capacity=count+16;
      const times=new Float64Array(capacity),values=new Float64Array(capacity*5);
      for(let i=0;i<count;i++){
        const bar=rows[i], offset=i*5;
        times[i]=bar.time;
        values[offset]=bar.open;values[offset+1]=bar.high;values[offset+2]=bar.low;values[offset+3]=bar.close;values[offset+4]=bar.volume;
      }
      const snapshot={type:'lumen:snapshot',times,values,count,label,volumeBasis:currentBasis,
        intervalMs:currentInterval,resetView:reset,stream:++stream};
      if(deliver)deliver(snapshot);
      else frame.contentWindow.postMessage(snapshot,page.origin,[times.buffer,values.buffer]);
    }else{
      frame.contentWindow.postMessage({type:'lumen:data',rows,label,volumeBasis:currentBasis,
        intervalMs:currentInterval,resetView:reset},page.origin);
    }
  }
  function order(message){
    if(tailBridge){message.stream=stream;message.sequence=++sequence;}
    return message;
  }
  function flush(deliver){
    scheduled=0;
    if(!ready||destroyed)return;
    if(dirtyData){
      sendSnapshot(deliver);
      dirtyData=false;
      reset=false;
    }else if(Number.isFinite(tailFrom)){
      const message=order({type:'lumen:tail',from:tailFrom,rows:rows.slice(tailFrom)});
      const applyTail=tailBridge&&!dirtyMetrics&&!dirtyTrades&&frame.contentDocument?.defaultView?.lumenApplyTail;
      if(typeof applyTail!=='function'||!applyTail(message))frame.contentWindow.postMessage(message,page.origin);
    }
    tailFrom=Infinity;
    if(dirtyMetrics){frame.contentWindow.postMessage(order({type:'lumen:metrics',metrics}),page.origin);dirtyMetrics=false;}
    if(dirtyTrades){frame.contentWindow.postMessage(order({type:'lumen:trades',trades}),page.origin);dirtyTrades=false;}
  }
  function queue(){if(!scheduled&&!destroyed)scheduled=requestAnimationFrame(()=>flush());}
  function start(capabilities, deliver) {
    const firstReady=!ready;
    ready=true;
    candleDeltas=capabilities.candleDeltas===true;
    tailBridge=capabilities.tailBridge===true;
    reset=dirtyData=dirtyTrades=true;
    dirtyMetrics=metrics!==null;
    if ((firstReady && candleDeltas) || deliver) {
      if(scheduled)cancelAnimationFrame(scheduled);
      flush(deliver);
    } else queue();
  }
  function receive(e){
    if(e.origin===page.origin && e.source===frame.contentWindow && e.data?.type==='lumen:ready')start(e.data);
  }
  // The child registers after its controls exist. Feed it in the iframe's
  // load dispatch, once host listeners have had a chance to size the chart.
  frame.lumenOnLoad = (capabilities, deliver) => {
    const child=frame.contentDocument;
    if(!child || destroyed || typeof deliver!=='function')return false;
    frame.addEventListener('load',()=>{
      if(!destroyed && frame.contentDocument===child)start(capabilities,deliver);
    }, {once:true});
    return true;
  };
  window.addEventListener('message',receive);frame.src=page.href;container.append(frame);
  return {
    setData(input,title=label,{preserveView=false,volumeBasis=currentBasis,intervalMs=currentInterval}={}){const next=new Array(input.length);
      for(let i=0;i<input.length;i++){
        const bar=checkedCandle(input[i]);
        if(i && bar.time<=next[i-1].time)throw RangeError('Expected ordered unique timestamps');
        next[i]=bar;
      }
      const changedMarket=label!==title||currentInterval!==intervalMs||currentBasis!==volumeBasis;
      if(changedMarket){trades=[];dirtyTrades=true;if(metrics!==null){metrics={};dirtyMetrics=true;}}
      currentBasis=volumeBasis;currentInterval=intervalMs;
      reset=reset||!preserveView||changedMarket;rows=next;label=title;dirtyData=true;queue();},
    setMetrics(input){metrics=validateMetrics(input);dirtyMetrics=true;queue();},
    setTrades(input){
      const next=checkedTrades(input);
      trades=next;dirtyTrades=true;queue();
    },
    update(input){const b=checkedCandle(input),last=rows.at(-1);
      if(last&&b.time<last.time)throw RangeError('Use setData for history corrections');
      const index=last?.time===b.time?rows.length-1:rows.length;
      rows[index]=b;
      if(candleDeltas)tailFrom=Math.min(tailFrom,index);else dirtyData=true;
      queue();},
    destroy(){destroyed=true;releaseIndicators();delete frame.lumenIndicatorDefinitions;delete frame.lumenOnLoad;cancelAnimationFrame(scheduled);window.removeEventListener('message',receive);frame.remove();rows=[];}
  };
}

export {registerIndicator,unregisterIndicator,listIndicators,loadBuiltinIndicators};

export {Chart,mountLayout,registerDatafeed,unregisterDatafeed,listDatafeeds,default} from './lumen.mjs';
