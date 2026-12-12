import {mountChart} from '/product/dist/direct.mjs';

const first=document.getElementById('first'),second=document.getElementById('second');
const start=Date.UTC(2026,11,3,10,0,0);
const step=60_000;
const charts=new Map();
const rowsByHost=new Map();
let keyLog=[];
document.addEventListener('keydown',event=>{
 if(!event.defaultPrevented)keyLog.push(event.key);
});

function buildBars(base){
 return Array.from({length:80},(_,index)=>{
  const open=base+index;
  return {time:start+index*step,open,high:open+2.5,low:open-.75,close:open+1.25,volume:40+index*3};
 });
}

function attach(host,base,label){
 const series=buildBars(base);
 const chart=mountChart(host,{label,intervalMs:step,height:640});
 chart.setData(series,label);
 charts.set(host.id,chart);
 rowsByHost.set(host.id,series);
}

function updateFirst(){
 const series=rowsByHost.get('first');
 const candle={...series.at(-1),high:182,close:181.41,volume:420};
 series[series.length-1]=candle;
 charts.get('first').update(candle);
}

function appendFirst(){
 const series=rowsByHost.get('first');
 const candle={time:series.at(-1).time+step,open:181.41,high:182.51,low:180.9,close:181.72,volume:520};
 series.push(candle);
 charts.get('first').update(candle);
}

function addFirstWalletAndMetric(){
 const series=rowsByHost.get('first');
 const context=series.at(-5);
 const chart=charts.get('first');
 chart.setTrades([
  {time:context.time+7,side:'buy',wallet:'Followed Alpha',walletId:'followed-alpha',price:context.close,amount:1.38},
  {time:context.time+17,side:'sell',wallet:'Followed Beta',walletId:'followed-beta',price:context.open,amount:0.5}
 ]);
 const metric={unit:'contracts',points:series.map(candle=>({time:candle.time,value:1234.5}))};
 chart.setMetrics({OI:metric,LIQUIDITY:metric});
 return context.time;
}

function destroy(host){
 charts.get(host)?.destroy();
 charts.delete(host);
 rowsByHost.delete(host);
}

window.harness={
 mountOne(){attach(first,100,'First / USD');},
 mountTwo(){attach(first,100,'First / USD');attach(second,500,'Second / USD');},
 updateFirst,
 appendFirst,
 addFirstWalletAndMetric,
 addCrowdedTrades(){
  charts.get('first').setTrades(Array.from({length:10000},(_,i)=>({
   time:start+i*450,side:i%2?'buy':'sell',price:100+Math.floor(i*450/step),
   wallet:'Index '+(i%100),walletId:'acct-'+(i%100),amount:2
  })));
 },
 resizeFirst(width){first.parentElement.style.width=width+'px';},
 unhandledKeys:()=>[...keyLog],
 resetKeyLog(){keyLog=[];},
 destroyFirst(){destroy('first');},
 remountFirst(){attach(first,900,'Remounted / USD');},
 destroyAll(){destroy('first');destroy('second');},
 chartElement:host=>charts.get(host)?.element??null,
};
