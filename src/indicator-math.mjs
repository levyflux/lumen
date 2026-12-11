// Per-instance, index-addressed intermediates. A replacement reads only i-1 or
// earlier state, so re-evaluating the live bar cannot compound its own changes.
export function indicatorMath(){
 const memory=new Map();
 const series=key=>{if(!memory.has(key))memory.set(key,[]);return memory.get(key);};
 const mean=(read,i,n)=>{if(i<n-1)return NaN;const anchor=read(i-n+1);if(!Number.isFinite(anchor))return NaN;let delta=0;for(let j=i-n+1;j<=i;j++){const v=read(j);if(!Number.isFinite(v))return NaN;delta+=v-anchor;}return anchor+delta/n;};
 function smooth(key,value,i,n,alpha){const raw=series(key+':raw'),out=series(key);raw[i]=value;return out[i]=Number.isFinite(value)?Number.isFinite(out[i-1])?out[i-1]+alpha*(value-out[i-1]):mean(j=>raw[j],i,n):NaN;}
 const extrema=(read,i,n,max=true)=>{if(i<n-1)return NaN;let value=max?-Infinity:Infinity;for(let j=i-n+1;j<=i;j++){const v=read(j);if(!Number.isFinite(v))return NaN;value=max?Math.max(value,v):Math.min(value,v);}return value;};
 return {series,mean,smooth,extrema,
  wma(read,i,n){if(i<n-1)return NaN;let sum=0;for(let j=0;j<n;j++){const v=read(i-n+1+j);if(!Number.isFinite(v))return NaN;sum+=(j+1)*v;}return sum/(n*(n+1)/2);},
  ema:(key,v,i,n)=>smooth(key,v,i,n,2/(n+1)),
  wilder:(key,v,i,n)=>smooth(key,v,i,n,1/n)
 };
}
export const typical=(c,i)=>(c.high(i)+c.low(i)+c.close(i))/3;
export const baseVolume=(c,i)=>c.volumeBasis==='quote'?(typical(c,i)>0?c.volume(i)/typical(c,i):0):c.volume(i);
export const trueRange=(c,i)=>i?Math.max(c.high(i)-c.low(i),Math.abs(c.high(i)-c.close(i-1)),Math.abs(c.low(i)-c.close(i-1))):c.high(i)-c.low(i);
export function rsiValue(c,i,m,n){const delta=i?c.close(i)-c.close(i-1):NaN,g=m.wilder('gain',Math.max(0,delta),i,n),l=m.wilder('loss',Math.max(0,-delta),i,n);return !Number.isFinite(g+l)?NaN:l===0?g===0?50:100:100-100/(1+g/l);}
