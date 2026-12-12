function mountWorkspace({root=document,body=document.body,embedded:useHostData=false,engine,drawingScope=null,appearanceSize,initialPanes,onCrosshairTime,markerScope,onPublicRange,onPublicCrosshair,walletFlow:flowOptions,effects=true,animations=true,bootstrapModels,bindWorkspaceLanguage}) {
  const embedded=__DIRECT_ONLY__ || useHostData;
  const $ = id => root.getElementById(id);
  let disposed=false, dataPort,releaseLanguage;
  const localLabel=text=>(renderFrame.localLabel||String)(text);
  let awaitingSnapshot=embedded,externalLoading=false;
  const canvas = $('plot');
  canvas.style.fontVariantNumeric='tabular-nums lining-nums';
  const appearance=createAppearanceBridge({root,body,canvas,scope:drawingScope||markerScope||location.pathname,redraw:appearanceChanged,onScale:mode=>percentScale=mode==='percent',onStyle:style=>line=style==='line'});
  let ctx,measureText;
  const chipLayout=createAxisLayoutCache(),emptyDrawingLayer={rects:[],tags:[],chips:[],diagnostics:[]};
  const fx=__DIRECT_ONLY__?createEffectsBridge({root,body,canvas,redraw:schedule,effects,animations,scope:drawingScope||markerScope||location.pathname,motion:{read:()=>({count,end,span,width:plotWidth(),margin:embedded?3:0}),pan,zoom:zoomTo}}):null;
  let sourceName='',contextMenu,contextRequest=0,axisTimer,liveRenderer,lastPointerTime,activeRange='reset';
  const markets = [['Bitcoin','BTC',68000],['Ethereum','ETH',3000],['Solana','SOL',150]];
  const length = 7200, epoch = Date.UTC(2026,10,23);
  const decimalPrice=createDecimalPriceFormatter();
  const datasets=__DIRECT_ONLY__||embedded?[]:markets.map(([,symbol,base],index) => {
    let seed = 149 + index, close = base;
    const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const data = new Float64Array(length*5);
    for(let i=0;i<length;i++){
      const open=close;
      const drift=.000055+.00029*Math.sin(i/49+index)+.00022*Math.sin(i/27+index*2);
      close=open*(1+drift+(rand()-.5)*.004);
      data.set([open,Math.max(open,close)*(1+rand()*.001),Math.min(open,close)*(1-rand()*.001),close,10+rand()*90],i*5);
    }
    return data;
  });
  let market=0, period=5, bars, count, end, span, hover=null, inspectedTime=null, line=false, ma=false, frame=0;
  const candleLOD=createCandleLODCache(true);let dataRevision=0;
  let priceZoom=1, initialViewPending=false, defaultWindow=true;
  let timestamps, projectPoint, prepareDrawingView, indexAtX, anchor=null;
  let alertHoverPrice=null;
  let lastViewState=null,latestProtected=[];
  const protectedRegistry=createProtectedRectRegistry(schedule);
  const overlayLayer=createOverlayLayer({registry:protectedRegistry,schedule,onError:(error,plugin)=>body.dispatchEvent(new CustomEvent('lumen:error',{bubbles:true,composed:true,detail:{source:'plugin',plugin,message:error.message}}))});
  let customPriceFormatter;const priceLabels=new Map();
  const baseSymbol=()=>{for(const label of [$('title').textContent,$('pair').textContent]){const match=label.match(/([A-Za-z][\w.-]{0,15})\s*(?:\/|\bPERP\b|永续)/i);if(match)return match[1];}return '';};
  let manualMarkerFade=false;
  const markerPreferenceKey='lumen.wallet-markers.v1:'+location.pathname+':'+(markerScope||drawingScope||'chart');
  let avatars,avatarLoad;
  const mountAvatars=create=>avatars??=create(root,'lumen.avatar-display.v1:'+(markerScope||drawingScope||'chart'),schedule);
  function loadAvatars(){
    return avatarLoad??=import('./avatar-preferences.mjs').then(m=>mountAvatars(m.createAvatarPreferences)).catch(error=>{avatarLoad=undefined;throw error;});
  }
  if(!__DIRECT_ONLY__)mountAvatars(createAvatarPreferences);
  const drawingBook=bootstrapModels?.drawings||createDrawingBook();
  const undoButton=$('undo'),redoButton=$('redo');
  let drawingUI,drawingUIPending,presentSelection,openSelectedPosition=false,magnet=false,channelAnchor=null;
  function showDrawingSelection(row){
    presentSelection(row);
    drawingUI.selected(row);
    $('drawing-selection').hidden=false;
    $('position-settings').hidden=!openSelectedPosition;
  }
  function drawingTools(){
    return drawingUIPending??=loadDrawingTools().then(module=>{
      if(disposed)return;
      presentSelection=module.mountDrawingSelection({root,book:drawingBook,getSelected:()=>selectedDrawing,formatPrice,deleteSelection,createAlert:price=>alerts.createAt(price),redraw:schedule});
      drawingUI=module.mountDrawingTools({root,body,canvas,picker:$('tool'),book:drawingBook,scope:drawingScope||markerScope||location.pathname,getView:()=>{prepareDrawingView?.();return drawingView;},getSelected:()=>selectedDrawing,select:selectDrawing,redraw:schedule,fade:v=>{manualMarkerFade=v;syncMarkerFade();},getMagnet:()=>magnet,setMagnet:v=>magnet=v});
      const row=drawingBook.rows[selectedDrawing];
      if(row){showDrawingSelection(row);schedule();}
      return drawingUI;
    }).catch(()=>{drawingUIPending=undefined;announce('绘图工具载入失败，请重试');});
  }
  $('tool-groups').onclick=e=>{const group=e.target.closest('[data-drawing-group]');if(e.target.closest('#drawing-tree'))drawingTools().then(ui=>ui?.tree());else if(group)drawingTools().then(ui=>ui?.open(group.dataset.drawingGroup));else if(e.target.closest('#drawing-magnet')&&!drawingUI)drawingTools().then(ui=>{if(ui)$('drawing-magnet').click();});};
  let drawingView=null, selectedDrawing=-1, editPreview=null,latestDrawingRects=[],drawingRectReleases=[];
  function syncDrawingProtection(rects){
    latestDrawingRects=rects;
    if(drawingRectReleases.length!==rects.length){
      drawingRectReleases.forEach(release=>release());
      drawingRectReleases=rects.map((_,index)=>protectedRegistry.register('drawing:'+index,()=>latestDrawingRects[index]));
    }
  }
  function selectDrawing(index,openPosition=false) {
    selectedDrawing=index;openSelectedPosition=openPosition;
    const row=drawingBook.rows[index];
    $('position-settings').hidden=true;
    if(!row){$('drawing-selection').hidden=true;return;}
    if(drawingUI)showDrawingSelection(row);
    else drawingTools();
  }
  function clearDrawingSelection() {
    editPreview=null;
    if(gesture?.drawing)delete gesture.drawing;
    if(selectedDrawing!==-1)selectDrawing(-1);
  }
  function stepDrawingHistory(forward){
    if(anchor&&!forward){cancelDrawing();return;}
    if(forward?!drawingBook.canRedo:!drawingBook.canUndo)return;
    clearDrawingSelection();
    if(forward)drawingBook.redo();else drawingBook.undo();
    announce(forward?'已重做标注编辑':'已撤销标注编辑');
    schedule();
  }
  function deleteSelection(){
    if(selectedDrawing<0)return;
    drawingBook.edit(selectedDrawing,null);
    clearDrawingSelection();announce('已删除所选标注');schedule();canvas.focus();
  }
  const pointers=new Map();
  let gesture=null;
  const metricNames={TAKER:'主动买卖量',CVD:'本段累计成交量差',LIQUIDITY:'资金池流动性',OI:'未平仓量',FUNDING:'资金费率',LIQS:'多空强平量',LONG_SHORT:'账户多空比'};
  const signatures={...metricNames,VWAP:'VWAP · UTC',SUPER:'Supertrend (10, 3)',DONCH:'Donchian 20',KELT:'Keltner (20, 2)',STOCHRSI:'Stoch RSI (14, 14, 3, 3)',ADX:'ADX 14',CCI:'CCI 20',MFI:'MFI 14',WR:'Williams %R 14',BOLL:'BOLL (20, 2)',SMA:'SMA 20',EMA:'EMA 20',EMA_PANE:'EMA 20 · 副图',RSI:'RSI 14',MACD:'MACD (12, 26, 9)',STOCH:'STOCH (14, 3)',ATR:'ATR 14',OBV:'OBV',ROC:'ROC 12'};
  const plotScroll=$('plot-scroll'), plotStack=$('plot-stack'), browseStudies=$('browse-studies');
  const hiddenStudies=new Set();
  let focused=false;
  const defaultPanes=['EMA_PANE','RSI','MACD','STOCH','ATR','OBV'];
  const studyPicker=mountStudyPicker({
    overlays:$('overlay'),panes:$('study'),root:$('study-options'),preset:$('study-preset'),clear:$('study-clear'), defaultPanes, initialPanes,
    onChange(keys){if(focused)focusChart(false);renderFrame.studyPlan=undefined;for(const key of keys)hiddenStudies.delete(key);schedule();}
  });
  const overlayStyle={
    EMA:{ink:1},SMA:{ink:2},VWAP:{ink:3},BOLL:{ink:4},DONCH:{ink:5},KELT:{ink:3,dash:[6,4]},SUPER:{ink:1}
  };
  const paneStyle={EMA_PANE:1,RSI:2,STOCH:5,ATR:3,OBV:4,ROC:5};
  const compactLabels={EMA_PANE:'EMA 20',STOCH:'随机 K/D',SUPER:'Supertrend',DONCH:'Donchian',KELT:'Keltner',STOCHRSI:'Stoch RSI',WR:'%R'};
  let extraStudyHeight=0;
  function refreshStudyScroll(){
    browseStudies.dataset.back=String(plotScroll.scrollTop>0);
    browseStudies.textContent=plotScroll.scrollTop>0?'返回主图 ↑':'浏览副图 ↓';
  }
  plotScroll.addEventListener('scroll',refreshStudyScroll,{passive:true});
  browseStudies.onclick=()=>{
    plotScroll.scrollTop=plotScroll.scrollTop>0?0:plotScroll.scrollHeight;
  };
  const legend=createStudyLegend($('subnote'),$('study-values'),key=>{
    renderFrame.studyPlan=undefined;
    if(hiddenStudies.has(key))hiddenStudies.delete(key);else hiddenStudies.add(key);
    schedule();
  },{flashUpdates:true,translate:localLabel,onSettings:async key=>{if(!registeredRow(key)){await loadBuiltinIndicators();const id=key==='EMA_PANE'?'EMA':key;if(hasIndicator(id)){studyPicker.remove(key);hiddenStudies.add(key);if(key==='SMA'){ma=false;$('ma').setAttribute('aria-pressed','false');}key=indicatorCollection.add(id);}}const menu=root.querySelector('.indicator-menu');menu.open=true;const ui=indicatorUI.load?await indicatorUI.load():indicatorUI;ui?.focusKey?.(key);},onRemove:key=>{if(registeredRow(key))indicatorCollection.remove(key);else{studyPicker.remove(key);if(key==='SMA'){ma=false;$('ma').setAttribute('aria-pressed','false');}hiddenStudies.add(key);schedule();}},onResize:schedule});
  $('legend-collapse').onclick=()=>{const folded=body.classList.toggle('legend-collapsed');$('legend-collapse').setAttribute('aria-expanded',String(!folded));$('legend-collapse').textContent=folded?'⌄':'⌃';schedule();};
  if(embedded)plotStack.append($('subnote').querySelector('[data-study-labels=panes]'));
  const seriesLabels={
    BOLL:['上','中','下'],DONCH:['上','中','下'],KELT:['上','中','下'],SUPER:['多','空'],
    MACD:['DIF','DEA','柱'],STOCH:['K','D'],STOCHRSI:['K','D'],ADX:['ADX','+DI','−DI'],
    TAKER:['买','卖'],LIQS:['多仓','空仓']
  };
  let readoutCache=new WeakMap();
  function valuesAt(key,series,i){
    const status=hiddenStudies.has(key)?'已隐藏':!series?'未提供':null;
    if(status)return {detail:status,short:status};
    const cached=readoutCache.get(series);
    if(cached?.key===key&&cached.i===i&&cached.revision===dataRevision&&cached.unit===units[key]&&cached.formatter===customPriceFormatter)return cached.result;
    const names=seriesLabels[key];
    let detail='',short='';
    series.forEach((line,k)=>{
      if(!Number.isFinite(line[i])&&!['OI','FUNDING'].includes(key))return;
      let valueAt=line[i];
      if(['OI','FUNDING'].includes(key))valueAt=stepSamples(line,i,i+1).at(-1)?.value;
      if(!Number.isFinite(valueAt))return;
      const value=['OBV','CVD','TAKER','LIQS'].includes(key)?formatVolume(valueAt):formatPrice(valueAt);
      if(!short)short=value;
      if(detail)detail+='  ';
      if(names?.[k])detail+=localLabel(names[k])+' ';
      detail+=value;
    });
    const unit=units[key]?' '+units[key]:'';
    const result=detail?{detail:detail+unit,short:short+unit}:{detail:'—',short:'—'};
    const entry=cached||{};
    entry.key=key;entry.i=i;entry.revision=dataRevision;entry.unit=units[key];entry.formatter=customPriceFormatter;entry.result=result;
    if(!cached)readoutCache.set(series,entry);
    return result;
  }
  let showTrades=true,volumeBasis='base',hostInterval;
  try{showTrades=localStorage.getItem(markerPreferenceKey)!=='hidden';}catch{}
  const studyCache=createStudyCache({time:i=>barTime(i),volumeBasis:()=>volumeBasis,onReady:()=>schedule()});
  let indicatorUI,indicatorState;
  const publicDefaults=new Map(),orderedSeries=new WeakMap();
  const indicatorChanged=()=>{indicatorState=undefined;publicDefaults.clear();indicatorUI?.refresh();schedule();};
  if(bootstrapModels)bootstrapModels.indicatorsChanged=indicatorChanged;
  const indicatorCollection=bootstrapModels?.indicators||createIndicatorCollection({scope:location.pathname+':'+(drawingScope||markerScope||'standalone'),onChange:indicatorChanged});
  const indicatorArgs={onAdded:def=>{if(focused&&def.pane==='separate')focusChart(false);},collection:indicatorCollection,listIndicators,subscribeIndicators,isBuiltinIndicator,loadBuiltinIndicators};
  indicatorUI=__DIRECT_ONLY__?mountDeferredUI({root:$('public-indicators'),menu:root.querySelector('.indicator-menu'),load:()=>import('./optional-editors.mjs'),mount:'mountIndicatorPicker',args:indicatorArgs}):mountIndicatorPicker({root:$('public-indicators'),...indicatorArgs});
  const scripts=mountScriptLauncher({root,element:body,collection:indicatorCollection,controls:()=>alerts,queued:bootstrapModels?.scriptsQueue});
  let mobileSymbol;
  let indicatorInput;
  function indicatorSnapshot(){if(!indicatorState){const rows=Object.freeze(indicatorCollection.list().map(r=>Object.freeze({...r,params:Object.freeze(r.params)})));indicatorState={rows,index:new Map(rows.map(r=>[r.key,r]))};}return indicatorState;}
  const registeredRow=key=>indicatorSnapshot().index.get(key);
  const registeredDef=key=>{const row=registeredRow(key);return row&&indicatorDefinition(row.id);};
  const registeredSeries=key=>{
    const def=registeredDef(key),raw=def&&indicatorCollection.get(key),result=raw&&(def.display?def.display(raw):raw);
    if(!result)return;
    if(def.display)return def.outputs.map(o=>result[o.key]);
    let lines=orderedSeries.get(result);
    if(!lines){lines=def.outputs.map(o=>result[o.key]);orderedSeries.set(result,lines);}
    return lines;
  };
  const indicators=new Proxy({},{get:(_,key)=>{
    if(hiddenStudies.has(key))return;
    if(registeredRow(key))return registeredSeries(key);
    const id=key==='EMA_PANE'?'EMA':key;
    if(hasIndicator(id)){
      let runner=publicDefaults.get(id);
      if(!runner){runner=createIndicatorRunner(id);if(indicatorInput)runner.setData(indicatorInput);publicDefaults.set(id,runner);}
      const result=runner.get(),def=runner.definition;
      if(!result)return;
      let lines=orderedSeries.get(result);
      if(!lines){
        lines=['BOLL','KELT','DONCH'].includes(id)?[result.upper,result.middle,result.lower]:def.outputs.map(o=>result[o.key]);
        orderedSeries.set(result,lines);
      }
      return lines;
    }
    return ['SMA','EMA','VWAP','BOLL','RSI','MACD','VOL','STOCH','ATR','OBV'].includes(id)?undefined:studyCache.get(id);
  }});


  let replayUntil=null;
  let metricInput={},metricSource,metricByTime={},external={},units={};
  function alignMarketData(from=0){
    if(metricSource!==metricInput){
      metricSource=metricInput;
      metricByTime={};
      units={};
      for(const [key,{unit,points}] of Object.entries(metricInput)){
        units[key]=unit;
        metricByTime[key]=new Map(points.map(({time,value})=>[time,value]));
      }
    }
    if(!from)external={};
    for(const [key,byTime] of Object.entries(metricByTime)){
      const series=(external[key]??=[[]])[0];
      for(let i=from;i<count;i++)series[i]=byTime.get(barTime(i))??NaN;
    }
    for(const [key,a,b] of [['TAKER','TAKER_BUY','TAKER_SELL'],['LIQS','LIQ_LONG','LIQ_SHORT']]){
      if(!external[a]||!external[b]||units[a]!==units[b])continue;
      external[key]=[external[a][0],external[b][0]];
      units[key]=units[a];
    }
    if(external.TAKER){
      const values=(external.CVD??=[[]])[0];
      let sum=from&&Number.isFinite(values[from-1])?values[from-1]:0;
      const step=timestamps?hostInterval:period*60000;
      for(let i=from;i<count;i++){
        const buy=external.TAKER[0][i],sell=external.TAKER[1][i];
        if(!Number.isFinite(buy)||!Number.isFinite(sell)){sum=0;values[i]=NaN;continue;}
        if(i&&step&&barTime(i)-barTime(i-1)!==step)sum=0;
        values[i]=sum+=buy-sell;
      }
      units.CVD=units.TAKER;
    }
  }
  let tradeLayer,markerLoad;
  let renderTradeList=__DIRECT_ONLY__?null:fillTradeList;
  let markerFactory=__DIRECT_ONLY__?null:createTradeLayer;
  let allTrades=[],legacyTrades=[],flowUI,flowDirty=false;
  const flowModel=createWalletFlow({scope:location.pathname+':'+(drawingScope||markerScope||'chart'),options:flowOptions||{},onChange(){flowDirty=true;schedule();}});
  flowUI=__DIRECT_ONLY__?mountDeferredUI({root:$('wallet-flow-controls'),menu:$('wallet-flow-menu'),load:()=>import('./optional-editors.mjs'),mount:'mountWalletFlowControls',args:{model:flowModel,formatVolume}}):mountWalletFlowControls({root:$('wallet-flow-controls'),model:flowModel,formatVolume});

  let displayedTrades=[];
  function filterTrades(){
    const active=$('wallet').value;
    const side=$('trade-side').value;
    const rows=allTrades.filter(t=>(!active||active===tradeWalletKey(t))&&(!side||t.side===side));
    $('trade-count').textContent='最近 '+Math.min(5,rows.length)+' / '+rows.length+' 笔';
    if(rows.length&&!markerFactory){
      // Keep only the current filter and data while the renderer is in flight.
      // Build the clickable trade list together with its actual selection owner.
      markerLoad??=Promise.all([import('./markers.js'),loadAvatars()]).then(([module])=>{
        if(disposed)return;
        const style=body.ownerDocument.createElement('style');
        style.textContent=module.markerCSS;root.append(style);
        markerFactory=module.createTradeLayer;renderTradeList=module.fillTradeList;
        filterTrades();
      }).catch(error=>{markerLoad=undefined;if(!disposed)announce(error.message,true);});
      return;
    }
    if(rows.length&&!tradeLayer)tradeLayer=markerFactory($('trade-layer'),$('trade-detail'),{formatPrice,formatVolume,visibility:avatars.visibility,effects:fx,appearance:()=>appearance.view?.options.wallet,whaleUsd:()=>appearance.view?.options.wallet.whaleUsd??flowModel.options.whaleUsd,onVisibilityChange:refreshAvatarSettings,redraw:schedule});
    displayedTrades=rows;
    tradeLayer?.setTrades(rows);$('trades-list').replaceChildren();
    if(!rows.length){$('trades-list').textContent='暂无成交记录';schedule();return;}
    renderTradeList($('trades-list'),rows,formatPrice,selectTrade);
    schedule();
  }
  function selectTrade(t,side){
    const indexInList=displayedTrades.indexOf(t);
    if(indexInList<0){announce('暂无成交记录');return;}
    if(!count){announce('暂无对应 K 线');return;}
    const index=Math.floor(timeIndex(t.time));
    if(index<0||index>=count||hostInterval&&t.time>=barTime(index)+hostInterval){announce('成交时间不在当前历史中');return;}
    if(!showTrades)$('toggle-trades').click();
    if($('tool').value!=='平移'){$('tool').value='平移';$('tool').dispatchEvent(new Event('change'));}
    initializeView();
    if(!embedded&&body.ownerDocument.defaultView.matchMedia('(max-width: 850px)').matches&&!inspectorPanel.hidden)$('panel-close').click();
    stopReplay();pan(index+Math.ceil(span*.55));hover=null;inspectedTime=barTime(index);
    draw();
    const selected=tradeLayer.selectTrade(indexInList);
    canvas.focus({preventScroll:true});
    if(selected)announce(t.wallet+' '+side+' '+formatPrice(t.price),true);
    else announce('已定位 K 线，当前未显示该成交标记');
  }
  function receiveTrades(input){
    legacyTrades=[...input];rebuildTrades();
  }
  function rebuildTrades(){
    allTrades=[...legacyTrades,...flowModel.markerTrades()].sort((a,b)=>a.time-b.time);
    const picker=$('wallet'),previous=picker.value;
    picker.replaceChildren(new Option('全部钱包',''));
    const wallets=new Map(allTrades.map(t=>[tradeWalletKey(t),t]));
    for(const [key,t] of wallets){
      const label=t.walletId ? t.wallet+' · '+t.walletId : t.wallet;
      picker.add(new Option(label,key));
    }
    if(wallets.has(previous))picker.value=previous;
    filterTrades();
  }
  $('trade-side').onchange=filterTrades;
  $('wallet').onchange=filterTrades;
  const avatarSet=__DIRECT_ONLY__||embedded?[]:[0,1,2].map(demoTradeAvatar);
  function syncMarkerControls(){
    for(const id of ['toggle-trades','wallet-markers-toggle'])$(id).setAttribute('aria-pressed',String(showTrades));
  }
  function toggleMarkers(){
    showTrades=!showTrades;syncMarkerControls();
    try{localStorage.setItem(markerPreferenceKey,showTrades?'visible':'hidden');}catch{}
    if(!showTrades)tradeLayer?.clearSelection();schedule();
  }
  $('toggle-trades').onclick=toggleMarkers;$('wallet-markers-toggle').onclick=toggleMarkers;syncMarkerControls();
  const avatarMenu=$('avatar-display');
  function refreshAvatarSettings(){
    if(avatarMenu.open){
      if(avatars)avatars.refresh();
      else loadAvatars().then(value=>{if(!disposed&&avatarMenu.open)value.refresh();}).catch(error=>announce(error.message,true));
    }else schedule();
  }
  avatarMenu.addEventListener('toggle',refreshAvatarSettings);
  avatarMenu.addEventListener('click',event=>{
    const side=event.target.closest?.('[data-avatar-side]')?.dataset.avatarSide;
    if(!side)return;
    const apply=model=>{if(!disposed){model.visibility.setMode(side);tradeLayer?.clearSelection();model.refresh();}};
    if(avatars)apply(avatars);else loadAvatars().then(apply).catch(error=>announce(error.message,true));
  });
  if(avatarMenu.open)refreshAvatarSettings();
  function onMarkerShortcut(event){
    if(event.defaultPrevented||event.key.toLowerCase()!=='w'||event.ctrlKey||event.metaKey||event.altKey)return;
    const path=event.composedPath();
    if(path.some(el=>el.matches?.('input,textarea,select,[contenteditable]:not([contenteditable=false])')))return;
    const activeBody=path.find(el=>el.classList?.contains('lumen-workspace')||el===document.body&&root===document);
    if(activeBody?activeBody!==body:!body.matches(':hover'))return;
    event.preventDefault();toggleMarkers();
  }
  function onDrawingShortcut(event){
    const path=event.composedPath();
    if(path.some(el=>el.matches?.('input,textarea,select,[contenteditable]:not([contenteditable=false])')))return;
    const activeBody=path.find(el=>el.classList?.contains('lumen-workspace')||el===document.body&&root===document);
    if(activeBody?activeBody!==body:!body.matches(':hover'))return;
    if(event.defaultPrevented)return;
    const shortcuts={t:'趋势线',h:'水平线',r:'射线',f:'斐波那契',b:'矩形',l:'多头仓位',s:'空头仓位'};
    if(event.key==='?'){event.preventDefault();drawingTools().then(ui=>ui?.help());return;}
    if(event.altKey&&event.shiftKey&&event.key.toLowerCase()!=='r'){event.preventDefault();drawingTools().then(ui=>ui?.shortcut(event));return;}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();stepDrawingHistory(event.shiftKey);return;}
    if(event.altKey&&event.key.toLowerCase()==='r'&&!event.shiftKey){event.preventDefault();reset();return;}
    if(event.altKey&&event.key.toLowerCase()==='a'){event.preventDefault();alerts.createAt(alertHoverPrice);}
    else if(event.altKey&&shortcuts[event.key.toLowerCase()]){event.preventDefault();$('tool').value=shortcuts[event.key.toLowerCase()];$('tool').dispatchEvent(new Event('change'));}
    else if(event.key==='Escape'&&$('tool').value!=='平移'){event.preventDefault();$('tool').value='平移';$('tool').dispatchEvent(new Event('change'));}
    else if(['Delete','Backspace'].includes(event.key)&&selectedDrawing>=0&&!event.defaultPrevented){event.preventDefault();deleteSelection();}
  }
  body.ownerDocument.addEventListener('keydown',onDrawingShortcut);
  body.ownerDocument.addEventListener('keydown',onMarkerShortcut);
  function syncMarkerFade(tool=$('tool').value){tradeLayer?.fadeMarkers(manualMarkerFade||pointers.size>0||tool!=='平移');}
  const inspectorPanel=$('research-panel');
  let inspectorFields, inspectorCurrent=false;
  function visibleInspectorFields(){
    return inspectorFields??=mountInspector($('fields'),['开盘','最高','最低','收盘','成交量']);
  }
  const writeCandleReadout=mountCandleReadout($('info'),{terse:embedded,flashUpdates:true});
  let percentScale=false, headerReadoutsPending=false;

  let displayedCount=-1;
  function writeHeaderReadouts(quoteText){
    if(!headerReadoutsPending)return;
    headerReadoutsPending=false;
    writeText($('quote'),count?(quoteText??formatPrice(bars[count*5-2])):'—');
    if(count!==displayedCount){
      displayedCount=count;
      writeText($('stats'),count?(embedded?'共 ':'已加载 ')+count.toLocaleString()+' 根 K 线':'暂无成交数据');
    }
  }
  const overview=historyOverview($('history'),$('scrub'),$('windowbox'));
  const navigatorView=embedded?null:mountNavigator(root);
  if(!embedded)$('navigator').append(browseStudies);
  $('scrub').oninput=()=>{
    initializeView();stopReplay();defaultWindow=false;hover=null;inspectedTime=null;
    pan(Number($('scrub').value)+span);
  };
  const pickTool=mountToolRail($('tool-rail'),$('tool'));
  function studyControls(){
    $('log').onchange=schedule;
    $('tool').onchange=()=>{
      clearDrawingSelection();cancelDrawing();syncMarkerFade();if($('tool').value!=='平移')drawingTools();
      const sheet=$('mobile-sheet');if(sheet.open)sheet.close();$('theme').open=false;
      body.classList.remove('mobile-tools-open');canvas.focus({preventScroll:true});
    };
    $('delete-all-drawings').onclick=()=>{
      if(!drawingBook.rows.length||!body.ownerDocument.defaultView.confirm('删除此币对的全部绘图？'))return;
      for(let i=drawingBook.rows.length-1;i>=0;i--)drawingBook.edit(i,null);
      clearDrawingSelection();schedule();
    };
    $('undo').onclick=()=>stepDrawingHistory(false);
    $('redo').onclick=()=>stepDrawingHistory(true);
    updateDrawingHint();
  }
  function refreshData(from){
    dataRevision++;
    if(from===undefined){
      timeWindow=null;
      if(liveRenderer){
        liveRenderer=null;
        canvas.removeAttribute('data-streaming');
      }
      studyCache.reset(bars,count);
    }else studyCache.update(bars,count,from);
    if(!(bootstrapModels?.indicators&&awaitingSnapshot))indicatorCollection.open(location.pathname+':'+(mobileSymbol||(embedded?(drawingScope||markerScope||$('title').textContent):markets[market][1])));scripts.restore();
    indicatorInput={bars,length:count,time:i=>barTime(i),volumeBasis,intervalMs:hostInterval||period*60000};
    if(from===undefined)publicDefaults.clear();else for(const runner of publicDefaults.values())runner.setData(indicatorInput,from);
    indicatorCollection.setData(indicatorInput,from??0);
    alignMarketData(from);
    if(from===undefined||writeCandleReadout.readoutIndex>=from)writeCandleReadout.readoutIndex=-1;
    // Publish the quote with the chart after its geometry reads in this frame.
    headerReadoutsPending=true;
    if(!embedded)writeHeaderReadouts();
    if(!count){
      inspectorCurrent=false;
      inspectorFields?.forEach(el=>writeText(el,'—'));$('plot-symbol').textContent='';$('inspect-time').textContent='—';
      legend.render([]);$('candle-pos').hidden=true;
    }
  }
  const displaySession=__DIRECT_ONLY__?null:lastIndex=>{
    if(timestamps)return;
    const lastMinute=(lastIndex+1)*period-1, firstMinute=Math.max(0,lastMinute-1439);
    const data=datasets[market],price=data[lastMinute*5+3],open=data[firstMinute*5];
    let min=Infinity,max=-Infinity;
    for(let i=firstMinute;i<=lastMinute;i++){min=Math.min(min,data[i*5+2]);max=Math.max(max,data[i*5+1]);}
    const pct=(price/open-1)*100;
    $('quote').textContent=formatPrice(price);$('change').textContent=(pct>=0?'+':'')+pct.toFixed(2)+'%';
    $('change').className=pct>=0?'rise':'fall';$('min').textContent=formatPrice(min);$('max').textContent=formatPrice(max);
    drawSession($('session-line'),data,firstMinute,lastMinute);
  };
  function formatPrice(value){
    const key=Object.is(value,-0)?'-0':value;let text=priceLabels.get(key);
    if(text===undefined){text=customPriceFormatter?customPriceFormatter.format(value):value!==0&&Math.abs(value)<1?Number(value.toPrecision(5)).toString():decimalPrice(value);if(priceLabels.size>=256)priceLabels.delete(priceLabels.keys().next().value);priceLabels.set(key,text);}return text;
  }
  function button(parent,label,action){
    const el=document.createElement('button'); el.textContent=label; el.onclick=action; $(parent).append(el); return el;
  }
  const periods=[];
  const choices=[];
  if(!__DIRECT_ONLY__&&!embedded){
    for(const p of [1,5,15,60])periods.push(button('period',p===60?'1h':p+'m',()=>{period=p;load();}));
    markets.forEach((m,i)=>{
      const tile=button('markets',m[0]+' · '+m[1],()=>{market=i;load();});
      marketTile(tile,m,datasets[i],i,formatPrice);
      choices.push(tile);
      $('market-pick').add(new Option(m[1]+' / USD',String(i)));
    });
    $('market-pick').onchange=()=>{market=Number($('market-pick').value);load();};
  }
  function setLatestSpan(){
    defaultWindow=true;activeRange='reset';
    span=Math.min(count,90);
    end=count;
  }
  function initializeView(){
    if(!initialViewPending)return;
    initialViewPending=false;
    setLatestSpan();
  }
  function reset(){
    fx?.input('stop');
    initialViewPending=false;
    priceZoom=1;
    setLatestSpan();
    hover=null;inspectedTime=null;
    cancelDrawing();
  }
  let timer;
  function stopReplay(){
    clearInterval(timer);
    timer=null;
    $('replay').textContent='回放';
    $('replay').setAttribute('aria-pressed',false);
  }
  const load=__DIRECT_ONLY__?null:()=>{
    clearDrawingSelection();
    drawingBook.open(['demo',markets[market][1],period],true);
    anchor=null;timestamps=null;stopReplay();
    const data=datasets[market], memory=new Float64Array(engine.memory.buffer,engine.buffer(),data.length);
    memory.set(data); count=engine.aggregate(length,period); bars=memory.subarray(0,count*5);
    $('title').textContent=markets[market][0];$('pair').textContent=markets[market][1]+' / USD';
    $('market-pick').value=String(market);$('coin').textContent=assetMarks[market][0];$('coin').style.background=assetMarks[market][1]; $('quote').textContent=decimalPrice(bars[count*5-2]);
    periods.forEach((b,i)=>b.setAttribute('aria-pressed',[1,5,15,60][i]===period));
    const sampleOffsets=[404,292,169,83,21];
    const demoFills=sampleOffsets.map((ago,i)=>{
      const minute=length-ago,side=i%2===0?'buy':'sell';
      return {time:epoch+minute*60000,price:Number(data[minute*5+3].toFixed(2)),wallet:['Orbit','Nova','Moss'][i%3],
        side,avatar:avatarSet[i%3],amount:[1.25,.48,2.1,.72,.54][i]};
    });
    // These synthetic wallets sell at the same instant. One wallet fills twice.
    const sharedSale=demoFills[3];
    for(const [wallet,avatarIndex,amount] of [['Nova',1,.38],['Moss',2,.95],['Reed',null,.26],['Orbit',0,.14]]){
      demoFills.push({...sharedSale,wallet,avatar:avatarSet[avatarIndex],amount});
    }
    receiveTrades(demoFills);
    // The offline feed has a deterministic, synthetic aggressor split per minute.
    metricInput={TAKER_BUY:{unit:markets[market][1],points:[]},TAKER_SELL:{unit:markets[market][1],points:[]}};
    for(let i=0;i<count;i++){
      let bought=0,sold=0;
      for(let m=i*period;m<Math.min(length,(i+1)*period);m++){
        const total=data[m*5+4],buy=total*(.5+.3*Math.sin(m*.021+market)+.15*Math.cos(m*.13));
        bought+=buy;sold+=total-buy;
      }
      metricInput.TAKER_BUY.points.push({time:barTime(i),value:bought});
      metricInput.TAKER_SELL.points.push({time:barTime(i),value:sold});
    }
    refreshData();displaySession(count-1);choices.forEach((b,i)=>b.setAttribute('aria-pressed',i===market)); reset();
  };
  const priceAxisWidth=72;
  const plotWidth=()=>canvas.clientWidth-priceAxisWidth;
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const barTime=i=>timestamps?timestamps[i]:epoch+i*period*60000;

  function timeIndex(time){
    if(!timestamps)return (time-epoch)/(period*60000);
    if(count===1||time>timestamps[count-1])return count-1+(time-timestamps[count-1])/(hostInterval||60000);
    let first=0,last=count;
    while(first<last){
      const middle=Math.floor((first+last)/2);
      if(timestamps[middle]<time)first=middle+1;
      else last=middle;
    }
    const right=clamp(first,1,count-1),left=right-1;
    return left+(time-timestamps[left])/(timestamps[right]-timestamps[left]);
  }

  function formatTime(i,precise=false){
    const iso=new Date(barTime(i)).toISOString();
    return iso.slice(5,precise?19:16).replace('T',' ');
  }

  let timeWindow=null;
  function getTimeWindow(start,end,width,future){
    // A full snapshot clears this cache. Tail updates can append timestamps
    // but cannot change the timestamps already inside this range.
    if(!timeWindow||timeWindow.start!==start||timeWindow.end!==end||timeWindow.width!==width||timeWindow.future!==future){
      timeWindow={start,end,width,future,dates:formatTime(start)+' — '+formatTime(end-1)+' UTC'};
    }
    return timeWindow;
  }

  function describeBar(i){
    return formatTime(i,true)+' UTC · '+['开','高','低','收']
      .map((label,k)=>label+' '+formatPrice(bars[i*5+k])).join('  ');
  }

  function announce(message,raw=false){
    const status=$('announce');
    if(status)status.textContent=raw?message:localLabel(message);
  }

  function updateDrawingHint(){
    const hint=$('drawhint');
    if(!hint)return;
    const kind=$('tool').value;
    writeText(hint,kind==='平移'?'':isPosition(kind)?'点击设置入场 · 拖动 TP / SL':drawingUI?.threePoint(kind)&&channelAnchor?'选择第三点 · Esc 取消':anchor?'选择第二点 · Esc 取消':
      ['水平线','垂直线','文字','箭头标记'].includes(kind)?'在主图选择位置':'选择第一点');
  }

  function cancelDrawing(){
    anchor=null;channelAnchor=null;
    updateDrawingHint();
    schedule();
  }

  function placePoint(point){
    if(!point)return;
    const kind=$('tool').value;
    if(isPosition(kind)){
      const row=initialPosition(kind,point,Math.round(drawingView.endTime(point[0])),drawingView.priceRange);
      if(drawingBook.edit(drawingBook.rows.length,row)){const index=drawingBook.rows.length-1;$('tool').value='平移';$('tool').dispatchEvent(new Event('change'));selectDrawing(index,true);}
      cancelDrawing();schedule();return;
    }
    if(kind==='气泡标注'){drawingTools().then(ui=>ui?.editText(point,-1,'气泡标注'));return;}
    if(kind==='价格标签'){drawingBook.edit(drawingBook.rows.length,[kind,point,[Math.round(drawingView.endTime(point[0])),point[1]]]);schedule();return;}
    if(kind==='文字'){drawingTools().then(ui=>ui?.editText(point));return;}
    if(drawingUI?.threePoint(kind)&&anchor&&!channelAnchor){channelAnchor=point;updateDrawingHint();schedule();return;}
    if(['水平线','垂直线','箭头标记','水平射线','交叉线'].includes(kind)||anchor){
      drawingBook.edit(drawingBook.rows.length,drawingUI?.threePoint(kind)?[kind,anchor,channelAnchor,point]:[kind,anchor||point,point]);
      cancelDrawing();
      announce('已添加'+kind);
    }else{
      anchor=point;
      updateDrawingHint();
      announce('已设置第一点。选择第二点，按 Esc 取消。');
      schedule();
    }
  }

  function scheduledDraw(){frame=0;perfMeasure('draw',renderFrame);}
  function schedule(){if(!disposed&&!awaitingSnapshot&&!frame)frame=requestAnimationFrame(scheduledDraw);}
  let drawnWidth=-1,drawnHeight=-1,drawnDpr=0;
  const perf=enablePerf();
  function draw(){renderFrame.styleCache?.flush();return perfMeasure('draw',renderFrame);}
  function renderFrame(){
    const localLabel=renderFrame.localLabel||String;
    if(disposed)return;
    const paint=appearance?.view;
    const minimal=body.classList.contains('minimal');
    const styleCache=renderFrame.styleCache??=createPlotStyle(body,()=>{renderFrame.legendBounds?.invalidate();uiGeometry.invalidate?.(true);schedule();});
    const theme=styleCache.read(),{color,colors}=theme;
    const up=colors.up,down=colors.down,muted=colors.axis,grid=minimal||paint?.options.canvas.horizontalGrid===false?'transparent':paint?.options.canvas.gridColor||colors.grid;
    if(flowDirty){flowDirty=false;rebuildTrades();flowUI?.refresh();}
    const addedIndicators=indicatorSnapshot().rows;
    const flowVisible=flowModel.count>0&&flowPaneVisible(flowModel);
    let plan=renderFrame.studyPlan;
    if(!plan||plan.rows!==addedIndicators||plan.flow!==flowVisible||plan.minimal!==minimal||plan.ma!==ma){
      const selectedPanes=[...studyPicker.panes],overlayKeys=[...studyPicker.overlays];
      if(flowVisible)selectedPanes.push('WALLET_FLOW');
      for(const row of addedIndicators){
        const pane=registeredDef(row.key).pane;
        if(pane==='separate')selectedPanes.push(row.key);
        if(pane==='overlay')overlayKeys.push(row.key);
      }
      if(ma&&!studyPicker.overlays.has('SMA'))overlayKeys.push('SMA');
      const canFocus=!minimal&&selectedPanes.some(key=>!hiddenStudies.has(key));
      $('focus').hidden=!canFocus;
      if(focused&&!canFocus)focusChart(false);
      if(focused)selectedPanes.length=0;
      plan=renderFrame.studyPlan={rows:addedIndicators,flow:flowVisible,minimal,ma,selectedPanes,overlayKeys,paneNames:minimal?[]:selectedPanes.filter(key=>!hiddenStudies.has(key))};
    }
    const {selectedPanes,overlayKeys,paneNames}=plan;
    const viewport=uiGeometry.readSize?.(plotScroll);
    const viewportHeight=viewport?.height??plotScroll.clientHeight;
    const compact=(viewport?.width??plotScroll.clientWidth)<600;
    const paneCount=paneNames.length;
    const mobileLayout=body.dataset.mobile==='true';
    if(!plan.layout||plan.height!==viewportHeight||plan.compact!==compact||plan.mobile!==mobileLayout){
      plan.layout=indicatorPaneLayout(viewportHeight,paneNames,{compact,embedded,mobile:mobileLayout,isPublic:registeredRow});
      plan.height=viewportHeight;plan.compact=compact;plan.mobile=mobileLayout;
    }
    const {sizes:paneSizes,total:panesHeight,extra}=plan.layout;
    const resized=extra!==extraStudyHeight;
    if(resized){
      extraStudyHeight=extra;
      plotStack.style.setProperty('--extra-study-height',extra+'px');
      plotStack.dataset.overflow=String(extra>0);
      browseStudies.hidden=extra===0;
      refreshStudyScroll();
    }
    const box=uiGeometry.readSize?.(canvas,resized);
    const w=box?.width??canvas.clientWidth,h=box?.height??canvas.clientHeight,d=devicePixelRatio;
    if(Number(plotStack.dataset.panes)!==paneCount)plotStack.dataset.panes=paneCount;
    drawnWidth=w;drawnHeight=h;drawnDpr=d;
    // A hidden or detached host gets its first viewport when it has a box.
    if(w<=0||h<=0)return;
    initializeView();
    if(defaultWindow&&end===count)span=Math.min(count,90);
    if(activeRange!=='reset'&&activeRange&&end===count&&timestamps){const target=rangeWindow(timestamps.subarray(0,count),Number(activeRange),hostInterval||60000);if(target)span=target.span;}
    const bitmapWidth=Math.round(w*d),bitmapHeight=Math.round(h*d);
    if(canvas.width!==bitmapWidth)canvas.width=bitmapWidth;
    if(canvas.height!==bitmapHeight)canvas.height=bitmapHeight;
    ctx ??= canvas.getContext('2d');
    ctx.setTransform(d,0,0,d,0,0);
    const undoDisabled=!anchor&&!drawingBook.canUndo,redoDisabled=!drawingBook.canRedo;
    if(undoButton.disabled!==undoDisabled)undoButton.disabled=undoDisabled;
    if(redoButton.disabled!==redoDisabled)redoButton.disabled=redoDisabled;
    const tool=(renderFrame.tool??=$('tool')).value;
    const cursor=hover?.x>=w-priceAxisWidth?'ns-resize':tool==='平移'?(pointers.size?'grabbing':'grab'):'crosshair';if(canvas.style.cursor!==cursor)canvas.style.cursor=cursor;
    if(paint)paint.background(ctx,w,h,color('panel'));else{ctx.fillStyle=color('panel');ctx.fillRect(0,0,w,h);}
    const width=w-priceAxisWidth,start=end-span;
    const future=end===count?addedIndicators.reduce((n,r)=>hiddenStudies.has(r.key)?n:Math.max(n,registeredDef(r.key).future?.(indicatorCollection.get(r.key))||0),0):0;
    const slots=span+Math.max(embedded?3:0,future),step=embedded&&span<10?Math.min(24,width/Math.max(1,slots)):width/Math.max(1,slots),plotLeft=width-slots*step;
    const totalStudies=overlayKeys.length+selectedPanes.length;
    const palette=totalStudies>1?theme.fullPalette:theme.palette;
    const collapsedPaneCount=selectedPanes.length-paneNames.length;
    const cappedLegend=overlayKeys.length+collapsedPaneCount>2;
    const legendDensity=cappedLegend?'compact':'regular';
    if(plotStack.dataset.studyDensity!==legendDensity)plotStack.dataset.studyDensity=legendDensity;
    const bounds=embedded?null:(renderFrame.legendBounds??=observePlotLegend(root,schedule)).read();
    const legendTop=(paneCount||cappedLegend)?bounds?.top||0:0;
    // A wallet marker needs its portrait and count badge below a wrapped legend.
    const hasSummary=bounds?.summary&&showTrades&&allTrades.length>0&&tool==='平移';
    const legendReserve=bounds&&(hasSummary||cappedLegend)?bounds.top+bounds.height+(hasSummary?36:8):0;
    const showVolume=!minimal&&!hiddenStudies.has('VOL');
    const markerMode=showTrades;
    const reserved=embedded?8:Math.max(parseFloat(color('plot-top')) || 76,legendReserve);
    const timeBottom=h-26,markerRailTop=timeBottom-24;
    const paneStart=markerRailTop-panesHeight;
    if(Number(plotStack.dataset.pricePaneHeight)!==paneStart)plotStack.dataset.pricePaneHeight=paneStart;
    const top=Math.min(reserved,cappedLegend?Math.max(14,paneStart-128):h*.31);
    const rawVolume=showVolume?Math.max(16,(paneStart-top)*(mobileLayout?.08:.11)):0;
    const volumeHeight=embedded&&mobileLayout?Math.min(rawVolume,Math.max(0,paneStart-top-7-280)):rawVolume;
    const bottom=paneStart-volumeHeight-7;
    if(Number(plotStack.dataset.plotTop)!==top)plotStack.dataset.plotTop=top;
    if(Number(plotStack.dataset.plotBottom)!==bottom)plotStack.dataset.plotBottom=bottom;
    if(Number(plotStack.dataset.visibleCandles)!==span)plotStack.dataset.visibleCandles=span;
    const rightMargin=Math.max(embedded?3:0,future);if(Number(plotStack.dataset.rightMarginBars)!==rightMargin)plotStack.dataset.rightMarginBars=rightMargin;
    const loading=externalLoading||!count;if(body.classList.contains('loading')!==loading)body.classList.toggle('loading',loading);
    const interval=hostInterval||period*60000;
    const cachedRanges=lastViewState&&lastViewState.revision===dataRevision&&lastViewState.interval===interval;
    const ranges=cachedRanges?lastViewState.ranges:timestamps?[30,60].filter(minutes=>rangeWindow(timestamps.subarray(0,count),minutes,hostInterval||60000)):[];
    const from=count?barTime(start):null,to=count?barTime(end-1)+interval:null;
    const prev=lastViewState;
    if(!prev||prev.from!==from||prev.to!==to||prev.count!==count||prev.activeRange!==activeRange||
       prev.minimal!==minimal||prev.paneHeight!==panesHeight||prev.panes.length!==paneNames.length||
       paneNames.some((key,i)=>key!==prev.panes[i])||(!cachedRanges&&(ranges.length!==prev.ranges.length||ranges.some((v,i)=>v!==prev.ranges[i])))){
      lastViewState={count,ranges,activeRange,panes:paneNames,minimal,paneHeight:panesHeight,from,to,interval,revision:dataRevision};
      const detail={count,ranges:ranges.slice(),activeRange,panes:paneNames.slice(),minimal,paneHeight:panesHeight,from,to};
      body.dispatchEvent(new CustomEvent('lumen:view',{bubbles:true,composed:true,detail}));
    }else if(!cachedRanges){prev.revision=dataRevision;prev.interval=interval;}
    projectPoint=drawingView=null;
    const timeRange=count?getTimeWindow(start,end,width,future):null;
    const visibleDates=timeRange?.dates??'';
    overview(bars,count,end,span,visibleDates);
    navigatorView?.(bars,count,end,span,period);
    writeText($('range-date'),visibleDates);
    const latestHidden=!count||end===count;
    if($('latest').hidden!==latestHidden)$('latest').hidden=latestHidden;
    if(!count||width<=0||bottom<=top){
      if(!inspectorPanel.hidden)visibleInspectorFields();
      tradeLayer?.render({enabled:false});writeCandleReadout.showMessage('暂无行情');writeHeaderReadouts();return;
    }
    const displayBars=paint?.bars(bars,count,dataRevision)||bars;
    let {low,high,volume}=candleExtent(displayBars,bars,start,end,dataRevision);
    const overlays=[];
    for(const key of overlayKeys){
      const series=indicators[key];
      if(!series)continue;
      overlays.push({key,series});
      for(const values of series)for(let i=start;i<end+future;i++)if(Number.isFinite(values[i])){
        low=Math.min(low,values[i]);high=Math.max(high,values[i]);
      }
    }
    if(high===low){const pad=Math.abs(high)*.001||1;low-=pad;high+=pad;}
    const log=$('log').checked&&low>0;
    const scale=v=>log?Math.log(v):v;
    const unscale=v=>log?Math.exp(v):v;
    const midpoint=(scale(high)+scale(low))/2;
    const halfRange=(scale(high)-scale(low))*.58/priceZoom;
    high=unscale(midpoint+halfRange);low=unscale(midpoint-halfRange);
    const scaledHigh=scale(high),scaledRange=scaledHigh-scale(low),priceHeight=bottom-top;
    const inverted=paint?.options.scales.invert;
    const x=i=>plotLeft+(i-start+.5)*step,y=inverted?v=>bottom-(scaledHigh-scale(v))/scaledRange*priceHeight:v=>top+(scaledHigh-scale(v))/scaledRange*priceHeight;
    indexAtX=px=>clamp(start+Math.floor((px-plotLeft)/step),start,end-1);
    const priceAtY=inverted?py=>unscale(scaledHigh-(bottom-py)/priceHeight*scaledRange):py=>unscale(scaledHigh-(py-top)/priceHeight*scaledRange);
    const gridLineWidth=pixelWidth(d);
    const stroke=(a,b,c,e,ink)=>{if(ctx.lineWidth!==gridLineWidth)ctx.lineWidth=gridLineWidth;if(a===c)a=c=snapPixel(a,d);if(b===e)b=e=snapPixel(b,d);ctx.strokeStyle=ink;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,e);ctx.stroke();};
    const axisFont=numericFont(ctx,color('sans'),paint?.options.canvas.fontSize||11),chipStyle={formatPrice,ink:color('price-label-ink'),font:axisFont};
    if(ctx.font!==axisFont)ctx.font=axisFont;
    measureText??=createTextMeasurer(ctx);
    const reference=bars[start*5+3];
    const relativePrices=percentScale&&reference;
    const axisPrice=value=>paint?paint.axis(value,reference,formatPrice):relativePrices?((value-reference)/Math.abs(reference)*100).toFixed(2)+'%':formatPrice(value);
    const closeY=Math.round(y(bars[(end-1)*5+3])*d)/d;
    const priceBand={left:0,right:w,top:closeY-6,bottom:closeY+6,kind:'last-price-band'};
    const rawMarks=timeRange.marks??=timeAxisTicks(barTime(start),barTime(end-1)+future*(hostInterval||period*60000),width,timeIndex,x,hostInterval||period*60000).filter(mark=>mark.px>=plotLeft);
    const marks=paint?paint.marks(rawMarks):rawMarks;paint?.extras(ctx,{marks,width,top,bottom,h,muted,symbol:$('title').textContent});
    // Horizontal grid only; time marks remain on the axis.
    const priceTickLabels=[],axisValues=priceAxisTicks(low,high,bottom-top),axisStep=Math.abs((axisValues[1]??0)-(axisValues[0]??0));
    let previousAxisY=Infinity;
    if(!minimal){ctx.strokeStyle=grid;ctx.lineWidth=pixelWidth(d);ctx.beginPath();}
    for(const value of axisValues) {
      const py=y(value);
      if(Math.abs(previousAxisY-py)<30)continue;
      if(!minimal){ctx.moveTo(0,snapPixel(py,d));ctx.lineTo(width,snapPixel(py,d));}
      priceTickLabels.push({text:axisPrice(value),baseline:py+4,bold:majorPriceTick(value,axisStep)});
      previousAxisY=py;
    }
    if(!minimal)ctx.stroke();
    const boll=overlays.find(item=>item.key==='BOLL')?.series;
    if(boll){
      const first=Math.max(start,19);
      if(first<end){
        ctx.save();ctx.globalAlpha=.065;ctx.fillStyle=palette[4]||color('study-4');ctx.beginPath();
        for(let i=first;i<end;i++)i===first?ctx.moveTo(x(i),y(boll[0][i])):ctx.lineTo(x(i),y(boll[0][i]));
        for(let i=end-1;i>=first;i--)ctx.lineTo(x(i),y(boll[2][i]));
        ctx.closePath();ctx.fill();ctx.restore();
      }
    }
    const denseColumns=step<1?perfMeasure('lod',()=>candleLOD(displayBars,start,end,x,dataRevision)):null;
    let indicatorProtected,indicatorText;
    for(const {key} of overlays){const def=registeredDef(key);if(def?.background||def?.paintUnder){const rects=(def.paintUnder||((c,o,v)=>drawIndicator(c,def,o,v)))(ctx,indicatorCollection.get(key),{start,end,x,y,top,bottom,width,step,color,params:registeredRow(key).params,avoid:uiGeometry.read()});if(rects)(indicatorProtected??=[]).push(...rects);}}
    drawPriceSeries(ctx,displayBars,{start,end,x,y,step,high,low,top,bottom,width,canvasWidth:w,log,denseColumns,paint,line,hollow:body.dataset.theme==='b',up,down,renderer:liveRenderer,effects:fx});
    if(showVolume){
      ctx.save();ctx.globalAlpha=.28;
      const barWidth=Math.min(10,Math.max(1,step*.62)),volumeBase=paneStart-2;
      // Keep submissions in candle order. GPU raster backends can round
      // coverage differently if the same translucent rectangles are regrouped.
      let previousInk;
      if(step<1){const columns=denseColumns;let max=1;for(const c of columns)max=Math.max(max,c.volume);for(const c of columns){const ink=c.close>=c.open?up:down;if(ink!==previousInk){ctx.fillStyle=ink;previousInk=ink;}const vh=c.volume/max*volumeHeight;ctx.fillRect(c.pixel,volumeBase-vh,1,vh);}}
      else for(let i=start;i<end;i++){
        const offset=i*5,ink=bars[offset+3]>=bars[offset]?up:down;
        if(ink!==previousInk){ctx.fillStyle=ink;previousInk=ink;}
        const vh=bars[offset+4]/(volume||1)*volumeHeight;
        ctx.fillRect(x(i)-barWidth/2,volumeBase-vh,barWidth,vh);
      }
      ctx.restore();
    }
    function plot(series,ordinate,ink){
      ctx.strokeStyle=ink;ctx.beginPath();let begun=false;
      if(step<1){for(const i of lineSamples(series,start,end,x)){if(i===null){begun=false;continue;}if(begun)ctx.lineTo(x(i),ordinate(series[i]));else ctx.moveTo(x(i),ordinate(series[i]));begun=true;}}
      else for(let i=start;i<end;i++){
        const value=series[i];if(!Number.isFinite(value)){begun=false;continue;}
        const px=x(i),py=ordinate(value);if(begun)ctx.lineTo(px,py);else{ctx.moveTo(px,py);begun=true;}
      }
      ctx.stroke();
    }
    if(overlays.length){
      ctx.save();ctx.beginPath();ctx.rect(0,top,width,bottom-top);ctx.clip();
      for(const {key,series} of overlays){
        const superDef=key==='SUPER'&&publicDefaults.get(key)?.definition,customDef=registeredDef(key)||superDef;
        if(customDef?.background)continue;
        if(customDef){if(customDef.paintText)(indicatorText??=[]).push({def:customDef,key});const protectedRects=drawIndicator(ctx,customDef,superDef?{up:series[0],down:series[1]}:indicatorCollection.get(key),{start,end,x,y,top,bottom,width,step,color,params:registeredRow(key)?.params,avoid:uiGeometry.read()});if(protectedRects)(indicatorProtected??=[]).push(...protectedRects);continue;}
        const appearance=overlayStyle[key], ink=palette[appearance.ink]||color('study-'+appearance.ink);
        series.forEach((values,k)=>{
          // Bollinger's middle line equals SMA 20. A dotted center keeps the SMA visible.
          ctx.setLineDash(key==='BOLL'&&k===1&&overlayKeys.includes('SMA')?[2,4]:appearance.dash||[]);
          plot(values,y,key==='SUPER'?[up,down][k]:ink);
        });
      }
      ctx.restore();
    }
    const close=bars[(end-1)*5+3],py=closeY,label=axisPrice(close),quoteInk=close>=bars[(end-1)*5]?up:down;
    ctx.save();ctx.setLineDash([5,4]);ctx.globalAlpha=.5;stroke(0,py,width,py,quoteInk);ctx.restore();

    const flowData=(embedded?paneNames:selectedPanes).includes('WALLET_FLOW')?flowModel.aggregate(timestamps?timestamps.subarray(0,count):Array.from({length:count},(_,j)=>barTime(j)),hostInterval||period*60000,bars):null;
    const paneTags=[],paneTickLabels=[];
    if(showVolume&&volumeHeight>=20&&!paint?.hideChips){const value=bars[(end-1)*5+4],chips=resolveAxisChips([{kind:'volume',y:paneStart-2-value/(volume||1)*volumeHeight,value,text:formatVolume(value),color:color('raised'),textColor:muted,height:16}],{left:width,right:w-2,top:bottom+7,bottom:paneStart-1});paneTags.push(...chips);paintAxisChips(ctx,chips,{...chipStyle,font:numericFont(ctx,color('sans'),10)});}
    const compactNumber=v=>(renderFrame.compactFormat??=Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1})).format(v);
    let paneOffset=paneStart;
    const paneTops=[];
    paneNames.forEach((name,index)=>{
      const pane=indicators[name]||external[name];
      const paneHeight=paneSizes[index],topY=paneOffset, bottomY=topY+paneHeight, dense=paneHeight<70;
      paneTops.push(topY);paneOffset=bottomY;
      if(name==='WALLET_FLOW'){
        stroke(0,topY,w,topY,color('line'));
        const domain=drawWalletFlow(ctx,flowData,{start,end,x,top:topY,bottom:bottomY,width,step,up,down,accent:color('accent'),grid});
        paneTickLabels.push({text:formatVolume(domain.max),baseline:topY+34},{text:formatVolume(domain.min),baseline:bottomY-3});return;
      }
      const ink=name==='OI'?color('accent'):palette[paneStyle[name]]||(paneStyle[name]?color('study-'+paneStyle[name]):palette[1]);
      stroke(0,topY,w,topY,color('line'));
      ctx.fillStyle=muted;
      if(!pane){
        ctx.fillText(localLabel('数据源未提供'),7,topY+35,width-14);
        return;
      }
      if(name==='OI'||name==='FUNDING'){
        const samples=stepSamples(pane[0],start,end),funding=name==='FUNDING';
        const firstObserved=pane[0].findIndex(Number.isFinite);
        const emptyRight=firstObserved>start?Math.min(width-8,x(firstObserved)-12):samples.length<2?Math.max(0,x(end-1)-16):0;
        if(firstObserved>start){ctx.save();ctx.globalAlpha=.25;ctx.setLineDash([1,4]);stroke(4,topY+paneHeight*.65,emptyRight,topY+paneHeight*.65,muted);ctx.restore();}
        const note=localLabel(firstObserved>start?'无早于 '+new Date(barTime(firstObserved)).toISOString().slice(11,16)+' 的数据':samples.length<2?'采集中…':'');
        if(ctx.font!==axisFont)ctx.font=axisFont;
        if(note&&emptyRight-12>ctx.measureText(note).width){ctx.textAlign='center';ctx.fillStyle=muted;ctx.fillText(note,(emptyRight+8)/2,topY+24+(paneHeight-24)/2+4);ctx.textAlign='left';}
        if(!samples.length){if(funding){ctx.save();ctx.setLineDash([3,3]);stroke(0,topY+(paneHeight+17)/2,width,topY+(paneHeight+17)/2,color('line'));ctx.restore();}return;}
        let min=Math.min(...samples.map(p=>p.value)),max=Math.max(...samples.map(p=>p.value));
        if(funding){const range=fundingScale(samples.map(p=>p.value));min=range.min;max=range.max;}
        const pad=(max-min)*.15||Math.abs(max)*.00015||.0001;
        if(!funding){min-=pad;max+=pad;}
        const axis=value=>bottomY-7-(value-min)/(max-min)*(paneHeight-31);
        for(const v of funding?[min,0,max]:[min,(min+max)/2,max]){
          if(!funding)stroke(0,axis(v),width,axis(v),grid);
          paneTickLabels.push({text:funding?fundingTick(v):compactNumber(v),baseline:axis(v)+4});
        }
        const latest=samples.at(-1).value,chipY=axis(latest),chipInk=funding?(latest>=0?up:down):color('accent');
        const chip={left:width,right:w-2,top:chipY-9,bottom:chipY+9,kind:funding?'funding':'oi'};
        if(!paint?.hideChips){paneTags.push(chip);
        ctx.fillStyle=chipInk;ctx.beginPath();ctx.roundRect(width,chip.top,w-width-2,18,3);ctx.fill();
        ctx.fillStyle=color('price-label-ink');ctx.textAlign='right';ctx.fillText(funding?latest.toFixed(5)+'%':compactNumber(latest),w-6,chipY+4,w-width-8);ctx.textAlign='left';}
        if(funding)drawFundingStep(ctx,pane[0],{start,end,x,y:axis,right:width,up,down,zeroInk:color('line')});
        else drawStepArea(ctx,pane[0],{start,end,x,y:axis,bottom:bottomY,top:topY,right:width,ink:color('accent')});
        return;
      }
      const customDef=registeredDef(name);
      if(customDef){
        const result=indicatorCollection.get(name),extent=indicatorExtent(customDef,result,start,end);
        if(!extent){ctx.fillStyle=muted;ctx.fillText(localLabel('样本不足'),8,topY+35);return;}
        const axis=value=>bottomY-8-(value-extent.min)/(extent.max-extent.min)*Math.max(9,paneHeight-32);
        const format=value=>indicatorTick(customDef,value);
        for(const level of customDef.levels||[]){if(level.value<extent.min||level.value>extent.max)continue;stroke(0,axis(level.value),width,axis(level.value),grid);paneTickLabels.push({text:level.label,baseline:axis(level.value)+4});}
        if(!customDef.levels?.length)for(const value of [extent.min,extent.max])paneTickLabels.push({text:format(value),baseline:axis(value)+4});
        drawIndicator(ctx,customDef,result,{start,end,x,y:axis,top:topY+23,bottom:bottomY,width,step,color,params:registeredRow(name).params});
        if(paint?.hideChips)return;
        const paneChips=resolveAxisChips(customDef.outputs.flatMap(o=>{const value=result[o.key][end-1];return Number.isFinite(value)?[{kind:'indicator-pane',y:axis(value),value,text:format(value),color:indicatorInk(customDef,o,registeredRow(name).params,color)}]:[];}),{left:width,right:w-2,top:topY+23,bottom:bottomY-1});
        paneTags.push(...paneChips);paintAxisChips(ctx,paneChips,chipStyle);return;
      }
      const bounded=['RSI','STOCH','STOCHRSI','MFI','ADX','WR'].includes(name);
      const guides=name==='WR'?[-80,-20]:['STOCHRSI','STOCH','MFI'].includes(name)?[20,80]:name==='ADX'?[25,50]:[30,70];
      let min=bounded?(name==='WR'?-100:0):Infinity,max=bounded?(name==='WR'?0:100):-Infinity;
      if(['MACD','TAKER','LIQS','FUNDING'].includes(name))min=max=0;
      let hasValues=false;
      for(const series of pane){
        if(bounded){
          for(let i=start;i<end;i++)if(Number.isFinite(series[i])){hasValues=true;break;}
          if(hasValues)break;
        }else{
          const extent=paneExtent(series,start,end,dataRevision);
          if(extent.lowAt<0)continue;
          hasValues=true;min=Math.min(min,extent.min);max=Math.max(max,extent.max);
        }
      }
      if(!hasValues){
        ctx.fillText(localLabel(metricNames[name]?'当前时段无样本':'样本不足'),7,topY+35,width-14);
        return;
      }
      if(!bounded&&max===min){const pad=Math.abs(min)*.01||1;min-=pad;max+=pad;}
      const axisBottom=bottomY-(dense?3:8),axisRange=max-min,axisHeight=Math.max(9,paneHeight-(dense?27:31));
      const axis=v=>axisBottom-(v-min)/axisRange*axisHeight;
      if(bounded){ctx.save();ctx.fillStyle=ink;ctx.globalAlpha=.06;ctx.fillRect(0,axis(guides[1]),width,axis(guides[0])-axis(guides[1]));ctx.restore();}
      if(!dense||bounded)for(const v of bounded?guides:[min,max]){
        stroke(0,axis(v),width,axis(v),grid);
        if(!dense)paneTickLabels.push({text:bounded?String(v):formatPrice(v),baseline:axis(v)});
      }
      if(dense&&Number.isFinite(pane[0][end-1])){
        // In a shallow oscillator pane the cursor value already lives in its
        // legend. Use the axis for the nearest reference level instead.
        const lastValue=pane[0][end-1];
        const reference=bounded?guides.reduce((best,v)=>Math.abs(v-lastValue)<Math.abs(best-lastValue)?v:best)
          :name==='MACD'?0:lastValue;
        const labelY=clamp(axis(reference)+4,topY+13,bottomY-2);
        if(name==='MACD')stroke(0,axis(0),width,axis(0),grid);
        ctx.fillStyle=muted;
        paneTickLabels.push({text:bounded||name==='MACD'?String(reference):formatPrice(reference),baseline:labelY});
      }
      if(name==='FUNDING')stroke(0,axis(0),width,axis(0),color('line'));
      pane.forEach((series,k)=>{
        if(['TAKER','LIQS','FUNDING'].includes(name)||(name==='MACD'&&k===2)){
          let lastFill;
          const paired=pane.length===2,zero=axis(0),barWidth=Math.max(1,Math.min(6,step*(paired?.37:.32)));
          ctx.save();if(name==='FUNDING')ctx.globalAlpha=.7;
          for(let i=start;i<end;i++){
            const value=series[i];if(!Number.isFinite(value))continue;
            const fill=paired?(k===0?up:down):value>=0?up:down;
            if(fill!==lastFill){ctx.fillStyle=fill;lastFill=fill;}
            const py=axis(value);
            ctx.fillRect(x(i)+step*(paired?(k===0?-.4:0):-.16),Math.min(zero,py),barWidth,Math.max(1,Math.abs(py-zero)));
          }
          ctx.restore();
        }else{
          const lineInk=k?palette[k+1]:ink;
          if(name==='OI')drawStepArea(ctx,series,{start,end,x,y:axis,bottom:bottomY,top:topY,step,ink:lineInk});
          else plot(series,axis,lineInk);
          if(metricNames[name]){
            ctx.fillStyle=lineInk;
            for(let i=start;i<end;i++)if(Number.isFinite(series[i])&&
              (i===start||!Number.isFinite(series[i-1]))&&(i===end-1||!Number.isFinite(series[i+1]))){
              ctx.beginPath();ctx.arc(x(i),axis(series[i]),2.5,0,Math.PI*2);ctx.fill();
            }
          }
        }
      });
      if(paint?.hideChips)return;
      const candidates=[];
      for(let k=0;k<pane.length;k++){
        const value=pane[k][end-1];
        if(Number.isFinite(value))candidates.push({kind:'indicator-pane',y:axis(value),value,text:bounded?String(Math.round(value)):formatPrice(value),color:k?palette[k+1]:ink});
      }
      const chips=resolveAxisChips(candidates,{left:width,right:w-2,top:topY+23,bottom:bottomY-1});
      paneTags.push(...chips);paintAxisChips(ctx,chips,chipStyle);
    });
    const protection=candleProtection(displayBars,start,end,span,x,y,step,d,paint?14:10,dataRevision,tradeLayer);
    let coordinateMap,prepared=false;
    const coordinates=()=>coordinateMap??=createCoordinateMap({
      times:timestamps?timestamps.subarray(0,count):Array.from({length:count},(_,i)=>barTime(i)),
      left:plotLeft-start*step,step,top:inverted?bottom:top,bottom:inverted?top:bottom,low,high,scale,unscale,intervalMs:hostInterval||period*60000
    });
    prepareDrawingView=()=>{if(prepared)return;prepared=true;
    coordinates();
    projectPoint=(px,py,snap=false,shift=false)=>{
      if(shift&&anchor){const p=constrainPoint({x:x(timeIndex(anchor[0])),y:y(anchor[1])},{x:px,y:py});px=p.x;py=p.y;}
      if(px<0||px>=width||py<top||py>bottom)return null;
      const index=indexAtX(px),price=priceAtY(py);
      if(snap||magnet){const candidates=[];for(let j=Math.max(0,index-1);j<=Math.min(count-1,index+1);j++)candidates.push({time:barTime(j),open:bars[j*5],high:bars[j*5+1],low:bars[j*5+2],close:bars[j*5+3]});const point=magnetPoint({x:px,y:py},candidates,{x:t=>x(timeIndex(t)),y});if(point)return point;}
      return coordinateMap.unproject({x:px,y:py});
    };
    drawingView={localLabel:text=>localLabel(text),touch:body.dataset.thumb==='true',sourceVersion:dataRevision,intervalMs:hostInterval||period*60000,volumeBasis,from:barTime(start),to:barTime(end-1),barsInRange:(a,b)=>{const out=[];for(let i=Math.max(0,Math.ceil(timeIndex(Math.min(a,b))));i<=Math.min(count-1,Math.floor(timeIndex(Math.max(a,b))));i++)out.push([barTime(i),bars[i*5+3],bars[i*5],bars[i*5+1],bars[i*5+2],bars[i*5+4]]);return out;},until:replayUntil,pointAt:(x,y,snap=false,shift=false)=>projectPoint(x,y,snap,shift),lastPriceY:closeY,indexAtTime:timeIndex,x:time=>coordinateMap.project([time,low]).x,y,width,top,bottom,textWidth:label=>ctx.measureText(label).width,priceRange:high-low,
      endTime:time=>{
        const px=coordinateMap.project([time,low]).x,delta=Math.min(180,width*.32);
        const edge=clamp(px+(px>width*.65?-delta:delta),4,width-4);
        return coordinateMap.unproject({x:edge,y:top})[0];
      },
      shift(row,handle,origin,target,snap=false,constrain=false){
        if(row[4]?.locked)return row;if(constrain)target=constrainPoint(origin,target);
        const next=structuredClone(row),point=projectPoint(clamp(target.x,0,width-.01),clamp(target.y,top,bottom),snap);
        if(!point)return next;
        const initial=projectPoint(clamp(origin.x,0,width-.01),clamp(origin.y,top,bottom)),expanded=drawingUI?.shiftExpanded(row,handle,point,p=>[p[0]+point[0]-initial[0],unscale(scale(p[1])-(target.y-origin.y)*scaledRange/priceHeight*(inverted?-1:1))]);if(expanded)return expanded;
        if(isPosition(row[0])){
          const p=next[3],entry=next[1][1],long=row[0]==='多头仓位',epsilon=entry*.000001;
          if(handle===3)p.tp=long?Math.max(entry+epsilon,point[1]):Math.max(epsilon,Math.min(entry-epsilon,point[1]));
          else if(handle===4)p.sl=long?Math.max(epsilon,Math.min(entry-epsilon,point[1])):Math.max(entry+epsilon,point[1]);
          else if(handle===1){next[1]=[point[0],clamp(point[1],Math.min(p.tp,p.sl)+epsilon,Math.max(p.tp,p.sl)-epsilon)];next[2][1]=next[1][1];}
          else if(handle===2)next[2]=[point[0]===next[1][0]?point[0]+1:point[0],entry];
          else {
            const initial=projectPoint(clamp(origin.x,0,width-.01),clamp(origin.y,top,bottom));
            const dt=point[0]-initial[0],delta=point[1]-initial[1];
            if(Math.min(entry+delta,p.tp+delta,p.sl+delta)>0){for(const a of [next[1],next[2]]){a[0]+=dt;a[1]+=delta;}p.tp+=delta;p.sl+=delta;}
          }
        }else if(handle){next[handle]=point;if(row[0]==='画笔')next[3][handle===1?0:next[3].length-1]=point;}
        else {
          const initial=projectPoint(clamp(origin.x,0,width-.01),clamp(origin.y,top,bottom));
          const dt=point[0]-initial[0],unit=scaledRange/priceHeight*(inverted?-1:1),dy=target.y-origin.y;
          if(row[0]==='画笔')next[3]=row[3].map(p=>[p[0]+dt,unscale(scale(p[1])-dy*unit)]);
          for(const i of drawingUI?.threePoint(row[0])?[1,2,3]:[1,2])next[i]=[row[0]==='水平线'?row[i][0]:row[i][0]+dt,row[0]==='垂直线'?row[i][1]:unscale(scale(row[i][1])-dy*unit)];
        }
        return next;
      }
    };
    };
    projectPoint=(...args)=>{prepareDrawingView();return projectPoint(...args);};
    const selected=inspectedTime===null?null:Math.round(timeIndex(inspectedTime));
    const keyboardIndex=selected!==null&&selected>=start&&selected<end?selected:null;
    const pointerIndex=hover&&hover.x>=0&&hover.x<width&&hover.y>=0&&hover.y<h
      ?indexAtX(hover.x):null;
    if(overlayLayer.count){
      coordinates();
      // The public diagnostic view is published after painting. Overlay placement
      // must use the tool and exclusion zones from this projection instead.
      overlayLayer.draw(ctx,{localLabel,from:barTime(start),to:barTime(end-1)+(hostInterval||period*60000),intervalMs:hostInterval||period*60000,start,end,count,width,top,bottom,low,high,step,color,project:coordinateMap.project,unproject:coordinateMap.unproject,
        get placement(){
          const boxes=[...uiGeometry.read(),...protection.recent,priceBand];
          return {tool,plotLeft,protectedRects:boxes.map(r=>({...r})).concat(protectedRegistry.rects())};
        }});
    }
    let drawingLayer=emptyDrawingLayer,drawingGeometryChanged=false;
    if(drawingBook.rows.length||anchor||drawingUI?.preview){
      prepareDrawingView();const drawingRows=anchor||drawingUI?.preview?drawingBook.rows.slice():drawingBook.rows;
      drawingGeometryChanged=drawingUI?.position(editPreview||drawingRows[selectedDrawing],drawingView);
      if(drawingUI?.preview)drawingRows.push(drawingUI.preview);
      if(anchor){const preview=hover?projectPoint(hover.x,hover.y,hover.snap,hover.shift):null;if(preview)drawingRows.push(drawingUI?.threePoint(tool)?[tool,anchor,channelAnchor||preview,preview]:[tool,anchor,preview]);}
      drawingLayer=renderDrawingLayer(ctx,drawingRows,{...drawingView,color,formatPrice,axisRight:w,deferTags:true,onReady:schedule,intervalMs:hostInterval||period*60000,pricePrecision:customPriceFormatter?.resolvedOptions().maximumFractionDigits??2},selectedDrawing,editPreview);
      syncDrawingProtection(drawingLayer.rects);
    }else if(latestDrawingRects.length)syncDrawingProtection(emptyDrawingLayer.rects);
    const i=pointerIndex??keyboardIndex??end-1;
    const crosshairActive=pointerIndex!==null||keyboardIndex!==null;
    const cursorY=crosshairActive?(hover&&hover.y>=top&&hover.y<=bottom?hover.y:keyboardIndex!==null?y(bars[i*5+3]):null):null;
    const timeTag=crosshairActive?(paint?paint.time(barTime(i),true):formatTime(i,true)):'',tagWidth=crosshairActive?Math.min(width,measureText(timeTag).width+12):0;
    const tagLeft=Math.max(0,Math.min(x(i)-tagWidth/2,width-tagWidth));
    const intervalMs=hostInterval||period*60000,priceCountdown=end===count&&(!paint||paint.options.scales.lastPrice==='value-countdown')?barCountdown(barTime(end-1),intervalMs):null;
    if(priceCountdown&&priceCountdown!=='00:00'){
      axisTimer??=setTimeout(()=>{axisTimer=null;schedule();},1000-Date.now()%1000);
    }else if(axisTimer!=null){clearTimeout(axisTimer);axisTimer=null;}
    const chipRows=[{kind:'price',priority:100,y:closeY,value:close,text:label,color:quoteInk,height:priceCountdown?32:18,countdown:priceCountdown},...drawingLayer.chips];
    if(cursorY!==null)chipRows.push({kind:'crosshair-price',priority:90,y:cursorY,value:priceAtY(cursorY),text:axisPrice(priceAtY(cursorY)),color:color('chip'),textColor:color('ink')});
    const alertRows=alerts.list();
    for(const row of alertRows){if(row.options&&row.options.kind!=='price')continue;const yy=y(row.price);if(yy>=top&&yy<=bottom)chipRows.push({id:row.id,kind:'alert-chip',priority:70,y:yy});}
    for(const {key,series} of overlays){if(hiddenStudies.has(key))continue;const def=registeredDef(key),row=registeredRow(key);series.forEach((values,k)=>{if(def?.noAxisChip)return;const value=values[end-1],yy=y(value);if(!Number.isFinite(value)||yy<top||yy>bottom)return;const ink=def?indicatorInk(def,def.outputs[k],row.params,color):palette[(overlayStyle[key]?.ink||1)+k]||color('study-1');chipRows.push({kind:'indicator-price',priority:50,y:yy,value,color:ink,series:key});});}
    const axisChips=chipLayout(paint?paint.chips(chipRows,reference,formatPrice):chipRows,{left:width,right:w-2,top,bottom});
    const occupied=[...paneTags,...axisChips];
    if(crosshairActive)occupied.push({left:tagLeft,right:tagLeft+tagWidth,top:h-23,bottom:h-3,kind:'time'});
    alertHoverPrice=cursorY!==null?priceAtY(cursorY):null;
    const alertButton=$('alert-axis-create');let actionBox;
    if(alertHoverPrice!==null)for(const dy of [12,-34,34,-56,56]){
      const box={left:width+2,right:width+32,top:cursorY+dy,bottom:cursorY+dy+22,kind:'alert-create'};
      if(box.top>=top&&box.bottom<=bottom&&axisLabelVisible(box,occupied,2)){actionBox=box;break;}
    }
    if(alertButton.hidden!==!actionBox)alertButton.hidden=!actionBox;
    if(actionBox){const left=actionBox.left+'px',top=actionBox.top+'px';if(alertButton.style.left!==left)alertButton.style.left=left;if(alertButton.style.top!==top)alertButton.style.top=top;occupied.push(actionBox);}
    const alertLayer=alerts.draw(ctx,{width,axisRight:w,top,bottom,y,color,chipFor:id=>axisChips.find(c=>c.kind==='alert-chip'&&c.id===id)},occupied,alertRows);
    paintAxisChips(ctx,alertRows.length?axisChips.filter(chip=>chip.kind!=='alert-chip'):axisChips,chipStyle);
    const visibleTicks=drawAxisTicks(ctx,{priceTickLabels,paneTickLabels,marks,occupied,font:axisFont,muted,w,width,h,interval:hostInterval||period*60000,measureText});
    stroke(0,timeBottom,w,timeBottom,color('line'));stroke(width,0,width,timeBottom,color('line'));
    // Full-history times are diagnostic data, not a render input. Materialize
    // them only when a consumer reads the field, instead of allocating 100k
    // numbers on every crosshair, pan or streaming redraw.
    const diagnosticTimes=timestamps,diagnosticCount=count,diagnosticStart=start,diagnosticSpan=span,diagnosticPeriod=period;let diagnosticTimeArray;
    const diagnosticView={get candleRects(){return protection.candles;},priceText:label,priceCountdown,priceInk:quoteInk,walletFlow:{filter:flowModel.filter,options:flowModel.options,count:flowModel.count},indicators:addedIndicators,gutter:embedded&&!mobileLayout?36:0,plotLeft,alertCurrentPrice:alerts.current,priceBounds:{low,high,log},alerts:alertRows.map(({options,...row})=>row),drawings:drawingLayer.diagnostics,tool:tool,intervalMs:hostInterval||period*60000,count,span,start,end,firstTime:barTime(start),lastTime:barTime(end-1),defaultBars:Math.min(count,90),defaultFirstTime:barTime(Math.max(0,count-90)),defaultLastTime:barTime(count-1),get barTimes(){return diagnosticTimes?(diagnosticTimeArray??=Array.from(diagnosticTimes.subarray(0,diagnosticCount))):undefined;},get visibleTimes(){return Array.from({length:diagnosticSpan},(_,n)=>diagnosticTimes?diagnosticTimes[diagnosticStart+n]:epoch+(diagnosticStart+n)*diagnosticPeriod*60000);},lod:step<1,slotWidth:step,plotWidth:width,top,bottom,width:w,height:h,
      crosshair:crosshairActive?{x:x(i),y:cursorY,index:i,price:alertHoverPrice}:null,tags:occupied.map(box=>({...box})),ticks:visibleTicks};
    const legendRows=[];
    function customReadout(key,index){const def=registeredDef(key);if(def.legendOnly)return '';const raw=indicatorCollection.get(key),series=def.display?def.display(raw):raw;return def.outputs.map(o=>{const value=series[o.key][index];return Number.isFinite(value)?(def.outputs.length===1?'':(/\p{Script=Han}/u.test(o.label)&&isBuiltinIndicator(def.id)?localLabel(o.label):o.label)+' ')+(['VOL','OBV'].includes(def.id)?formatVolume(value):value.toFixed(def.precision??2)):'—';}).join('  ');}

    function addLegend(key,label,detailName,readout,compact,ink,paneY){
      const readOnly=key==='OI'||key==='FUNDING'||key==='WALLET_FLOW';
      legendRows.push({key,name:label,shortName:readOnly||key==='VOL'?label:compactLabels[key]||key,detailName,readout,compact,color:ink,valueColor:readOnly?undefined:ink,editable:!readOnly,shown:!hiddenStudies.has(key),paneY});
    }
    function addCustomLegend(key,def,paneY){
      const params=registeredRow(key).params;
      const title=def.legendName?def.legendName(params,localLabel):(def.shortName||def.name)+(params.period?' '+params.period:'');
      const readout=customReadout(key,i);
      addLegend(key,title,def.name,readout,readout,indicatorInk(def,def.outputs[0],params,color),paneY);
      if(def.legendOnly&&paneY===undefined)legendRows.at(-1).shortName=title;
    }
    for(const key of overlayKeys){
      const series=indicators[key],customDef=registeredDef(key),tone=overlayStyle[key]?.ink||1;
      if(customDef){addCustomLegend(key,customDef);continue;}
      const {detail,short}=valuesAt(key,series,i);
      addLegend(key,signatures[key],key,detail,
        totalStudies>3?short:undefined,palette[tone]||color('study-'+tone));
    }
    const volumeText=formatVolume(bars[i*5+4]), absoluteCloseText=relativePrices?undefined:label;
    if(!minimal)addLegend('VOL',embedded?'Vol':localLabel('成交量'),'VOL',volumeText);
    for(const name of selectedPanes){
      const tone=paneStyle[name]||1;
      const paneIndex=paneNames.indexOf(name);
      if(embedded&&paneIndex<0)continue;
      const paneY=paneIndex<0?undefined:paneTops[paneIndex]+1-legendTop;
      const useShort=compact||paneSizes[paneIndex]<70||totalStudies>3;
      if(name==='WALLET_FLOW'){
        const unit=flowModel.options.unit==='usd'?'USD':baseSymbol(),readout=flowReadout(flowData,start,end,crosshairActive?i:null,unit,formatVolume);
        const label=localLabel('钱包流');
        addLegend(name,label+' · '+flowLabel(flowModel.filter,localLabel),label,localLabel(readout),compact?localLabel(flowReadout(flowData,start,end,crosshairActive?i:null,unit,formatVolume,true)):undefined,color('accent'),paneY);
        continue;
      }
      const customDef=registeredDef(name);
      if(customDef){addCustomLegend(name,customDef,paneY);continue;}
      const series=indicators[name]||external[name],{detail,short}=valuesAt(name,series,i);
      const unit=name==='EMA_PANE'?(timestamps?' · 主图单位':' USD'):'';
      const clean=value=>localLabel(value==='—'||value==='未提供'?value:value+unit);
      addLegend(name,localLabel(name==='OI'?'持仓量 OI':name==='FUNDING'?'资金费率':signatures[name]),localLabel(metricNames[name]||name),clean(detail),
        useShort?clean(short):undefined,palette[tone]||color('study-'+tone),paneY);
      if(name==='OI'){const value=stepSamples(series?.[0]||[],i,i+1).at(-1)?.value;if(Number.isFinite(value)){legendRows.at(-1).readout=compactNumber(value);legendRows.at(-1).compact=compactNumber(value);}}
      if(name==='FUNDING'){
        const value=stepSamples(series?.[0]||[],i,i+1).at(-1)?.value;
        if(Number.isFinite(value)){
          const funding=fundingReadout(value),row=legendRows.at(-1);
          row.annualized=' · '+localLabel('年化')+' '+funding.annualized;
          row.readout=funding.hourly+row.annualized;row.compact=funding.hourly;row.annualDirection=funding.positive?'rise':'fall';
        }
      }
    }
    const animateReadouts=!crosshairActive&&end===count&&!pointers.size&&legend.lastRevision!==dataRevision;
    legend.lastRevision=dataRevision;
    const legendChanged=legend.render(legendRows,{animate:animateReadouts,colors});
    if(crosshairActive){
      if(paint)paint.crosshair(ctx);else ctx.setLineDash([3,4]);const crosshairInk=paint?.options.canvas.crosshairColor||'rgba(255,255,255,.28)';stroke(x(i),top,x(i),h-22,crosshairInk);
      if(cursorY!==null)stroke(0,cursorY,width,cursorY,crosshairInk);
      ctx.setLineDash([]);
      function axisTag(text,left,baseline,maxWidth,measuredWidth=ctx.measureText(text).width+8){
        const size=left>=width?w-width-2:Math.min(maxWidth,measuredWidth);
        ctx.fillStyle=color('chip');ctx.beginPath();ctx.roundRect(left,baseline-13,size,18,4);ctx.fill();
        ctx.fillStyle=color('ink');
        if(left>=width){ctx.textAlign='right';ctx.fillText(text,w-6,baseline,maxWidth-8);ctx.textAlign='left';}
        else ctx.fillText(text,left+4,baseline,maxWidth-8);
      }

      ctx.fillStyle=color('chip');ctx.beginPath();ctx.roundRect(tagLeft,h-23,tagWidth,20,4);ctx.fill();
      ctx.fillStyle=color('ink');ctx.textAlign='center';ctx.fillText(timeTag,tagLeft+tagWidth/2,h-9,tagWidth-12);ctx.textAlign='left';
    }
    const inspectorOpen=!inspectorPanel.hidden;
    if(!inspectorOpen)inspectorCurrent=false;
    let readoutGeometryChanged=false;
    if(i!==writeCandleReadout.readoutIndex||(inspectorOpen&&!inspectorCurrent)){
      writeCandleReadout.readoutIndex=i;
      const open=bars[i*5],closePrice=bars[i*5+3],pct=open?(closePrice-open)/Math.abs(open)*100:null;
      const parts=$('title').textContent.split(' · '),symbol=timestamps?parts[0]:markets[market][1]+' / USD',source=sourceName||parts.slice(1).join(' · '); 
      const caption=symbol+' · '+((hostInterval||period*60000)/60000)+(source?' · '+source:'');if($('plot-symbol').textContent!==caption){writeText($('plot-symbol'),caption);readoutGeometryChanged=true;}
      const timestamp=formatTime(i,true);
      const values=[formatPrice(open),formatPrice(bars[i*5+1]),formatPrice(bars[i*5+2]),
        (i===end-1?absoluteCloseText:undefined)??formatPrice(closePrice),volumeText];
      const direction=closePrice>=open?'rise':'fall';
      const change=pct===null?null:(pct>=0?'+':'')+pct.toFixed(2)+'%';
      readoutGeometryChanged=writeCandleReadout(values,change,timestamp+' UTC',direction,animateReadouts,colors)||readoutGeometryChanged;
      if(inspectorOpen){
        visibleInspectorFields();
        writeText($('inspect-time'),timestamp);
        inspectorFields.forEach((el,k)=>writeText(el,values[k]));
        if(inspectorFields[3].className!==direction)inspectorFields[3].className=direction;
        const extent=bars[i*5+1]-bars[i*5+2], position=$('candle-pos');
        if(position.hidden!==!extent)position.hidden=!extent;
        if(extent){
          const left=(100*(bars[i*5+3]-bars[i*5+2])/extent)+'%';
          if(position.style.left!==left)position.style.left=left;
        }
        inspectorCurrent=true;
      }
    }
    const historyNote=$('history-note');
    if(!historyNote.hidden){const noteTop=(top+44+(overlayKeys.length+(minimal?0:1))*18+5)+'px';if(historyNote.style.top!==noteTop)historyNote.style.top=noteTop;}
    const uiRects=uiGeometry.read(legendChanged||drawingGeometryChanged||readoutGeometryChanged);
    const footerRect={left:0,right:w,top:h,bottom:h+32,kind:'footer'};
    const candleRects=protection.recent;
    if(indicatorText){const avoid=[...occupied,...candleRects,...uiRects,...drawingLayer.rects,...protectedRegistry.rects(),priceBand];for(const textRole of ['table','label','box'])for(const {def,key} of indicatorText){const rects=def.paintText(ctx,indicatorCollection.get(key),{start,end,x,y,top,bottom,width,step,color,avoid,textRole});if(rects){(indicatorProtected??=[]).push(...rects);avoid.push(...rects);}}}
    latestProtected=[...occupied,...(indicatorProtected||emptyDrawingLayer.rects),priceBand,...candleRects,...uiRects,footerRect];
    const allProtected=[...latestProtected,...protectedRegistry.rects()];
    syncMarkerFade(tool);
    tradeLayer?.render({start,end,barTime,timeIndex,x,y,width,top,bottom,barsRevision:bars,
      barLow:j=>displayBars[j*5+(inverted?1:2)],barHigh:j=>displayBars[j*5+(inverted?2:1)],
      enabled:markerMode,intervalMs:timestamps?hostInterval:period*60000,count,
      bounds:{left:0,top:0,right:width,bottom:paneStart-1},edgeBounds:{left:0,top:markerRailTop,right:width,bottom:timeBottom},
      protectedRects:allProtected,candleRects:protection.candles});
    canvas.lumenView=Object.freeze(Object.assign(diagnosticView,{protectedRects:allProtected.map(rect=>({...rect})),markerPlacements:tradeLayer?.placements()||[],markersVisible:showTrades,markersFaded:manualMarkerFade||pointers.size>0||tool!=='平移'}));
    writeHeaderReadouts(end===count?absoluteCloseText:undefined);
    fx?.frame(canvas.lumenView,tradeLayer?.effectsView(),bars[(count-1)*5+3],colors);
    onPublicRange?.(barTime(start),barTime(end-1),span,intervalMs);
    if(onPublicCrosshair){if(crosshairActive)onPublicCrosshair(barTime(i),alertHoverPrice,x(i),cursorY);else onPublicCrosshair(null);}
    if(onCrosshairTime){
      const time=pointerIndex===null?null:barTime(pointerIndex);
      if(time!==lastPointerTime){
        lastPointerTime=time;
        if(time!==null)onCrosshairTime(time);
      }
    }
  }

  function pan(target){
    activeRange=null;
    if(Math.round(target)<count)defaultWindow=false;
    end=clamp(Math.round(target),span,count);
    schedule();
  }

  function zoomTo(targetSpan,fraction,anchorIndex){
    if(!count)return;
    defaultWindow=false;activeRange=null;
    span=clamp(Math.round(targetSpan),Math.min(10,count),count);
    // Keep the discrete candle under the gesture center even when the new span is odd.
    const column=Math.floor(fraction*(span+(embedded?3:0))+1e-8);
    pan(Math.floor(anchorIndex+1e-8)-column+span);
  }

  function zoom(factor,fraction=1){
    initializeView();
    const view=zoomWindow({count,end,span,target:span*factor,fraction,margin:embedded?3:0});
    defaultWindow=false;span=view.span;pan(view.end);
  }

  function pointerPosition(event){
    const rect=canvas.getBoundingClientRect();
    return {x:event.clientX-rect.left,y:event.clientY-rect.top};
  }

  function pinchGeometry(){
    const [a,b]=pointers.values();
    return {
      fraction:clamp((a.x+b.x)/(2*plotWidth()),0,1),
      distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),
    };
  }

  canvas.onpointerdown=event=>{fx?.input('stop');
    if(!count||event.button!==0||pointers.size===2)return;
    if(pointers.size&&(event.pointerType!=='touch'||gesture.pointerType!=='touch'))return;
    const width=canvas.clientWidth-priceAxisWidth;
    if(width<=0)return;
    initializeView(width+priceAxisWidth);
    const point=pointerPosition(event);
    pointers.set(event.pointerId,point);syncMarkerFade();
    canvas.setPointerCapture(event.pointerId);
    inspectedTime=null;
    canvas.dataset.grabbing='true';
    if(pointers.size===2){
      clearDrawingSelection();cancelDrawing();
      const {fraction,distance}=pinchGeometry();
      gesture={distance,span,anchorIndex:end-span+fraction*(span+(embedded?3:0))};
      hover=null;
    }else{
      gesture={start:point,end,span,slotWidth:(canvas.clientWidth-priceAxisWidth)/(span+(embedded?3:0)),pointerType:event.pointerType,canTap:true,priceScale:point.x>=width,initialZoom:priceZoom};
      if($('tool').value!=='平移')prepareDrawingView?.();
      if($('tool').value!=='平移'&&drawingView){
        gesture.drawStart=projectPoint(point.x,point.y,event.ctrlKey||event.metaKey);
      }
      if($('tool').value==='平移'&&drawingBook.rows.length){prepareDrawingView?.();
        const hit=findDrawing(drawingBook.rows,point,drawingView,event.pointerType==='touch'?13:6);
        selectDrawing(hit?.index??-1);
        if(hit&&!drawingBook.rows[hit.index][4]?.locked){
          gesture.drawing={...hit,original:drawingBook.rows[hit.index]};
          canvas.focus({preventScroll:true});
          announce('已选中'+gesture.drawing.original[0]);
        }
      }
      hover=point;
    }
    if(pointers.size===1&&!gesture.drawStart&&!gesture.drawing&&!gesture.priceScale)fx?.input('start',point.x,event.pointerType);
    schedule();
  };

  canvas.onpointermove=event=>{
    const point=pointerPosition(event);
    const tracked=pointers.has(event.pointerId);
    if(pointers.size&&!tracked)return;
    if(!tracked&&point.x>=plotWidth()&&!$('alert-axis-create').hidden)return;
    if(tracked)pointers.set(event.pointerId,point);
    if(pointers.size===2){
      const {fraction,distance}=pinchGeometry();
      zoomTo(gesture.span*gesture.distance/distance,fraction,gesture.anchorIndex);
      return;
    }
    inspectedTime=null;
    hover={...point,snap:event.ctrlKey||event.metaKey,shift:event.shiftKey};
    if(tracked){
      fx?.input('move',point.x);
      const dx=point.x-gesture.start.x,dy=point.y-gesture.start.y;
      if(Math.hypot(dx,dy)>6)gesture.canTap=false;
      if(gesture.drawing&&drawingView){
        if(!gesture.canTap)editPreview=drawingView.shift(gesture.drawing.original,gesture.drawing.handle,gesture.start,point,event.ctrlKey||event.metaKey,event.shiftKey);
      }else if(gesture.drawStart&&!gesture.canTap&&!anchor&&!['水平线','垂直线','文字','箭头标记'].includes($('tool').value)&&!isPosition($('tool').value)){anchor=gesture.drawStart;}
      else if(gesture.priceScale)priceZoom=clamp(gesture.initialZoom*Math.exp(dy/165),.1,10);
      else if($('tool').value==='平移'&&plotWidth()>0)pan(panWindow({count,end:gesture.end,span:gesture.span,deltaX:dx,slotWidth:gesture.slotWidth}));
    }
    schedule();
  };

  function finishPointer(event){
    if(!pointers.has(event.pointerId))return;
    const canDraw=event.type==='pointerup'&&pointers.size===1&&!!gesture.drawStart&&$('tool').value!=='平移';
    if(event.type!=='pointerup'&&gesture.drawStart)cancelDrawing();
    pointers.delete(event.pointerId);syncMarkerFade();
    if(!pointers.size)delete canvas.dataset.grabbing;
    if(pointers.size){
      gesture={start:pointers.values().next().value,end,span,slotWidth:plotWidth()/(span+(embedded?3:0)),pointerType:'touch',canTap:false};
      return;
    }
    if(gesture.drawing&&editPreview&&event.type==='pointerup'){
      drawingBook.edit(gesture.drawing.index,editPreview);
      selectDrawing(gesture.drawing.index);
      announce('已移动所选标注');
    }
    editPreview=null;
    const gestureWasTap=gesture.canTap&&event.type==='pointerup';
    if(event.type==='pointerup'&&!gestureWasTap&&!gesture.drawing&&!gesture.drawStart&&!gesture.priceScale)fx?.input('end');else fx?.input('stop');
    gesture=null;
    if(event.pointerType==='touch'){
      const point=pointerPosition(event);
      if(gestureWasTap&&$('tool').value==='平移'&&point.x>=0&&point.x<plotWidth()){
        inspectedTime=barTime(indexAtX?.(point.x)??end-1);
        const expanded=body.classList.toggle('legend-expanded');
        $('info').setAttribute('aria-expanded',String(expanded));
      }
      hover=null;
    }
    if(canDraw){
      const point=pointerPosition(event);
      if(frame)draw();
      placePoint(projectPoint?.(point.x,point.y,event.ctrlKey||event.metaKey,event.shiftKey));
    }
    schedule();
  }

  canvas.ondblclick=event=>{
    const p=pointerPosition(event);if(drawingBook.rows.length)prepareDrawingView?.();const hit=drawingBook.rows.length&&drawingView&&findDrawing(drawingBook.rows,p,drawingView,6);if(hit){selectDrawing(hit.index);drawingTools().then(ui=>ui?.settings(hit.index));return;}
    if(p.x>=plotWidth()){priceZoom=1;schedule();announce('价格轴已恢复自动');}
    else {stopReplay();reset();announce('已恢复最新时间窗口');}
  };
  canvas.onpointerup=finishPointer;
  canvas.onpointercancel=finishPointer;
  canvas.onlostpointercapture=finishPointer;
  canvas.onpointerleave=event=>{if(event.relatedTarget===$('alert-axis-create')||event.relatedTarget?.closest?.('.chart-legend,.plot-context-menu'))return;hover=null;schedule();};
  const onPlotWheel=event=>{
    if(event.target?.closest?.('input,select,textarea,[role=menu]'))return;
    if(event.shiftKey&&extraStudyHeight){
      event.preventDefault();plotScroll.scrollTop+=event.deltaY||event.deltaX;return;
    }
    if(!count||!event.deltaY||plotWidth()<=0)return;
    event.preventDefault();
    const point=pointerPosition(event);
    // Wheel events round CSS pixels in Chromium. A subpixel pointer near a
    // candle boundary must keep the same anchor as the crosshair.
    if(!hover||Math.abs(hover.x-point.x)>=1||Math.abs(hover.y-point.y)>=1)hover=point;
    const fraction=clamp(hover.x/plotWidth(),0,1);
    const factor=event.deltaY>0?1.15:.87;if(!fx?.wheel(factor,fraction))zoom(factor,fraction);
  };

  plotStack.addEventListener('wheel',onPlotWheel,{passive:false});
  canvas.oncontextmenu=async event=>{
    event.preventDefault();const point=pointerPosition(event),data=projectPoint?.(point.x,point.y);if(!data)return;
    fx?.input('stop');contextMenu?.destroy();const request=++contextRequest;
    const m=__DIRECT_ONLY__?await import('./plot-context.mjs'):{openPlotMenu};if(disposed||request!==contextRequest)return;
    contextMenu=m.openPlotMenu({canvas,parent:plotStack,x:point.x,y:point.y,price:data[1],formatPrice,redraw:schedule,actions:{reset,alert:p=>alerts.createAt(p),line:p=>{drawingBook.edit(drawingBook.rows.length,['水平线',[data[0],p],[data[0],p]]);schedule();},settings:()=>appearance.open(),error:announce}});
  };
  canvas.onkeydown=event=>{
    const {key,shiftKey}=event;
    if((event.ctrlKey||event.metaKey)&&key.toLowerCase()==='z'){
      event.preventDefault();stepDrawingHistory(shiftKey);return;
    }
    if(selectedDrawing>=0&&['Delete','Backspace','Escape'].includes(key)){
      event.preventDefault();
      if(key==='Escape'){clearDrawingSelection();schedule();}else deleteSelection();
      return;
    }
    if(key==='Escape'&&anchor){
      event.preventDefault();
      cancelDrawing();
      announce('已取消标注');
      return;
    }
    if(!count||event.ctrlKey||event.metaKey||event.altKey)return;
    if(/^[1-9]$/.test(key)){pickTool(Number(key)-1);event.preventDefault();return;}
    if(key==='ArrowLeft'||key==='ArrowRight'){
      initializeView();
      const direction=key==='ArrowLeft'?-1:1;
      hover=null;
      if(shiftKey){
        inspectedTime=null;
        pan(end+direction*5);
      }else{
        const current=inspectedTime===null?end-1:clamp(Math.round(timeIndex(inspectedTime)),end-span,end-1);
        const next=clamp(current+direction,0,count-1);
        pan(end+direction);
        if(next<end-span)pan(next+span);
        if(next>=end)pan(next+1);
        inspectedTime=barTime(next);
        onCrosshairTime?.(inspectedTime);
        announce(describeBar(next));
        schedule();
      }
    }else if(['+','=','-'].includes(key)){
      initializeView();
      hover=null;
      const fraction=inspectedTime===null?1:clamp((timeIndex(inspectedTime)-(end-span)+.5)/span,0,1);
      zoom(key==='-'?1.25:.8,fraction);
    }else if((key==='Enter'||key===' ')&&$('tool').value!=='平移'){
      event.preventDefault();
      if(event.repeat)return;
      initializeView();
      hover=null;
      const i=inspectedTime===null?end-1:clamp(Math.round(timeIndex(inspectedTime)),end-span,end-1);
      inspectedTime=barTime(i);
      placePoint([inspectedTime,bars[i*5+3]]);
    }else return;
    event.preventDefault();
  };
  $('more').onclick=()=>zoom(.8);$('less').onclick=()=>zoom(1.25);$('reset').onclick=()=>{stopReplay();if(!__DIRECT_ONLY__&&!timestamps&&count)displaySession(count-1);reset();};
  $('replay').onclick=()=>{
    if(timer){stopReplay();return;}
    initializeView();
    if(end===count)end=Math.max(span,count-64);
    if(end===count){span=Math.max(12,Math.floor(count/2));end=span;}
    hover=null;inspectedTime=null;
    $('replay').textContent='暂停';
    $('replay').setAttribute('aria-pressed',true);
    timer=setInterval(()=>{pan(Math.min(count,end+1));if(!__DIRECT_ONLY__)displaySession(end-1);if(end===count)stopReplay();},180);
    schedule();
  };
  $('ma').onclick=()=>{$('ma').setAttribute('aria-pressed',ma=!ma);schedule();};
  $('line').onclick=()=>{$('line').setAttribute('aria-pressed',line=!line);schedule();};
  function latest(){
    if(!count)return;
    stopReplay();hover=null;inspectedTime=null;
    if(!__DIRECT_ONLY__&&!timestamps)displaySession(count-1);
    pan(count);
  }
  $('latest').onclick=latest;
  function showRange(ms){
    if(!count)return;
    initialViewPending=false;
    const cutoff=ms===Infinity?0:Math.max(0,Math.ceil(timeIndex(barTime(count-1)+(timestamps?hostInterval||1:period*60000)-ms)));
    defaultWindow=false;span=Math.max(1,count-cutoff);latest();
  }
  $('range-six').onclick=()=>showRange(6*3600000);$('range-day').onclick=()=>showRange(86400000);$('range-all').onclick=()=>showRange(Infinity);
  $('percent').onclick=()=>{$('percent').setAttribute('aria-pressed',String(percentScale=!percentScale));schedule();};
  $('log').oninput=()=>$('log-short').setAttribute('aria-pressed',String($('log').checked));
  $('log-short').onclick=()=>$('log').click();
  function focusChart(on){
    focused=on;renderFrame.studyPlan=undefined;
    const button=$('focus');
    button.setAttribute('aria-pressed',String(on));
    button.title=on?'还原副图':'放大主图';
    button.setAttribute('aria-label',button.title);
    plotScroll.scrollTop=0;
    schedule();
  }
  $('focus').onclick=()=>focusChart(!focused);
  const searchButton=$('quick-search');
  const keyHint=searchButton.querySelector('kbd');
  if(keyHint&&/Mac|iPhone|iPad/.test(body.ownerDocument.defaultView.navigator?.platform))keyHint.textContent='⌘ K';
  let quickSearch;
  async function openSearch(){
    if(searchButton.hasAttribute('aria-busy')||quickSearch?.open)return;
    searchButton.setAttribute('aria-busy','true');
    try{
      const {openQuickSearch}=await import('./quick-search.mjs');
      if(disposed)return;
      quickSearch=openQuickSearch({
        root,body,canvas,embedded,localLabel,announce,drawingTools,appearance,indicatorUI,indicatorArgs,
        getTrades(){
          const visibility=avatars?.visibility;
          return visibility&&(visibility.mode!=='all'||visibility.hidden.length)
            ?displayedTrades.filter(visibility.allows):displayedTrades;
        },
        selectTrade,formatPrice
      });
      quickSearch.addEventListener('close',event=>{
        if(quickSearch===event.target)quickSearch=undefined;
      },{once:true});
    }catch{if(!disposed)announce('快捷操作加载失败，请重试');}
    finally{searchButton.removeAttribute('aria-busy');}
  }
  searchButton.onclick=openSearch;
  function onWorkspaceKey(e){
    if(e.defaultPrevented||e.isComposing||e.repeat||e.shiftKey||e.composedPath().some(el=>el.matches?.('input,textarea,select,[contenteditable],dialog')))return;
    if(!e.altKey&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
      e.preventDefault();openSearch();
    }else if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key==='Enter'&&!$('focus').hidden){
      e.preventDefault();focusChart(!focused);
    }else if(e.key==='Escape'&&focused&&$('trade-detail').hidden&&$('tool').value==='平移'){
      e.preventDefault();focusChart(false);
    }
  }
  $('save').onclick=async()=>{
    if(!count)return;
    const saveButton=$('save');saveButton.disabled=true;saveButton.setAttribute('aria-busy','true');
    try{const exportChart=__DIRECT_ONLY__?(await import('./chart-export.mjs')).downloadChart:downloadChart;if(disposed)return;
    draw();
    const style=getComputedStyle(body),inHost=timestamps!==null&&timestamps!==undefined;
    const title=$('title').textContent+(inHost?'':' / USD · '+period+'m');
    exportChart(canvas,{title,markerRoot:$('trade-layer'),subTitle:$('range-date').textContent,caption:[legend.caption(),percentScale?'右轴 %':'',$('log').checked?'Log':''].filter(Boolean).join(' · '),
      stamp:inHost?'宿主行情 · UTC':'本地模拟行情 · UTC',background:style.getPropertyValue('--panel'),
      ink:style.getPropertyValue('--ink'),accent:style.getPropertyValue('--accent')});
    }catch{announce('导出暂不可用，请重试');}finally{saveButton.disabled=false;saveButton.setAttribute('aria-busy','false');}
  };
  studyControls();
  if(embedded){
    body.classList.add('embedded');
    $('status').textContent='宿主行情';
    bars=new Float64Array();
    timestamps=new Float64Array();
    count=end=span=0;
    // The staged host immediately supplies its snapshot, including empty ones.
    if(!bootstrapModels)refreshData();
    schedule();

    function writeRows(rows,from){
      for(let i=0;i<rows.length;i++){
        const row=rows[i],index=from+i,offset=index*5;
        timestamps[index]=row.time;
        bars[offset]=row.open;bars[offset+1]=row.high;bars[offset+2]=row.low;
        bars[offset+3]=row.close;bars[offset+4]=row.volume;
      }
    }

    let stream=null,sequence=0;
    const nextInStream=message=>message.stream===stream&&message.sequence===sequence+1;
    function replaceCandles(message){
      const {rows,times,values,label,resetView}=message;
      const size=message.count??times?.length;
      const packed=message.type==='lumen:snapshot';
      if(packed?!(times instanceof Float64Array&&values instanceof Float64Array&&values.length===times.length*5&&
                   Number.isSafeInteger(size)&&size>=0&&size<=times.length)
               :!Array.isArray(rows))return;
      awaitingSnapshot=false;
      stream=packed?message.stream:null;sequence=0;
      const oldCount=count,follow=initialViewPending||end===oldCount,previousEnd=timestamps[end-1];
      volumeBasis=message.volumeBasis==='quote'?'quote':'base';
      if ($('title').textContent!==label || hostInterval!==message.intervalMs)tradeLayer?.clearSelection();
      hostInterval=message.intervalMs;
      if(packed){
        timestamps=times;
        bars=values;
        count=size;
      }else{
        count=rows.length;
        timestamps=new Float64Array(count);
        bars=new Float64Array(count*5);
        writeRows(rows,0);
      }
      $('title').textContent=label;
      refreshData();
      if(resetView||!oldCount){
        clearDrawingSelection();
        drawingBook.open(['symbol',drawingScope||label,label],true);
        if(count&&(!oldCount||initialViewPending)){
          // The first window follows live until draw or an interaction needs
          // its actual span. A snapshot can replace it before either happens.
          initialViewPending=true;
          span=0;end=count;
          priceZoom=1;
          anchor=hover=inspectedTime=null;
          updateDrawingHint();
        }else reset();
      }
      else if(initialViewPending)end=count;
      else{
        const located=count?Math.round(timeIndex(previousEnd)):0;
        span=Math.min(span,count);
        pan(follow?count:located+1);
      }
    }

    function updateCandles({from,rows}){
      if(!Array.isArray(rows)||!rows.length||!Number.isInteger(from)||from<Math.max(0,count-1)||from>count)return;
      if(from<count&&rows[0]?.time!==timestamps[from])return;
      let lastTime=from?timestamps[from-1]:-Infinity;
      for(const row of rows){
        if(!row||!Number.isSafeInteger(row.time)||row.time<=lastTime||
           ![row.open,row.high,row.low,row.close,row.volume].every(Number.isFinite))return;
        lastTime=row.time;
      }
      const nextCount=from+rows.length,oldCount=count,follow=initialViewPending||end===oldCount;
      if(nextCount>timestamps.length){
        const capacity=Math.max(nextCount,Math.ceil(timestamps.length*1.5),16);
        const times=new Float64Array(capacity),values=new Float64Array(capacity*5);
        times.set(timestamps);
        values.set(bars);
        timestamps=times;
        bars=values;
      }
      if(!liveRenderer){
        // Cold snapshots and static charts draw directly. Only a live tail
        // needs to retain historical paths and repaint its own canvas layer.
        liveRenderer=createCandleRenderer();
        canvas.setAttribute('data-streaming','');
      }
      writeRows(rows,from);
      count=nextCount;
      refreshData(from);
      if(!oldCount)reset();
      // The message handler schedules the draw, or the tail handler paints
      // inside the current frame. Updating the live edge performs no scheduling.
      else if(follow)end=count;
      return true;
    }

    function applyMessage(message){
      if(message?.sequence!==undefined){
        if(!nextInStream(message))return;
        sequence=message.sequence;
      }
      const awaitingFirstCandle=!count;
      switch(message?.type){
        case 'lumen:metrics':metricInput=message.metrics||{};alignMarketData();break;
        case 'lumen:trades':receiveTrades(message.trades);break;
        case 'lumen:data':
        case 'lumen:snapshot':replaceCandles(message);break;
        case 'lumen:tail':updateCandles(message);break;
        default:return;
      }
      // Legacy iframe hosts can observe their first view in the snapshot task.
      // Direct charts publish the initial quote and plot on their next frame.
      if(!__DIRECT_ONLY__ && awaitingFirstCandle && count){
        if(frame)cancelAnimationFrame(frame);
        frame=0;
        draw();
      }else schedule();
    }
    function paintTail(message, ordered) {
      if(ordered && (!count || !nextInStream(message)))return false;
      if(!updateCandles(message))return false;
      if(ordered)sequence=message.sequence;
      if(frame)cancelAnimationFrame(frame);
      frame=0;
      draw();
      return true;
    }
    dataPort={
      apply:applyMessage,
      tail:paintTail,
      inspect(time){
        if(time===null){hover=inspectedTime=null;schedule();return true;}
        if(!Number.isSafeInteger(time)||!count||time<barTime(0))return false;
        const index=Math.min(count-1,Math.floor(timeIndex(time)));
        if(index<0||time!==barTime(index)&&(!hostInterval||time-barTime(index)>=hostInterval))return false;
        initializeView();
        if(!span)return false;
        if(index<end-span||index>=end)pan(index+Math.ceil(span/2));
        hover=null;
        inspectedTime=barTime(index);
        schedule();
        return true;
      },
      showEmpty(){awaitingSnapshot=false;schedule();}
    };
  }else if(!__DIRECT_ONLY__)load();
  const alerts=mountAlertControls({root,body,deferList:!!bootstrapModels,scope:drawingScope||markerScope||'chart',registry:protectedRegistry,redraw:schedule,formatPrice,context:()=>({input:indicatorInput,drawings:drawingBook.rows,indicators:indicatorCollection.list(),symbol:mobileSymbol||$('title').textContent,tick:Number(formatPrice(1.01).includes('.')?10**(-formatPrice(1.01).split('.')[1].length):1)}),currentPrice:()=>count?bars[(count-1)*5+3]:null,book:bootstrapModels?.alertBook});
  $('chart-settings').onclick=()=>appearance.open().catch(()=>announce('设置载入失败，请重试'));
  $('alert-axis-create').onclick=()=>alerts.createAt(alertHoverPrice);
  $('alert-axis-create').onpointerdown=event=>event.stopPropagation();

  $('alert-axis-create').onpointerleave=event=>{if(event.relatedTarget!==canvas){hover=null;schedule();}};
  const uiGeometry=createUIRectCache({root,canvas,viewport:embedded?plotScroll:null,selector:'.chart-legend,.pane-study-labels .legend-row,#history-note:not([hidden]),#drawing-selection:not([hidden]),#position-settings:not([hidden]),#alert-axis-create:not([hidden]),#alert-toast:not([hidden]),.plot-context-menu,.drawing-flyout,.drawing-text-editor,.chart-tools',footer:()=>root.host?.closest('article')?.querySelector('.card-footer'),onChange:schedule});
  function appearanceChanged(){
    renderFrame.styleCache?.invalidate();renderFrame.legendBounds?.invalidate();
    uiGeometry.invalidate(true);schedule();
  }
  const releaseAppearance=mountWorkspaceAppearance(appearanceChanged,{root,body,appearanceSize});
  root.addEventListener('keydown',onWorkspaceKey);
  const observer=new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    if(Math.round(width)!==drawnWidth || Math.round(height)!==drawnHeight || devicePixelRatio!==drawnDpr)schedule();
  });
  observer.observe(canvas);
  const releasePerf=perf?.attach(canvas,{redraw(){cancelAnimationFrame(frame);frame=0;draw();},pan(delta){pan(end+delta);},zoom(factor){zoom(factor,.5);},view(){return {count,span,end};}});
  if(flowOptions?.trades?.length)flowModel.addTrades(flowOptions.trades);
  const mobile=createMobileBridge({root,body,canvas,formatPrice,book:drawingBook,scope:drawingScope||markerScope||location.pathname,path:location.pathname,collection:indicatorCollection,scripts,input:()=>indicatorInput,onScope:value=>{mobileSymbol=value;schedule();},getView:()=>{prepareDrawingView?.();return drawingView;},getSelected:()=>selectedDrawing,select:selectDrawing,redraw:schedule,tools:drawingTools,fade:value=>{manualMarkerFade=value;syncMarkerFade();},register:protectedRegistry.register});
  if(body.matches&&body.ownerDocument?.defaultView?.MutationObserver){
    releaseLanguage=bindWorkspaceLanguage(body,label=>{
      renderFrame.localLabel=label;readoutCache=new WeakMap();legend.invalidate();schedule();
    });
  }
  return {
    mobile,
    get markersReady(){return markerLoad;},
    flushFirstDraw(){
      if(frame&&!canvas.lumenView){
        cancelAnimationFrame(frame);frame=0;draw();
      }
    },
    data:dataPort,effects:fx,showReadoutMessage:writeCandleReadout.showMessage,
    setReplayTime(time){replayUntil=time;schedule();},
    snapshot(){return {trades:legacyTrades,metrics:metricInput,rows:Array.from({length:count},(_,i)=>({time:barTime(i),open:bars[i*5],high:bars[i*5+1],low:bars[i*5+2],close:bars[i*5+3],volume:bars[i*5+4]})),intervalMs:hostInterval||period*60000,volumeBasis};},
    readState(){initializeView();return {lastPrice:count?bars[(count-1)*5+3]:null,range:{from:count?barTime(end-span):null,to:count?barTime(end-1):null,bars:span||0,count:count||0},indicators:indicatorCollection.list(),drawings:{version:3,drawings:structuredClone(drawingBook.rows)},alerts:alerts.list()};},
    scrollToTime(time){if(count){fx?.input('stop');initializeView();defaultWindow=false;pan(Math.round(timeIndex(time)+span/2));}},
    timeRange(from,to){if(count){fx?.input('stop');initializeView();defaultWindow=false;span=clamp(Math.ceil(timeIndex(to))-Math.floor(timeIndex(from))+1,Math.min(10,count),count);pan(Math.ceil(timeIndex(to))+1);}},
    walletFlow:{addTrades:flowModel.addTrades,replaceTrades:flowModel.replaceTrades,clear:flowModel.clear,list:flowModel.list,filtered:flowModel.filtered,setFilter:flowModel.setFilter,configure:flowModel.configure,setWatched:flowModel.setWatched,get count(){return flowModel.count;},get filter(){return flowModel.filter;},get options(){return flowModel.options;}},
    addOverlay:(spec,owner)=>overlayLayer.add(spec,owner),
    addToolbarButton({label,onClick},owner){
      if(typeof label!=='string'||!label.trim()||typeof onClick!=='function')throw TypeError('Toolbar button requires label and onClick');
      const button=body.ownerDocument.createElement('button');button.type='button';button.textContent=label;button.dataset.plugin=owner;button.addEventListener('click',event=>{onClick(event);schedule();});$('plugin-toolbar').append(button);return ()=>button.remove();
    },
    applyOptions:appearance.apply,
    get appearanceReady(){return releaseAppearance.ready?Promise.all([releaseAppearance.ready,appearance.ready]):appearance.ready;},
    setTheme(theme){if(!['dark','light','default'].includes(theme))throw TypeError('Theme must be dark, light or default');const select=$('theme-scheme');select.value=theme;select.dispatchEvent(new Event('change',{bubbles:true}));},
    setPriceScale(scale){priceLabels.clear();if(scale==null){customPriceFormatter=undefined;schedule();return;}if(!Number.isSafeInteger(scale)||scale<1||!Number.isInteger(Math.log10(scale)))throw TypeError('priceScale must be a positive power of ten');const precision=Math.log10(scale);customPriceFormatter=priceFormatter(precision);schedule();},
    screenshot(type='image/png',quality){draw();return canvas.toDataURL(type,quality);},
    drawings:{subscribe:fn=>drawingBook.subscribe(fn),export:()=>({version:3,drawings:structuredClone(drawingBook.rows)}),import(value){if(![2,3].includes(value?.version)||!Array.isArray(value.drawings))throw TypeError('Expected drawings schema version 2 or 3');drawingBook.replace(value.drawings);clearDrawingSelection();schedule();}},
    alertControls:{open:()=>alerts.open(),createAdvanced:spec=>alerts.createAdvanced(spec),configure:(id,options)=>alerts.configure(id,options),export:options=>alerts.export(options),import:(json,options)=>alerts.import(json,options),setDefaults:options=>alerts.setDefaults(options),alarm:(action,id,minutes)=>alerts.alarm(action,id,minutes),list:()=>alerts.list(),create:(price,condition)=>alerts.createAt(price,condition,{requestNotification:false}),remove:id=>alerts.remove(id),rearm:id=>alerts.rearm(id),setCondition:(id,value)=>alerts.setCondition(id,value)},
    scripts,indicators:{ready:()=>indicatorCollection.ready(),add:indicatorCollection.add,remove:key=>indicatorCollection.remove(key),list:()=>indicatorCollection.list(),update:(key,params)=>indicatorCollection.update(key,params)},
    setAlertBaseline(price){const previous=alerts.current;alerts.baseline(price);if(previous!==alerts.current)schedule();},
    pushAlertTick(event){return alerts.liveTick(event);},
    alerts(){return alerts.list();},
    registerProtectedRect(key,rect){return protectedRegistry.register(key,rect);},
    protectedRects(){return [...latestProtected,...protectedRegistry.rects()].map(rect=>({...rect}));},
    setSourceName(value){sourceName=String(value||'');writeCandleReadout.readoutIndex=-1;schedule();},
    setLoading(value){externalLoading=!!value;body.classList.toggle('loading',externalLoading||!count);schedule();},
    setHistoryNote(text){const note=$('history-note');note.textContent=text;note.hidden=!text;schedule();},
    fadeMarkers(value){manualMarkerFade=!!value;syncMarkerFade();schedule();},
    setVisibleRange(key){fx?.input('stop');
      if(key==='reset'){stopReplay();reset();return;}
      if(key==='all'||(key&&typeof key==='object')){
        const requested=key==='all'?count:key.bars;
        if(!Number.isFinite(requested)||requested<=0)throw TypeError('Visible range bars must be positive');
        if(key!=='all'&&key.end!==undefined&&!Number.isFinite(key.end))throw TypeError('Visible range end must be finite');
        defaultWindow=false;initialViewPending=false;hover=null;inspectedTime=null;
        span=clamp(Math.round(requested),Math.min(10,count),count);pan(key==='all'?count:(key.end??count));return;
      }
      if(!['30','60'].includes(String(key))||!timestamps)return;
      const target=rangeWindow(timestamps.subarray(0,count),Number(key),hostInterval||60000);
      if(!target)return;
      defaultWindow=false;initialViewPending=false;hover=null;inspectedTime=null;span=target.span;pan(target.end);activeRange=String(key);
    },
    setPaneVisible(key,visible){
      renderFrame.studyPlan=undefined;hiddenStudies.delete(key);
      studyPicker.setPane(key,visible);
    },
    destroy(){
      releaseLanguage?.();renderFrame.styleCache?.destroy();renderFrame.legendBounds?.destroy();
      root.removeEventListener('keydown',onWorkspaceKey);quickSearch?.close();
      mobile.destroy();appearance.destroy();plotStack.removeEventListener('wheel',onPlotWheel);contextRequest++;contextMenu?.destroy();drawingUI?.destroy();uiGeometry.destroy();releasePerf?.();fx?.destroy();disposed=true;overlayLayer.destroy();scripts.destroy();studyPicker.destroy();indicatorUI.destroy();flowUI?.destroy?.();indicatorCollection.destroy();alerts.destroy();protectedRegistry.clear();body.ownerDocument.removeEventListener('keydown',onMarkerShortcut);body.ownerDocument.removeEventListener('keydown',onDrawingShortcut);
      observer.disconnect();
      releaseAppearance.destroy();
      clearInterval(timer);clearTimeout(axisTimer);
      cancelAnimationFrame(frame);
      frame=0;
    }
  };
}
