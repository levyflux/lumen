import Lumen from '../../lib/lumen.mjs';
import {recordedFeed} from '../agent/sample-feed.mjs';
// Deliberately synthetic, reproducible OHLCV. No exchange or external request.
const first=Date.UTC(2026,11,1),bars=Array.from({length:1800},(_,i)=>{const close=1600+Math.sin(i/23)*16+Math.cos(i/7)*4+i*.015,open=close-Math.sin(i/3);return {time:first+i*60000,open,high:Math.max(open,close)+2,low:Math.min(open,close)-2,close,volume:20+i%31};});
const feeds={ETH:()=>recordedFeed({bars},{symbol:'ETH'}),BTC:()=>recordedFeed({bars:bars.map(b=>({...b,open:b.open*20,high:b.high*20,low:b.low*20,close:b.close*20}))},{symbol:'BTC'}),SOL:()=>recordedFeed({bars:bars.map(b=>({...b,open:b.open/10,high:b.high/10,low:b.low/10,close:b.close/10}))},{symbol:'SOL'})};
window.dev26={bars,feeds,created:0,destroyed:0,subscriptions:0,startedAt:performance.now()};for(const key of Object.keys(feeds)){const factory=feeds[key];feeds[key]=()=>{const feed=factory(),subscribe=feed.subscribe;feed.subscribe=(...args)=>{dev26.subscriptions++;const off=subscribe(...args);let done=false;return()=>{if(done)return;done=true;dev26.subscriptions--;off();};};return feed;};}
// Observe data-bearing pane canvases from the layout request, including the
// lightweight first frame. Keep the native-workspace milestone independently.
const perfProbe=new URLSearchParams(location.search).has('perf');
function observeFirstDraw(){
 const cells=[...document.querySelectorAll('.lumen-layout-cell:not([hidden])')];
 if(cells.length>0&&cells.every(cell=>{
  const root=cell.querySelector('[data-lumen-phase]')?.shadowRoot;
  return root?.getElementById('first-chart-canvas')?.lumenFoundationView?.count>0||root?.getElementById('plot')?.lumenView?.count>0;
 }))dev26.firstDrawAt=performance.now();
 else requestAnimationFrame(observeFirstDraw);
}
if(perfProbe)requestAnimationFrame(observeFirstDraw);
window.layout=await Lumen.mountLayout(document.getElementById('layout'),{feeds,layout:[1,2,4,6,8,16].includes(+new URLSearchParams(location.search).get('layout'))?+new URLSearchParams(location.search).get('layout'):4,storageKey:'dev26-layout',cells:Array.from({length:16},(_,i)=>({symbol:Object.keys(feeds)[i%3],interval:i%2?'5m':'1m'})),async onChart(chart){dev26.created++;const destroy=chart.destroy.bind(chart);chart.destroy=()=>{dev26.destroyed++;destroy();};await chart.effects.configure({effects:false,animations:false});chart.setVisibleRange({bars:60});}});
window.chart=layout.charts[0];document.body.dataset.ready='true';window.demoReady=Promise.resolve();window.addEventListener('pagehide',()=>layout.destroy(),{once:true});

function firstDraw(){if(layout.charts.length&&layout.charts.every(c=>c.element.shadowRoot.querySelector('#plot')?.lumenView?.count>0)){dev26.workspaceDrawAt=performance.now();document.body.dataset.rendered='true';}else requestAnimationFrame(firstDraw);}requestAnimationFrame(firstDraw);
