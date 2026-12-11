// 1/2/5 decimal ticks; no data is rounded or synthesized, only axis marks.
export function ticks(start,stop,count=10){
 if(![start,stop,count].every(Number.isFinite)||count<=0)return [];
 if(start===stop)return [start];const reverse=stop<start;if(reverse)[start,stop]=[stop,start];
 const raw=(stop-start)/count,power=Math.floor(Math.log10(raw)),error=raw/10**power;
 const factor=error>=Math.sqrt(50)?10:error>=Math.sqrt(10)?5:error>=Math.sqrt(2)?2:1;
 const step=factor*10**power,scale=power<0?10**(-power)/factor:0;
 let first=scale?Math.ceil(start*scale):Math.ceil(start/step),last=scale?Math.floor(stop*scale):Math.floor(stop/step);
 if(last<first&&count>=.5&&count<2)return ticks(reverse?stop:start,reverse?start:stop,count*2);
 const n=Math.max(0,last-first+1);if(n>10000)return [];
 const values=Array.from({length:n},(_,i)=>{const v=scale?(first+i)/scale:(first+i)*step;return Object.is(v,-0)?0:v;});return reverse?values.reverse():values;
}
