import {lineSamples} from './dense-series.mjs';
// Built-in presentation hook, shipped with the deferred Supertrend definition.
// Preserve LOD extrema and break paths at inactive/undefined trend samples.
export function paintStepLine(ctx,values,{start,end,x,y,step}){
 ctx.lineWidth=2.5;ctx.beginPath();let previous;
 const point=i=>{if(i===null||!Number.isFinite(values[i])){previous=undefined;return;}if(previous===undefined)ctx.moveTo(x(i),y(values[i]));else{ctx.lineTo(x(i),y(values[previous]));ctx.lineTo(x(i),y(values[i]));}previous=i;};
 if(step<1)for(const i of lineSamples(values,start,end,x))point(i);
 else for(let i=start;i<end;i++)point(i);
 ctx.stroke();
}
