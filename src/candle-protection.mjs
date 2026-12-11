import {collectCandleProtection} from './chart-series.mjs';

// Historical views may outlive an in-place tail update. Share a bounded,
// immutable window between adjacent pans before exposing diagnostic rectangles.
const protectionWindows=new WeakMap();
export function candleProtection(bars,start,end,span,x,y,step,d,cap,revision,markers){
 const recent=[],wide=span>500,first=wide?Math.max(start,end-3):start;
 if(markers||wide){
  const candles=[];
  collectCandleProtection(bars,first,end,span,x,y,step,d,cap,recent,candles);
  return {recent,candles};
 }
 collectCandleProtection(bars,Math.max(start,end-3),end,span,x,y,step,d,cap,recent,null);
 let window=protectionWindows.get(bars);
 if(!window||window.revision!==revision||window.start>first||window.end<end){
  const begin=Math.floor(first/128)*128,limit=Math.min(bars.length/5,Math.ceil(end/128)*128);
  window={start:begin,end:limit,revision,data:bars.slice(begin*5,limit*5)};
  protectionWindows.set(bars,window);
 }
 let boxes;
 return {recent,get candles(){
  if(!boxes){boxes=[];collectCandleProtection(window.data,first,end,span,x,y,step,d,cap,null,boxes,window.start);}
  return boxes;
 }};
}
