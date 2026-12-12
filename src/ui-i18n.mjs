import {en,zh,registerMessages} from './ui-messages.mjs';

export const localeKey='lumen.ui.language';
const languages={en,zh},storeKey=Symbol.for('lumen.ui.locale.v1');
export function createLocale(win){
 let saved;
 try{saved=win.localStorage.getItem(localeKey);}catch{}
 let locale=['zh','en'].includes(saved)?saved:/^zh/i.test(win.navigator?.language||'')?'zh':'en';
 const listeners=new Set();
 return {get current(){return locale;},t(source,values){return message(locale,source,values);},
  set(next){if(!Object.hasOwn(languages,next))return;
   try{win.localStorage.setItem(localeKey,next);}catch{}
   if(locale===next)return;
   locale=next;for(const listener of listeners)listener(locale);
  },
  subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
 };
}
export function localeFor(win){
 return win[storeKey]??=createLocale(win);
}
export function message(locale,source,values){
 const template=languages[locale]?.[source]??zh[source]??source;
 return values?template.replace(/\{(\w+)\}/g,(token,key)=>values[key]??token):template;
}
// Bound phrase lookup by dictionary entries even when host text is long.
const separators=[' · ',' / '],span=new Map();
function indexPhrases(keys){
 for(const sep of separators)for(const key of keys)if(key.includes(sep))
  span.set(sep,Math.max(span.get(sep)||1,key.split(sep).length));
}
indexPhrases(Object.keys(zh));
function compileFormats(){return Object.keys(zh).filter(key=>key.includes('{')).map(key=>{
 const fields=[];
 const expression=key.split(/(\{\w+\})/).map(piece=>{
  if(!piece.startsWith('{'))return piece.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const field=piece.slice(1,-1);fields.push(field);
  if(field==='metric')return '((?:(?! · ).)+)';
  if(field==='values')return '([^()]+)';
  return ['n','m'].includes(field)?'([\\d,]+)':'(.+)';
 }).join('');
 return {key,fields,regex:new RegExp('^'+expression+'$')};
});}
let formats=compileFormats();
export function display(locale,source){
 if(Object.hasOwn(zh,source))return message(locale,source);
 if(source.includes('\n'))return source.split('\n').map(line=>display(locale,line)).join('\n');
 const key=source.trim();
 if(!key)return source;
 if(key!==source)return source.replace(key,()=>display(locale,key));
 if(locale==='en'&&!/[\u3400-\u9fff]/.test(key))return source;
 for(const {key:pattern,fields,regex} of formats){
  const match=regex.exec(key);if(!match)continue;
  const values=Object.fromEntries(fields.map((field,i)=>{
   const value=match[i+1];
   if(field==='values')return [field,value.split(', ').map(part=>display(locale,part)).join(', ')];
   return [field,['error','raw','metric'].includes(field)?value:display(locale,value)];
  }));
  return message(locale,pattern,values);
 }
 // Composed picker metadata, keyboard shortcuts and category counts.
 const ending=' · 公式与数据精度见指标文档';
 if(key.endsWith(ending))return display(locale,key.slice(0,-ending.length))+' · '+message(locale,ending.slice(3));
 for(const separator of separators){
  if(!key.includes(separator))continue;
  // A registered name or description can itself contain this separator.
  const parts=key.split(separator),translated=[];
  for(let start=0;start<parts.length;){
   let end=Math.min(parts.length,start+(span.get(separator)||1));
   while(end>start+1&&!Object.hasOwn(zh,parts.slice(start,end).join(separator)))end--;
   translated.push(display(locale,parts.slice(start,end).join(separator)));start=end;
  }
  return translated.join(separator);
 }
 const edge=/^(.*?)( ·| [↑↓])$|^(· )(.+)$/.exec(key);
 if(edge)return edge[1]?display(locale,edge[1])+edge[2]:edge[3]+display(locale,edge[4]);
 const input=/^([A-Z][A-Z0-9]+) (.+)$/.exec(key);
 if(input&&Object.hasOwn(zh,input[2]))return input[1]+' '+message(locale,input[2]);
 const param=/^(.+) (open|close|high|low|volume|true|false)$/.exec(key);
 if(param)return display(locale,param[1])+' '+display(locale,param[2]);
 const suffix=/^(.+?)(\s+\([^()]+\)|\s+[-+]?\d+(?:\.\d+)?%?)$/.exec(key);
 return suffix?display(locale,suffix[1])+suffix[2]:source;
}

const attributes=['aria-label','aria-description','title','placeholder','label'];
// Scope translation to chart-owned chrome. Host data can legitimately equal a UI label.
const surfaces='.navigator,#browse-studies,#history-note,.legend-control,.paper-line-layer,.trade-marker,.crypto-strip,.topbar,#status,.alarm-banner,.lumen-backtest-panel,#trade-detail,#alert-toast,.advanced-alert-dialog,.watchlist-transfer-dialog,.lumen-script-editor,.symbol-search-dialog,.drawing-dialog,.replay-controls,#scrub,#chart-tools,#tool,#plot,#info,#legend-collapse,#drawhint,#research-panel,#keyboard,#note-dialog,#mobile-sheet,.appearance-dialog,.indicator-modal,.thumb-toolbar,.thumb-dialog,.drawing-flyout,.plot-context-menu,.lumen-layout-dialog,.lumen-layout>nav,.lumen-layout-cell>header,.layout-splitter,#position-settings,#drawing-selection,#alert-axis-create,#browse-studies,.compat,.thumb-cancel';
const raw='script,style,svg,.symbol-result,.symbol-filter [data-symbol],kbd,.trade-marker>*,[translate="no"],[data-touch-symbol],#plot-symbol,#markets,#quote,#inspect-time,#wallet option:not([value=""]),#market-pick option,#plugin-toolbar>*,#hidden-wallets button span,.wallet-identity,.trade-source,.alarm-banner p,.bt-trade-scroll tbody,#range-date,#fields dd,.script-alert-row strong,.script-alert-row p,.trade-row>span,.trade-row>strong,#announce,.script-highlight,.lumen-script-editor header strong,.indicator-error,#info time,#info b,.lumen-layout-cell>header>select:first-child option,[data-pane-switch] option';
let panelLoad,indicatorLoad;
export function extendMessages(rows){registerMessages(rows);indexPhrases(Object.keys(zh));formats=compileFormats();}
export function loadPanelMessages(){
 return panelLoad??=import('./ui-panel-messages.mjs').then(({rows})=>{extendMessages(rows);});
}
const panels='.market-provider-panel,.paper-dialog,.trade-marker,.crypto-strip,#alert-toast:not([hidden]),#trade-detail:not([hidden]),.lumen-backtest-panel,.alarm-banner,.advanced-alert-dialog,.watchlist-transfer-dialog,.lumen-script-editor,.symbol-search-dialog,.drawing-dialog,.appearance-dialog,.indicator-modal,.thumb-toolbar,.thumb-dialog,.drawing-flyout,.plot-context-menu,.lumen-layout,.replay-controls,#drawing-selection:not([hidden])';
export function loadIndicatorMessages(){
 return indicatorLoad??=import('./ui-indicator-messages.mjs').then(({entries})=>{
  indexPhrases(Object.keys(entries));
  for(const [key,value] of Object.entries(entries)){en[key]=value;zh[key]=key;}
 });
}
export function createCopyWriter(store){
 const sources=new WeakMap();
 return function write(node,attr,current,apply){
  if(!current)return;
  let slots=sources.get(node);
  const cached=slots?.get(attr),source=cached?.last===current?cached.source:current;
  const isOff=attr==='text'&&node.parentElement?.localName==='option'&&source==='关闭';
  const literal=node.dataset?.uiLiteral;
  let next;
  if(attr==='title'&&node.matches?.('#hidden-wallets button,.wallet-member'))return;
  if(attr==='title'&&literal&&source.startsWith(literal+' · '))next=literal+' · '+display(store.current,source.slice(literal.length+3));
  else if(attr==='aria-label'&&node.matches?.('.trade-marker:not(.trade-dense)')&&node.dataset.count==='1'&&/^(买入|卖出) · /.test(source)){
   const end=source.indexOf(' · ');next=message(store.current,source.slice(0,end))+source.slice(end);
  }
  else if(attr==='title'&&literal&&source.endsWith(literal))next=message(store.current,source.slice(0,-literal.length)+'{name}',{name:literal});
  else next=isOff?message(store.current,'off'):display(store.current,source);
  if(attr==='label'&&node.localName==='optgroup'&&node.dataset.uiSource!==source)node.dataset.uiSource=source;
  if(attr==='text'&&node.parentElement?.localName==='option'&&next!==current)node.parentElement.dataset.uiSource=source;
  if(next===current&&(!cached||cached.last===current))return;
  if(!slots)sources.set(node,slots=new Map());
  slots.set(attr,{source,last:next});
  if(next!==current)apply(next);
 };
}
// Optional panels outside a chart's ShadowRoot own their DOM and lifetime.
export function bindLanguage(body,onLanguageChange,{region=false,initialLocale}={}){
 const doc=body.ownerDocument,win=doc.defaultView,shared=localeFor(win);
 const store={get current(){return initialLocale??shared.current;}};
 const chartRoot=!region&&!body.matches('.lumen-layout,.lumen-backtest-panel');
 const host=chartRoot?(body.getRootNode().host||body):body;
 const write=createCopyWriter(store),translate=source=>display(store.current,source);
 let stopped=false,hasPicker=false,hasPanel=false;
 const root=body;
 function walk(node){
  const element=node.nodeType===3?node.parentElement:node;
  if(!hasPanel&&element?.closest?.(panels)){
   hasPanel=true;loadPanelMessages().then(()=>{if(!stopped)refresh();});
  }
  if(node.nodeType===3){
   if(node.parentElement?.id==='title'||node.parentElement?.localName==='textarea')return;
   if(node.parentElement?.localName==='option'&&!node.parentElement.hasAttribute('value'))
    node.parentElement.value=node.parentElement.textContent;
   write(node,'text',node.data,value=>node.data=value);return;
  }
  if(node.nodeType!==1||node.matches(raw))return;

  if(!hasPicker&&node.matches('.indicator-modal,.advanced-alert-dialog')){
   hasPicker=true;loadIndicatorMessages().then(()=>{if(!stopped)refresh();});
  }
  for(const attr of attributes)if(node.hasAttribute(attr))write(node,attr,node.getAttribute(attr),value=>node.setAttribute(attr,value));
  if(node.localName!=='textarea')for(const child of node.childNodes)walk(child);
 }
 function local(node){
  if(node.nodeType===3&&!/[a-z\u3400-\u9fff]/i.test(node.data))return;
  const el=node.nodeType===1?node:node.parentElement;
  if(!el||el.closest(raw))return;
  if(region||el.closest(surfaces)){walk(node);return;}
  if(node.nodeType!==1)return;
  for(const child of el.querySelectorAll(surfaces))if(!child.parentElement?.closest(surfaces)&&!child.closest(raw))walk(child);
 }
 function refresh(){
  if(!hasPanel&&root.matches('.lumen-layout')){hasPanel=true;loadPanelMessages().then(()=>{if(!stopped)refresh();});}
  if(host.lang!==store.current)host.lang=store.current;
  if(chartRoot){
   const copy=JSON.stringify(translate('加载行情…'));
   if(body.style.getPropertyValue('--lumen-loading-copy')!==copy)body.style.setProperty('--lumen-loading-copy',copy);
  }
  if(body===doc.body){if(doc.documentElement.lang!==store.current)doc.documentElement.lang=store.current;const title=doc.head.querySelector('title');if(title)walk(title);}
  for(const select of root.querySelectorAll('[data-ui-language]'))if(select.value!==store.current)select.value=store.current;
  local(root);
  onLanguageChange?.(translate);
 }
 // Observe only changes that can introduce copy. Ignore canvas geometry, classes,
 // datasets and form values; keep the same option, text and focusable nodes.
 const observer=new win.MutationObserver(records=>{
  for(const record of records){
   if(record.type==='childList'){for(const node of record.addedNodes)local(node);}
   else if(record.type==='attributes'){
    const el=record.target;if((region||el.closest(surfaces))&&!el.closest(raw))
     write(el,record.attributeName,el.getAttribute(record.attributeName),v=>el.setAttribute(record.attributeName,v));
   }else local(record.target);
  }
 });
 function opened(event){
  if(!hasPanel&&event.target.open&&event.target.matches('#theme,#price-alerts,#avatar-display,#wallet-flow-menu')){
   hasPanel=true;loadPanelMessages().then(()=>{if(!stopped)refresh();});
  }
 }
 refresh();observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
 root.addEventListener('toggle',opened,true);const unsubscribe=shared.subscribe(()=>{initialLocale=undefined;refresh();});
 return ()=>{stopped=true;observer.disconnect();unsubscribe();root.removeEventListener('toggle',opened,true);};
}
