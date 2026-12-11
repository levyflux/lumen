// Calculation arrays retain source-bar indexing for strategies. This display
// transform creates only indicator coordinates, never market candles or trades.
export function createIchimokuDisplay(displacement=26){
 const cache=new WeakMap();
 return outputs=>{let result=cache.get(outputs);if(result)return result;const length=outputs.conversion.length;
  result={};for(const [key,values]of Object.entries(outputs)){const offset=key==='spanA'||key==='spanB'?displacement:key==='lagging'?-displacement:0,line=Array(length+displacement).fill(NaN);for(let i=0;i<length;i++)if(i+offset>=0)line[i+offset]=values[i];result[key]=line;}
  cache.set(outputs,result);return result;
 };
}

export const ichimokuFuture=outputs=>Number.isFinite(outputs.spanA.at(-1))||Number.isFinite(outputs.spanB.at(-1))?26:0;

// Split at the actual A/B crossing so color never bleeds over a reversal.
// Warm-up/missing samples break polygons; no prices are extended or fabricated.
export function drawIchimokuCloud(ctx,a,b,{start,end,x,y,color}){
 let upper=[],lower=[],direction;
 const flush=()=>{if(upper.length>1){ctx.fillStyle=color(direction?'up':'down');ctx.beginPath();ctx.moveTo(...upper[0]);for(let i=1;i<upper.length;i++)ctx.lineTo(...upper[i]);for(let i=lower.length-1;i>=0;i--)ctx.lineTo(...lower[i]);ctx.closePath();ctx.fill();}upper=[];lower=[];};
 ctx.globalAlpha=.1;
 for(let i=start;i<end-1;i++){
  if(![a[i],b[i],a[i+1],b[i+1]].every(Number.isFinite)){flush();continue;}
  const d0=a[i]-b[i],d1=a[i+1]-b[i+1],side=d0===0?d1>=0:d0>=0;
  if(upper.length&&direction!==side)flush();direction=side;
  if(!upper.length){upper.push([x(i),y(a[i])]);lower.push([x(i),y(b[i])]);}
  if(d0*d1<0){const t=d0/(d0-d1),point=[x(i)+(x(i+1)-x(i))*t,y(a[i]+(a[i+1]-a[i])*t)];upper.push(point);lower.push(point);flush();direction=!side;upper.push(point);lower.push(point);}
  upper.push([x(i+1),y(a[i+1])]);lower.push([x(i+1),y(b[i+1])]);
 }
 flush();ctx.globalAlpha=1;
}
