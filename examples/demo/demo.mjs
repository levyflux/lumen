import Lumen from '../../lib/lumen.mjs';
import {demoFeed,demoQuote} from './mobile-feed.mjs';
import {iconSVG} from '../../src/icons.mjs';
import {paintIdenticon} from '../../dist/direct.mjs';
const $=id=>document.getElementById(id),number=n=>Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(n);
const [record,events]=await Promise.all(['./data/candles.json','./data/trades.json'].map(async url=>{const response=await fetch(url);if(!response.ok)throw Error('Local fixture unavailable: '+url);return response.json();}));
const bars=record.bars,trades=events.trades.map(t=>t.wallet==='Sample wallet E'?{...t,avatarUrl:new URL('./avatar-sample.svg',import.meta.url).href}:t),last=bars.at(-1),feed=demoFeed(record),chart=new Lumen.Chart($('chart'),{label:'ETH / USDC · recorded',height:'100%',datafeed:feed,interval:'1m',history:{from:0,to:Date.now(),limit:1000},initialPanes:[],drawingScope:'offline-wallet-demo',crypto:new URLSearchParams(location.search).has('crypto')?{mode:'offline',paper:true,bonding:true,stale:true,intervals:true}:undefined,walletFlow:{enabled:true,unit:'usd',whaleUsd:100000}});
window.chart=chart;await chart.ready;chart.walletFlow.addTrades(trades);
if(!chart.indicators.list().length)chart.indicators.add('EMA',{period:20});
chart.setVisibleRange({bars:60});
function headerPrice(bar){$('demo-price').textContent=bar.close.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});const change=demoQuote(record,chart.info?.symbol,bar.close).changePercent;$('demo-change').textContent=(change>=0?'+':'')+change.toFixed(2)+'%';$('demo-change').className=change>=0?'buy':'sell';}
headerPrice(last);chart.addEventListener('bar',e=>{if(e.detail.bar)headerPrice(e.detail.bar);chart.element.shadowRoot.getElementById('title').textContent=demoQuote(record,chart.info?.symbol,e.detail.bar?.close||last.close).title;});
$('replay').onclick=()=>chart.effects.replay();
const shapes={version:2,drawings:[['趋势线',[bars[20].time,bars[20].low-.5],[bars[34].time,bars[34].low-.5],null,{color:'accent',style:'dashed'}]]};let showing=false;
$('drawings').onclick=()=>{showing=!showing;chart.drawings.import(showing?shapes:{version:2,drawings:[]});$('drawings').setAttribute('aria-pressed',String(showing));};
chart.setAlertBaseline(last.close);
$('alert').onclick=()=>{const price=Number((last.close*1.004).toFixed(2));const row=chart.alerts.create(price,'up');if(!row)return;chart.pushAlertTick({source:'live',time:Date.now()+1,price:price+.1});$('status').textContent='已演示本地提醒 · 合成 tick，未修改 K 线';};
$('reset').onclick=()=>{chart.setVisibleRange('reset');};
function portrait(wallet){const canvas=document.createElement('canvas');canvas.width=canvas.height=20;return paintIdenticon(canvas,wallet);}
function refresh(){const filter=chart.walletFlow.filter,rows=chart.walletFlow.filtered(),net=rows.reduce((n,t)=>n+(t.side==='buy'?1:-1)*t.usd,0);for(const b of document.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',String(b.dataset.group===filter.group));$('labels').hidden=filter.group!=='custom';
 $('summary').replaceChildren();const amount=document.createElement('strong');amount.textContent=(net>=0?'+':'')+number(net)+' USD';amount.className=net>=0?'buy':'sell';const count=document.createElement('small');count.textContent=rows.length+' 笔示例成交 · 净流量';$('summary').append(amount,count);
 $('wallets').replaceChildren();for(const trade of rows.slice(-5).reverse()){const row=document.createElement('div');row.className='wallet-row';const text=document.createElement('span');text.textContent=trade.wallet;const detail=document.createElement('small');detail.className=trade.side;detail.textContent=(trade.side==='buy'?'买入 ':'卖出 ')+number(trade.usd)+' USD';text.append(detail);row.append(portrait(/^(ethereum|evm|eip155:)/i.test(trade.chain)?(trade.walletId||trade.chain+':'+trade.wallet).toLowerCase():(trade.walletId||trade.chain+':'+trade.wallet)),text);$('wallets').append(row);} }
for(const button of document.querySelectorAll('[data-group]'))button.onclick=()=>{chart.walletFlow.setFilter({group:button.dataset.group});refresh();};
$('labels').onchange=()=>{chart.walletFlow.setFilter({group:'custom',label:$('labels').value});refresh();};$('min-usd').oninput=()=>{chart.walletFlow.setFilter({minUsd:Number($('min-usd').value)});$('minimum').textContent=number(Number($('min-usd').value));refresh();};
refresh();$('status').textContent=bars.length+' 根录制 K 线 · '+chart.walletFlow.count+' 笔合成钱包成交';
window.demoReady=new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{document.body.dataset.ready='true';resolve(true);})));window.demoData={record,events};

import {installWatchlistLauncher} from '../../src/watchlist-launcher.mjs';
const watchDock=document.createElement('div');document.querySelector('aside').prepend(watchDock);
window.demoWatchlist=installWatchlistLauncher({entries:[{id:'recorded-eth',symbol:'ETH/USDC · sample',chart,quote:()=>bars.at(-1),reference:()=>bars[0].open}],dock:watchDock,toolbar:chart.element.shadowRoot.querySelector('.top-actions'),scope:'recorded-demo'});

// Native chart toolbar is the only first-screen header; all prose lives in Info.
const root=chart.element.shadowRoot,style=document.createElement('style');style.textContent=`.embedded .topbar{height:38px!important;min-height:38px!important;display:flex!important;align-items:center;gap:8px;padding:0 8px}.embedded .market-group{display:flex!important;min-width:0;flex:none}.embedded #title{display:block!important;font:var(--type-title) var(--sans);white-space:nowrap}.embedded .brand,.embedded .symbol-control,.embedded .quote-block,.embedded #status{display:none!important}.embedded #period{display:flex!important;align-items:center;gap:2px;overflow:auto;min-width:0;flex:1;scrollbar-width:none}.embedded #period button{font:var(--type-toolbar) var(--sans);height:28px;min-height:28px;white-space:nowrap;border:0;border-radius:4px;padding:0 8px;background:transparent;color:var(--muted)}.embedded #period button[aria-pressed=true]{background:var(--raised);color:var(--ink)}.embedded .top-actions{display:flex!important;flex:none;gap:2px}.embedded .top-actions .top-action{width:28px;min-width:28px;min-height:28px;padding:4px;justify-content:center}.embedded .top-actions .top-action>span,.embedded .top-actions .menu-chevron{display:none}.embedded #panels{display:none!important}.embedded #history-note{display:none!important}.embedded #plot-scroll{min-height:0}.embedded.lw{--toolbar-height:38px!important;grid-template-rows:38px minmax(0,1fr)!important}@media(max-width:600px){.embedded .topbar{padding:0 4px;gap:4px}.embedded #title{font-size:12px}.embedded #period{max-width:112px}.embedded #period button{font-size:12px;padding:0 6px}.embedded .top-actions .top-action{width:28px}.embedded .demo-desktop{display:none!important}}`;
style.textContent+='.embedded .indicator-menu>summary{width:auto!important;padding:4px 8px!important}.embedded .indicator-menu>summary>span{display:inline!important}@media(max-width:600px){.embedded .indicator-menu>summary{width:28px!important;padding:4px!important}.embedded .indicator-menu>summary>span{display:none!important}}';
style.textContent+=`
.embedded .topbar .market-group { padding:0; }
.embedded .topbar #quick-search { margin:0; }
.embedded .topbar #title { font-weight:600; }
@media(max-width:820px){
 .embedded .topbar .demo-desktop { display:none!important; }
 .embedded .topbar { justify-content:start; gap:4px; }
 .embedded .topbar #period { margin-right:auto; }
 .embedded .topbar #quick-search { min-width:30px; width:30px; }
}
`;
root.append(style);const watch=root.querySelector('[data-watchlist-open]');if(watch){watch.classList.add('top-action','demo-desktop');watch.setAttribute('aria-label','自选行情');watch.title='自选行情';watch.innerHTML=iconSVG('layout');}
const transfer=watch?.nextElementSibling;
if(transfer){
  transfer.classList.add('top-action','demo-desktop');
  transfer.title=transfer.textContent;
  transfer.setAttribute('aria-label',transfer.title);
  transfer.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 7h17l-5-5M21 17H4l5 5"/></svg>';
}
root.getElementById('title').hidden=false;root.getElementById('title').textContent='ETH / USDC';
const period=root.getElementById('period');for(const interval of feed.info().intervals){const button=document.createElement('button');button.type='button';button.dataset.demoInterval=interval;button.textContent=interval==='1d'?'1D':interval;button.title='真实 1m 聚合 · '+interval;button.setAttribute('aria-pressed',String(interval===chart.interval));button.onclick=async()=>{await chart.setInterval(interval);for(const b of period.children)b.setAttribute('aria-pressed',String(b===button));$('demo-notes').textContent=root.getElementById('history-note').textContent;};period.append(button);}
function control(label,icon,run,desktop=false){const b=document.createElement('button');b.className='top-action'+(desktop?' demo-desktop':'');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.innerHTML=iconSVG(icon);b.onclick=run;root.querySelector('.top-actions').append(b);return b;}
const typeButton=control('K线 / 折线','candle',()=>{root.getElementById('line').click();const active=root.getElementById('line').getAttribute('aria-pressed')==='true';typeButton.innerHTML=iconSVG(active?'line':'candle');typeButton.setAttribute('aria-pressed',String(active));},true);
const layoutButton=control('多图布局','layout',openLayout,true);
async function openLayout(){
 if(document.getElementById('demo-layout'))return;
 const main=document.querySelector('main'),stage=document.createElement('section');
 stage.id='demo-layout';main.hidden=true;main.after(stage);
 let layout;
 function close(){layout?.destroy();stage.remove();main.hidden=false;layoutButton.focus();}
 try{
  const symbol='ETH/USDC',intervals=['1m','5m','1m','5m'];
  layout=await Lumen.mountLayout(stage,{layout:1,storageKey:'lumen.demo.layout',feeds:{[symbol]:()=>demoFeed({...record,symbol})},
   cells:intervals.map(interval=>({symbol,interval})),onChart:async(pane,{cell})=>{
    pane.setVisibleRange({bars:60});
    if(cell%4===2)pane.indicators.add('RSI',{period:14});
    if(cell%4===3)await pane.applyOptions({appearance:{symbol:{style:'area'}}});
   }});
  const nav=stage.querySelector('nav'),back=document.createElement('button'),scheme=document.createElement('select');
  back.type='button';back.textContent='返回单图';back.onclick=close;
  scheme.setAttribute('aria-label','明暗模式');scheme.dataset.demoScheme='';
  for(const [value,label] of [['dark','深色'],['light','浅色']])scheme.add(new Option(label,value));
  scheme.value=layout.charts[0]?.element.shadowRoot.querySelector('.lw')?.dataset.scheme||'dark';
  scheme.onchange=()=>{for(const pane of layout.charts)pane.setTheme(scheme.value);};
  nav.prepend(back,scheme);back.focus();
 }catch(error){close();throw error;}
}
function toggleWalletSidebar(){const open=$('wallet-sidebar').hidden;$('wallet-sidebar').hidden=!open;document.querySelector('main').classList.toggle('sidebar-open',open);side.setAttribute('aria-pressed',String(open));}
const side=control('钱包事件','eye',toggleWalletSidebar,true);$('wallet-panel-toggle').onclick=()=>{toggleWalletSidebar();$('demo-info').close();};
control('截图','screenshot',()=>root.getElementById('save').click(),true);control('全屏','fullscreen',()=>chart.element.requestFullscreen?.(),true);
control('数据来源与示例操作','info',()=>{$('demo-notes').textContent=root.getElementById('history-note').textContent;$('demo-info').showModal();});$('info-close').onclick=()=>$('demo-info').close();$('demo-info').onclick=e=>{if(e.target===$('demo-info'))$('demo-info').close();};

if(new URLSearchParams(location.search).has('crypto')){period.hidden=true;style.textContent+=' .embedded #period{display:none!important}.embedded .market-group{flex:1!important;min-width:0!important;overflow:hidden}.embedded .crypto-strip{min-width:0;flex-wrap:nowrap;overflow:auto;scrollbar-width:none}.embedded .crypto-intervals button small{display:none!important}@media(max-width:768px){.embedded .topbar{height:52px!important;min-height:52px!important}.embedded.lw{--toolbar-height:52px!important;grid-template-rows:52px minmax(0,1fr)!important}}';}
