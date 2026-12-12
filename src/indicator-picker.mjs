import {css as widgetCSS} from '../dist/deferred-widget-css.mjs';
import {installWidgetStyles} from './widget-styles.mjs';
import {categories as baseCategories,buildIndicatorIndex,filterIndicatorIndex,pickerPreferences} from './indicator-picker-model.mjs';
import {indicatorPickerCSS} from './indicator-picker-style.mjs';
export function mountIndicatorPicker({root,collection,onAdded,listIndicators,subscribeIndicators,isBuiltinIndicator,loadBuiltinIndicators}){
 if(typeof __DIRECT_ONLY__!=='undefined'&&__DIRECT_ONLY__)installWidgetStyles(root.getRootNode(),widgetCSS);
 const doc=root.ownerDocument,now=()=>doc.defaultView.performance?.now?.()??performance.now();
 const descriptions={SMA:'等权平均价格，观察周期趋势',EMA:'近期价格权重更高的移动平均',VWAP:'UTC 每日重置的成交量加权均价',BOLL:'移动均价与标准差构成的波动通道',RSI:'Wilder 平滑的价格相对强弱',MACD:'快慢指数均线差与信号线',VOL:'真实成交量与成交量移动平均',STOCH:'收盘价在近期高低区间中的位置',ATR:'Wilder 平滑的真实波动幅度',OBV:'按涨跌方向累计的成交量'};
 let category='全部类别',disposed=false,stopAnchor,mode='all',limit=24,index=[],dirty=true,prefScope,prefs,lastCatalog='',revision=0;
 const storage=()=>{try{return doc.defaultView.localStorage;}catch{return undefined;}};
 function preference(){const next=collection.scope||root.getRootNode().host?.parentElement?.id||'chart';if(next!==prefScope){prefScope=next;prefs=pickerPreferences(storage(),next);lastCatalog='';}return prefs;}
 function anchorAt(key){stopAnchor?.();hide();const scope=root.getRootNode(),canvas=scope.getElementById('plot');if(!canvas)return;canvas.focus();const finish=()=>{canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointerup',up,true);canvas.removeEventListener('keydown',escape,true);stopAnchor=null;canvas.style.cursor='';};const down=e=>{e.preventDefault();e.stopImmediatePropagation();};const up=e=>{const v=canvas.lumenView,r=canvas.getBoundingClientRect(),x=e.clientX-r.left,at=Math.floor((x-v.gutter)/v.slotWidth);if(at<0||at>=v.visibleTimes.length)return;e.preventDefault();e.stopImmediatePropagation();collection.update(key,{anchor:v.visibleTimes[at]});finish();};const escape=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish();}};stopAnchor=finish;canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointerup',up,true);canvas.addEventListener('keydown',escape,true);canvas.style.cursor='crosshair';
 }
 const make=(tag,text)=>Object.assign(doc.createElement(tag),{textContent:text});
 const menu=root.closest('.indicator-menu'),dialog=make('dialog',''),style=make('style','');dialog.className='indicator-modal';dialog.setAttribute('aria-label','指标');dialog.setAttribute('aria-modal','true');
 style.textContent=indicatorPickerCSS;
 const heading=make('header',''),title=make('strong','指标'),close=make('button','关闭 ×');close.type='button';close.dataset.indicatorClose='';close.setAttribute('aria-label','关闭指标');heading.append(title,close);
 const tabs=make('div','');tabs.className='indicator-tabs';tabs.setAttribute('role','tablist');let activeTab='builtin';
 const tabButtons=['内置','我的脚本'].map((label,i)=>{const b=make('button',label);b.type='button';b.setAttribute('role','tab');b.dataset.indicatorTab=i?'custom':'builtin';b.id='indicator-tab-'+b.dataset.indicatorTab;b.setAttribute('aria-controls','indicator-panel');b.setAttribute('aria-selected',String(!i));b.tabIndex=i?-1:0;b.onclick=()=>{activeTab=b.dataset.indicatorTab;limit=24;for(const t of tabButtons){t.setAttribute('aria-selected',String(t===b));t.tabIndex=t===b?0:-1;}catalog.setAttribute('aria-labelledby',b.id);renderCatalog();scroll.scrollTop=0;};tabs.append(b);return b;});
 tabs.onkeydown=event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const index=event.key==='Home'?0:event.key==='End'?1:activeTab==='builtin'?1:0;tabButtons[index].click();tabButtons[index].focus();};
 const show=()=>{if(!dialog.open){delete dialog.dataset.readyCost;const started=now();limit=24;lastCatalog='';renderCatalog();dialog.showModal();scroll.scrollTop=0;search.focus();dialog.dataset.openCost=String(now()-started);}},hide=()=>{if(dialog.open)dialog.close();menu.open=false;menu.querySelector('summary')?.focus({preventScroll:true});};close.onclick=hide;
 dialog.addEventListener('cancel',event=>{event.preventDefault();event.stopPropagation();hide();});
 dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();hide();}if(event.key==='Tab'){const items=[...dialog.querySelectorAll('button,input,select,summary,[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&n.getClientRects().length);const first=items[0],last=items.at(-1),active=dialog.getRootNode().activeElement;if(event.shiftKey&&active===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&active===last){event.preventDefault();first.focus();}}});
 const onToggle=()=>{if(menu.open){const started=now();load().then(()=>{if(!disposed&&dialog.open)dialog.dataset.readyCost=String(now()-started);});show();}else if(dialog.open)dialog.close();};menu.addEventListener('toggle',onToggle);
 const scriptOpen=make('button','打开 Lumen Script 编辑器');scriptOpen.type='button';scriptOpen.dataset.scriptOpen='';scriptOpen.hidden=true;scriptOpen.onclick=()=>{dialog.close();menu.open=false;root.dispatchEvent(new doc.defaultView.CustomEvent('lumen:script-editor',{bubbles:true,composed:true}));};
 const search=make('input','');search.type='search';search.placeholder='搜索指标 · SMA / RSI';search.setAttribute('aria-label','搜索指标');search.dataset.indicatorSearch='';
 const views=make('div','');views.className='indicator-views';views.setAttribute('aria-label','指标筛选');
 const viewButtons=['全部指标','收藏','最近使用'].map((label,i)=>{const b=make('button',label);b.type='button';b.dataset.indicatorView=['all','favorites','recent'][i];b.onclick=()=>{mode=b.dataset.indicatorView;limit=24;renderCatalog();scroll.scrollTop=0;};views.append(b);return b;});
 const categories=make('div','');categories.className='indicator-categories';categories.setAttribute('aria-label','指标类别');
 const catalog=make('div',''),instances=make('div',''),error=make('p','');catalog.className='indicator-catalog';catalog.id='indicator-panel';catalog.setAttribute('role','tabpanel');catalog.setAttribute('aria-labelledby','indicator-tab-builtin');instances.className='indicator-instances';error.className='indicator-error';error.setAttribute('role','alert');
 const more=make('button','显示更多指标'),count=make('p','');more.type='button';more.dataset.indicatorMore='';more.setAttribute('aria-label','显示更多指标');count.className='indicator-count';count.setAttribute('role','status');more.onclick=()=>{limit+=24;renderCatalog();};
 const fixed=make('div',''),scroll=make('div',''),active=make('section','');fixed.className='indicator-fixed';scroll.className='indicator-scroll';active.className='indicator-active';active.setAttribute('aria-label','已添加指标');active.append(make('h3','已添加指标'),instances);fixed.append(heading,tabs,scriptOpen,search,views,categories,count);scroll.append(catalog,more,active);dialog.append(fixed,scroll,error);root.append(style,dialog);
 const legacy=root.parentElement.querySelector('.legacy-study-controls'),slot=legacy?doc.createComment('legacy study slot'):null;if(legacy){legacy.before(slot);scroll.append(legacy);}
 function run(action){try{action();error.textContent='';}catch(e){error.textContent=e.message;}}
 // Search and the catalog must agree on script launch, recents and anchor placement.
 function activate(def,params){
  if(def.scriptKey){
   dialog.close();menu.open=false;
   root.dispatchEvent(new doc.defaultView.CustomEvent('lumen:script-editor',{detail:{key:def.scriptKey},bubbles:true,composed:true}));
   return;
  }
  const key=collection.add(def.id,params);
  preference().use(def.id);renderInstances();
  if(mode==='recent')renderCatalog();
  onAdded?.(def);
  if(def.clickAnchor)anchorAt(key);
 }
 function renderCatalog(){
  scriptOpen.hidden=activeTab!=='custom';const started=now();const pref=preference();if(dirty){index=buildIndicatorIndex(listIndicators());dirty=false;revision++;}
  const available=index.filter(item=>activeTab==='builtin'?isBuiltinIndicator(item.def.id):!isBuiltinIndicator(item.def.id)),favorites=pref.favorites,recent=pref.recent,names=activeTab==='builtin'?['全部类别',...baseCategories.filter(c=>available.some(item=>item.category===c))]:['全部类别',...new Set(available.map(d=>d.category))];if(!names.includes(category))category='全部类别';
  const catalogKey=JSON.stringify([revision,prefScope,activeTab,category,search.value,mode,limit,[...favorites],recent]);if(catalogKey===lastCatalog)return;lastCatalog=catalogKey;
  const focused=dialog.getRootNode().activeElement,focusId=focused?.dataset?.addIndicator,focusStar=focused?.dataset?.favoriteIndicator,focusCategory=focused?.dataset?.indicatorCategory;
  catalog.replaceChildren();categories.replaceChildren();const matches=filterIndicatorIndex(available,{query:search.value,category,view:mode,favorites,recent}),visible=matches.slice(0,limit);
  catalog.dataset.catalogCount=String(available.length);catalog.dataset.matchCount=String(matches.length);catalog.dataset.renderedCount=String(visible.length);dialog.dataset.indicatorCount=String(available.length);title.textContent='指标 · '+available.length;count.textContent='显示 '+visible.length+' / '+matches.length;more.hidden=visible.length>=matches.length;
  for(const b of viewButtons)b.setAttribute('aria-pressed',String(b.dataset.indicatorView===mode));
  for(const name of names){const total=name==='全部类别'?available.length:available.filter(d=>d.category===name).length,button=make('button',name+' '+total);button.type='button';button.dataset.indicatorCategory=name;button.title=name+' · '+total;button.setAttribute('aria-pressed',String(name===category));button.onclick=()=>{category=name;limit=24;renderCatalog();scroll.scrollTop=0;categories.querySelector('[aria-pressed=true]')?.focus();};categories.append(button);}
  let group;
  for(const {def,category:groupName}of visible){
   if(group!==groupName){group=groupName;const heading=make('h3',group);heading.className='indicator-category-title';catalog.append(heading);}
   const card=make('div','');card.className='indicator-choice';card.dataset.indicatorId=def.id;const button=make('button',''),name=make('span',def.name);name.className='indicator-name';button.type='button';button.dataset.addIndicator=def.id;button.title=def.name+' · '+(def.pane==='overlay'?'主图叠加':'独立窗格');button.setAttribute('aria-label','添加 '+def.id);button.onclick=()=>run(()=>activate(def));const description=make('small',(typeof def.description==='string'?def.description:'')||(isBuiltinIndicator(def.id)?descriptions[def.id]||'内置技术指标':'宿主注册的自定义指标')),pane=make('small',(def.pane==='overlay'?'主图叠加':'独立窗格')+' · '+(def.inputs.map(i=>i.label+' '+i.default).join(' / ')||'无参数'));if(!isBuiltinIndicator(def.id)){name.translate=false;description.translate=false;button.dataset.uiLiteral=def.name;}button.append(name,description,pane);
   const star=make('button',favorites.has(def.id)?'★':'☆');if(!isBuiltinIndicator(def.id))star.dataset.uiLiteral=def.name;star.type='button';star.className='indicator-star';star.dataset.favoriteIndicator=def.id;star.setAttribute('aria-label','收藏 '+def.id);star.setAttribute('aria-pressed',String(favorites.has(def.id)));star.title=(favorites.has(def.id)?'取消收藏 ':'收藏 ')+def.name;star.onclick=()=>{pref.toggle(def.id);renderCatalog();};card.append(button,star);catalog.append(card);
  }
  if(!matches.length)catalog.append(make('p',category==='钱包/链上'?'钱包/链上指标需要宿主提供真实数据；不合成市场宽度或链上指标。':mode==='favorites'?'尚无匹配收藏，使用 ☆ 收藏指标':mode==='recent'?'尚无最近使用的匹配指标':'无匹配指标'));
  const selector=focusId?'[data-add-indicator]':focusStar?'[data-favorite-indicator]':null;if(selector)[...catalog.querySelectorAll(selector)].find(n=>(focusId?n.dataset.addIndicator:n.dataset.favoriteIndicator)===(focusId||focusStar))?.focus();if(focusCategory)[...categories.children].find(n=>n.dataset.indicatorCategory===focusCategory)?.focus();dialog.dataset.renderCost=String(now()-started);
 }

 function renderInstances(){
  const expanded=new Set([...instances.querySelectorAll('details[open]')].map(n=>n.dataset.indicatorKey));
  instances.replaceChildren();if(!collection.list().length){const empty=make('p','尚未添加指标');empty.className='indicator-empty';instances.append(empty);}
  for(const row of collection.list()){
   const def=collection.definition(row.key),section=make('details','');section.className='indicator-instance';section.dataset.indicatorKey=row.key;section.dataset.indicatorId=row.id;section.open=expanded.has(row.key);
   const heading=make('summary',(def.shortName||def.name)+' · '+(def.pane==='overlay'?'主图叠加':'独立窗格'));section.append(heading);
   const fields=make('div','');fields.className='indicator-inputs';
   for(const input of def.inputs){
    const label=make('label',input.label),control=make(input.type==='source'?'select':'input','');control.dataset.param=input.key;control.setAttribute('aria-label',def.id+' '+input.label);
    if(input.type==='source')for(const name of ['open','high','low','close','volume']){const option=make('option',name);option.value=name;control.append(option);}
    else control.type=input.type==='boolean'?'checkbox':input.type==='number'?'number':'text';
    if(input.type==='boolean')control.checked=row.params[input.key];else control.value=String(row.params[input.key]);
    if(input.type==='number'&&input.step===undefined)control.step='any';
    for(const key of ['min','max','step'])if(input[key]!==undefined)control[key]=String(input[key]);
    control.onchange=()=>run(()=>{collection.update(row.key,{[input.key]:input.type==='boolean'?control.checked:input.type==='number'?Number(control.value):control.value});});
    label.append(control);fields.append(label);
   }
   if(!def.inputs.length)fields.append(make('span',def.id==='VWAP'?'UTC 每日零点重置 · 典型价 × 基础币成交量':'无参数'));
   if(def.clickAnchor){const anchor=make('button','点击重设锚点');anchor.type='button';anchor.onclick=()=>anchorAt(row.key);fields.append(anchor);}
   const remove=make('button','移除');remove.type='button';remove.dataset.removeIndicator=row.key;remove.setAttribute('aria-label','移除 '+def.id);remove.onclick=()=>run(()=>{collection.remove(row.key);renderInstances();});fields.append(remove);section.append(fields);instances.append(section);
  }
 }
 catalog.onkeydown=event=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;if(event.key==='End'&&!more.hidden){limit=Infinity;renderCatalog();}let items=[...catalog.querySelectorAll('[data-add-indicator]')],at=items.indexOf(dialog.getRootNode().activeElement);if(!items.length)return;event.preventDefault();if(event.key==='ArrowDown'&&at===items.length-1&&!more.hidden){limit+=24;renderCatalog();items=[...catalog.querySelectorAll('[data-add-indicator]')];}items[event.key==='Home'?0:event.key==='End'?items.length-1:Math.max(0,Math.min(items.length-1,at+(event.key==='ArrowUp'?-1:1)))].focus();};
 categories.onkeydown=event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const items=[...categories.children],at=items.indexOf(dialog.getRootNode().activeElement),i=event.key==='Home'?0:event.key==='End'?items.length-1:(at+(event.key==='ArrowLeft'?-1:1)+items.length)%items.length;event.preventDefault();items[i]?.click();categories.querySelector('[aria-pressed=true]')?.focus();};
 search.onkeydown=event=>{if(event.key==='ArrowDown'){event.preventDefault();catalog.querySelector('[data-add-indicator]')?.focus();}};
 search.oninput=()=>{limit=24;renderCatalog();scroll.scrollTop=0;};
 const unsubscribe=subscribeIndicators(()=>{dirty=true;renderCatalog();renderInstances();});renderCatalog();renderInstances();
 async function load(){catalog.setAttribute('aria-busy','true');try{await loadBuiltinIndicators?.();if(!disposed){renderCatalog();renderInstances();error.textContent='';}}catch(e){if(!disposed){error.textContent='指标载入失败 · '+e.message;const retry=make('button','重试');retry.type='button';retry.onclick=load;error.append(retry);}}finally{if(!disposed)catalog.setAttribute('aria-busy','false');}}
 load();if(menu.open)show();
 return {activate,refresh(){const previous=prefScope;preference();renderInstances();if(previous!==prefScope)renderCatalog();},focusKey(key){show();renderInstances();const item=[...instances.children].find(n=>n.dataset.indicatorKey===key);if(item){item.open=true;item.scrollIntoView({block:'nearest'});item.querySelector('input,select')?.focus();}},destroy(){stopAnchor?.();disposed=true;unsubscribe();menu.removeEventListener('toggle',onToggle);if(dialog.open)dialog.close();if(legacy&&slot?.isConnected){slot.replaceWith(legacy);}dialog.remove();style.remove();}};
}
