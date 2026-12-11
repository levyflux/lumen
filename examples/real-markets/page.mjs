import {mountChart} from '../../dist/direct.mjs';
import {poolSnapshot,perpetualSnapshot} from './adapters.mjs';

const id=name=>document.getElementById(name);
const market=new URLSearchParams(location.search).get('market')??'dex';
const chartOnly=market!=='pair'&&new URLSearchParams(location.search).has('chartOnly');
if(chartOnly)document.body.classList.add('chart-only');
const time=stamp=>new Date(stamp).toISOString().slice(0,19).replace('T',' ');
function link(label,url){
  const node=document.createElement('a');
  node.textContent=label;node.href=url;node.target='_blank';node.rel='noopener noreferrer';return node;
}
function identicon(address){
  const icon=document.createElement('canvas');icon.width=icon.height=20;
  const ctx=icon.getContext('2d');ctx.fillStyle='#202b34';ctx.fillRect(0,0,20,20);
  ctx.fillStyle='hsl('+parseInt(address.slice(2,6),16)%360+' 65% 68%)';
  for(let y=0;y<5;y++)for(let x=0;x<3;x++){
    if(parseInt(address[6+y*3+x],16)%2){ctx.fillRect(x*4,y*4,4,4);ctx.fillRect((4-x)*4,y*4,4,4);}
  }
  return icon.toDataURL('image/png');
}
const small=matchMedia('(max-width:800px)');
const records=id('records'), toggle=id('open-records');
const charts=[];
let desktopOpen=market!=='pair', selectedButton;
const number=(value,digits=2)=>value.toLocaleString('en-US',{maximumFractionDigits:digits});
function element(tag,text,className){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(className)node.className=className;
  return node;
}
function showRecords(open){
  if(records.open)records.close();
  if(open){
    if(small.matches)records.showModal();else records.setAttribute('open','');
  }
  toggle.setAttribute('aria-expanded',String(open));
}
toggle.onclick=()=>{
  const open=!records.open;
  if(!small.matches)desktopOpen=open;
  showRecords(open);
};
id('close-records').onclick=()=>{if(!small.matches)desktopOpen=false;showRecords(false);toggle.focus();};
records.addEventListener('close',()=>toggle.setAttribute('aria-expanded',String(records.open)));
small.addEventListener('change',()=>showRecords(!small.matches&&desktopOpen));
id('sources').onclick=()=>id('source-dialog').showModal();

function metric(name,value,tone){
  const group=element('div');
  group.append(element('dt',name),element('dd',value,tone));
  id('highlights').append(group);
}
function addChart(container,model){
  const chart=mountChart(container,{
    label:model.label,height:'100%',intervalMs:model.intervalMs,initialPanes:model.initialPanes,
    onCrosshairTime:market==='pair'?time=>{
      for(const peer of charts)if(peer!==chart)peer.inspectTime(time);
    }:undefined
  });
  charts.push(chart);
  chart.setData(model.candles);
  if(model.trades)chart.setTrades(model.trades);
  if(model.metrics)chart.setMetrics(model.metrics);
}
function selectRow(button,entry){
  const located=charts.map(chart=>chart.inspectTime(entry.time));
  selectedButton?.setAttribute('aria-pressed','false');
  button.setAttribute('aria-pressed','true');
  selectedButton=button;
  const panel=id('record-detail');
  panel.replaceChildren(element('strong',time(entry.time)+' UTC'));
  for(const line of entry.detail)panel.append(element('p',line));
  if(!located.every(Boolean))panel.append(element('p','部分市场在此时点没有可定位的 K 线。'));
  for(const target of entry.links)panel.append(link(...target));
  panel.hidden=false;
  if(small.matches){showRecords(false);toggle.focus();}
  else panel.scrollIntoView({block:'nearest'});
}
function addRecord(entry){
  const li=element('li'),button=element('button',null,'record');
  button.type='button';button.dataset.time=entry.time;
  button.setAttribute('aria-pressed','false');
  button.setAttribute('aria-label','定位 '+time(entry.time)+' UTC · '+entry.label);
  const top=element('span',null,'row-line'),bottom=element('span',null,'row-line');
  const owner=element('span',null,'owner');
  if(entry.image){const img=element('img');img.src=entry.image;img.alt='';owner.append(img);}
  owner.append(element('strong',entry.label));
  top.append(owner,element('strong',entry.value,entry.tone));
  bottom.append(element('span',entry.clock),element('span',entry.meta));
  button.append(top,bottom);button.onclick=()=>selectRow(button,entry);li.append(button);id('rows').append(li);
}
function fills(data){
  return data.trades.map(t=>{
    const buy=t.side==='buy',side=buy?'买入':'卖出';
    return {time:t.time,label:t.address.slice(0,6)+'…'+t.address.slice(-4),image:identicon(t.address),
      value:side+' '+number(t.amount,4),tone:buy?'rise':'fall',clock:time(t.time).slice(11),meta:number(t.price)+' USDC',
      detail:[t.address,side+' '+t.amount+' WETH · '+number(t.price,8)+' USDC/WETH','区块 '+t.block+' · Log '+t.logIndex],
      links:[['Etherscan · Log '+t.logIndex,'https://etherscan.io/tx/'+t.tx+'#eventlog'],['Blockscout · 日志','https://eth.blockscout.com/tx/'+t.tx+'?tab=logs']]};
  });
}
function settlements(data){
  const bars=new Map(data.candles.map(b=>[b.time,b])),oi=new Map(data.oi.map(p=>[p.time,p.value]));
  const asset=data.symbol.replace(/USDT$/,'');
  return data.funding.map(p=>({time:p.settledAt,label:time(p.settledAt).slice(5,16),value:(p.value>0?'+':'')+p.value+'%',
    clock:'已结算',meta:oi.has(p.time)?number(oi.get(p.time))+' '+asset:'OI —',detail:[
      '实际结算 '+new Date(p.settledAt).toISOString(),'开盘 '+bars.get(p.time).open+' USDT',
      '期初持仓量 '+(oi.get(p.time)??'—')+' '+asset,'资金费率 '+p.value+'%'],links:[]}));
}
function plotLabel(parent,title,step){
  parent.replaceChildren(element('span',title),element('small',step));
}
async function show(){
  if(!['dex','cex','pair'].includes(market))throw Error('未知的行情示例');
  const paired=market==='pair',dex=market==='dex';
  id(market).setAttribute('aria-current','page');document.body.classList.toggle('paired',paired);
  id('title').textContent=paired?'ETH 现货 × 永续':dex?'WETH / USDC':'BTC / USDT';
  id('coin-icon').textContent=dex||paired?'Ξ':'₿';
  id('venue').textContent=paired?'Ethereum 主网 · Binance USDⓈ-M':dex?'Ethereum 主网 · Uniswap V3 · 0.05%':'Binance · USDⓈ-M 永续';
  const response=await fetch('./data/'+market+'.json');
  if(!response.ok)throw Error('读取快照失败，HTTP '+response.status);
  const data=await response.json(),pool=paired?data.dex:dex?data:null,perp=paired?data.cex:dex?null:data;
  const shown=(pool??perp).candles,first=shown[0],last=shown.at(-1);
  const sources=id('source-list');
  if(pool){
    addChart(id('chart'),poolSnapshot(pool,identicon));
    sources.append(link('Ethereum · USDC/WETH 池合约','https://etherscan.io/address/'+pool.pool),
      link('截止区块 '+pool.lastBlock,'https://etherscan.io/block/'+pool.lastBlock));
  }
  if(perp){
    id('peer-cell').hidden=!paired;
    addChart(id(paired?'peer-chart':'chart'),perpetualSnapshot(perp));
    for(const source of perp.sources)sources.append(link(source.url.split('/').pop(),source.url));
  }
  plotLabel(id('primary-label'),paired?'WETH / USDC · 现货':'价格与成交量',paired?'5 分钟':pool?'1 分钟':'1 小时');
  if(paired)plotLabel(id('peer-label'),'ETH / USDT · 永续','5 分钟');
  metric(pool?'池内收盘 · USDC':'收盘 · USDT',number(last.close));
  if(paired)metric('永续收盘 · USDT',number(perp.candles.at(-1).close));
  else{
    const change=100*(last.close/first.open-1);
    metric('区间涨跌',(change>0?'+':'')+change.toFixed(2)+'%',change>=0?'rise':'fall');
  }
  if(perp){
    const finalOI=perp.oi.find(p=>p.time===perp.candles.at(-1).time);
    metric('末根开盘持仓量',finalOI?number(finalOI.value,1)+' '+perp.symbol.replace(/USDT$/,''):'—');
    if(perp.funding.length)metric('最近结算费率',perp.funding.at(-1).value+'%');
  }else{
    metric('区间成交量',number(shown.reduce((s,b)=>s+b.volume,0),1)+' WETH');
    metric('池内成交',number(pool.swapCount,0)+' 笔');
  }
  const rows=[...(pool?fills(pool):[]),...(perp?settlements(perp):[])].sort((a,b)=>b.time-a.time);
  const title=paired?'事件记录':dex?'钱包成交':'资金费率结算';
  id('record-title').textContent=title;toggle.textContent=title;
  id('list-left').textContent=dex?'发起地址 / UTC':paired?'事件 / UTC':'结算时间 UTC';
  id('list-right').textContent=dex?'数量 WETH / 成交价':paired?'数量或费率':'结算费率 / 持仓量';
  id('ledger-hint').textContent=paired?'选择事件，同时定位两张图；十字光标也按 UTC 联动。':dex?'选择成交定位 K 线，点图上头像核对回执。':'选择结算定位 K 线与持仓量。非结算时段留空。';
  for(const row of rows)addRecord(row);
  id('description').textContent=paired?'同一历史窗口，现货以 USDC 计价，永续以 USDT 计价。两图均按 5 分钟 UTC 开盘时间对齐，各自保留价格轴。成交与资金费率分别来自池日志和交易所结算记录。':
    dex?'根据池的 Swap 日志计算成交价与 WETH 成交量。头像代表交易发起地址，路由和打包交易可能涉及多个参与方。':
    '价格来自小时 K 线，持仓量取同一开盘时间的 BTC 数值。费率仅在实际结算小时显示。';
  sources.append(link('下载本页数据','./data/'+market+'.json'));
  const until=paired?data.endExclusive:dex?pool.endExclusive:last.time+perp.intervalMs;
  id('status').textContent='历史快照 · '+time(paired?data.start:dex?pool.start:first.time).slice(0,16)+' — '+time(until).slice(5,16)+' UTC';
  id('sources').disabled=false;toggle.disabled=false;
  showRecords(!chartOnly&&!small.matches&&desktopOpen);
}
show().catch(error=>{
  for(const chart of charts)chart.destroy();
  id('status').textContent='无法显示行情：'+error.message;id('status').setAttribute('role','alert');
});
