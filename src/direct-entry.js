import {createViewEvents} from './view-events.mjs';
import {adoptPlotCanvas,cloneWorkspaceShell} from './workspace-shell.mjs';
import {packCandles} from './candle-buffer.mjs';
import {stateCommand} from './first-chart-state.mjs';
import {createCryptoBridge} from './crypto-loader.mjs';
import {createWatchlistBridge} from './watchlist-bridge.mjs';
import {createSessionBridge} from './session-loader.mjs';
import {createDatafeedController,intervalMilliseconds,resolveDatafeed} from './datafeeds.mjs';
import {createPluginHost} from './plugins.mjs';
import {checkedCandle, checkedTrades} from './data-validation.mjs';
import {validateMetrics} from '../lib/market-metrics.mjs';

// These breakpoints are generated from the same CSS rules as the shadow style.
const workspaceLayout=__WORKSPACE_LAYOUT__;

function initialContentSize(host,view) {
  if(!host.isConnected||!host.getClientRects().length)return {width:0,height:0};
  const computed=view.getComputedStyle(host);
  function contentBox(value,clientSize,paddings,borders) {
    const explicit=value.endsWith('px');
    const padding=paddings.reduce((total,part)=>total+(parseFloat(part)||0),0);
    if(!explicit)return clientSize()-padding;
    const size=parseFloat(value);
    if(computed.boxSizing!=='border-box')return size;
    const border=borders.reduce((total,part)=>total+(parseFloat(part)||0),0);
    return size-padding-border;
  }
  return {
    width:contentBox(computed.width,()=>host.clientWidth,
      [computed.paddingLeft,computed.paddingRight],[computed.borderLeftWidth,computed.borderRightWidth]),
    height:contentBox(computed.height,()=>host.clientHeight,
      [computed.paddingTop,computed.paddingBottom],[computed.borderTopWidth,computed.borderBottomWidth])
  };
}

function containerBreakpoints(host,initialSize) {
  const view=host.ownerDocument.defaultView;
  const desktop=new view.EventTarget(), mobile=new view.EventTarget();
  let lastWidth, lastHeight, lastFlags='';
  function update(query,matches) {
    if(query.matches===matches)return;
    const initialized=query.matches!==undefined;
    query.matches=matches;
    if(initialized)query.dispatchEvent(new view.Event('change'));
  }
  function sizeChanged({width,height}) {
    // An absent box has no active breakpoint. ResizeObserver picks up its
    // eventual size when it enters layout.
    width=Number.isFinite(width)&&width>0?width:0;
    height=Number.isFinite(height)&&height>0?height:0;
    if(width===lastWidth&&height===lastHeight)return;
    if(width!==lastWidth)host.style.setProperty('--lumen-width',width+'px');
    if(height!==lastHeight)host.style.setProperty('--lumen-height',height+'px');
    lastWidth=width;lastHeight=height;
    const flags=workspaceLayout.breakpoints.filter(({axis,max})=>{
      const size=axis==='width'?width:height;
      return size>0&&size<=max;
    }).map(({token})=>token);
    const key=flags.join(' ');
    if(key!==lastFlags){
      if(key)host.dataset.layout=key;
      else delete host.dataset.layout;
      lastFlags=key;
    }
    update(desktop,width>0&&!flags.includes(workspaceLayout.appearance.panel));
    update(mobile,flags.includes(workspaceLayout.appearance.tools));
  }
  sizeChanged(initialSize??initialContentSize(host,view));
  const observer=new view.ResizeObserver(([entry])=>sizeChanged(entry.contentRect));
  observer.observe(host);
  return {desktop,mobile,destroy:()=>observer.disconnect()};
}


export function mountChart(container,{label='OHLCV',height=640,volumeBasis='base',intervalMs,drawingScope=null,initialPanes,onCrosshairTime,markerScope=container.id||label,datafeed,interval,history,theme,walletFlow,agentBridge,onTimeframe,effects=true,animations=true,appearance,symbols=[],onSymbolChange,crypto,__bootstrap}={},bindWorkspaceLanguage) {
  if(typeof effects!=='boolean'||typeof animations!=='boolean')throw TypeError('effects/animations must be boolean');
  agentBridge=agentBridge===undefined?undefined:structuredClone(agentBridge);
  if(onSymbolChange!==undefined&&typeof onSymbolChange!=='function')throw TypeError('onSymbolChange must be a function');
  if(onTimeframe!==undefined&&typeof onTimeframe!=='function')throw TypeError('onTimeframe must be a function');
  if(interval!==undefined)intervalMilliseconds(interval);
  if(theme!==undefined&&!['dark','light','default'].includes(theme))throw TypeError('Theme must be dark, light or default');
  const doc=container.ownerDocument;
  const element=__bootstrap?.element||doc.createElement('div');
  element.dataset.lumenAnimations=animations?'on':'off';
  element.style.height=typeof height==='number'?height+'px':height;
  const root=element.shadowRoot||element.attachShadow({mode:'open'});

  const shell=cloneWorkspaceShell(doc,__WORKSPACE_CSS__,__WORKSPACE_HTML__);
  if(shell){
    if(__bootstrap?.cover)adoptPlotCanvas(shell,__bootstrap.cover);
    root.replaceChildren(shell);
  }
  else {
    const style=doc.createElement('style');
    style.textContent=__WORKSPACE_CSS__;
    root.replaceChildren(style);
    style.insertAdjacentHTML('afterend',__WORKSPACE_HTML__);
    if(__bootstrap?.cover)adoptPlotCanvas(root,__bootstrap.cover);
  }
  if(!__bootstrap)container.append(element);
  const appearanceSize=containerBreakpoints(element,__bootstrap?.initialSize);
  const body=root.querySelector('.lumen-workspace');
  let workspace,chart,agent,sessions,releaseAgent=()=>{};
  const {backtest,destroy:releaseBacktest}=deferredBacktest(()=>import('./backtest-api.mjs').then(({createBacktestAPI})=>{if(!workspace)throw Error('Chart is destroyed');return createBacktestAPI({chart,snapshot:()=>{flush();return {...workspace.snapshot(),intervalMs:intervalMs||intervalMilliseconds(interval||'1m')};},closed:()=>!workspace});}));
  const emit=(type,detail)=>{if(type==='trade'&&sessions?.active)return false;if(type==='ready')workspace?.setSourceName(detail.info?.name||detail.info?.source||'');return element.dispatchEvent(new doc.defaultView.CustomEvent(type,{detail}));};
  const {onPublicRange,onPublicCrosshair}=createViewEvents(emit);
  const pluginError=event=>emit('error',event.detail);
  element.addEventListener('lumen:error',pluginError);
  try {
    workspace=mountWorkspace({root,body,bindWorkspaceLanguage,embedded:true,drawingScope,appearanceSize,initialPanes,onCrosshairTime,markerScope,walletFlow,effects,animations,bootstrapModels:__bootstrap?.models,onPublicRange,onPublicCrosshair});
    root.getElementById('title').textContent=label;
    if(!__bootstrap)workspace.data.showEmpty();
  } catch(error) {
    appearanceSize.destroy();element.remove();throw error;
  }
  let count=0,lastTime=-Infinity,frame=0,tailFrom=0,pending=[];
  function flush() {
    frame=0;
    if(pending.length && workspace){
      workspace.data.tail({from:tailFrom,rows:pending},false);
      pending=[];
    }
  }
  function discardTail(){
    cancelAnimationFrame(frame);frame=0;pending=[];
  }
  function setData(rows,title=label,options={},historical=true){
    if(!workspace)return;
    const packed=packCandles(rows);
    if(sessions?.ingest('setData',[rows,title,options]))return;
    const basis=options.volumeBasis??volumeBasis,interval=options.intervalMs??intervalMs;
    const changed=label!==title||basis!==volumeBasis||interval!==intervalMs;
    if(label!==title&&count>0)workspace.walletFlow.clear();
    discardTail();
    count=packed.count;
    lastTime=count?packed.times[count-1]:-Infinity;
    label=title;volumeBasis=basis;intervalMs=interval;
    if(changed){
      workspace.data.apply({type:'lumen:trades',trades:[]});
      workspace.data.apply({type:'lumen:metrics',metrics:{}});
    }
    workspace.effects?.reset();
    workspace.data.apply({type:'lumen:snapshot',...packed,label,volumeBasis,intervalMs,
      resetView:changed || !options.preserveView});
    emit('bar',{bar:rows.length?checkedCandle(rows[rows.length-1]):null,historical,count:rows.length});
  }
  const feedController=__bootstrap?.controller||createDatafeedController({setData,update:bar=>chart.update(bar),resetWalletFlow:()=>workspace?.walletFlow.clear(),addWalletTrades:rows=>workspace?.walletFlow.addTrades(rows),setTrades:rows=>chart.setTrades(rows),setLoading:value=>workspace?.setLoading(value),setHistoryNote:text=>workspace?.setHistoryNote(text),setPriceScale:scale=>workspace?.setPriceScale(scale),setAlertBaseline:price=>workspace?.setAlertBaseline(price)},{emit});
  let ready=Promise.resolve(),bridgeReady=Promise.resolve(),bridgeOptions,feedHistory=history;
  const connect=(feed,options=feedHistory)=>{
    sessions?.sourceChanged();datafeed=feed;feedHistory=options;
    if(feed==null){feedController.clear();workspace?.walletFlow.clear();workspace?.setPriceScale(null);setData([],label);ready=Promise.resolve(chart);return ready;}
    ready=feedController.load(feed,interval,options).then(()=>chart);ready.catch(()=>{});return ready;
  };
  let watchlist,cryptoBridge;
  const cryptoAccess=()=>cryptoBridge??=createCryptoBridge({chart,root,scope:drawingScope||markerScope||label,feed:()=>resolveDatafeed(datafeed),snapshot:()=>{flush();return workspace.snapshot();},options:crypto||{}});
  const alertMethods=Object.assign(()=>workspace?.alerts()||[],workspace.alertControls);
  const plugins=createPluginHost({addOverlay:(spec,id)=>workspace.addOverlay(spec,id),addToolbarButton:(spec,id)=>workspace.addToolbarButton(spec,id),on(type,cb){const listener=e=>cb(e.detail);element.addEventListener(type,listener);return ()=>element.removeEventListener(type,listener);},onError:(error,plugin)=>emit('error',{source:'plugin',plugin,message:error.message})});
  chart={
    element,
    exec(command){const quick=!agent&&stateCommand(command,()=>{flush();return {symbol:label,interval:({'60m':'1h','240m':'4h','1440m':'1d'}[chart.interval]||chart.interval),...workspace.readState()};},!workspace);if(quick)return Promise.resolve(quick);if(!workspace)return Promise.resolve({ok:false,error:{code:'DESTROYED',message:'Chart is destroyed',path:''}});agent??=bridgeReady.then(()=>import('./agent-commands.mjs')).then(({createAgentExecutor})=>createAgentExecutor({chart,state(){flush();return {symbol:label,interval:({'60m':'1h','240m':'4h','1440m':'1d'}[chart.interval]||chart.interval),...workspace.readState()};},scrollToTime:time=>workspace.scrollToTime(time),timeRange:(from,to)=>workspace.timeRange(from,to),closed:()=>!workspace,readOnly:bridgeOptions?.readOnly,requestTimeframe:onTimeframe}));return agent.then(exec=>exec(command)).catch(error=>({ok:false,error:{code:'LOAD_FAILED',message:error.message,path:''}}));},
    plugins,backtest,effects:workspace.effects,
    get paper(){return cryptoAccess().paper;},
    configureCrypto:options=>cryptoAccess().configure(options),
    get watchlist(){return watchlist??=createWatchlistBridge({chart,root,scope:drawingScope||markerScope||label,known:()=>[chart.info?.symbol,...(typeof symbols==='function'?symbols():symbols).map(s=>typeof s==='string'?s:s.symbol)].filter(Boolean),selectSymbol:async symbol=>{if(onSymbolChange){const catalog=typeof symbols==='function'?symbols():symbols;return onSymbolChange(catalog.find(r=>(typeof r==='string'?r:r.symbol)===symbol)||{symbol},chart);}const feed=resolveDatafeed(datafeed);if(feed?.forSymbol)return chart.setDatafeed(await feed.forSymbol(symbol));throw Error('Host has not mapped this symbol');}});},
    get replay(){return sessions.replay;},
    searchSymbols:query=>sessions.search(query),
    walletFlow:workspace.walletFlow,
    get ready(){return Promise.all([ready,workspace?.markersReady,workspace?.appearanceReady,workspace?.mobile.ready,bridgeReady]).then(()=>chart);},
    get info(){return feedController.info;},
    get interval(){return feedController.interval||interval||((intervalMs||60000)/60000+'m');},
    get gaps(){return feedController.gaps;},
    setDatafeed:connect,
    setInterval(value){
      const ms=intervalMilliseconds(value);sessions?.sourceChanged();interval=value;
      if(feedController.info){ready=feedController.setInterval(value,feedHistory).then(()=>chart);ready.catch(()=>{});return ready;}
      intervalMs=ms;setData([],label,{intervalMs:ms});workspace?.setLoading(true);emit('intervalrequest',{interval:value,intervalMs:ms});ready=Promise.resolve(chart);return ready;
    },
    applyOptions(options){return workspace?workspace.applyOptions(options).then(()=>chart):Promise.reject(Error('Chart is destroyed'));},
    setTheme:value=>workspace?.setTheme(value),
    screenshot:(type,quality)=>{flush();return workspace?.screenshot(type,quality);},
    drawings:workspace.drawings,
    addEventListener:(...args)=>element.addEventListener(...args),
    removeEventListener:(...args)=>element.removeEventListener(...args),
    indicators:workspace.indicators,scripts:workspace.scripts,
    registerProtectedRect(key,rect){return workspace?.registerProtectedRect(key,rect);},
    protectedRects(){return workspace?.protectedRects()||[];},
    fadeMarkers(value){workspace?.fadeMarkers(value);},
    setVisibleRange(key){workspace?.setVisibleRange(key);},
    setPaneVisible(key,visible){workspace?.setPaneVisible(key,visible);},
    setLoading(value){workspace?.setLoading(value);},
    setHistoryNote(text){workspace?.setHistoryNote(text);},
    setAlertBaseline(price){if(!sessions?.ingest('baseline',[price]))workspace?.setAlertBaseline(price);},
    pushAlertTick(event){if(sessions?.ingest('pushAlertTick',[event]))return [];return workspace?.pushAlertTick(event)||[];},
    alerts:alertMethods,
    setData,
    update(row){
      if(!workspace)return;
      const bar=checkedCandle(row);
      if(sessions?.ingest('update',[bar]))return;
      if(!count){setData([bar],label,{},false);return;}
      if(bar.time<lastTime)throw RangeError('Use setData for history corrections');
      const index=bar.time===lastTime?count-1:count;
      if(index===count)count++;
      if(!pending.length)tailFrom=index;
      pending[index-tailFrom]=bar;
      lastTime=bar.time;
      if(!frame)frame=requestAnimationFrame(flush);
      emit('bar',{bar:{...bar},historical:false,count});
    },
    inspectTime(time){
      return workspace?.data.inspect(time)??false;
    },
    setTrades(trades){
      if(workspace){const values=checkedTrades(trades);if(sessions?.ingest('setTrades',[values]))return;workspace.data.apply({type:'lumen:trades',trades:values});for(const trade of values)emit('trade',{trade,historical:true});}
    },
    setMetrics(metrics){
      if(workspace){const values=validateMetrics(metrics);if(sessions?.ingest('setMetrics',[values]))return;workspace.data.apply({type:'lumen:metrics',metrics:values});}
    },
    destroy(){
      if(!workspace)return;
      cryptoBridge?.destroy();watchlist?.destroy();releaseAgent();releaseSession();sessions?.destroy();releaseBacktest();feedController.destroy();plugins.destroy();element.removeEventListener('lumen:error',pluginError);
      discardTail();
      workspace.destroy();workspace=null;
      appearanceSize.destroy();
      element.remove();
      root.replaceChildren();
    }
  };
  workspace.scripts.connect({chart,feed:()=>resolveDatafeed(datafeed)});
  workspace.mobile.connect({chart,feed:()=>resolveDatafeed(datafeed),symbols,selectSymbol:onSymbolChange});
  sessions=createSessionBridge(()=>import('./chart-sessions.mjs').then(({createChartSessions})=>{if(!workspace)throw Error('Chart is destroyed');flush();return createChartSessions({chart,root,body,workspace,emit,feed:()=>datafeed,symbols,selectSymbol:onSymbolChange,snapshot:()=>{flush();return {...workspace.snapshot(),label,flow:workspace.walletFlow.list()};},raw:{setData,setTrades:chart.setTrades,setMetrics:chart.setMetrics}});}));
  const fail=e=>emit('error',{source:'session',message:e.message});
  for(const id of ['bar-replay','bar-replay-menu']){const b=root.getElementById(id);b.hidden=false;b.onclick=()=>sessions.pick().catch(fail);}
  const title=root.getElementById('title');title.setAttribute('role','button');title.setAttribute('aria-label','搜索品种');title.tabIndex=0;title.onclick=()=>sessions.search().catch(fail);
  const searchKey=e=>{if(e.composedPath().some(n=>n.matches?.('input,textarea,select,dialog,[contenteditable=true]')))return;if(e.target===title&&e.key==='Enter'){e.preventDefault();sessions.search().catch(fail);}else if(e.composedPath().includes(root.getElementById('plot'))&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[a-z]$/i.test(e.key)&&e.key.toLowerCase()!=='w'){e.preventDefault();e.stopImmediatePropagation();sessions.search(e.key).catch(fail);}};root.addEventListener('keydown',searchKey,true);const releaseSession=()=>root.removeEventListener('keydown',searchKey,true);
  if(agentBridge!==undefined){bridgeReady=import('./agent-bridge.mjs').then(({checkedAgentBridge,attachAgentBridge})=>{bridgeOptions=checkedAgentBridge(agentBridge);if(workspace)releaseAgent=attachAgentBridge({window:doc.defaultView,options:bridgeOptions,id:bridgeOptions.id||container.id||label,exec:command=>chart.exec(command),closed:()=>!workspace});});bridgeReady.catch(()=>{});}
  if(theme)chart.setTheme(theme);
  if(__bootstrap){
    const packed=__bootstrap.snapshot();count=packed.count;lastTime=count?packed.times[count-1]:-Infinity;label=packed.label;volumeBasis=packed.volumeBasis;intervalMs=packed.intervalMs;
    workspace.data.apply({type:'lumen:snapshot',...packed,resetView:true});
    if(!__bootstrap.models.alertBook||__bootstrap.hasQueuedTicks)workspace.setAlertBaseline(__bootstrap.alertBaseline);
    if(__bootstrap.trades?.length)workspace.data.apply({type:'lumen:trades',trades:__bootstrap.trades});
    if(__bootstrap.metrics&&Object.keys(__bootstrap.metrics).length)workspace.data.apply({type:'lumen:metrics',metrics:__bootstrap.metrics});
    if(__bootstrap.range)workspace.setVisibleRange(__bootstrap.range);
    workspace.setSourceName(feedController.info?.name||feedController.info?.source||'');
    __bootstrap.bind({flushFirstDraw:workspace.flushFirstDraw,setData,update:chart.update,resetWalletFlow:()=>workspace?.walletFlow.clear(),addWalletTrades:rows=>workspace?.walletFlow.addTrades(rows),setTrades:chart.setTrades,setLoading:chart.setLoading,setHistoryNote:chart.setHistoryNote,setPriceScale:scale=>workspace?.setPriceScale(scale),setAlertBaseline:chart.setAlertBaseline,emit});
    ready=__bootstrap.historyReady().then(()=>chart);
  }else if(datafeed!=null)connect(datafeed);else ready=Promise.resolve(chart);
  if(appearance){ready=Promise.all([ready,chart.applyOptions({appearance})]).then(()=>chart);ready.catch(()=>{});}
  if(crypto)chart.ready.then(()=>cryptoAccess().configure(crypto)).catch(()=>{});
  else try{if(doc.defaultView.localStorage.getItem('lumen.paper.enabled:'+(drawingScope||markerScope||label)))chart.ready.then(()=>cryptoAccess().configure({paper:true})).catch(()=>{});}catch{}
  return chart;
}

export {formatVolume} from './volume-format.mjs';

export {flashNumberChange} from './number-flash.mjs';

export {registerIndicator,unregisterIndicator,listIndicators,loadBuiltinIndicators} from './indicator-registry.mjs';

export {registerDatafeed,unregisterDatafeed,listDatafeeds} from './datafeeds.mjs';

export {paintIdenticon,identiconData} from './identicon.mjs';
