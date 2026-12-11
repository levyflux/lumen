import {perfMeasure} from './perf-hooks.mjs';
import {lineSamples} from './dense-series.mjs';
export function flowLabel(filter,translate=String){
 if(filter.group==='custom'&&filter.label)return filter.label;
 return translate(filter.group==='whale'?'鲸鱼':filter.group==='watched'?'关注':filter.group==='custom'?'自定义标签':'全部');
}
export function drawWalletFlow(...args){return perfMeasure('walletFlow',()=>renderWalletFlow(...args));}
function renderWalletFlow(ctx,data,{start,end,x,top,bottom,width,step,up,down,accent,grid}){
 const dense=step<1,columns=[];
 if(dense){let column;for(let i=start;i<end;i++){const pixel=Math.floor(x(i));if(column?.pixel===pixel)column.value+=data.net[i];else{column={pixel,value:data.net[i]};columns.push(column);}}}
 let max=0;if(dense){for(const c of columns)max=Math.max(max,Math.abs(c.value));}else for(let i=start;i<end;i++)max=Math.max(max,Math.abs(data.net[i]));max=max||1;
 const center=top+24+(bottom-top-31)/2,half=Math.max(6,(bottom-top-31)/2),y=v=>center-v/max*half;
 ctx.save();ctx.beginPath();ctx.rect(0,top+23,width,bottom-top-23);ctx.clip();ctx.strokeStyle=grid;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(0,center);ctx.lineTo(width,center);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=.65;
 if(dense){for(const c of columns){if(!c.value)continue;ctx.fillStyle=c.value>=0?up:down;ctx.fillRect(c.pixel,Math.min(center,y(c.value)),1,Math.max(1,Math.abs(y(c.value)-center)));}}
 else for(let i=start;i<end;i++){const value=data.net[i];if(!value)continue;ctx.fillStyle=value>=0?up:down;ctx.fillRect(x(i)-Math.min(10,step*.6)/2,Math.min(center,y(value)),Math.max(1,Math.min(10,step*.6)),Math.max(1,Math.abs(y(value)-center)));}
 let min=Infinity,high=-Infinity;for(let i=start;i<end;i++){min=Math.min(min,data.cumulative[i]);high=Math.max(high,data.cumulative[i]);}const pad=(high-min)*.1||1;min-=pad;high+=pad;
 const cy=v=>bottom-5-(v-min)/(high-min)*Math.max(8,bottom-top-32);ctx.globalAlpha=1;ctx.strokeStyle=accent;ctx.lineWidth=1.25;ctx.beginPath();if(dense){let begun=false;for(const i of lineSamples(data.cumulative,start,end,x)){if(i===null){begun=false;continue;}if(begun)ctx.lineTo(x(i),cy(data.cumulative[i]));else ctx.moveTo(x(i),cy(data.cumulative[i]));begun=true;}}else for(let i=start;i<end;i++)i===start?ctx.moveTo(x(i),cy(data.cumulative[i])):ctx.lineTo(x(i),cy(data.cumulative[i]));ctx.stroke();ctx.restore();return {min:-max,max};
}

export const flowPaneVisible=model=>model.options.enabled&&model.count>0;
const summaries=new WeakMap();
// Data arrays are immutable per aggregate revision; reuse the last window total
// while the pointer moves. The total refers to the complete filtered candle set.
export function flowReadout(data,start,end,index,unit,format,compact=false){
 let sum=summaries.get(data);if(!sum||sum.start!==start||sum.end!==end){sum={start,end,net:0,buys:0,sells:0,unknown:0};for(let i=start;i<end;i++)for(const key of ['net','buys','sells','unknown'])sum[key]+=data[key][i];summaries.set(data,sum);}
 const value=index==null?sum:Object.fromEntries(['net','buys','sells','unknown'].map(k=>[k,data[k][index]]));
 return (index==null?(compact?'可见':'可见区间'):(compact?'本根':'当前K线'))+' 净 '+format(value.net)+' '+unit+' · 买'+value.buys+'/卖'+value.sells+(compact?' · 总Σ':' · 总计 Σ ')+format(data.cumulative.at(-1))+(value.unknown?' · '+value.unknown+'笔未估值':'');
}
