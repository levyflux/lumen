import {descriptions} from './descriptions.mjs';
import {indicatorMath,typical,baseVolume,trueRange} from '../indicator-math.mjs';
export {typical,baseVolume,trueRange};
export const num=(key,label,value,min=1,max=10000,step=1)=>({key,label,type:'number',default:value,min,max,step});
export const period=(value=20,min=1)=>num('period','周期',value,min);
export const source={key:'source',label:'价格源',type:'source',default:'close'};
export const line=(key='value',label='值',color='study-1',style='line')=>({key,label,color,style});
export const band=[line('upper','上轨','study-4','band'),line('lower','下轨','study-4'),line('middle','中线','study-2')];
export function variance(m,read,i,n){const mean=m.mean(read,i,n);return m.mean(j=>(read(j)-mean)**2,i,n);}
export function correlation(m,a,b,i,n){const aa=m.mean(a,i,n),bb=m.mean(b,i,n),cov=m.mean(j=>(a(j)-aa)*(b(j)-bb),i,n),va=variance(m,a,i,n),vb=variance(m,b,i,n);return va>0&&vb>0?Math.max(-1,Math.min(1,cov/Math.sqrt(va*vb))):NaN;}
export function regression(read,i,n){if(i<n-1)return null;let sum=0,weighted=0;for(let j=0;j<n;j++){const v=read(i-n+1+j);if(!Number.isFinite(v))return null;sum+=v;weighted+=j*v;}const sx=n*(n-1)/2,sxx=n*(n-1)*(2*n-1)/6,slope=(n*weighted-sx*sum)/(n*sxx-sx*sx),intercept=(sum-slope*sx)/n;let sse=0;for(let j=0;j<n;j++)sse+=(read(i-n+1+j)-intercept-slope*j)**2;return {slope,intercept,end:intercept+slope*(n-1),sse,sxx:n*(n*n-1)/12};}
export function rsi(m,key,read,i,n){const d=i?read(i)-read(i-1):NaN,g=m.wilder(key+'g',Math.max(0,d),i,n),l=m.wilder(key+'l',Math.max(0,-d),i,n);return !Number.isFinite(g+l)?NaN:g+l===0?50:l===0?100:100*g/(g+l);}
export function frame(c,i,m){return {p:c.params,n:c.params.period,read:j=>c[c.params.source||'close'](j),put:(k,v)=>(m.series(k)[i]=v),at:(k,j=i-1)=>m.series(k)[j],series:k=>m.series(k)};}
// Every category supplies a per-observation recurrence. State reads i-1, so live
// replacement cannot compound the previous version of the current bar.
export function define(id,name,category,pane,inputs,outputs,step,options={}){
 function calc(c,from=0){if(!from||!c.state.math){c.state.math=indicatorMath();c.state.result=Object.fromEntries(outputs.map(o=>[o.key,[]]));from=0;}const out=c.state.result;options.before?.(c,from);for(const o of outputs)out[o.key].length=c.length;for(let i=from;i<c.length;i++){const valid=['open','high','low','close','volume'].every(k=>Number.isFinite(c[k](i))),row=valid?step(c,i,c.state.math):[];outputs.forEach((o,j)=>{out[o.key][i]=Number.isFinite(row[j])?row[j]:NaN;});}options.decorate?.(c,out);return out;}
 return {id,name,shortName:id,category,pane,inputs,outputs,description:descriptions[id],precision:2,...options,compute:c=>calc(c),update:(c,i)=>calc(c,i)};
}
export const bounded={range:{min:0,max:100},levels:[{value:20,label:'20'},{value:50,label:'50'},{value:80,label:'80'}]};
