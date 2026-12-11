// An overlapping window keeps its extrema if both witness bars survive. Only
// scan newly exposed samples. A tail replacement invalidates by data revision.
const windows=new WeakMap();
export function paneExtent(values,start,end,revision){
 let window=windows.get(values);
 if(!window){window={};windows.set(values,window);}
 const reuse=window.revision===revision&&window.lowAt>=start&&window.lowAt<end&&window.highAt>=start&&window.highAt<end;
 let min=reuse?window.min:Infinity,max=reuse?window.max:-Infinity;
 let lowAt=reuse?window.lowAt:-1,highAt=reuse?window.highAt:-1;
 for(let i=start;i<end;i++){
  if(reuse&&i>=window.start&&i<window.end){i=window.end-1;continue;}
  const value=values[i];
  if(!Number.isFinite(value))continue;
  if(value<min){min=value;lowAt=i;}
  if(value>max){max=value;highAt=i;}
 }
 window.start=start;window.end=end;window.revision=revision;
 window.min=min;window.max=max;window.lowAt=lowAt;window.highAt=highAt;
 return window;
}

const priceWindows=new WeakMap();
// Appearance may transform OHLC while volume still comes from the raw series.
export function candleExtent(prices,bars,start,end,revision){
  let previous=priceWindows.get(prices);
  if(!previous){previous={};priceWindows.set(prices,previous);}
  const reuse=previous.bars===bars&&previous.revision===revision
    &&previous.lowAt>=start&&previous.lowAt<end&&previous.highAt>=start&&previous.highAt<end
    &&previous.volumeAt>=start&&previous.volumeAt<end;
  let low=reuse?previous.low:Infinity,high=reuse?previous.high:-Infinity,volume=reuse?previous.volume:-Infinity;
  let lowAt=reuse?previous.lowAt:-1,highAt=reuse?previous.highAt:-1,volumeAt=reuse?previous.volumeAt:-1;
  for(let i=start;i<end;i++){
    if(reuse&&i>=previous.start&&i<previous.end){i=previous.end-1;continue;}
    const offset=i*5,l=prices[offset+2],h=prices[offset+1],v=bars[offset+4];
    if(l<low){low=l;lowAt=i;}
    if(h>high){high=h;highAt=i;}
    if(v>volume){volume=v;volumeAt=i;}
  }
  previous.start=start;previous.end=end;previous.revision=revision;previous.bars=bars;
  previous.low=low;previous.high=high;previous.volume=Math.max(0,volume);
  previous.lowAt=lowAt;previous.highAt=highAt;previous.volumeAt=volumeAt;
  return previous;
}
