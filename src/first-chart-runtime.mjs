import {createDecimalPriceFormatter,priceFormatter} from './price-format.mjs';
import {paintFirstChart,firstChartPaneSpace} from './first-chart-paint.mjs';
import {deferredBacktest} from './backtest-loader.mjs';
import {createFirstModels} from './first-chart-api.mjs';
import {stateCommand} from './first-chart-state.mjs';
import {createDatafeedController,intervalMilliseconds} from './datafeeds.mjs';
import {packCandles} from './candle-buffer.mjs';
import {checkedCandle,checkedTrades} from './data-validation.mjs';
import {validateMetrics} from '../lib/market-metrics.mjs';
import {createPluginHost} from './plugins.mjs';
import {validateOverlay,drawPluginOverlay} from './plugin-overlays.mjs';
import {DESIGN} from './design-tokens.mjs';

// No workspace/assets import may occur until a canvas has crossed the paint
// barrier. A post-render task leaves the browser an actual paint opportunity; hydration
// then replaces the placeholders at the same dimensions. Calls queue on that
// barrier, rather than starting a second datafeed or a second plugin setup.
export function createFirstChartMount(loadWorkspace){
 // Import once for concurrent panes; a failed local chunk can be retried.
 const renderTasks=new WeakMap(),pendingSizes=new WeakMap();
 function schedulePaint(win,measure,paint){
  let batch=pendingSizes.get(win);
  if(!batch){
   batch=new Map();pendingSizes.set(win,batch);
   batch.frame=win.requestAnimationFrame(()=>{
    pendingSizes.delete(win);
    for(const [callback,read] of batch)batch.set(callback,read());
    for(const [callback,size] of batch)callback(size);
   });
  }
  batch.set(paint,measure);
  return ()=>{
   if(batch.delete(paint)&&!batch.size&&pendingSizes.get(win)===batch){
    win.cancelAnimationFrame(batch.frame);pendingSizes.delete(win);
   }
  };
 }
 function afterRender(win,callback){
  const batch=renderTasks.get(win);
  if(batch){batch.push(callback);return;}
  const callbacks=[callback];renderTasks.set(win,callbacks);
  win.scheduler.postTask(()=>{
   renderTasks.delete(win);
   for(const run of callbacks)run();
  },{priority:'user-visible'});
 }
 let sharedWorkspace;
 const workspaceModule=doc=>sharedWorkspace??=loadWorkspace(doc).catch(error=>{sharedWorkspace=undefined;throw error;});
 return function mountChart(container,options={}){
  let {label='OHLCV',height=640,intervalMs=60000,volumeBasis='base',interval,datafeed,history,theme}=options;
  for(const key of ['effects','animations'])if(options[key]!==undefined&&typeof options[key]!=='boolean')throw TypeError('effects/animations must be boolean');
  if(options.initialPanes!==undefined&&!Array.isArray(options.initialPanes))throw RangeError('Unknown initial indicator pane');
  if(interval!==undefined)intervalMs=intervalMilliseconds(interval);
  if(theme!==undefined&&!['dark','light','default'].includes(theme))throw TypeError('Theme must be dark, light or default');
  for(const key of ['onTimeframe','onSymbolChange'])if(options[key]!==undefined&&typeof options[key]!=='function')throw TypeError(key+' must be a function');
  options={...options,markerScope:options.markerScope===undefined?(container.id||label):options.markerScope};
  const doc=container.ownerDocument,win=doc.defaultView,create=tag=>doc.createElement(tag),element=create('div'),root=element.attachShadow({mode:'open'});
  element.style.height=typeof height==='number'?height+'px':height;element.style.position='relative';element.style.overflow='hidden';element.dataset.lumenPhase='foundation';element.dataset.lumenAnimations=options.animations===false?'off':'on';
  const style=create('style');style.textContent=`:host{display:block;position:relative;contain:layout style;min-width:0;background:${DESIGN.panel};color:${DESIGN.ink};font:13px ${DESIGN.sans};font-variant-numeric:tabular-nums}*{box-sizing:border-box}header{position:absolute;inset:0 0 auto;height:32px;display:flex;align-items:center;gap:8px;padding:0 8px;border-bottom:1px solid ${DESIGN.line};overflow:hidden;white-space:nowrap}header button{background:transparent;border:0;color:inherit;font:inherit;min-height:28px}.placeholder{width:72px;height:12px;background:${DESIGN.line};border-radius:3px}.first-thumb{display:none}.first-rail{position:absolute;inset:32px auto 0 0;width:36px;border-right:1px solid ${DESIGN.line};pointer-events:none}canvas{position:absolute;left:0;top:32px;width:100%;height:calc(100% - 32px);display:block}.first-legend{position:absolute;top:42px;left:44px;font-size:12px;pointer-events:none}.first-loading{opacity:.6}@media(max-width:800px){.first-rail{display:none}.first-legend{left:8px}}@media(pointer:coarse) and (max-width:768px){.first-thumb{display:block;position:absolute;inset:auto 0 0;height:calc(52px + env(safe-area-inset-bottom,0px));border-top:1px solid ${DESIGN.line};pointer-events:none}canvas{height:calc(100% - 84px)}}`;
  const header=create('header');const title=create('button');title.type='button';title.textContent=label;title.setAttribute('aria-haspopup','dialog');title.onclick=()=>chart.searchSymbols();const tf=create('span');tf.textContent=interval||'1m';const placeholder=create('span');placeholder.className='placeholder';header.append(title,tf,placeholder);
  const rail=create('div');rail.className='first-rail';const legend=create('div');legend.className='first-legend';legend.textContent=label;const canvas=create('canvas');canvas.id='first-chart-canvas';canvas.setAttribute('aria-label','OHLC');canvas.tabIndex=0;const thumbReserve=create('div');thumbReserve.className='first-thumb';placeholder.ariaHidden=rail.ariaHidden=thumbReserve.ariaHidden='true';root.append(style,header,canvas,rail,legend,thumbReserve);container.append(element);
  let queuedTickBaseline,explicitAlertBaseline=false,commandsPending=0,commandChain=Promise.resolve(),layoutController,full,closed=false,loading=false,frame=0,barrierA=0,paintComplete=false,hydrating,historyReady=Promise.resolve(),owner,sourceNote='',scale=null,volume=true,trades=[],metrics={},manualFade=false;
  let paintedHostWidth,paintedHostHeight;
  let values=new Float64Array(80),times=new Float64Array(16),count=0,end=0,span=0,explicitRange=false,revision=0;const overlays=new Set(),toolbar=new Set(),protectedRects=new Map(),pendingCalls=[];
  let resolvePaint;const painted=new Promise(resolve=>resolvePaint=resolve);let storage;try{storage=win.localStorage;}catch{}
  const emit=(type,detail)=>owner?.emit?owner.emit(type,detail):element.dispatchEvent(new win.CustomEvent(type,{detail}));
  const error=(err,source='workspace')=>{if(!closed)emit('error',{source,message:err.message});};
  function schedule(){if(!closed&&!full&&!frame)frame=schedulePaint(win,measure,draw);}
  const decimal=createDecimalPriceFormatter();let numberFormat,formatScale;function formatPrice(value){if(scale===null)return decimal(value);if(formatScale!==scale){formatScale=scale;const precision=Math.log10(scale);numberFormat=priceFormatter(precision);}return numberFormat.format(value);}
  const models=createFirstModels({options:{label,drawingScope:options.drawingScope,markerScope:options.markerScope,walletFlow:options.walletFlow},container,storage,schedule,full:()=>full,ensure,formatPrice});
  function dataView(){return {count,times,values,end,span,intervalMs,revision};}
  function measure(){const hostWidth=element.clientWidth,hostHeight=element.clientHeight,mobile=win.matchMedia('(max-width:800px)').matches,gutter=mobile?0:36,thumb=win.matchMedia('(pointer:coarse) and (max-width:768px)').matches?Math.max(52,thumbReserve.getBoundingClientRect().height):0;return {hostWidth,hostHeight,mobile,gutter,thumb};}
  function draw({hostWidth,hostHeight,mobile,gutter,thumb}){frame=0;if(closed||full)return;const vp=Math.max(0,hostHeight-32-thumb),panes=models.panes(options.initialPanes||['EMA_PANE','RSI','MACD','STOCH','ATR','OBV']),paneLayout=firstChartPaneSpace(vp,hostWidth-gutter,panes.names,mobile,panes.isPublic);paintedHostWidth=hostWidth;paintedHostHeight=hostHeight;canvas.style.left=gutter+'px';canvas.style.width=Math.max(0,hostWidth-gutter)+'px';canvas.style.height=(vp+paneLayout.extra)+'px';const view=paintFirstChart(canvas,dataView(),{dimensions:{width:Math.max(0,hostWidth-gutter),height:vp+paneLayout.extra},volume,formatPrice,panesHeight:paneLayout.total,overlays:[...overlays].map(r=>({draw(ctx,v){try{return drawPluginOverlay(ctx,r.spec,v);}catch(e){error(e,'plugin');}}}))});if(view){canvas.lumenFoundationView=view;canvas.dataset.count=String(count);}
   if(!paintComplete&&(view||canvas.clientWidth<=0||canvas.clientHeight<=0)){paintComplete=true;
    let waitedForResize=false;
    const afterDraw=()=>{
     barrierA=0;if(closed)return;
     if(frame&&!waitedForResize&&(!view?.count||element.clientWidth!==paintedHostWidth||element.clientHeight!==paintedHostHeight)){
      waitedForResize=true;barrierA=win.requestAnimationFrame(afterDraw);return;
     }
     resolvePaint();if(!hydrating)ensure().catch(error);
    };
    // A task posted from the draw callback cannot run until the browser
    // finishes this rendering update (including other panes' rAF callbacks).
    if(win.scheduler?.postTask)afterRender(win,afterDraw);
    else barrierA=win.requestAnimationFrame(afterDraw);
   }
  }
  function ensure(){if(full)return hydrating||Promise.resolve(full);if(closed)return Promise.reject(Error('Chart is destroyed'));return hydrating??=painted.then(async()=>{
   if(closed)throw Error('Chart is destroyed');const module=await workspaceModule(doc);if(closed)throw Error('Chart is destroyed');observer.disconnect();
   // A queued redraw can carry a resize after the first data-bearing paint.
   // Adopt the current box and latest snapshot in the real workspace draw.
   const initialSize=frame?{width:element.clientWidth,height:element.clientHeight}:{width:paintedHostWidth,height:paintedHostHeight};
   if(frame)frame();frame=0;
   const bootstrap={element,initialSize,hasQueuedTicks:queuedTickBaseline!==undefined,alertBaseline:queuedTickBaseline===undefined?models.currentBaseline():queuedTickBaseline,cover:canvas,models:models.models,controller,trades,metrics,snapshot:()=>({count,times,values,label,intervalMs,volumeBasis}),range:explicitRange?{bars:span,end}:undefined,historyReady:()=>historyReady,bind:target=>{owner=target;}};
   try{full=module.mountChart(container,{...options,label,intervalMs,volumeBasis,interval:controller.interval||interval,datafeed,history,__bootstrap:bootstrap});}catch(e){owner=undefined;canvas.id='first-chart-canvas';observer.observe(element);schedule();throw e;}
   full.layout=layoutController;models.adopt(full);for(const row of overlays)row.release=installOverlay(row);for(const row of toolbar)row.release=installButton(row);for(const row of protectedRects.values())row.release=full.registerProtectedRect(row.key,row.rect);
   full.setPaneVisible('VOL',volume);if(loading)full.setLoading(true);if(sourceNote)full.setHistoryNote(sourceNote);if(manualFade)full.fadeMarkers(true);if(scale!==null)owner.setPriceScale(scale);
   for(const [method,args]of pendingCalls)full[method](...args);pendingCalls.length=0;
   await full.ready.catch(()=>{});
   if(closed)throw Error('Chart is destroyed');
   owner?.flushFirstDraw?.();
   if(root.getElementById('plot')!==canvas)canvas.remove();
   element.style.removeProperty('overflow');element.dataset.lumenPhase='ready';
   values=new Float64Array();times=new Float64Array();trades=[];metrics={};options={};datafeed=history=undefined;
   return full;
  }).catch(e=>{hydrating=undefined;if(!closed)element.dataset.lumenPhase='error';throw e;});}
  function grow(size){if(size<=times.length)return;const capacity=Math.max(size,Math.ceil(times.length*1.5)),nextTimes=new Float64Array(capacity),nextValues=new Float64Array(capacity*5);nextTimes.set(times);nextValues.set(values);times=nextTimes;values=nextValues;}
  function write(bar,i){times[i]=bar.time;const j=i*5;values[j]=bar.open;values[j+1]=bar.high;values[j+2]=bar.low;values[j+3]=bar.close;values[j+4]=bar.volume;}
  function setData(rows,title=label,opts={}){if(closed)return;if(full)return full.setData(rows,title,opts);const packed=packCandles(rows),n=packed.count,nextTimes=packed.times,nextValues=packed.values;const changed=label!==title||intervalMs!==(opts.intervalMs??intervalMs)||volumeBasis!==(opts.volumeBasis??volumeBasis);if(label!==title&&count)models.walletFlow.clear();label=title;intervalMs=opts.intervalMs??intervalMs;volumeBasis=opts.volumeBasis??volumeBasis;times=nextTimes;values=nextValues;count=n;revision++;models.changeLabel(label);titleNode();if(changed||!opts.preserveView||!explicitRange){span=Math.min(n,90);end=n;explicitRange=false;}else{span=Math.min(span||90,n);end=Math.min(end||n,n);}if(!explicitAlertBaseline)models.baseline(n?values[(n-1)*5+3]:null);schedule();emit('bar',{bar:n?checkedCandle(rows[n-1]):null,historical:true,count:n});}
  function titleNode(){title.textContent=legend.textContent=label;tf.textContent=controller?.interval||interval||'1m';}
  function update(row){if(closed)return;if(full)return full.update(row);const bar=checkedCandle(row),last=count?times[count-1]:-Infinity;if(bar.time<last)throw RangeError('Use setData for history corrections');const follow=end===count,at=bar.time===last?count-1:count;if(at===count)count++;grow(count);write(bar,at);if(!explicitAlertBaseline)models.quote(bar.close);if(follow)end=count;if(!explicitRange)span=Math.min(count,90);revision++;schedule();emit('bar',{bar:{...bar},historical:false,count});}
  const target={setData,update,resetWalletFlow:()=>models.walletFlow.clear(),addWalletTrades:rows=>models.walletFlow.addTrades(rows),setTrades:rows=>chart.setTrades(rows),setLoading:v=>chart.setLoading(v),setHistoryNote:v=>chart.setHistoryNote(v),setPriceScale:v=>{scale=v;},setAlertBaseline:v=>chart.setAlertBaseline(v)};
  const controller=createDatafeedController(new Proxy({}, {get:(_,key)=>(...args)=>(owner||target)[key]?.(...args)}),{emit});
  function connect(feed,opts=history){if(closed)return Promise.reject(Error('Chart is destroyed'));if(full)return full.setDatafeed(feed,opts);datafeed=feed;history=opts;if(feed==null){controller.clear();setData([],label);historyReady=Promise.resolve();}else historyReady=controller.load(feed,interval,opts);historyReady.catch(()=>{});return historyReady.then(()=>chart);}
  function installOverlay(row){return full.plugins.use({id:row.id,setup:api=>api.addOverlay(row.spec)}).dispose;}
  function installButton(row){return full.plugins.use({id:row.id,setup:api=>api.addToolbarButton(row.spec)}).dispose;}
  let resource=0;const plugins=createPluginHost({addOverlay(spec,plugin){validateOverlay(spec);const row={spec,id:'foundation-overlay-'+(++resource),plugin};overlays.add(row);if(full)row.release=installOverlay(row);schedule();return ()=>{row.release?.();overlays.delete(row);schedule();};},addToolbarButton(spec,plugin){if(typeof spec?.label!=='string'||!spec.label.trim()||typeof spec.onClick!=='function')throw TypeError('Toolbar button requires label and onClick');const row={spec,id:'foundation-toolbar-'+(++resource),plugin};toolbar.add(row);if(full)row.release=installButton(row);return ()=>{row.release?.();toolbar.delete(row);};},on(type,callback){const fn=e=>callback(e.detail);element.addEventListener(type,fn);return ()=>element.removeEventListener(type,fn);},onError:(e,plugin)=>emit('error',{source:'plugin',plugin,message:e.message})});
  const invoke=(method,args)=>ensure().then(c=>c[method](...args)),namespace=models.namespace;
  const {backtest,destroy:releaseBacktest}=deferredBacktest(()=>ensure().then(c=>({run:c.backtest,...Object.fromEntries(['sweep','show','register','strategies','present','cancel','clear'].map(key=>[key,(...a)=>c.backtest[key](...a)])),destroy(){}})));
  const readState=()=>({symbol:label,interval:({'60m':'1h','240m':'4h','1440m':'1d'}[chart.interval]||chart.interval),lastPrice:count?values[(count-1)*5+3]:null,range:{from:count?times[end-span]:null,to:count?times[end-1]:null,bars:span,count},indicators:models.indicators.list(),drawings:models.drawings.export(),alerts:models.alerts.list()});
  const deferredNamespaces={paper:namespace('paper','open modify undo place cancel close closeAll reverse setProtection reset state export import csv'),watchlist:namespace('watchlist','list preview export import open destroy'),replay:namespace('replay','start step play pause stop'),effects:namespace('effects','ready configure freeze replay')};
  const chart={element,plugins,backtest,indicators:models.indicators,drawings:models.drawings,scripts:models.scripts,alerts:models.alerts,walletFlow:models.walletFlow,get paper(){return full?.paper??deferredNamespaces.paper;},get watchlist(){return full?.watchlist??deferredNamespaces.watchlist;},get replay(){return full?.replay??deferredNamespaces.replay;},get effects(){return full?.effects??deferredNamespaces.effects;},
   get ready(){return ensure().then(c=>c.ready).then(()=>chart);},get info(){return controller.info;},get interval(){return controller.interval||interval||intervalMs/60000+'m';},get gaps(){return controller.gaps;},
   exec(command){
    if(full&&!commandsPending)return full.exec(command);
    if(command?.cmd==='getState'&&!commandsPending)return Promise.resolve(stateCommand(command,readState,closed));
    commandsPending++;const task=commandChain.then(()=>full?full.exec(command):command?.cmd==='getState'?stateCommand(command,readState,closed):invoke('exec',[command]));commandChain=task.catch(()=>{});return task.finally(()=>commandsPending--);
   },
   setData,update,setDatafeed:connect,setInterval(value){if(full)return full.setInterval(value);intervalMs=intervalMilliseconds(value);interval=value;if(controller.info){historyReady=controller.setInterval(value,history);historyReady.catch(()=>{});return historyReady.then(()=>chart);}setData([],label,{intervalMs});chart.setLoading(true);emit('intervalrequest',{interval:value,intervalMs});return Promise.resolve(chart);},
   setVisibleRange(key){if(full)return full.setVisibleRange(key);let bars;if(key==='reset')bars=Math.min(count,90);else if(key==='all')bars=count;else if(key&&typeof key==='object'){bars=key.bars;if(!Number.isFinite(bars)||bars<=0)throw TypeError('Visible range bars must be positive');if(key.end!==undefined&&!Number.isFinite(key.end))throw TypeError('Visible range end must be finite');}else{pendingCalls.push(['setVisibleRange',[key]]);return;}span=Math.max(Math.min(10,count),Math.min(count,Math.round(bars)));end=Math.max(span,Math.min(count,Math.round(key?.end??count)));explicitRange=key!=='reset';schedule();},
   setPaneVisible(key,visible){if(full)return full.setPaneVisible(key,visible);if(key==='VOL')volume=true;else{const names=options.initialPanes||['EMA_PANE','RSI','MACD','STOCH','ATR','OBV'];options={...options,initialPanes:visible?[...new Set([...names,key])]:names.filter(n=>n!==key)};pendingCalls.push(['setPaneVisible',[key,visible]]);}schedule();},
   setLoading(v){if(full)return full.setLoading(v);loading=!!v;legend.classList.toggle('first-loading',loading);schedule();},setHistoryNote(text){if(full)return full.setHistoryNote(text);sourceNote=String(text||'');},setAlertBaseline(price){if(full)return full.setAlertBaseline(price);explicitAlertBaseline=true;models.baseline(price);if(queuedTickBaseline!==undefined)pendingCalls.push(['setAlertBaseline',[price]]);},pushAlertTick(event){if(full)return full.pushAlertTick(event);if(queuedTickBaseline===undefined)queuedTickBaseline=models.currentBaseline();pendingCalls.push(['pushAlertTick',[event]]);return [];},
   setTrades(rows){if(full)return full.setTrades(rows);trades=checkedTrades(rows);for(const trade of trades)emit('trade',{trade,historical:true});},setMetrics(value){if(full)return full.setMetrics(value);metrics=validateMetrics(value);},
   registerProtectedRect(key,rect){if(full)return full.registerProtectedRect(key,rect);const row={key,rect};protectedRects.set(key,row);return ()=>{row.release?.();protectedRects.delete(key);};},protectedRects:()=>full?.protectedRects()||[],fadeMarkers(value){if(full)return full.fadeMarkers(value);manualFade=!!value;},
   inspectTime(time){if(full)return full.inspectTime(time);if(!count||time<times[0]||time>times[count-1]+intervalMs)return false;pendingCalls.push(['inspectTime',[time]]);return true;},screenshot:(type,quality)=>full?full.screenshot(type,quality):canvas.toDataURL(type||'image/png',quality),
   setTheme(value){if(!['dark','light','default'].includes(value))throw TypeError('Theme must be dark, light or default');if(full)return full.setTheme(value);options={...options,theme:value};},
   applyOptions:opts=>invoke('applyOptions',[opts]).then(()=>chart),configureCrypto:(...a)=>invoke('configureCrypto',a),searchSymbols:(...a)=>invoke('searchSymbols',a),addEventListener:(...a)=>element.addEventListener(...a),removeEventListener:(...a)=>element.removeEventListener(...a),
   destroy(){if(closed)return;closed=true;observer.disconnect();if(frame)frame();win.cancelAnimationFrame(barrierA);resolvePaint();releaseBacktest();plugins.destroy();models.destroy();if(full)full.destroy();else{controller.destroy();element.remove();root.replaceChildren();}pendingCalls.length=0;}
  };
  Object.defineProperty(chart,'layout',{get:()=>full?.layout||layoutController,set(value){layoutController=value;if(full)full.layout=value;}});
  // Observe the containing box, not the canvas whose dimensions draw() writes.
  // The observer's initial delivery after first paint must not repaint every pane.
  const observer=new win.ResizeObserver(()=>{
   if(element.clientWidth!==paintedHostWidth||element.clientHeight!==paintedHostHeight)schedule();
  });observer.observe(element);
  root.addEventListener('pointerdown',()=>{ensure().catch(error);},{once:true});root.addEventListener('keydown',()=>{ensure().catch(error);},{once:true});
  // Initial history errors belong to chart.ready. Observe the derived connect promise too.
  if(datafeed!=null)connect(datafeed).catch(()=>{});schedule();return chart;
 };
}
