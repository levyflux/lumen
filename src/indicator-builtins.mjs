import {createCoreStudyCache as createStudyCache} from './study-core.mjs';
const period=(value=20)=>({key:'period',label:'周期',type:'number',default:value,min:1,max:10000,step:1});
const source={key:'source',label:'价格源',type:'source',default:'close'};
const output=(key,label,color='study-1',style='line')=>({key,label,style,color});
// Public definitions use the original calculators, including their rollback-safe
// smoothing state. Retain a packed store so a live last-bar replacement is O(1).
function definition(id,name,pane,inputs,outputs,options={}){
 const order=id==='BOLL'?[0,2,1]:outputs.map((_,i)=>i);
 function calculate(ctx,from){
  let state=ctx.state;
  if(from===undefined){state.bars=new Float64Array(Math.max(16,ctx.length+16)*5);state.cache=createStudyCache({time:ctx.time,volumeBasis:()=>ctx.volumeBasis,parameters:ctx.params});}
  if(state.bars.length<ctx.length*5){const next=new Float64Array((ctx.length+256)*5);next.set(state.bars);state.bars=next;}
  for(let i=from??0;i<ctx.length;i++)state.bars.set([ctx.open(i),ctx.high(i),ctx.low(i),ctx.close(i),ctx.volume(i)],i*5);
  if(from===undefined)state.cache.reset(state.bars,ctx.length);else state.cache.update(state.bars,ctx.length,from);
  const series=state.cache.get(id);
  return Object.fromEntries(outputs.map((o,k)=>[o.key,series[order[k]]]));
 }
 return {id,name,shortName:id,pane,inputs,outputs,...options,compute:ctx=>calculate(ctx),update:(ctx,i)=>calculate(ctx,i)};
}
export function builtinIndicators(){return [
 definition('SMA','简单移动平均 SMA','overlay',[period(),source],[output('value','SMA','study-2')]),
 definition('EMA','指数移动平均 EMA','overlay',[period(),source],[output('value','EMA')]),
 definition('VWAP','成交量加权均价 VWAP · UTC','overlay',[],[output('value','VWAP','study-3')]),
 definition('BOLL','布林带 Bollinger Bands','overlay',[period(),{key:'deviation',label:'标准差倍数',type:'number',default:2,min:.1,max:20,step:.1},source],[output('upper','上轨','study-4','band'),output('lower','下轨','study-4'),output('middle','中轨','study-4')]),
 definition('RSI','相对强弱 RSI','separate',[period(14),source],[output('value','RSI','study-2')],{precision:2,range:{min:0,max:100},levels:[{value:30,label:'30'},{value:70,label:'70'}]}),
 definition('MACD','MACD','separate',[{...period(12),key:'fast',label:'快线'},{...period(26),key:'slow',label:'慢线'},{...period(9),key:'signal',label:'信号'},source],[output('macd','DIF'),output('signal','DEA','study-2'),output('histogram','柱','study-3','histogram')],{precision:2}),
 definition('VOL','成交量 Volume + MA','separate',[period()],[output('volume','Vol','study-3','histogram'),output('average','Volume MA','study-2')]),
 definition('STOCH','随机指标 Stochastic','separate',[period(14)],[output('k','K'),output('d','D','study-2')],{range:{min:0,max:100},levels:[{value:20,label:'20'},{value:80,label:'80'}]}),
 definition('ATR','平均真实波幅 ATR','separate',[period(14)],[output('value','ATR','study-3')]),
 definition('OBV','能量潮 OBV','separate',[],[output('value','OBV','study-4')])
];}
