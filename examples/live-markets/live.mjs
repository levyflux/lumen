import {mountChart,formatVolume,flashNumberChange,paintIdenticon} from '/dist/direct.mjs';
import {poolSnapshot} from '/adapters.mjs';
import {INTERVALS,aggregateBars,sampleContexts} from '/timeframes.mjs';
import {createAlertStreamConsumer} from '/alert-stream.mjs';
const $=id=>document.getElementById(id);
const fmt=(n,d=2)=>n==null?'—':n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const utc=t=>new Date(t).toISOString().slice(11,19);
const preciseUtc=t=>new Date(t).toISOString().slice(11,23);
const side=t=>t.side==='buy'?'买':'卖';
const short=a=>a.slice(0,6)+'…'+a.slice(-4);
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
function avatar(a){
  const c=document.createElement('canvas');c.width=c.height=20;paintIdenticon(c,a.toLowerCase());
  return c.toDataURL();
}
const plots=[];
for(const [id,label,panes] of [['spot','WETH / USDC',[]],['perp','ETH PERP',['OI','FUNDING']]]){
  const chart=mountChart($(id),{label,onTimeframe:interval=>requestCardTimeframe(id,interval),height:'100%',intervalMs:60000,initialPanes:panes,walletFlow:id==='spot'?{enabled:true,unit:'base'}:undefined,drawingScope:id==='spot'?'WETH/USDC':'ETH',
    onCrosshairTime:t=>{for(const peer of plots)if(peer!==chart)peer.inspectTime(t);}});
  plots.push(chart);
}
const alertTestCards=new Set();
const alertConsumers=['spot','perp'].map((symbol,index)=>createAlertStreamConsumer(symbol,{baseline:price=>plots[index].setAlertBaseline(price),tick:event=>plots[index].pushAlertTick(event)}));
// The injection API exists only in an explicitly opted-in test page; it never edits market data.
if(new URLSearchParams(location.search).get('test')==='1'){
  let injected=0;
  window.__lumenTest={pushTick(symbol,price){const index=['spot','perp'].indexOf(symbol);if(index<0||!Number.isFinite(price)||price<=0)throw TypeError('Invalid test tick');alertTestCards.add(symbol);return plots[index].pushAlertTick({source:'live',time:Date.now()+(++injected),receivedAt:Date.now(),price});}};
}
let prev,etag,filter='dex',net=true,active=false,timer;
const marketIds=['spot','perp'];
const selected=marketIds.map(id=>{
  try{const value=localStorage.getItem('lumen.timeframe.v1:'+id);return Object.hasOwn(INTERVALS,value)?value:'1m';}catch{return '1m';}
});
const displayed=[[],[]],displayIntervals=[null,null];
let timeframeRequest=0,perpPending=null;
function updateIntervalButtons(index){
  for(const button of $(marketIds[index]+'-card').querySelectorAll('[data-timeframe]'))button.setAttribute('aria-pressed',String(button.dataset.timeframe===selected[index]));
}
function showTimeframe(index,rows,data){
  const chart=plots[index],interval=selected[index],changed=displayIntervals[index]!==interval;
  if(!rows.length){chart.setLoading(true);return;}
  if(changed)chart.setData(rows,undefined,{intervalMs:INTERVALS[interval]});
  else bars(chart,displayed[index],rows);
  displayed[index]=rows;displayIntervals[index]=interval;
  chart.setLoading(false);
  const since=index===0?data.spot[0]?.time:rows[0]?.time;
  chart.setHistoryNote(rows.length<30?'此周期仅有 '+rows.length+' 根历史 K 线'+(since?'（'+(index===0?'链上数据':'历史数据')+'自 '+utc(since).slice(0,5)+' UTC 起）':''):'');
  if(index===0){if(changed||!same(prev?.swaps,data.swaps))markers(data);}
  else {
    const samples=sampleContexts(data.contexts,interval),pts=key=>samples.map(c=>({time:c.time,value:c[key]}));
    chart.setMetrics({OI:{unit:'ETH',points:pts('oi')},FUNDING:{unit:'%',points:pts('funding')}});
  }
  const b=rows.at(-1),change=(b.close/b.open-1)*100,output=$(marketIds[index]+'-change');
  output.textContent=(change>=0?'+':'')+change.toFixed(2)+'%';output.className='delta '+(change>=0?'buy':'sell');
}
async function refreshPerp(){
  if(!prev||selected[1]==='1m'||perpPending!==null)return;
  const request=timeframeRequest,interval=selected[1];perpPending=request;
  try{
    const res=await fetch('/api/candles?interval='+interval,{cache:'no-store',signal:AbortSignal.timeout(30000)});
    if(!res.ok)throw Error('History not ready');
    const data=await res.json();
    if(request!==timeframeRequest||interval!==selected[1])return;
    if(data.interval!==interval||data.intervalMs!==INTERVALS[interval]||!Array.isArray(data.bars))throw Error('Invalid timeframe response');
    showTimeframe(1,data.bars,prev);
  }catch{if(request===timeframeRequest)plots[1].setHistoryNote('此周期历史读取中，正在重试…');}
  finally{
    if(perpPending===request)perpPending=null;
    if(request!==timeframeRequest)void refreshPerp();
  }
}
for(const [index,id] of marketIds.entries()){
  updateIntervalButtons(index);
  for(const button of $(id+'-card').querySelectorAll('[data-timeframe]'))button.onclick=()=>{
    const interval=button.dataset.timeframe;if(selected[index]===interval)return;
    selected[index]=interval;updateIntervalButtons(index);
    try{localStorage.setItem('lumen.timeframe.v1:'+id,interval);}catch{}
    plots[index].setLoading(true);plots[index].setHistoryNote('');
    if(index===1)timeframeRequest++;
    if(!prev)return;
    if(index===0)showTimeframe(0,aggregateBars(prev.spot,interval),prev);
    else if(interval==='1m')showTimeframe(1,prev.bars,prev);
    else void refreshPerp();
  };
}
const visibleRanges=[null,null];
// Mobile view state is independent of incoming market snapshots.
const mobileLayout=matchMedia('(max-width: 800px)');
let activeSegment='spot';
const mobilePanes={OI:true,FUNDING:false};
function selectSegment(id,focus=false){
  activeSegment=id;
  for(const tab of document.querySelectorAll('[data-segment]')){
    const selected=tab.dataset.segment===id;
    tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;
    if(selected&&focus)tab.focus();
  }
  for(const card of document.querySelectorAll('article[data-market]')){
    card.hidden=mobileLayout.matches&&card.dataset.market!==id;
    if(mobileLayout.matches)card.setAttribute('role','tabpanel');else card.removeAttribute('role');
  }
  updateGapNote();
}
for(const tab of document.querySelectorAll('[data-segment]')){
  tab.onclick=()=>selectSegment(tab.dataset.segment);
  tab.onkeydown=event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();selectSegment(event.key==='Home'?'spot':event.key==='End'?'perp':activeSegment==='spot'?'perp':'spot',true);}};
}
for(const [index,chart] of plots.entries())chart.element.addEventListener('lumen:view',event=>{
  const {panes,minimal,paneHeight,from,to,ranges,count,activeRange}=event.detail;
  visibleRanges[index]={from,to};updateGapNote();
  const card=chart.element.closest('article');card.style.setProperty('--pane-space',paneHeight+'px');
  for(const button of card.querySelectorAll('[data-range]')){
    const key=button.dataset.range;button.hidden=key!=='reset'&&!ranges.includes(Number(key));button.disabled=!count;
    button.setAttribute('aria-pressed',String(activeRange===key));
  }
  fitFooter(card.querySelector('.card-footer'));
  if(index===1)for(const button of document.querySelectorAll('[data-pane-toggle]')){
    button.setAttribute('aria-pressed',String(panes.includes(button.dataset.paneToggle)));
    button.disabled=minimal;
  }
});
for(const [index,card] of [...document.querySelectorAll('article[data-market]')].entries()){
  for(const button of card.querySelectorAll('[data-range]'))button.onclick=()=>plots[index].setVisibleRange(button.dataset.range);
}
function updateClocks(){
  const now=new Date(),iso=now.toISOString();
  for(const clock of document.querySelectorAll('.chart-clock')){clock.dateTime=iso;clock.textContent=iso.slice(11,19)+' UTC';}
}
updateClocks();const clockTimer=setInterval(updateClocks,1000);
function fitFooter(footer){
  const clock=footer.querySelector('.chart-clock'),presets=footer.querySelector('.range-presets');
  clock.dataset.collapsed=String(presets.scrollWidth+clock.scrollWidth+32>footer.clientWidth);
}
const footerObserver=new ResizeObserver(entries=>{for(const {target} of entries)fitFooter(target);});
for(const footer of document.querySelectorAll('.card-footer'))footerObserver.observe(footer);
window.addEventListener('pagehide',event=>{if(!event.persisted){clearInterval(clockTimer);footerObserver.disconnect();}});
function syncMobileLayout(){
  selectSegment(activeSegment);
  for(const key of ['OI','FUNDING'])plots[1].setPaneVisible(key,!mobileLayout.matches||mobilePanes[key]);
}
for(const button of document.querySelectorAll('[data-pane-toggle]'))button.onclick=()=>{
  const key=button.dataset.paneToggle;
  mobilePanes[key]=button.getAttribute('aria-pressed')!=='true';
  plots[1].setPaneVisible(key,mobilePanes[key]);
};
mobileLayout.addEventListener('change',syncMobileLayout);syncMobileLayout();

const same=(a,b)=>a===b || JSON.stringify(a)===JSON.stringify(b);
function bars(chart,old=[],next){
  if(same(old,next))return;
  if(old.length && next.length>=old.length && same(old.slice(0,-1),next.slice(0,old.length-1)) && old.at(-1).time===next[old.length-1].time){
    for(const b of next.slice(old.length-1))chart.update(b);
  }else chart.setData(next,undefined,{preserveView:old.length>0});
}
function markers(data){
  const mode=$('markers').dataset.value,latest=data.swaps.at(-1)?.time??0;
  const trades=mode==='off'?[]:mode==='all'?data.swaps:data.swaps.filter(t=>t.time>=Math.floor(latest/60000)*60000-120000);
  const mapped=poolSnapshot({trades},avatar).trades;
  plots[0].walletFlow.replaceTrades(mapped.map((trade,i)=>({...trade,size:trade.amount,tx:trades[i].tx,chain:'ethereum',logIndex:trades[i].logIndex,labels:Array.isArray(trades[i].labels)?trades[i].labels:[],...(Number.isFinite(trades[i].usd)?{usd:trades[i].usd}:{})})));
}
const windowButton=$('markers'),windowMenu=$('wallet-window-menu'),windowChoices=[...windowMenu.querySelectorAll('[data-window]')];
function closeWindow(focus=false){windowMenu.hidden=true;windowButton.setAttribute('aria-expanded','false');if(focus)windowButton.focus();}
function openWindow(last=false){windowMenu.hidden=false;windowButton.setAttribute('aria-expanded','true');(last?windowChoices.at(-1):windowChoices.find(b=>b.dataset.window===windowButton.dataset.value)).focus();}
windowButton.onclick=()=>windowMenu.hidden?openWindow():closeWindow();
windowButton.onkeydown=event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();openWindow(event.key==='ArrowUp');}else if(event.key==='Escape')closeWindow();};
for(const choice of windowChoices)choice.onclick=()=>{
  windowButton.dataset.value=choice.dataset.window;$('wallet-window-label').textContent=choice.textContent;
  for(const peer of windowChoices)peer.setAttribute('aria-checked',String(peer===choice));
  if(prev)markers(prev);closeWindow(true);
};
windowMenu.onkeydown=event=>{
  const index=windowChoices.indexOf(document.activeElement);
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();windowChoices[event.key==='Home'?0:event.key==='End'?windowChoices.length-1:(index+(event.key==='ArrowDown'?1:-1)+windowChoices.length)%windowChoices.length].focus();}
  else if(event.key==='Escape'){event.preventDefault();closeWindow(true);}else if(event.key==='Tab')closeWindow(true);
};
document.addEventListener('pointerdown',event=>{if(!windowButton.parentElement.contains(event.target))closeWindow();});
function tape(id,t,asset){
  if(!t)return;
  const n=$(id);n.className=t.side;n.textContent=utc(t.time)+' · '+side(t)+' '+formatVolume(t.amount)+' '+asset;
}
function paint(data){
  for(const [index,symbol] of ['spot','perp'].entries())if(!alertTestCards.has(symbol)){
    const price=index===0?(data.swaps.at(-1)?.price??data.spot.at(-1)?.close):(data.ticks.at(-1)?.price??data.bars.at(-1)?.close);
    alertConsumers[index].read(data.alertTicks,price);
  }
  showTimeframe(0,selected[0]==='1m'?data.spot:aggregateBars(data.spot,selected[0]),data);
  if(selected[1]==='1m')showTimeframe(1,data.bars,data);
  else if(displayIntervals[1]===selected[1]){
    const samples=sampleContexts(data.contexts,selected[1]),pts=k=>samples.map(c=>({time:c.time,value:c[k]}));
    plots[1].setMetrics({OI:{unit:'ETH',points:pts('oi')},FUNDING:{unit:'%',points:pts('funding')}});
  }
  for(const [id,value] of [['spot-price',data.spot.at(-1)?.close],['perp-price',data.ticks.at(-1)?.price??data.bars.at(-1)?.close]]){
    const output=$(id),next=fmt(value);flashNumberChange(output,output.value,next);output.value=next;
  }
  const ctx=data.contexts.at(-1);
  $('sample').textContent=ctx?'采样 '+utc(ctx.observed)+' UTC':'等待持仓采样';
  $('oi').textContent=ctx?fmt(ctx.oi,1)+' ETH':'—';$('rate').textContent=ctx?fmt(ctx.funding,5)+'%':'—';
  $('chain').textContent=data.cursor?'区块 '+data.cursor.height.toLocaleString('en-US')+' · '+utc(data.cursor.time):'等待区块';
  tape('last-swap',data.swaps.at(-1),'WETH');tape('last-tick',data.ticks.at(-1),'ETH');
  $('chain').parentElement.title=$('chain').textContent;
  $('sample').parentElement.title=$('sample').textContent;
  prev=data;health();
}
function updateGapNote(){
  const ranges=visibleRanges.map((range,index)=>range?{...range,index}:null).filter(range=>range&&(!mobileLayout.matches||range.index===(activeSegment==='spot'?0:1)));
  const perpKinds=new Set(['永续逐笔成交','持仓量与预估费率']);
  const exists=net&&(prev?.gaps??[]).some(g=>ranges.some(range=>(!perpKinds.has(g.kind)||range.index===1)&&Number.isFinite(range.from)&&g.from<range.to&&g.to>range.from));
  $('gap-note').hidden=!exists;
}
function health(){
  const st=prev?.status,ready=net&&st?.dex==='已连接'&&st?.perp==='已连接'&&st?.history==='已同步'&&st?.disk==='正常';
  $('health').dataset.ready=String(ready);$('health').querySelector('span').textContent=!net?'本地连接中断':ready?'已连接':'连接中';
  $('sync-text').textContent=!net?'连接中断 · 已保留画面，恢复后自动回补':st?
    '链上'+st.dex+' · 永续'+st.perp+' · '+st.history+(st.disk==='正常'?'':' · '+st.disk):'正在连接本地服务';
  updateGapNote();
  const dl=$('feeds');dl.replaceChildren();
  for(const [name,val] of [['浏览器 → 本地服务',net?'已连接':'重连中'],['Ethereum RPC',st?.dex],['Hyperliquid WebSocket',st?.perp],['历史回补',st?.history],['本地记录',st?.disk]])dl.append(node('dt',name),node('dd',val??'连接中'));
  const gaps=$('gaps');gaps.replaceChildren(...(prev?.gaps?.length?prev.gaps.map(g=>node('li',g.kind+' · '+preciseUtc(g.from)+' – '+preciseUtc(g.to))):[node('li','记录期间尚未检测到缺口')]));
}
async function poll(){
  if(active)return;clearTimeout(timer);active=true;
  try{
    const url=prev?.cursor?'/api/live?block='+encodeURIComponent(prev.cursor.hash):'/api/live';
    const res=await fetch(url,{headers:etag?{'If-None-Match':etag}:{},cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(!res.ok&&res.status!==304)throw Error();
    net=true;
    if(res.status!==304){const data=await res.json();
      if(!data.swaps && prev){data.swaps=prev.swaps;data.spot=prev.spot;}
      paint(data);etag=res.headers.get('etag');}else{for(const consumer of alertConsumers)consumer.heartbeat();health();}
  }catch{net=false;for(const consumer of alertConsumers)consumer.disconnect();health();}
  finally{active=false;if(net)void refreshPerp();timer=setTimeout(poll,net?1200:2200);}
}
window.addEventListener('online',poll);window.addEventListener('offline',()=>{net=false;for(const consumer of alertConsumers)consumer.disconnect();health();});
let ledgerData=[], ledgerSession=0;
function ledger(){
  ledgerSession++;
  ledgerData=filter==='dex'?(prev?.swaps??[]).slice(-100):filter==='perp'?(prev?.ticks??[]):(prev?.settlements??[]);
  $('older').textContent='加载更早成交';$('older').disabled=false;
  $('older').hidden=filter==='funding'||ledgerData.length<100;
  renderRows(ledgerData,true);
}
function renderRows(data,reset){
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
  const rows=$('rows');if(reset)rows.replaceChildren();
  for(const t of data.slice(-100).reverse()){
    const li=node('li','');li.className='row';
    const jump=node('button',filter==='dex'?short(t.address):utc(t.time));jump.title='定位到 '+utc(t.time)+' UTC';
    if(filter==='dex'){const img=document.createElement('img');img.alt='';img.src=avatar(t.address);jump.prepend(img);}
    jump.onclick=()=>{for(const p of plots)p.inspectTime(t.time);$('ledger').close();};
    const val=node('span',filter==='funding'?fmt(t.value,5)+'%':side(t)+' '+formatVolume(t.amount)+' ETH');val.className='value '+(t.side??'');
    li.append(jump,val);
    if(filter==='dex'){const a=node('a','回执 · Log '+t.logIndex+' ↗');a.href='https://etherscan.io/tx/'+t.tx+'#eventlog';a.target='_blank';a.rel='noopener noreferrer';li.append(a);}
    else li.append(node('span',filter==='funding'?'实际结算':'成交 ID '+t.tid));
    li.append(node('small',filter==='funding'?'每小时':(filter==='dex'?utc(t.time)+' · ':'')+fmt(t.price)+(filter==='dex'?' USDC':' USD')));rows.append(li);
  }
  if(reset && !data.length)rows.append(node('li','当前窗口还没有记录'));
}
$('older').onclick=async()=>{
  const first=ledgerData[0],session=ledgerSession,button=$('older');
  button.disabled=true;
  try{
    let data;
    if(filter==='dex')data=prev.swaps.filter(t=>t.block<first.block || (t.block===first.block&&t.logIndex<first.logIndex)).slice(-100);
    else{
      const res=await fetch('/api/trades?before='+first.time+'&tid='+first.tid,{signal:AbortSignal.timeout(6000)});
      if(!res.ok)throw Error();data=await res.json();
    }
    if(session!==ledgerSession)return;
    renderRows(data,false);ledgerData=[...data,...ledgerData];button.hidden=data.length<100;
  }catch{if(session===ledgerSession)button.textContent='读取失败，重试';}
  finally{if(session===ledgerSession)button.disabled=false;}
};
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{filter=b.dataset.open;ledger();$('ledger').showModal();});
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;ledger();});
$('refresh').onclick=ledger;$('health').onclick=()=>$('sources').showModal();
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
poll();

// Display-only watchlist, using the existing histories and selected-card state.
const watchShell=document.createElement('div'),watchDock=document.createElement('aside'),chartMain=document.querySelector('main');
watchShell.className='watch-workspace';chartMain.before(watchShell);watchShell.append(chartMain,watchDock);watchDock.className='watch-dock';watchDock.hidden=true;
const watchStyle=document.createElement('style');watchStyle.textContent='.watch-workspace{display:grid;grid-template-columns:minmax(0,1fr) auto;min-height:0}.watch-dock{width:196px;margin-right:var(--edge);min-height:0;overflow:auto}.watch-workspace>main{min-width:0}@media(max-width:800px){.watch-dock{display:none}}';document.head.append(watchStyle);
import {installWatchlistLauncher} from '/watchlist-launcher.mjs';
window.liveWatchlist=installWatchlistLauncher({entries:plots.map((chart,i)=>({id:marketIds[i],symbol:i?'ETH 永续':'WETH/USDC',chart,quote:()=>displayed[i].at(-1),reference:()=>displayed[i][0]?.open,select:()=>selectSegment(marketIds[i])})),dock:watchDock,toolbar:document.querySelector('.bar'),scope:'live-eth'});
function requestCardTimeframe(id,interval){
 const i=marketIds.indexOf(id),chart=plots[i];if(displayIntervals[i]===interval&&displayed[i].length)return Promise.resolve();
 return new Promise((resolve,reject)=>{const done=()=>{if(displayIntervals[i]===interval&&displayed[i].length){cleanup();resolve();}},onBar=()=>queueMicrotask(done),timer=setTimeout(()=>{cleanup();reject(Error('历史周期载入超时'));},15000),cleanup=()=>{clearTimeout(timer);chart.removeEventListener('bar',onBar);};chart.addEventListener('bar',onBar);const target=[...$(id+'-card').querySelectorAll('[data-timeframe]')].find(b=>b.dataset.timeframe===interval);target?.click();queueMicrotask(done);});
}
