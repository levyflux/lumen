import Lumen from '../../lib/lumen.mjs';
import {recordedFeed} from './sample-feed.mjs';
import {donchian} from '../indicators/donchian.mjs';
import {installWatchlistLauncher} from '../../src/watchlist-launcher.mjs';
const $=id=>document.getElementById(id),relayMode=new URLSearchParams(location.search).has('relay');
const [record,trades]=await Promise.all(['../demo/data/candles.json','../demo/data/trades.json'].map(async path=>(await fetch(path)).json()));
if(!Lumen.listIndicators().some(d=>d.id===donchian.id))Lumen.registerIndicator({...donchian,description:'自定义通道 · 真实历史高低点，不填充缺失数据'});
const session=relayMode?await (await fetch('/session')).json():null,feed=recordedFeed(record),chart=new Lumen.Chart($('chart'),{height:'100%',initialPanes:[],datafeed:feed,interval:'1m',history:{from:0,to:Date.now(),limit:1000},drawingScope:'agent-recorded',walletFlow:{enabled:true,unit:'usd'},agentBridge:{origin:[location.origin],id:'agent-chart',readOnly:session?.readOnly||false}});
window.chart=chart;window.agentData={record,trades};window.demoReady=(async()=>{await chart.ready;chart.walletFlow.addTrades(trades.trades);document.body.dataset.ready='true';return true;})();await window.demoReady;
window.agentWatchlist=installWatchlistLauncher({entries:[{id:'eth',symbol:'ETH/USDC · sample',chart,quote:feed.last,reference:()=>feed.first()?.open}],dock:$('watch-dock'),toolbar:document.querySelector('header'),scope:'agent-example'});
const print=result=>{$('result').dataset.empty='false';$('result').textContent=JSON.stringify(result,null,2);return result;};
$('run').onclick=async()=>{try{print(await chart.exec(JSON.parse($('command').value)));}catch(error){print({ok:false,error:{code:'JSON',message:error.message,path:'$'}});}};
window.runAgentSequence=async()=>{
 const sequence=[{cmd:'setTimeframe',interval:'5m'},{cmd:'addIndicator',id:'SMA',params:{period:20}}],results=[];
 for(const command of sequence)results.push(await chart.exec(command));const state=await chart.exec({cmd:'getState'}),price=state.data.lastPrice;
 results.push(await chart.exec({cmd:'drawLine',kind:'horizontal',points:[[state.data.range.to,price*.998]]}));results.push(await chart.exec({cmd:'setAlert',price:price*1.001,condition:'up'}));
 const final=await chart.exec({cmd:'getState'});print(final);window.agentSequenceResults=results;return final;
};$('sequence').onclick=()=>window.runAgentSequence();
if(session){
 $('relay-status').textContent='Loopback relay · '+(session.readOnly?'只读':'允许命令');
 const stream=new EventSource('/events?token='+encodeURIComponent(session.token));stream.onmessage=async event=>{const {id,command}=JSON.parse(event.data),result=await chart.exec(command);print(result);await fetch('/result',{method:'POST',headers:{'Content-Type':'application/json','X-Lumen-Session':session.token},body:JSON.stringify({id,result})});};
 stream.onopen=()=>{window.agentRelayConnected=true;};
 window.addEventListener('pagehide',()=>stream.close(),{once:true});
}
