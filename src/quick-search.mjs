import {TOOL_GROUPS} from './drawing-extras.mjs';
import {iconSVG} from './icons.mjs';
import {buildIndicatorIndex,matchIndicator,normalizeSearch} from './indicator-picker-model.mjs';
import {indicatorParams} from './indicator-registry.mjs';
import {display,loadIndicatorMessages,loadPanelMessages} from './ui-i18n.mjs';
import {quickSearchCSS} from './quick-search-style.mjs';

const categories={all:'全部',indicator:'指标',drawing:'绘图',wallet:'钱包成交',chart:'图表视图'};
const styles={candles:'普通蜡烛',line:'线形图',area:'面积图',hollow:'空心蜡烛图',bars:'美国线','heikin-ashi':'平均蜡烛'};
const english=key=>display('en',key);

// Only a declared numeric period accepts the "EMA 50" shorthand. Let the
// registry enforce that indicator's range and step before offering the action.
export function periodCommand(query,definitions){
  const match=/^([a-z][\w.-]*)\s+(\d+)$/i.exec(query.trim());
  if(!match)return null;
  const def=definitions.find(d=>d.id.toLowerCase()===match[1].toLowerCase());
  if(!def||def.scriptKey||!def.inputs.some(i=>i.key==='period'&&i.type==='number'))return null;
  const params={period:Number(match[2])};
  try{indicatorParams(def,params);}catch{return {invalid:true};}
  return {def,params};
}

function buildActions(context){
  const {root,body,embedded,appearance,localLabel:t,indicatorArgs,indicatorUI,announce,selectTrade,getTrades,formatPrice}=context;
  const get=id=>root.getElementById(id),items=[];
  function add(group,icon,name,hint,run,aliases=[]){
    const terms=[name,english(name),...aliases].map(normalizeSearch).filter(Boolean);
    items.push({group,icon,label:t(name),hint,run,terms});
  }
  const focus=get('focus');
  if(!focus.hidden)add('chart','fullscreen',focus.getAttribute('aria-pressed')==='true'?'还原副图':'放大主图','Alt ↵',()=>focus.click(),['focus','专注','主图']);
  add('chart','eye','切换钱包标记','W',()=>get('wallet-markers-toggle').click(),['trades','fills']);
  add('chart','replay','图表恢复默认范围','Alt R',()=>get('reset').click(),['reset','复位']);
  if(!get('latest').hidden)add('chart','arrow','前往最新','',()=>get('latest').click(),['latest']);
  add('chart','settings','图表设置','',()=>appearance.open(),['appearance','外观']);
  add('chart','screenshot','导出','PNG',()=>get('save').click(),['snapshot','截图']);
  for(const [style,name] of Object.entries(styles)){
    add('chart',style==='line'||style==='area'?'line':'candle',name,t('图表类型'),()=>appearance.apply({appearance:{symbol:{style}}}),[style]);
  }
  for(const button of get('period').children)add('chart','replay',button.textContent,t('周期'),()=>button.click());
  if(!embedded){
    for(const button of get('markets').children)add('chart','search',button.getAttribute('aria-label'),t('品种'),()=>button.click());
    for(const id of ['range-six','range-day','range-all']){
      const button=get(id);
      add('chart','line',button.textContent,t('历史范围'),()=>button.click(),[button.getAttribute('aria-label')]);
    }
  }
  const tool=get('tool');
  for(const value of new Set(['平移',...Object.values(TOOL_GROUPS).flat()])){
    add('drawing','trendline',value,t('绘图'),async()=>{
      if(!await context.drawingTools())return;
      tool.value=value;
      tool.dispatchEvent(new CustomEvent('change',{detail:{thumb:body.dataset.thumb==='true'}}));
    });
  }
  const defs=indicatorArgs.listIndicators();
  const index=buildIndicatorIndex(defs);
  function indicator(def,params){
    const builtin=indicatorArgs.isBuiltinIndicator(def.id);
    const label=def.id+(params?' '+params.period:'');
    const name=builtin?t(def.name):def.name;
    return {group:'indicator',icon:'indicators',label,note:name===def.id?'':name,
      hint:t(def.pane==='overlay'?'主图叠加':'独立窗格'),async run(){
        const ui=indicatorUI.load?await indicatorUI.load():indicatorUI;
        if(!ui)throw Error('Picker unavailable');
        ui.activate(def,params);
        if(!def.scriptKey)announce(t('指标已添加')+' · '+label,true);
      }};
  }
  for(const entry of index){
    if(indicatorArgs.isBuiltinIndicator(entry.def.id)){
      const alias=normalizeSearch(english(entry.def.name));
      entry.keys.push(alias);
      entry.text+=' '+alias;
    }
    items.push({...indicator(entry.def),entry});
  }
  return (group,query)=>{
    const q=normalizeSearch(query);
    if(!q&&query.trim())return {rows:[]};
    if((group==='all'||group==='indicator')&&q){
      const command=periodCommand(query,defs);
      if(command)return command.invalid?{error:t('指标周期超出允许范围')}:{rows:[indicator(command.def,command.params)]};
    }
    const rows=[];
    for(const item of items){
      if(group!=='all'&&group!==item.group)continue;
      const score=!q?0:item.entry?matchIndicator(item.entry,q):
        item.terms.includes(q)?0:item.terms.some(v=>v.startsWith(q))?2:item.terms.some(v=>v.includes(q))?3:Infinity;
      if(Number.isFinite(score))rows.push({...item,score});
    }
    if(!q&&group==='all'){
      const examples=['EMA 50','RSI 14'].map(text=>periodCommand(text,defs))
        .filter(command=>command?.def).map(({def,params})=>indicator(def,params));
      rows.splice(1,0,...examples);
    }
    if(q)rows.sort((a,b)=>a.score-b.score);
    if(group!=='wallet'&&group!=='all')return {rows};

    // Keep the filtered trade references in time order. Format timestamps and
    // prices only for rows requested by the results list, newest first.
    const trades=getTrades();
    const matches=q?trades.filter(trade=>{
      const side=trade.side==='buy'?'买入 buy':'卖出 sell';
      return normalizeSearch([trade.wallet,trade.walletId,side,'wallet','钱包'].join(' ')).includes(q);
    }):trades;
    if(!matches.length)return {rows};
    const afterExact=q?rows.findIndex(row=>row.score>1):-1;
    const start=afterExact<0?rows.length:afterExact;
    return {rows:{
      length:rows.length+matches.length,
      at(i){
        if(i<start)return rows[i];
        if(i>=start+matches.length)return rows[i-matches.length];
        const trade=matches[matches.length-1-(i-start)];
        const side=t(trade.side==='buy'?'买入':'卖出');
        const name=trade.wallet||trade.walletId;
        const time=new Date(trade.time).toISOString().slice(5,19).replace('T',' ')+' UTC';
        return {icon:'position',label:name,note:time,title:trade.walletId,hint:side+' · '+formatPrice(trade.price),
          tone:trade.side==='buy'?'rise':'fall',run:()=>selectTrade(trade,side)};
      }
    }};
  };
}

export function openQuickSearch(context){
  const {root,body,canvas,localLabel:t,announce,indicatorArgs}=context;
  const doc=body.ownerDocument;
  const el=(tag,text='')=>Object.assign(doc.createElement(tag),{textContent:text});
  const dialog=el('dialog'),style=el('style',quickSearchCSS);
  dialog.className='quick-dialog';
  dialog.setAttribute('aria-label',t('快速搜索'));
  const header=el('header'),input=el('input'),close=el('button'),filters=el('div'),list=el('div'),status=el('p'),footer=el('footer');
  header.innerHTML=iconSVG('search');
  input.type='text';input.autocomplete='off';input.spellcheck=false;
  input.placeholder=t('搜索指标、绘图、钱包或操作');
  input.setAttribute('aria-label',t('图表操作搜索'));
  input.setAttribute('role','combobox');input.setAttribute('aria-expanded','true');
  input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls','quick-results');
  close.type='button';close.innerHTML=iconSVG('close');close.setAttribute('aria-label',t('关闭'));
  close.onclick=()=>dialog.close();
  header.append(input,close);
  filters.className='quick-filters';
  list.id='quick-results';list.setAttribute('role','listbox');list.setAttribute('aria-label',t('快速搜索'));
  status.setAttribute('role','status');status.textContent=t('正在载入…');
  footer.append(el('kbd','↑ ↓'),el('span',t('选择结果')),el('kbd','↵'),el('span',t('执行操作')),el('kbd','Esc'),el('span',t('关闭')));
  dialog.append(header,filters,list,status,footer);
  const previous=root.activeElement;
  body.append(style,dialog);
  let search,rows=[],cursor=-1,group='all';
  function highlight(index,scroll=true){
    if(index<0||index>=rows.length||cursor===index)return;
    list.children[cursor]?.setAttribute('aria-selected','false');
    cursor=index;
    const option=list.children[index];
    option.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',option.id);
    if(scroll)option.scrollIntoView({block:'nearest'});
  }
  function appendPage(){
    const end=Math.min(rows.length,list.children.length+40);
    for(let i=list.children.length;i<end;i++){
      const row=rows.at(i),option=el('div'),label=el('strong',row.label),hint=el('small',row.hint);
      option.id='quick-option-'+i;
      option.setAttribute('role','option');option.setAttribute('aria-selected','false');
      option.setAttribute('aria-setsize',rows.length);option.setAttribute('aria-posinset',i+1);
      option.innerHTML=iconSVG(row.icon);
      if(row.title)option.title=row.title;
      if(row.note)label.append(el('span',row.note));
      if(row.tone)hint.className=row.tone;
      option.append(label,hint);
      option.onpointermove=e=>{if(e.pointerType==='mouse')highlight(i,false);};
      option.onclick=()=>run(row);
      list.append(option);
    }
  }
  function render(){
    if(!search)return;
    const result=search(group,input.value);
    rows=result.rows||[];cursor=-1;
    input.removeAttribute('aria-activedescendant');
    list.replaceChildren();list.scrollTop=0;
    status.hidden=!!rows.length;
    status.textContent=result.error||t('查无结果，请尝试其他关键词');
    appendPage();highlight(0,false);
  }
  function run(row){
    if(!row||!dialog.open)return;
    dialog.close();
    canvas.focus({preventScroll:true});
    Promise.resolve().then(()=>row.run()).catch(()=>announce('图表操作失败，请重试'));
  }
  for(const [id,name] of Object.entries(categories)){
    const tab=el('button',t(name));tab.type='button';tab.dataset.group=id;
    tab.setAttribute('aria-pressed',String(id===group));
    tab.onclick=()=>{
      group=id;
      for(const other of filters.children)other.setAttribute('aria-pressed',String(other===tab));
      input.focus({preventScroll:true});render();
    };
    filters.append(tab);
  }
  list.onscroll=()=>{if(list.scrollTop+list.clientHeight>=list.scrollHeight-64)appendPage();};
  input.oninput=render;
  dialog.onkeydown=event=>{
    event.stopPropagation();
    if(event.isComposing||event.target!==input)return;
    if(event.key==='Enter'){event.preventDefault();if(cursor>=0)run(rows.at(cursor));}
    if(!rows.length||!['ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const index=Math.max(0,Math.min(rows.length-1,cursor+(event.key==='ArrowUp'?-1:1)));
    if(index>=list.children.length)appendPage();
    highlight(index);
  };
  dialog.onpointerdown=e=>{if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }};
  dialog.onclose=()=>{
    dialog.remove();style.remove();
    if(!root.activeElement||root.activeElement===doc.body)(previous===doc.body?canvas:previous)?.focus({preventScroll:true});
  };
  dialog.showModal();input.focus();
  Promise.all([loadPanelMessages(),loadIndicatorMessages(),indicatorArgs.loadBuiltinIndicators()]).then(()=>{
    if(!dialog.open)return;
    search=buildActions(context);render();
  }).catch(()=>{if(dialog.open)status.textContent=t('快捷操作加载失败，请重试');});
  return dialog;
}
