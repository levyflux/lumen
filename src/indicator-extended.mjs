import {paintPivots} from './pivot-display.mjs';
import {longtailIndicators,pivotValues} from './indicator-longtail.mjs';
import {createIchimokuDisplay,ichimokuFuture,drawIchimokuCloud} from './ichimoku-display.mjs';
import {paintStepLine} from './indicator-step-line.mjs';
import {indicatorMath,typical,baseVolume,trueRange,rsiValue} from './indicator-math.mjs';
// Formula conventions and worked reference fixtures are documented in
// docs/indicators.md and tests/indicator-library.test.mjs. No price interpolation.
function step(id,c,i,m){
 const p=c.params,n=p.period,read=j=>c[p.source||'close'](j),put=(key,v)=>(m.series(key)[i]=v),at=(key,j=i-1)=>m.series(key)[j];
 const extrema=(read,n,high)=>m.extrema(read,i,n,high),hh=n=>extrema(j=>c.high(j),n,true),ll=n=>extrema(j=>c.low(j),n,false),mid=n=>(hh(n)+ll(n))/2;
 switch(id){
 case 'WMA':return [m.wma(read,i,n)];
 case 'HMA':{put('diff',2*m.wma(read,i,Math.max(1,Math.floor(n/2)))-m.wma(read,i,n));return [m.wma(j=>at('diff',j),i,Math.max(1,Math.floor(Math.sqrt(n))))];}
 case 'DEMA':case 'TEMA':{const a=m.ema('a',read(i),i,n),b=m.ema('b',a,i,n);return [id==='DEMA'?2*a-b:3*a-3*b+m.ema('c',b,i,n)];}
 case 'VWMA':{const v=m.mean(j=>baseVolume(c,j),i,n),q=m.mean(j=>read(j)*baseVolume(c,j),i,n);return [v>0?q/v:NaN];}
 case 'KELT':{const center=m.ema('center',c.close(i),i,n),atr=m.wilder('atr',trueRange(c,i),i,p.atrPeriod),w=atr*p.multiplier;return [center+w,center-w,center];}
 case 'DONCH':{const high=hh(n),low=ll(n);return [high,low,(high+low)/2];}
 case 'ICHIMOKU':{const conversion=mid(p.conversion),base=mid(p.base);return [conversion,base,(conversion+base)/2,mid(p.span),c.close(i)];}
 case 'SUPER':{
  const atr=m.wilder('atr',trueRange(c,i),i,n);if(!Number.isFinite(atr))return [NaN,NaN];
  const center=(c.high(i)+c.low(i))/2,bu=center+p.multiplier*atr,bl=center-p.multiplier*atr,previous=at('trend');
  const upper=put('upper',!previous||bu<previous.upper||c.close(i-1)>previous.upper?bu:previous.upper),lower=put('lower',!previous||bl>previous.lower||c.close(i-1)<previous.lower?bl:previous.lower);
  const bull=previous?(previous.bull?c.close(i)>=lower:c.close(i)>upper):false;put('trend',{upper,lower,bull});return bull?[lower,NaN]:[NaN,upper];
 }
 case 'SAR':{
  if(!i)return [NaN];
  const prev=at('sar');let state;
  if(!prev){const bull=c.close(i)>=c.close(i-1);state={bull,sar:bull?c.low(i-1):c.high(i-1),ep:bull?Math.max(c.high(i-1),c.high(i)):Math.min(c.low(i-1),c.low(i)),af:Math.min(p.acceleration,p.maximum)};}
  else{
   let {bull,sar,ep,af}=prev;sar+=af*(ep-sar);
   sar=bull?Math.min(sar,c.low(i-1),c.low(Math.max(0,i-2))):Math.max(sar,c.high(i-1),c.high(Math.max(0,i-2)));
   if(bull?c.low(i)<sar:c.high(i)>sar){bull=!bull;sar=ep;ep=bull?c.high(i):c.low(i);af=Math.min(p.acceleration,p.maximum);}
   else if(bull?c.high(i)>ep:c.low(i)<ep){ep=bull?c.high(i):c.low(i);af=Math.min(p.maximum,af+p.acceleration);}
   state={bull,sar,ep,af};
  }put('sar',state);return [state.sar];
 }
 case 'PIVOT':{
  const day=p.weekly?Math.floor((c.time(i)+3*86400000)/(7*86400000)):Math.floor(c.time(i)/86400000),prev=at('day');if(!Number.isFinite(day))return Array(11).fill(NaN);
  const same=prev?.day===day,prior=same?prev.prior:prev;
  put('day',{day,high:same?Math.max(prev.high,c.high(i)):c.high(i),low:same?Math.min(prev.low,c.low(i)):c.low(i),close:c.close(i),prior:same?prev.prior:prev&&{high:prev.high,low:prev.low,close:prev.close}});
  if(!prior)return Array(11).fill(NaN);const {high:h,low:l,close}=prior;return pivotValues(h,l,close,p.method);
 }
 case 'STOCHRSI':{const r=put('rsi',rsiValue(c,i,m,p.rsiPeriod)),max=extrema(j=>at('rsi',j),n,true),min=extrema(j=>at('rsi',j),n,false);put('raw',max===min?50:100*(r-min)/(max-min));const k=put('k',m.mean(j=>at('raw',j),i,p.k));return [k,m.mean(j=>at('k',j),i,p.d)];}
 case 'CCI':{const price=j=>typical(c,j),mean=m.mean(price,i,n),deviation=m.mean(j=>Math.abs(price(j)-mean),i,n);return [deviation===0?0:(price(i)-mean)/(.015*deviation)];}
 case 'WR':{const high=hh(n),low=ll(n);return [high===low?-50:-100*(high-c.close(i))/(high-low)];}
 case 'ROC':return [i>=n&&read(i-n)!==0?100*(read(i)/read(i-n)-1):NaN];
 case 'MOM':return [i>=n?read(i)-read(i-n):NaN];
 case 'AO':{const med=j=>(c.high(j)+c.low(j))/2;return [m.mean(med,i,p.fast)-m.mean(med,i,p.slow)];}
 case 'TRIX':{const v=m.ema('c',m.ema('b',m.ema('a',read(i),i,n),i,n),i,n),previous=at('triple');put('triple',v);return [Number.isFinite(previous)&&previous!==0?100*(v/previous-1):NaN];}
 case 'UO':{
  put('bp',i?c.close(i)-Math.min(c.low(i),c.close(i-1)):NaN);put('tr',i?trueRange(c,i):NaN);
  const ratio=n=>{const tr=m.mean(j=>at('tr',j),i,n),bp=m.mean(j=>at('bp',j),i,n);return tr>0?bp/tr:NaN;};return [100*(4*ratio(p.fast)+2*ratio(p.middle)+ratio(p.slow))/7];
 }
 case 'ADX':{
  const up=i?c.high(i)-c.high(i-1):NaN,down=i?c.low(i-1)-c.low(i):NaN,atr=m.wilder('tr',i?trueRange(c,i):NaN,i,n),plus=m.wilder('up',i?(up>0&&up>down?up:0):NaN,i,n),minus=m.wilder('down',i?(down>0&&down>up?down:0):NaN,i,n);
  const diPlus=atr===0?0:100*plus/atr,diMinus=atr===0?0:100*minus/atr,total=diPlus+diMinus,dx=total===0?0:100*Math.abs(diPlus-diMinus)/total;return [m.wilder('adx',dx,i,n),diPlus,diMinus];
 }
 case 'AROON':{if(i<n)return [NaN,NaN];let high=i-n,low=i-n;for(let j=i-n+1;j<=i;j++){if(c.high(j)>=c.high(high))high=j;if(c.low(j)<=c.low(low))low=j;}return [100*(n-i+high)/n,100*(n-i+low)/n];}
 case 'HV':{put('ret',i&&read(i)>0&&read(i-1)>0?Math.log(read(i)/read(i-1)):NaN);const mean=m.mean(j=>at('ret',j),i,n),variance=m.mean(j=>(at('ret',j)-mean)**2,i,n);return [100*Math.sqrt(variance*n/(n-1)*p.annualization)];}
 case 'BBMETRICS':{const mean=m.mean(read,i,n),variance=m.mean(j=>(read(j)-mean)**2,i,n),w=p.deviation*Math.sqrt(variance);return [w===0?.5:(read(i)-mean+w)/(2*w),mean!==0?200*w/Math.abs(mean):NaN];}
 case 'MFI':{const flow=i?Math.sign(typical(c,i)-typical(c,i-1))*typical(c,i)*baseVolume(c,i):NaN;put('positive',Math.max(0,flow));put('negative',Math.max(0,-flow));const up=m.mean(j=>at('positive',j),i,n),down=m.mean(j=>at('negative',j),i,n);return [up+down===0?50:100*up/(up+down)];}
 case 'CMF':case 'ADL':{const spread=c.high(i)-c.low(i),flow=(spread===0?0:(2*c.close(i)-c.high(i)-c.low(i))/spread)*baseVolume(c,i);if(id==='ADL')return [put('adl',(at('adl')??0)+flow)];put('flow',flow);const vol=m.mean(j=>baseVolume(c,j),i,n);return [vol>0?m.mean(j=>at('flow',j),i,n)/vol:NaN];}
 }
 throw Error('Unknown built-in '+id);
}
const number=(key,label,value,min=1,max=10000,step=1)=>({key,label,type:'number',default:value,min,max,step});
const period=(n=20,min=1)=>number('period','周期',n,min),source={key:'source',label:'价格源',type:'source',default:'close'};
const line=(key,label,color='study-1',style='line')=>({key,label,color,style}),single=[line('value','值')],band=[line('upper','上轨','study-4','band'),line('lower','下轨','study-4'),line('middle','中轨','study-2')];
const descriptions={WMA:'线性权重 1…n，近期权重更高',HMA:'嵌套加权均线；周期取整规则见文档',DEMA:'2 × EMA − EMA(EMA)',TEMA:'3 × EMA − 3 × EMA² + EMA³',VWMA:'滚动窗口基础币成交量加权',KELT:'EMA 中线 ± Wilder ATR 通道',DONCH:'窗口最高与最低价的通道',ICHIMOKU:'9 / 26 / 52；云层向前 26 根、迟行线向后 26 根',SUPER:'Wilder ATR 轨道与趋势翻转',SAR:'0.02 加速步长、0.2 上限，含前两根极值约束',PIVOT:'上一有数据 UTC 日的高低收盘价',STOCHRSI:'Wilder RSI 的窗口位置与 K/D 平滑',CCI:'典型价相对平均绝对偏差',WR:'收盘价在近期高低区间的位置',ROC:'相对 n 根前价格的百分比变化',MOM:'当前价格减去 n 根前价格',AO:'HL2 的 SMA5 − SMA34',TRIX:'三重 EMA 的单根百分比变化',UO:'7 / 14 / 28 买压与波幅加权',ADX:'Wilder +DI / −DI 与方向强度',AROON:'距窗口高低点的观测根数',HV:'对数收益样本标准差 × √年化观测数',BBMETRICS:'布林带内位置与相对均价带宽，合计一项',MFI:'典型价方向的正负货币流量比',CMF:'窗口成交量加权的收盘位置',ADL:'累计成交量加权收盘位置'};
function def(id,name,category,pane,inputs,outputs=single,options={}){
 function calculate(ctx,from=0){
  if(!from||!ctx.state.math){ctx.state.math=indicatorMath();ctx.state.result=Object.fromEntries(outputs.map(o=>[o.key,[]]));from=0;}
  const result=ctx.state.result;for(const o of outputs)result[o.key].length=ctx.length;
  for(let i=from;i<ctx.length;i++){const values=step(id,ctx,i,ctx.state.math);outputs.forEach((o,k)=>{result[o.key][i]=values[k];});}
  if(id==='PIVOT')Object.defineProperty(result.pivot,'periods',{configurable:true,value:Array.from({length:ctx.length},(_,i)=>ctx.params.weekly?Math.floor((ctx.time(i)+3*86400000)/(7*86400000)):Math.floor(ctx.time(i)/86400000))});
  return result;
 }
 return {id,name,shortName:id,category,description:descriptions[id],pane,inputs,outputs,precision:2,...options,compute:ctx=>calculate(ctx),update:(ctx,i)=>calculate(ctx,i)};
}
const bounded={range:{min:0,max:100},levels:[{value:20,label:'20'},{value:50,label:'50'},{value:80,label:'80'}]};
export function extendedIndicators(){return [
 ...longtailIndicators(),
 def('WMA','加权移动平均 WMA','移动平均','overlay',[period(),source]),
 def('HMA','Hull 移动平均 HMA','移动平均','overlay',[period(20,2),source]),
 def('DEMA','双重指数均线 DEMA','移动平均','overlay',[period(),source]),
 def('TEMA','三重指数均线 TEMA','移动平均','overlay',[period(),source]),
 def('VWMA','成交量加权均线 VWMA','移动平均','overlay',[period(),source]),
 def('KELT','肯特纳通道 Keltner','趋势与通道','overlay',[period(),number('atrPeriod','ATR 周期',20),number('multiplier','ATR 倍数',2,.1,20,.1)],band),
 def('DONCH','唐奇安通道 Donchian','趋势与通道','overlay',[period()],band),
 def('ICHIMOKU','一目均衡表 Ichimoku','趋势与通道','overlay',[number('conversion','转换线',9),number('base','基准线',26),number('span','云跨度',52)],[line('conversion','转换','study-1'),line('base','基准','study-2'),line('spanA','先行 A +26','study-3','band'),line('spanB','先行 B +26','study-3'),line('lagging','迟行值 −26','study-4')],{shortName:'Ichimoku',future:ichimokuFuture,display:createIchimokuDisplay(26),paintBand:drawIchimokuCloud}),
 def('SUPER','超级趋势 Supertrend','趋势与通道','overlay',[period(10),number('multiplier','ATR 倍数',3,.1,20,.1)],[line('up','上升趋势','up'),line('down','下降趋势','down')],{paintLine:paintStepLine}),
 def('SAR','抛物线转向 Parabolic SAR','趋势与通道','overlay',[number('acceleration','加速步长',.02,.001,1,.001),number('maximum','加速上限',.2,.001,1,.001)]),
 def('PIVOT','标准枢轴 Pivot · UTC 日/周','趋势与通道','overlay',[number('method','公式 0传统/1斐波/2卡玛利拉',0,0,2),{key:'weekly',label:'UTC 周线',type:'boolean',default:false}],[line('pivot','P'),line('r1','R1','down'),line('s1','S1','up'),line('r2','R2','down'),line('s2','S2','up'),line('r3','R3','down'),line('s3','S3','up'),line('r4','R4','down'),line('s4','S4','up'),line('r5','R5','down'),line('s5','S5','up')],{paint:paintPivots,noAxisChip:true,legendOnly:true,legendName:p=>'Pivots '+['Traditional','Fibonacci','Camarilla'][p.method]+' '+(p.weekly?'W':'D')}),
 def('STOCHRSI','随机相对强弱 StochRSI','动量与振荡','separate',[number('rsiPeriod','RSI 周期',14),period(14),number('k','K 平滑',3),number('d','D 平滑',3)],[line('k','K'),line('d','D','study-2')],bounded),
 def('CCI','顺势指标 CCI','动量与振荡','separate',[period()]),
 def('WR','威廉指标 Williams %R','动量与振荡','separate',[period(14)],single,{range:{min:-100,max:0},levels:[{value:-80,label:'−80'},{value:-20,label:'−20'}]}),
 def('ROC','变动率 ROC','动量与振荡','separate',[period(12),source]),
 def('MOM','动量 Momentum','动量与振荡','separate',[period(10),source]),
 def('AO','动量震荡 Awesome Oscillator','动量与振荡','separate',[number('fast','快周期',5),number('slow','慢周期',34)],[line('value','AO','study-2','histogram')]),
 def('TRIX','三重平滑变动率 TRIX','动量与振荡','separate',[period(15),source],single,{precision:4}),
 def('UO','终极振荡 Ultimate Oscillator','动量与振荡','separate',[number('fast','短周期',7),number('middle','中周期',14),number('slow','长周期',28)],single,bounded),
 def('ADX','趋向指标 ADX / DMI','强度与波动','separate',[period(14)],[line('adx','ADX'),line('plus','+DI','up'),line('minus','−DI','down')],{range:{min:0,max:100},levels:[{value:25,label:'25'},{value:50,label:'50'},{value:75,label:'75'}]}),
 def('AROON','阿隆 Aroon','强度与波动','separate',[period(25)],[line('up','Aroon Up','up'),line('down','Aroon Down','down')],{range:{min:0,max:100}}),
 def('HV','历史波动率 Historical Volatility','强度与波动','separate',[period(20,2),number('annualization','年化观测数',252),source]),
 def('BBMETRICS','布林 %B / Bandwidth','强度与波动','separate',[period(),number('deviation','标准差倍数',2,.1,20,.1),source],[line('percentB','%B'),line('bandwidth','带宽 %','study-2')],{precision:3}),
 def('MFI','资金流量指标 MFI','成交量与资金','separate',[period(14)],single,bounded),
 def('CMF','蔡金资金流 Chaikin Money Flow','成交量与资金','separate',[period()],single,{precision:4,range:{min:-1,max:1}}),
 def('ADL','累积派发 Accumulation / Distribution','成交量与资金','separate',[])
];}

export async function allBuiltinIndicators(){const {categoryIndicators}=await import('./indicator-categories/index.mjs');return [...extendedIndicators(),...await categoryIndicators()];}
