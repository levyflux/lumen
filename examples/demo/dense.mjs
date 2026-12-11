// Explicit synthetic rendering fixture; never presented as recorded/live prices.
import Lumen from '../../lib/lumen.mjs';
const epoch=Date.UTC(2026,0,1),bars=Array.from({length:10000},(_,i)=>{const open=100+Math.sin(i/37)*4,close=open+Math.sin(i)*.3;return {time:epoch+i*60000,open,high:Math.max(open,close)+.5,low:Math.min(open,close)-.5,close,volume:20+i%13};});
const trades=bars.map((b,i)=>({time:b.time+1,price:b.close,size:1+i%7,side:i%2?'buy':'sell',wallet:'SYNTHETIC_DENSITY_'+i,chain:'synthetic',id:String(i),usd:b.close*(1+i%7)}));
const chart=new Lumen.Chart(document.querySelector('#chart'),{height:'100%',theme:'dark',initialPanes:[],walletFlow:{enabled:true,unit:'usd'}});
window.chart=chart;chart.setData(bars);chart.walletFlow.addTrades(trades);chart.indicators.add('SMA',{period:20});chart.indicators.add('BOLL',{period:20});chart.setVisibleRange({bars:5000});
window.demoReady=new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{document.body.dataset.ready='true';resolve(true);})));window.demoData={bars,trades};
