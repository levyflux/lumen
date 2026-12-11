import Lumen from '../../lib/lumen.mjs';
import {recordedFeed} from '../agent/sample-feed.mjs';
import {alignedSynthetic,syntheticFeed,gridCells} from './offline-data.mjs';
const $=id=>document.getElementById(id),record=await(await fetch('../demo/data/candles.json')).json(),wallets=await(await fetch('../demo/data/trades.json')).json(),csv=await(await fetch('../plugins/sample.csv')).text();
const csvRecord=alignedSynthetic(csv,record.bars[0].time);
const chart=new Lumen.Chart($('chart'),{height:'100%',label:'ETH / USDC · recorded',datafeed:recordedFeed(record),interval:'1m',initialPanes:[],history:{from:0,to:Date.now(),limit:1000},drawingScope:'dev9-backtest'});window.chart=chart;await chart.ready;chart.walletFlow.addTrades(wallets.trades);
const options={strategy:'EMA_CROSS',params:{fast:3,slow:8},fees:{bps:5},slippage:2,initialCapital:10000,size:2},grid={fast:[2,3,5,8],slow:[8,13,21]};let layout,layoutPending;chart.addEventListener('backtest',e=>{window.backtestResult=e.detail;});chart.addEventListener('sweep',e=>{window.sweepResult=e.detail;});
window.runExample=async()=>{if(chart.info.symbol.startsWith('CSV')){await chart.setDatafeed(recordedFeed(record));chart.walletFlow.addTrades(wallets.trades);}const result=await chart.backtest(options);window.backtestResult=result;$('status').textContent=result.stats.tradeCount+' 笔模拟交易';return result;};
window.sweepExample=async()=>{const result=await chart.backtest.sweep({...options,grid});window.sweepResult=result;return result;};
$('run').onclick=()=>runExample().catch(error=>{$('status').textContent=error.message;});$('sweep').onclick=()=>sweepExample().catch(error=>{$('status').textContent=error.message;});
window.showIchimoku=async()=>{chart.backtest.clear();await chart.setDatafeed(syntheticFeed(csvRecord));$('status').textContent=csvRecord.bars.length+' 根 CSV 合成数据 · UTC 对齐演示';for(const row of chart.indicators.list())chart.indicators.remove(row.key);chart.indicators.add('ICHIMOKU');await chart.indicators.ready();chart.setVisibleRange({bars:180});};$('ichimoku').onclick=()=>showIchimoku().catch(error=>{$('status').textContent=error.message;});
window.showLayout=async()=>{$('backtest-shell').hidden=true;$('layout-shell').hidden=false;layout??=await (layoutPending??=Lumen.mountLayout($('layout-shell'),{layout:4,storageKey:'dev9-layout-v2',feeds:{'ETH · recorded':()=>recordedFeed(record),'CSV · synthetic':()=>syntheticFeed(csvRecord)},cells:gridCells,onChart(chart,{symbol}){chart.walletFlow.configure({enabled:false});if(symbol==='ETH · recorded')chart.walletFlow.addTrades(wallets.trades);if(!chart.indicators.list().some(r=>r.id==='SMA'))chart.indicators.add('SMA',{period:20});}}));window.layout=layout;return layout;};
$('layout-page').onclick=()=>showLayout().catch(error=>{$('status').textContent=error.message;});$('backtest-page').onclick=()=>{$('layout-shell').hidden=true;$('backtest-shell').hidden=false;};
window.demoReady=new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{document.body.dataset.ready='true';$('status').textContent=record.bars.length+' 根录制 K 线';resolve(true);})));window.dev9Options={options,grid,gridCells};
window.addEventListener('pagehide',()=>{layout?.destroy();chart.destroy();},{once:true});

if(location.hash==='#layout')await showLayout();
