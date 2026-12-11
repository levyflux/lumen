import {clipOutsideLegend} from './pivot-display.mjs';
import {indicatorMath,typical,baseVolume,trueRange} from './indicator-math.mjs';
const num=(key,label,value,min=1,max=10000,step=1)=>({key,label,type:'number',default:value,min,max,step}),period=(v=20)=>num('period','周期',v),line=(key,label,color='study-1',style='line')=>({key,label,color,style});
// Bars are the only available volume resolution. VPVR distributes a candle's
// base volume uniformly over its observed low/high, never claims tick precision.
export function volumeProfile(samples,start,end,rows=24,area=.7){
 let low=Infinity,high=-Infinity;for(let i=start;i<end;i++){low=Math.min(low,samples[i][0]);high=Math.max(high,samples[i][1]);}if(!Number.isFinite(low))return null;
 const step=(high-low)/rows||Math.max(Math.abs(low)*1e-8,1e-8),bins=Array(rows).fill(0);
 for(let i=start;i<end;i++){const [l,h,v]=samples[i];if(h===l){bins[Math.min(rows-1,Math.max(0,Math.floor((l-low)/step)))]+=v;continue;}for(let j=0;j<rows;j++)bins[j]+=v*Math.max(0,Math.min(h,low+(j+1)*step)-Math.max(l,low+j*step))/(h-l);}
 const total=bins.reduce((a,b)=>a+b,0),poc=bins.indexOf(Math.max(...bins));let left=poc,right=poc,sum=bins[poc];while(sum<total*area&&(left>0||right<rows-1)){if(left>0&&(right===rows-1||bins[left-1]>=bins[right+1]))sum+=bins[--left];else sum+=bins[++right];}
 return {low,high,step,bins,total,poc:low+(poc+.5)*step,val:low+left*step,vah:low+(right+1)*step,left,right};
}
function paintProfile(ctx,o,v){const values=o.value;let cache=values.profile;if(!cache||cache.start!==v.start||cache.end!==v.end){cache=values.profile={start:v.start,end:v.end,result:volumeProfile(values.samples,v.start,v.end,v.params.rows,v.params.valueArea/100)};}const p=cache.result;if(!p)return;const max=Math.max(...p.bins)||1,w=Math.min(120,v.width*.18);ctx.save();clipOutsideLegend(ctx,v);for(let j=0;j<p.bins.length;j++){const active=j>=p.left&&j<=p.right;ctx.globalAlpha=active?.35:.25;ctx.fillStyle=v.color(active?'accent':'axis');const y1=v.y(p.low+j*p.step),y2=v.y(p.low+(j+1)*p.step);ctx.fillRect(v.params.dockLeft?0:v.width-w*p.bins[j]/max,Math.min(y1,y2),w*p.bins[j]/max,Math.max(1,Math.abs(y2-y1)-1));}ctx.globalAlpha=.85;ctx.strokeStyle=v.color('accent');ctx.setLineDash([3,3]);for(const price of [p.poc,p.val,p.vah]){ctx.beginPath();ctx.moveTo(v.params.dockLeft?0:v.width-w,v.y(price));ctx.lineTo(v.params.dockLeft?w:v.width,v.y(price));ctx.stroke();}ctx.restore();return [{left:v.params.dockLeft?0:v.width-w,right:v.params.dockLeft?w:v.width,top:v.top,bottom:v.bottom,kind:'volume-profile'}];}
export function pivotValues(h,l,c,method=0){const p=(h+l+c)/3,d=h-l;if(method===1)return [p,p+.382*d,p-.382*d,p+.618*d,p-.618*d,p+d,p-d,NaN,NaN,NaN,NaN];if(method===2){const r5=l?h/l*c:NaN;return [p,c+d*1.1/12,c-d*1.1/12,c+d*1.1/6,c-d*1.1/6,c+d*1.1/4,c-d*1.1/4,c+d*1.1/2,c-d*1.1/2,r5,2*c-r5];}return [p,2*p-l,2*p-h,p+d,p-d,h+2*(p-l),l-2*(h-p),3*p+h-3*l,3*p-3*h+l,4*p+h-4*l,4*p-4*h+l];}
export function zigzag(closes,deviation=5){const out=Array(closes.length).fill(NaN);if(!closes.length)return out;out[0]=closes[0];let extreme=closes[0],index=0,direction=0;for(let i=1;i<closes.length;i++){const price=closes[i];if(direction===0){if(price>=extreme*(1+deviation/100))direction=1;else if(price<=extreme*(1-deviation/100))direction=-1;else continue;extreme=price;index=i;}else if(direction>0?price>extreme:price<extreme){extreme=price;index=i;}else if(direction>0?price<=extreme*(1-deviation/100):price>=extreme*(1+deviation/100)){out[index]=extreme;direction=-direction;extreme=price;index=i;}}out[index]=extreme;out[closes.length-1]=closes.at(-1);return out;}
function paintZigzag(ctx,out,v){ctx.save();ctx.beginPath();ctx.rect(0,v.top,v.width,v.bottom-v.top);ctx.clip();ctx.strokeStyle=v.color('study-1');ctx.lineWidth=1.5;ctx.beginPath();let active=false;for(let i=v.start;i<v.end;i++)if(Number.isFinite(out.value[i])){if(active)ctx.lineTo(v.x(i),v.y(out.value[i]));else ctx.moveTo(v.x(i),v.y(out.value[i]));active=true;}ctx.stroke();ctx.restore();}
function paintRegression(ctx,out,v){const i=v.end-1,slope=out.value.slopes[i];if(!Number.isFinite(slope))return;ctx.save();ctx.beginPath();ctx.rect(0,v.top,v.width,v.bottom-v.top);ctx.clip();const first=Math.max(v.start,i-v.params.period+1),left=v.x(first),right=v.x(i),a=out.upper[i],b=out.lower[i],shift=slope*(i-first);ctx.fillStyle=v.color('study-2');ctx.globalAlpha=.08;ctx.beginPath();ctx.moveTo(left,v.y(a-shift));ctx.lineTo(right,v.y(a));ctx.lineTo(right,v.y(b));ctx.lineTo(left,v.y(b-shift));ctx.closePath();ctx.fill();ctx.globalAlpha=1;for(const [key,tone]of [['value','study-1'],['upper','study-2'],['lower','study-2']]){ctx.strokeStyle=v.color(tone);ctx.beginPath();ctx.moveTo(left,v.y(out[key][i]-shift));ctx.lineTo(right,v.y(out[key][i]));ctx.stroke();}ctx.restore();}
function step(id,c,i,m){const p=c.params,n=p.period,read=j=>c.close(j),series=k=>m.series(k),put=(k,v)=>(series(k)[i]=v),prev=k=>series(k)[i-1],mean=(f,n)=>m.mean(f,i,n),hi=(f,n)=>m.extrema(f,i,n,true),lo=(f,n)=>m.extrema(f,i,n,false);
 switch(id){
 case 'VPVR':return [c.close(i)];
 case 'AVWAP':{if(c.time(i)<p.anchor)return [NaN];const start=!i||c.time(i-1)<p.anchor,v=baseVolume(c,i),a=put('v',(start?0:prev('v'))+v),b=put('q',(start?0:prev('q'))+v*typical(c,i));return [a?b/a:NaN];}
 case 'ALMA':{if(i<n-1)return [NaN];let sum=0,weight=0;for(let j=0;j<n;j++){const w=Math.exp(-((j-p.offset*(n-1))**2)/(2*(n/p.sigma)**2));sum+=w*read(i-n+1+j);weight+=w;}return [sum/weight];}
 case 'KAMA':{if(i<n)return [NaN];let vol=0;for(let j=i-n+1;j<=i;j++)vol+=Math.abs(read(j)-read(j-1));const er=vol?Math.abs(read(i)-read(i-n))/vol:0,sc=(er*(2/(p.fast+1)-2/(p.slow+1))+2/(p.slow+1))**2;return [put('k',Number.isFinite(prev('k'))?prev('k')+sc*(read(i)-prev('k')):read(i))];}
 case 'VORTEX':{put('tr',i?trueRange(c,i):NaN);put('plus',i?Math.abs(c.high(i)-c.low(i-1)):NaN);put('minus',i?Math.abs(c.low(i)-c.high(i-1)):NaN);const tr=mean(j=>series('tr')[j],n);return [tr?mean(j=>series('plus')[j],n)/tr:NaN,tr?mean(j=>series('minus')[j],n)/tr:NaN];}
 case 'ELDER':{const ema=m.ema('ema',read(i),i,n);return [c.high(i)-ema,c.low(i)-ema];}
 case 'FISHER':{const mid=j=>(c.high(j)+c.low(j))/2,h=hi(mid,n),l=lo(mid,n);if(!Number.isFinite(h+l))return [NaN,NaN];const v=put('v',Math.max(-.999,Math.min(.999,.66*((h===l?.5:(mid(i)-l)/(h-l))-.5)+.67*(prev('v')||0))));return [put('f',.5*Math.log((1+v)/(1-v))+.5*(prev('f')||0)),prev('f')??NaN];}
 case 'LINREG':{if(i<n-1)return [NaN,NaN,NaN];let sy=0,sxy=0;for(let j=0;j<n;j++){sy+=read(i-n+1+j);sxy+=j*read(i-n+1+j);}const sx=n*(n-1)/2,sxx=n*(n-1)*(2*n-1)/6,slope=(n*sxy-sx*sy)/(n*sxx-sx*sx),a=(sy-slope*sx)/n;let ss=0;for(let j=0;j<n;j++)ss+=(read(i-n+1+j)-a-slope*j)**2;const center=a+slope*(n-1),dev=Math.sqrt(ss/n)*p.deviation;put('slope',slope);return [center,center+dev,center-dev];}
 case 'ZIGZAG':{if(!i){put('z',{extreme:read(i),bull:true});return [read(i)];}let {extreme,bull}=prev('z');const price=read(i),reverse=bull?price<=extreme*(1-p.deviation/100):price>=extreme*(1+p.deviation/100);if(reverse){bull=!bull;extreme=price;}else extreme=bull?Math.max(extreme,price):Math.min(extreme,price);put('z',{extreme,bull});return [extreme];}
 case 'DPO':return [i>=n-1?read(i-Math.floor(n/2)-1)-mean(read,n):NaN];
 case 'PPO':{const fast=m.ema('fast',read(i),i,p.fast),slow=m.ema('slow',read(i),i,p.slow),value=slow?100*(fast/slow-1):NaN;return [value,m.ema('signal',value,i,p.signal)];}
 case 'TSI':{const d=i?read(i)-read(i-1):NaN,a=m.ema('a',m.ema('a1',d,i,p.slow),i,p.fast),b=m.ema('b',m.ema('b1',Math.abs(d),i,p.slow),i,p.fast);return [b?100*a/b:NaN];}
 case 'CMO':{const d=i?read(i)-read(i-1):NaN;put('up',Math.max(0,d));put('down',Math.max(0,-d));const up=mean(j=>series('up')[j],n),down=mean(j=>series('down')[j],n);return [up+down?100*(up-down)/(up+down):Number.isFinite(up)?0:NaN];}
 case 'BOP':return [c.high(i)===c.low(i)?0:(read(i)-c.open(i))/(c.high(i)-c.low(i))];
 case 'EMV':{const v=baseVolume(c,i);put('raw',i&&v?((c.high(i)+c.low(i)-c.high(i-1)-c.low(i-1))/2)*(c.high(i)-c.low(i))*1e8/v:NaN);return [mean(j=>series('raw')[j],n)];}
 case 'FORCE':return [m.ema('efi',i?(read(i)-read(i-1))*baseVolume(c,i):NaN,i,n)];
 case 'CHAIKIN':{const h=c.high(i),l=c.low(i),ad=put('ad',(prev('ad')||0)+(h===l?0:(2*read(i)-h-l)/(h-l))*baseVolume(c,i));return [m.ema('fast',ad,i,p.fast)-m.ema('slow',ad,i,p.slow)];}
 case 'CHOP':{const h=hi(j=>c.high(j),n),l=lo(j=>c.low(j),n),sum=mean(j=>trueRange(c,j),n)*n;return [h>l?100*Math.log10(sum/(h-l))/Math.log10(n):NaN];}
 case 'RVI':{const weighted=f=>i<3?NaN:(f(i)+2*f(i-1)+2*f(i-2)+f(i-3))/6;put('num',weighted(j=>read(j)-c.open(j)));put('den',weighted(j=>c.high(j)-c.low(j)));const den=mean(j=>series('den')[j],n),r=put('r',den?mean(j=>series('num')[j],n)/den:NaN);return [r,weighted(j=>series('r')[j])];}
 }throw Error('Unknown '+id);
}
function def(id,name,category,pane,inputs,outputs=[line('value','值')],extra={}){
 function calc(c,from=0){
  if(!from||!c.state.math){c.state.math=indicatorMath();c.state.result=Object.fromEntries(outputs.map(o=>[o.key,[]]));from=0;}
  const m=c.state.math,out=c.state.result;for(const o of outputs)out[o.key].length=c.length;
  for(let i=from;i<c.length;i++){const row=step(id,c,i,m);outputs.forEach((o,j)=>out[o.key][i]=row[j]);}
  if(id==='VPVR'){out.value.samples??=[];out.value.samples.length=c.length;for(let i=from;i<c.length;i++)out.value.samples[i]=[c.low(i),c.high(i),baseVolume(c,i)];out.value.profile=null;}
  if(id==='LINREG')out.value.slopes=m.series('slope');
  return out;
 }
 return {id,name,shortName:id,category,pane,inputs,outputs,precision:2,description:name+' · 公式与数据精度见指标文档',compute:c=>calc(c),update:(c,i)=>calc(c,i),...extra};
}
export function longtailIndicators(){return [
 def('VPVR','可见区间成交量分布 VPVR','成交量与资金','overlay',[num('rows','价格分箱',24,4,200),num('valueArea','价值区域 %',70,1,100),{key:'dockLeft',label:'停靠左侧',type:'boolean',default:false}],undefined,{paint:paintProfile,background:true,noAxisChip:true}),
 def('AVWAP','锚定 VWAP · 点击选起点','成交量与资金','overlay',[num('anchor','锚点 UTC 毫秒',0,0,8640000000000000)],undefined,{clickAnchor:true}),
 def('ZIGZAG','ZigZag · 收盘反转','趋势与通道','overlay',[num('deviation','反转 %',5,.1,100,.1)],undefined,{compute:c=>({value:zigzag(Array.from({length:c.length},(_,i)=>c.close(i)),c.params.deviation)}),update:c=>({value:zigzag(Array.from({length:c.length},(_,i)=>c.close(i)),c.params.deviation)}),paint:paintZigzag}),
 def('VORTEX','涡旋 Vortex','强度与波动','separate',[period(14)],[line('plus','VI+','up'),line('minus','VI−','down')]),
 def('ELDER','艾尔德力量 Elder-Ray','强度与波动','separate',[period(13)],[line('bull','Bull','up','histogram'),line('bear','Bear','down','histogram')]),
 def('FISHER','费雪变换 Fisher','动量与振荡','separate',[period(9)],[line('value','Fisher'),line('signal','Signal','study-2')]),
 def('ALMA','Arnaud Legoux MA','移动平均','overlay',[period(9),num('offset','偏移',.85,0,1,.01),num('sigma','Sigma',6,.1,20,.1)]),
 def('KAMA','Kaufman 自适应均线','移动平均','overlay',[period(10),num('fast','快周期',2),num('slow','慢周期',30)]),
 def('LINREG','线性回归通道','趋势与通道','overlay',[num('period','周期',20,2),num('deviation','残差标准差',2,.1,10,.1)],[line('value','回归'),line('upper','上轨','study-2','band'),line('lower','下轨','study-2')],{paint:paintRegression}),
 def('DPO','去趋势价格 DPO','动量与振荡','separate',[period(20)]),
 def('PPO','百分比价格振荡 PPO','动量与振荡','separate',[num('fast','快周期',12),num('slow','慢周期',26),num('signal','信号周期',9)],[line('value','PPO'),line('signal','Signal','study-2')]),
 def('TSI','真实强弱 TSI','动量与振荡','separate',[num('fast','短周期',13),num('slow','长周期',25)]),
 def('CMO','Chande 动量振荡 CMO','动量与振荡','separate',[period(14)],undefined,{range:{min:-100,max:100}}),
 def('BOP','多空力量平衡 BOP','强度与波动','separate',[],undefined,{range:{min:-1,max:1}}),
 def('EMV','简易波动 EMV','成交量与资金','separate',[period(14)]),
 def('FORCE','力量指数 EFI','成交量与资金','separate',[period(13)]),
 def('CHAIKIN','Chaikin 振荡','成交量与资金','separate',[num('fast','快周期',3),num('slow','慢周期',10)]),
 def('CHOP','震荡指数 Choppiness','强度与波动','separate',[num('period','周期',14,2)],undefined,{range:{min:0,max:100}}),
 def('RVI','相对活力 RVI','动量与振荡','separate',[period(10)],[line('value','RVI'),line('signal','Signal','study-2')])
];}
