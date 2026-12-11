import {drawCandles} from './chart-series.mjs';
import {candleColumns} from './dense-series.mjs';
import {snapPixel,pixelWidth} from './pixel-grid.mjs';
export function heikinAshi(source,out=new Float64Array(source.length)){
 for(let i=0;i<source.length;i+=5){const close=(source[i]+source[i+1]+source[i+2]+source[i+3])/4,open=i?(out[i-5]+out[i-2])/2:(source[i]+source[i+3])/2;out[i]=open;out[i+1]=Math.max(source[i+1],open,close);out[i+2]=Math.min(source[i+2],open,close);out[i+3]=close;out[i+4]=source[i+4];}return out;
}
export function createAppearanceRenderer(options,canvas,cache={}){
 let bg,bgKey,marksSource,marksResult;
 const opt=options,symbol=options.symbol,standard=symbol.body&&!symbol.border&&symbol.wick&&['candles','heikin-ashi'].includes(symbol.style)&&(!symbol.upWick||symbol.upWick===symbol.upBody)&&(!symbol.downWick||symbol.downWick===symbol.downBody);
 const timeFormat=new Intl.DateTimeFormat('en-US',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:opt.scales.timeFormat==='12h'?'h12':'h23',...(opt.scales.timezone==='UTC'?{timeZone:'UTC'}:{})});
 const time=(value,precise=false)=>{const parts=Object.fromEntries(timeFormat.formatToParts(value).map(p=>[p.type,p.value]));return (precise?parts.month+'-'+parts.day+' ':'')+parts.hour+':'+parts.minute+(precise?':'+parts.second:'')+(parts.dayPeriod?' '+parts.dayPeriod:'');};
 const axis=(value,reference,format)=>!reference&&['indexed','percent'].includes(opt.scales.mode)?'—':opt.scales.mode==='indexed'?(value/reference*100).toFixed(2):opt.scales.mode==='percent'?((value-reference)/Math.abs(reference)*100).toFixed(2)+'%':format(value);
 return {options:opt,hideChips:!opt.scales.indicatorChips,time,axis,
  bars(bars,count,revision){if(opt.symbol.style!=='heikin-ashi')return bars;let item=cache.ha;if(!item||item.source!==bars||item.revision!==revision){const values=item?.values.length===bars.length?item.values:new Float64Array(bars.length);heikinAshi(bars,values);item=cache.ha={source:bars,revision,values};}return item.values;},
  background(ctx,w,h,panel){if(opt.canvas.background==='solid'){ctx.fillStyle=opt.canvas.color||panel;ctx.fillRect(0,0,w,h);return;}const key=w+'|'+h+'|'+ctx.getTransform().a+'|'+panel;if(bgKey!==key){bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,opt.canvas.color||panel);bg.addColorStop(1,opt.canvas.gradientColor||panel);bgKey=key;}ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);},
  marks(marks){if(opt.scales.timeFormat==='24h'&&opt.scales.timezone==='UTC')return marks;if(marksSource!==marks){marksSource=marks;marksResult=marks.map(m=>({...m,label:m.time===undefined?m.label:time(m.time)}));}return marksResult;},
  candles(ctx,bars,{start,end,x,y,step,top,bottom,denseColumns,canvasWidth},up,down){
   if(standard){drawCandles(ctx,bars,start,end,x,y,step,opt.symbol.upBody||up,opt.symbol.downBody||down,false,denseColumns);return;}
   const s=opt.symbol,style=s.style,d=ctx.getTransform().a,columns=step<1?(denseColumns||candleColumns(bars,start,end,x)):null;
   ctx.save();ctx.lineWidth=pixelWidth(d);ctx.beginPath();ctx.rect(0,top,canvasWidth??canvas.clientWidth,bottom-top);ctx.clip();
   if(style==='line'||style==='area'){
    ctx.strokeStyle=s.upBody||up;ctx.lineWidth=1.5;ctx.beginPath();let first,last;
    const point=(px,value)=>{if(first===undefined){first=px;ctx.moveTo(px,y(value));}else ctx.lineTo(px,y(value));last=px;};
    if(columns)for(const c of columns)point(c.pixel+.5,c.close);else for(let i=start;i<end;i++)point(x(i),bars[i*5+3]);ctx.stroke();
    if(style==='area'&&first!==undefined){ctx.lineTo(last,bottom);ctx.lineTo(first,bottom);ctx.closePath();ctx.globalAlpha=.14;ctx.fillStyle=s.upBody||up;ctx.fill();}ctx.restore();return;
   }
   const paint=(px,open,high,low,close)=>{
    const rising=close>=open,body=(rising?s.upBody:s.downBody)||(rising?up:down),wick=(rising?s.upWick:s.downWick)||body,border=(rising?s.upBorder:s.downBorder)||body,width=columns?1:Math.min(14,Math.max(1,step*.7));
    px=snapPixel(px,d);const a=y(open),b=y(close),t=Math.min(a,b),height=Math.max(1,Math.abs(a-b));
    if(s.wick){ctx.strokeStyle=wick;ctx.beginPath();ctx.moveTo(px,snapPixel(y(high),d));ctx.lineTo(px,snapPixel(y(low),d));ctx.stroke();}
    if(style==='bars'){if(!s.body)return;ctx.strokeStyle=body;ctx.beginPath();ctx.moveTo(px-width/2,a);ctx.lineTo(px,a);ctx.moveTo(px,b);ctx.lineTo(px+width/2,b);ctx.stroke();return;}
    if(s.body&&!(style==='hollow'&&rising)){ctx.fillStyle=body;ctx.fillRect(px-width/2,t,width,height);}
    if(s.border){ctx.strokeStyle=border;ctx.strokeRect(px-width/2,t,width,height);}
   };
   if(columns)for(const c of columns)paint(c.pixel+.5,c.open,c.high,c.low,c.close);else for(let i=start;i<end;i++){const j=i*5;paint(x(i),bars[j],bars[j+1],bars[j+2],bars[j+3]);}ctx.restore();
  },
  extras(ctx,{marks,width,top,bottom,h,muted,symbol}){const c=opt.canvas;if(c.verticalGrid){ctx.save();ctx.strokeStyle=c.gridColor||muted;ctx.globalAlpha=c.gridColor?1:.06;const d=ctx.getTransform().a;ctx.lineWidth=pixelWidth(d);ctx.beginPath();for(const m of marks){const px=snapPixel(m.px,d);ctx.moveTo(px,top);ctx.lineTo(px,h-26);}ctx.stroke();ctx.restore();}if(c.watermark){ctx.save();ctx.globalAlpha=.06;ctx.fillStyle=muted;ctx.font='600 44px sans-serif';ctx.textAlign='center';ctx.fillText(symbol,width/2,(top+bottom)/2,width*.75);ctx.restore();}},
  crosshair(ctx){ctx.setLineDash(opt.canvas.crosshairStyle==='solid'?[]:opt.canvas.crosshairStyle==='dotted'?[1,3]:[3,4]);},
  chips(rows,reference,format){let j=0;for(const r of rows)if(!(r.kind==='price'&&opt.scales.lastPrice==='off')&&!(this.hideChips&&r.kind==='indicator-price')){if(r.kind==='indicator-price'&&['percent','indexed'].includes(opt.scales.mode))r.text=axis(r.value,reference,format);rows[j++]=r;}rows.length=j;return rows;}
 };
}
