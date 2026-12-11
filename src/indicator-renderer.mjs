import {formatVolume} from './volume-format.mjs';
import {lineSamples} from './dense-series.mjs';
import {perfMeasure} from './perf-hooks.mjs';
// Rendering is shared by overlays and standalone study panes. Missing samples
// break paths: no synthetic points are introduced by an indicator's renderer.
export function indicatorInk(def,output,params={},color=()=>undefined){const raw=def.inputs.some(i=>i.type==='color'&&i.key===output.color)?params[output.color]:output.color;return color(raw)||raw;}
export function drawIndicator(...args){return perfMeasure('indicators',()=>renderIndicator(...args));}
function renderIndicator(ctx,def,outputs,view){
 const {start:from,end:to,x,y,top,bottom,width,step,color,params={}}=view;let start=from,end=to;
 if(def.paint)return def.paint(ctx,outputs,view);
 if(def.display){const future=end===outputs[def.outputs[0].key].length?def.future?.(outputs)||0:0;outputs=def.display(outputs);end+=future;}
 const ink=o=>indicatorInk(def,o,params,color);
 function segments(a,b,visit){let first=-1;for(let i=start;i<=end;i++){const finite=i<end&&Number.isFinite(a[i])&&(!b||Number.isFinite(b[i]));if(finite&&first<0)first=i;if(!finite&&first>=0){visit(first,i);first=-1;}}}
 ctx.save();ctx.beginPath();ctx.rect(0,top,width,bottom-top);ctx.clip();
 def.outputs.forEach((o,k)=>{
  const values=outputs[o.key];if(!values)return;
  ctx.strokeStyle=ctx.fillStyle=ink(o);ctx.lineWidth=def.id==='ICHIMOKU'?1:1.25;
  if(def.id==='SUPER'&&def.paintLine){def.paintLine(ctx,values,{start,end,x,y,step});return;}
  if(o.style==='histogram'){
   ctx.globalAlpha=.65;const zero=y(0),barWidth=Math.max(1,Math.min(14,step*.6));
   for(let i=start;i<end;i++)if(Number.isFinite(values[i]))ctx.fillRect(x(i)-barWidth/2,Math.min(zero,y(values[i])),barWidth,Math.max(1,Math.abs(y(values[i])-zero)));
   ctx.globalAlpha=1;
  }else{
   if(o.style==='band'||o.style==='area'){
    const lower=o.style==='band'?outputs[def.outputs[k+1].key]:null;
    ctx.globalAlpha=o.style==='band'?.1:.12;
    if(o.style==='band'&&def.paintBand)def.paintBand(ctx,values,lower,{start,end,x,y,color});else segments(values,lower,(first,last)=>{ctx.beginPath();ctx.moveTo(x(first),y(values[first]));if(step<1){for(const i of lineSamples(values,first,last,x))if(i!==null)ctx.lineTo(x(i),y(values[i]));const back=lower?lineSamples(lower,first,last,x).filter(i=>i!==null):[first,last-1];for(let n=back.length-1;n>=0;n--){const i=back[n];ctx.lineTo(x(i),y(lower?lower[i]:0));}}else{for(let i=first+1;i<last;i++)ctx.lineTo(x(i),y(values[i]));for(let i=last-1;i>=first;i--)ctx.lineTo(x(i),y(lower?lower[i]:0));}ctx.closePath();ctx.fill();});ctx.globalAlpha=1;
   }
   if(step<1){ctx.beginPath();let begun=false;for(const i of lineSamples(values,start,end,x)){if(i===null){begun=false;continue;}if(begun)ctx.lineTo(x(i),y(values[i]));else ctx.moveTo(x(i),y(values[i]));begun=true;}ctx.stroke();}
   else segments(values,null,(first,last)=>{ctx.beginPath();ctx.moveTo(x(first),y(values[first]));for(let i=first+1;i<last;i++)ctx.lineTo(x(i),y(values[i]));ctx.stroke();});
  }
 });ctx.restore();
}
export function indicatorExtent(def,outputs,start,end){
 let min=Infinity,max=-Infinity,hasValues=false;
 if(def.outputs.some(o=>['histogram','area'].includes(o.style)))min=max=0;
 for(const values of Object.values(outputs))for(let i=start;i<end;i++)if(Number.isFinite(values[i])){hasValues=true;min=Math.min(min,values[i]);max=Math.max(max,values[i]);}
 if(!hasValues||!Number.isFinite(min)||!Number.isFinite(max))return null;
 if(def.range&&def.range!=='auto')return def.range;
 const pad=(max-min)*.1||Math.abs(max)*.05||1;return {min:min-pad,max:max+pad};
}

export function indicatorTick(def,value){const r=def.range;return ['VOL','OBV'].includes(def.id)?formatVolume(value):value.toFixed(r&&r.max-r.min>=10&&Number.isInteger(r.min)&&Number.isInteger(r.max)?0:def.precision??2);}
