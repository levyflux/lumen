import {snapPixel,pixelWidth,boundaryWeight} from './pixel-grid.mjs';
import {ticks} from './nice-ticks.mjs';
import {timeLabelX} from './axis-chips.mjs';
import {candleColumns} from './dense-series.mjs';
import {perfMeasure} from './perf-hooks.mjs';

// Opaque wicks occupy disjoint physical columns at step>=1. Batch by side;
// bodies/dojis remain a second pass so overlap/antialias coverage stays exact.
const candleScratch=new WeakMap();
export function candleScratchStats(ctx){const b=candleScratch.get(ctx);return b?{allocations:b.allocations,bytes:b.data.byteLength,projected:b.used,bodySkipped:b.skipped}:{allocations:0,bytes:0,projected:0,bodySkipped:0};}
export function denseBodyCovered(wickTop,wickBottom,bodyTop,bodyHeight){return bodyTop>=Math.ceil(Math.min(wickTop,wickBottom))&&bodyTop+bodyHeight<=Math.floor(Math.max(wickTop,wickBottom));}
function scratch(ctx,n){let b=candleScratch.get(ctx);if(!b||b.data.length<5*n){const capacity=2**Math.ceil(Math.log2(Math.max(128,n)));b={data:new Float64Array(capacity*5),allocations:(b?.allocations||0)+1,used:n,skipped:0};candleScratch.set(ctx,b);}b.used=n;b.skipped=0;return b;}
export function drawCandles(ctx,bars,start,end,x,y,step,up,down,hollow,columns){return perfMeasure('candles',()=>renderCandles(ctx,bars,start,end,x,y,step,up,down,hollow,columns));}
function renderCandles(ctx,bars,start,end,x,y,step,up,down,hollow,columns) {
 const d=ctx.getTransform?.().a||1,dense=step<1?(columns||candleColumns(bars,start,end,x)):null,n=dense?dense.length:end-start;
 // Noninteger/DPR dense coverage keeps the original ordered submissions.
 if(dense&&d!==1){ctx.lineWidth=pixelWidth(d);for(const c of dense){const px=snapPixel(c.pixel,d);ctx.strokeStyle=ctx.fillStyle=c.close>=c.open?up:down;ctx.beginPath();ctx.moveTo(px,snapPixel(y(c.high),d));ctx.lineTo(px,snapPixel(y(c.low),d));ctx.stroke();ctx.fillRect(c.pixel,Math.min(y(c.open),y(c.close)),1,Math.max(1,Math.abs(y(c.open)-y(c.close))));}return;}
 if(!dense&&(step<2||d<1||ctx.shadowBlur>0||ctx.shadowOffsetX||ctx.shadowOffsetY||ctx.filter&&ctx.filter!=='none')){const width=Math.min(10,Math.max(1,step*.7));ctx.lineWidth=pixelWidth(d);for(let i=start;i<end;i++){const j=i*5,px=snapPixel(x(i),d),open=y(bars[j]),close=y(bars[j+3]);ctx.fillStyle=ctx.strokeStyle=bars[j+3]>=bars[j]?up:down;ctx.beginPath();ctx.moveTo(px,snapPixel(y(bars[j+1]),d));ctx.lineTo(px,snapPixel(y(bars[j+2]),d));ctx.stroke();const height=Math.abs(close-open);if(height<.5){ctx.beginPath();ctx.moveTo(px-width/2,open);ctx.lineTo(px+width/2,open);ctx.stroke();}else ctx.fillRect(px-width/2,Math.min(open,close),width,Math.max(1,height));}return;}
 const opaque=(ctx.globalAlpha??1)===1&&(!ctx.globalCompositeOperation||ctx.globalCompositeOperation==='source-over')&&!(ctx.shadowBlur>0)&&!ctx.shadowOffsetX&&!ctx.shadowOffsetY&&(!ctx.filter||ctx.filter==='none');
 const b=scratch(ctx,n),p=b.data,half=(Math.max(1,Math.round(d))%2)/2;
 const snap=value=>(Math.round(value*d-half)+half)/d;
 // Pack rising candles from the front and falling ones from the back.
 // Traversing each partition in its original order preserves subpixel coverage.
 let front=0,back=n*5;
 for(let k=0;k<n;k++){
  const c=dense?.[k],i=start+k,j=i*5,open=c?c.open:bars[j],close=c?c.close:bars[j+3];
  const z=close>=open?front:(back-=5);if(close>=open)front+=5;
  p[z]=c?c.pixel+.5:snap(x(i));p[z+1]=y(open);p[z+2]=y(close);
  p[z+3]=snap(y(c?c.high:bars[j+1]));p[z+4]=snap(y(c?c.low:bars[j+2]));
 }
 const width=dense?1:Math.min(10,Math.max(1,step*.7));ctx.lineWidth=pixelWidth(d);
 for(let side=0;side<2;side++){
  const ink=side?down:up,first=side?(n-1)*5:0,limit=side?back-5:front,stride=side?-5:5;
  if(first===limit){ctx.fillStyle=ink;continue;}
  const skipCovered=dense&&opaque&&/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(ink);
  ctx.strokeStyle=ink;ctx.beginPath();
  for(let z=first;z!==limit;z+=stride){ctx.moveTo(p[z],p[z+3]);ctx.lineTo(p[z],p[z+4]);}
  ctx.stroke();ctx.fillStyle=ink;let dojis=false;
  for(let z=first;z!==limit;z+=stride){
   const open=p[z+1],close=p[z+2],height=Math.abs(close-open);
   if(!dense&&height<.5){if(!dojis){ctx.beginPath();dojis=true;}ctx.moveTo(p[z]-width/2,open);ctx.lineTo(p[z]+width/2,open);}
   else{const bodyTop=Math.min(open,close),bodyHeight=Math.max(1,height);if(skipCovered&&denseBodyCovered(p[z+3],p[z+4],bodyTop,bodyHeight)){b.skipped++;continue;}ctx.fillRect(p[z]-(dense?.5:width/2),bodyTop,width,bodyHeight);}
  }
  if(dojis)ctx.stroke();
 }
}
export function createCandleRenderer() {
  return (ctx,bars,{start,end,x,y,step,denseColumns},up,down)=>drawCandles(ctx,bars,start,end,x,y,step,up,down,undefined,denseColumns);
}

export function priceAxisTicks(low, high, height) {
  return ticks(low, high, Math.max(2, Math.floor(height / 36)));
}

// Evenly distributed labels preserve coverage for short, newly loaded histories.
export function timeAxisTicks(first,last,width,timeIndex,x,intervalMs=60000) {
  const dated=intervalMs>=86400000||last-first>=86400000;
  const label=time=>{const iso=new Date(time).toISOString();return dated?iso.slice(5,10)+(intervalMs<86400000?' '+iso.slice(11,16):''):iso.slice(11,16);};
  const count=dated?Math.min(6,Math.max(2,Math.floor(width/(intervalMs<86400000?105:72)))):Math.min(8,Math.max(6,Math.floor(width/90)));
  if(!Number.isFinite(first)||!Number.isFinite(last))return [];
  if(first===last)return [{label:label(first),px:x(timeIndex(first))}];
  const left=18,right=width-18;
  const firstX=x(timeIndex(first)),lastX=x(timeIndex(last));
  // Leave the small right margin free of candles, while ticks span the chart.
  const marks=[];
  for(let n=0;n<count;n++){
    const px=left+(right-left)*n/(count-1);
    const time=Math.min(last+3*intervalMs,first+(px-firstX)/(lastX-firstX)*(last-first));
    marks.push({label:label(time),px,time});
  }
  const unit=dated?86400000:3600000;
  if(marks.length>2)for(let t=Math.ceil(first/unit)*unit;t<=last;t+=unit*Math.max(1,Math.ceil((last-first)/unit/(marks.length-2)))){const px=x(timeIndex(t));if(px<left+40||px>right-40)continue;let best=1;for(let i=2;i<marks.length-1;i++)if(Math.abs(marks[i].px-px)<Math.abs(marks[best].px-px))best=i;if(Math.abs(marks[best].px-px)<80&&px-marks[best-1].px>40&&marks[best+1].px-px>40)marks[best]={time:t,px,label:label(t)};}
  return marks;
}

// Carry the last observed state forward without changing the source series.
export function stepSamples(series,start,end){
  const points=[];
  for(let i=start-1;i>=0;i--)if(Number.isFinite(series[i])){points.push({index:i,value:series[i]});break;}
  for(let i=start;i<end;i++)if(Number.isFinite(series[i]))points.push({index:i,value:series[i]});
  return points;
}

export function drawStepArea(ctx,series,{start,end,x,y,bottom,top,right,ink,negativeInk,zero=0,opacity=1,area=true,dot=true,lineWidth=1.25}) {
  const points=stepSamples(series,start,end);
  if(!points.length)return;
  const edge=right??x(end-1),firstX=points[0].index<start?0:x(points[0].index);
  const vertices=[[firstX,points[0].value]];
  for(let n=1;n<points.length;n++){
    const point=points[n];vertices.push([x(point.index),points[n-1].value],[x(point.index),point.value]);
  }
  vertices.push([edge,points.at(-1).value]);
  ctx.save();ctx.lineWidth=lineWidth;ctx.globalAlpha=opacity;
  if(negativeInk){
    // Split sign-changing vertical steps at zero, too.
    for(let n=1;n<vertices.length;n++){
      const [ax,av]=vertices[n-1],[bx,bv]=vertices[n];
      const segments=(av<zero)!==(bv<zero)?[[ax,av,bx,zero],[bx,zero,bx,bv]]:[[ax,av,bx,bv]];
      for(const [a,v,b,w] of segments){ctx.strokeStyle=(v+w)/2>=zero?ink:negativeInk;ctx.beginPath();ctx.moveTo(a,y(v));ctx.lineTo(b,y(w));ctx.stroke();}
    }
  }else{
    ctx.strokeStyle=ink;ctx.beginPath();vertices.forEach(([px,value],i)=>i?ctx.lineTo(px,y(value)):ctx.moveTo(px,y(value)));ctx.stroke();
  }
  if(area){
    ctx.beginPath();ctx.moveTo(firstX,bottom);vertices.forEach(([px,value])=>ctx.lineTo(px,y(value)));ctx.lineTo(edge,bottom);ctx.closePath();
    const fill=ctx.createLinearGradient(0,top,0,bottom);fill.addColorStop(0,ink+'14');fill.addColorStop(1,ink+'00');ctx.fillStyle=fill;ctx.fill();
  }
  if(dot){ctx.fillStyle=ink;ctx.beginPath();ctx.arc(Math.max(firstX,edge-3),y(points.at(-1).value),3,0,Math.PI*2);ctx.fill();}
  ctx.restore();
}

export function axisLabelVisible(box,tags,tolerance=2){
  return clearOfTags(box.left,box.right,box.top,box.bottom,tags,tolerance);
}
function clearOfTags(left,right,top,bottom,tags,tolerance){
  for(const tag of tags)if(left<tag.right+tolerance&&right>tag.left-tolerance&&top<tag.bottom+tolerance&&bottom>tag.top-tolerance)return false;
  return true;
}

export function fundingScale(values){
  const extent=Math.max(.002,...values.map(value=>Math.abs(value)*1.2));
  return {min:-extent,max:extent,ticks:[-extent,0,extent]};
}
export function fundingReadout(rate,intervalHours=1){
  // The current gateway percentage series has no interval metadata; default to hourly.
  const hours=Number.isFinite(intervalHours)&&intervalHours>0?intervalHours:1;
  return {hourly:rate.toFixed(5)+'%/'+(hours===1?'h':hours+'h'),annualized:(rate*24*365/hours).toFixed(2)+'%',positive:rate>=0};
}
// Funding is a held rate, not traded volume: use the same thin step at every zoom.
export function drawFundingStep(ctx,series,{start,end,x,y,right,up,down,zeroInk='rgba(94,106,118,.5)'}){
  const points=stepSamples(series,start,end);
  ctx.save();ctx.strokeStyle=zeroInk;ctx.lineWidth=1;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(0,snapPixel(y(0),ctx.getTransform?.().a||1));ctx.lineTo(right,snapPixel(y(0),ctx.getTransform?.().a||1));ctx.stroke();ctx.restore();
  if(!points.length)return 'step';
  ctx.save();ctx.globalAlpha=.12;
  for(let n=0;n<points.length;n++){
    const point=points[n],left=point.index<start?0:x(point.index),next=points[n+1],edge=next?x(next.index):right;
    ctx.fillStyle=point.value>=0?up:down;
    ctx.fillRect(left,Math.min(y(point.value),y(0)),Math.max(0,edge-left),Math.abs(y(point.value)-y(0)));
  }
  ctx.restore();
  ctx.save();ctx.setLineDash([]);
  drawStepArea(ctx,series,{start,end,x,y,right,ink:up,negativeInk:down,area:false,dot:false,lineWidth:1.5});ctx.restore();
  return 'step';
}

export function zoomWindow({count,end,span,target,fraction,margin=0}){
  if(!count)return {span:0,end:0};
  const next=Math.max(Math.min(10,count),Math.min(count,Math.round(target)));
  const anchor=Math.floor(end-span+fraction*(span+margin)+1e-8);
  const column=Math.floor(fraction*(next+margin)+1e-8);
  return {span:next,end:Math.max(next,Math.min(count,anchor-column+next))};
}

export function fundingTick(value){return value===0?'0':Number(value.toPrecision(3)).toString()+'%';}
export function rangeWindow(times,minutes,interval=60000){
  const count=times.length;if(!count)return null;
  const endTime=times[count-1]+interval,cutoff=endTime-minutes*60000;
  if(cutoff<times[0])return null;
  let left=0,right=count;
  while(left<right){const mid=Math.floor((left+right)/2);if(times[mid]<cutoff)left=mid+1;else right=mid;}
  const span=count-left;
  return span>=Math.min(10,count)&&span<=count?{span,end:count}:null;
}
export function panWindow({count,end,span,deltaX,slotWidth}){
  return Math.max(span,Math.min(count,Math.round(end-deltaX/slotWidth)));
}

// Axis glyphs share the renderer's geometry and collision pass. Batch by face
// rather than assigning canvas font for every tick; retain bold UTC boundaries.
export function drawAxisTicks(ctx,{priceTickLabels,paneTickLabels,marks,occupied,font,muted,w,width,h,interval,measureText}){
  const visibleTicks=[],timeBox=occupied.find(tag=>tag.kind==='time');
  const paint=(text,anchor,baseline,maxWidth,time,m)=>{
    const scale=Math.min(1,maxWidth/(m.width||1));
    const fallbackLeft=time?m.width/2:m.width;
    const left=Number.isFinite(m.actualBoundingBoxLeft)?m.actualBoundingBoxLeft:fallbackLeft;
    const right=Number.isFinite(m.actualBoundingBoxRight)?m.actualBoundingBoxRight:m.width-fallbackLeft;
    const x1=anchor-left*scale,x2=anchor+right*scale;
    const top=baseline-(m.actualBoundingBoxAscent||9),bottom=baseline+(m.actualBoundingBoxDescent||3);
    if(time&&timeBox&&x2>timeBox.left-2&&x1<timeBox.right+2)return;
    if(clearOfTags(x1,x2,top,bottom,occupied,2)&&clearOfTags(x1,x2,top,bottom,visibleTicks,2)){
      visibleTicks.push({left:x1,right:x2,top,bottom});ctx.fillText(text,anchor,baseline,maxWidth);
    }
  };
  ctx.fillStyle=muted;ctx.textAlign='right';
  for(const bold of [false,true]){const face=(bold?'600 ':'')+font;let selected=false;
    for(const labels of [priceTickLabels,paneTickLabels])for(const tick of labels)if(!!tick.bold===bold){
      if(!selected){if(ctx.font!==face)ctx.font=face;selected=true;}
      paint(tick.text,w-6,tick.baseline,w-width-8,false,measureText(tick.text,face,'right'));
    }
  }
  ctx.textAlign='center';
  for(const bold of [true,false]){const face=(bold?'600 ':'')+font;let selected=false;
    for(const mark of marks)if((mark.time!==undefined&&boundaryWeight(Math.floor(mark.time/60000)*60000,interval)===600)===bold){if(!selected){if(ctx.font!==face)ctx.font=face;selected=true;}const metrics=measureText(mark.label,face,'center');paint(mark.label,timeLabelX(mark.px,width,metrics.width),h-7,width-6,true,metrics);}
  }
  if(ctx.font!==font)ctx.font=font;ctx.textAlign='start';return visibleTicks;
}

// Keep style selection beside the price-series painters. The view object is
// shared with the effects/LOD renderer, rather than allocating a second view.
export function drawPriceSeries(ctx,bars,v){
 const {start,end,x,y,step,up,down}=v;
 if(v.paint){v.effects?.highlight(ctx,v);v.paint.candles(ctx,bars,v,up,down);}
 else if(v.line){ctx.beginPath();ctx.strokeStyle=up;ctx.lineWidth=1.7;for(let i=start;i<end;i++)i===start?ctx.moveTo(x(i),y(bars[i*5+3])):ctx.lineTo(x(i),y(bars[i*5+3]));ctx.stroke();ctx.lineWidth=1;}
 else{v.effects?.highlight(ctx,v);if(v.renderer)v.renderer(ctx,bars,v,up,down,v.hollow);else drawCandles(ctx,bars,start,end,x,y,step,up,down,v.hollow,v.denseColumns);}
}

export function collectCandleProtection(bars,start,end,span,x,y,step,d,cap,recent,candles,offset=0){
 const bodyWidth=Math.min(cap,Math.max(1,step*.7));
 for(let j=Math.max(start,span<=500?start:end-3);j<end;j++){
  const i=(j-offset)*5,cx=snapPixel(x(j),d),a=y(bars[i]),b=y(bars[i+3]);
  if(candles){
   const hi=y(bars[i+1]),lo=y(bars[i+2]);
   candles.push({left:cx-bodyWidth/2-1,right:cx+bodyWidth/2+1,top:Math.min(a,b)-1,bottom:Math.max(a,b)+1,kind:'candle-body'},{left:cx-.5,right:cx+.5,top:Math.min(hi,lo),bottom:Math.max(hi,lo),kind:'candle-wick'});
  }
  if(recent&&j>=end-3)recent.push({left:cx-bodyWidth/2-1,right:cx+bodyWidth/2+1,top:Math.min(a,b)-1,bottom:Math.min(a,b)+Math.max(1,Math.abs(a-b))+1,kind:'recent-candle'});
 }
}
