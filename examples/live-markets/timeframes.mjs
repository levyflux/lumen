// UTC buckets contain observed data only; missing buckets are never synthesized.
export const INTERVALS=Object.freeze({'1m':60000,'5m':300000,'15m':900000,'1h':3600000,'4h':14400000,'1d':86400000});
export function intervalMs(interval){const ms=Object.hasOwn(INTERVALS,interval)?INTERVALS[interval]:null;if(!ms)throw RangeError('Unsupported interval');return ms;}
export const bucketTime=(time,ms)=>Math.floor(time/ms)*ms;
export function aggregateBars(rows,interval){
  const ms=intervalMs(interval),out=[];
  // Last correction wins, independent of input ordering. Do not mutate the 1m cache.
  const sorted=[...new Map(rows.map(row=>[row.time,row])).values()].sort((a,b)=>a.time-b.time);
  for(const row of sorted){
    const time=bucketTime(row.time,ms),last=out.at(-1);
    if(last?.time===time){last.high=Math.max(last.high,row.high);last.low=Math.min(last.low,row.low);last.close=row.close;last.volume+=row.volume;}
    else out.push({...row,time});
  }
  return out;
}
export function aggregateTrades(rows,interval){
  const unique=new Map(rows.map(t=>[t.tid==null?`${t.tx}:${t.logIndex}`:`${t.time}:${t.tid}`,t]));
  const ms=intervalMs(interval),out=[];
  for(const t of [...unique.values()].sort((a,b)=>a.time-b.time||((a.tid??a.logIndex)-(b.tid??b.logIndex)))){
    const time=bucketTime(t.time,ms),last=out.at(-1);
    if(last?.time===time){last.high=Math.max(last.high,t.price);last.low=Math.min(last.low,t.price);last.close=t.price;last.volume+=t.amount;}
    else out.push({time,open:t.price,high:t.price,low:t.price,close:t.price,volume:t.amount});
  }
  return out;
}
export function parseCandleSnapshot(raw,interval){
  const ms=intervalMs(interval);
  if(!Array.isArray(raw))throw TypeError('Invalid candle snapshot');
  const rows=raw.map(r=>{
    const row={time:r.t,open:+r.o,high:+r.h,low:+r.l,close:+r.c,volume:+r.v};
    if(r.s!=='ETH'||r.i!==interval||!Number.isSafeInteger(r.t)||r.t<0||r.t%ms||
      ![r.o,r.h,r.l,r.c,r.v].every(v=>v!==null&&v!==''&&Number.isFinite(+v))||
      Math.min(row.open,row.low,row.close)<=0||row.volume<0||row.high<Math.max(row.open,row.close,row.low)||row.low>Math.min(row.open,row.close))throw TypeError('Invalid ETH candle snapshot');
    return row;
  });
  return [...new Map(rows.map(r=>[r.time,r])).values()].sort((a,b)=>a.time-b.time);
}
// The last actual observation in a bucket is its close sample; no backfill of empty buckets.
export function sampleContexts(rows,interval){
  const ms=intervalMs(interval),buckets=new Map();
  for(const row of [...rows].sort((a,b)=>a.time-b.time))buckets.set(bucketTime(row.time,ms),{...row,time:bucketTime(row.time,ms)});
  return [...buckets.values()];
}
