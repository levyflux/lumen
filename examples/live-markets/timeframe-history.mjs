import {intervalMs,bucketTime,aggregateBars,parseCandleSnapshot} from './timeframes.mjs';
const MIN=60000,DAY=86400000;
// Separate in-memory view cache: never written into the 1m journal/checkpoint.
export function createTimeframeHistory(state,info,now=Date.now){
  const cache=new Map(),minutes=new Map(),streamMinutes=new Map(),seenTrades=new Map(),seenState=new Map(),confirmedMinutes=new Set();
  let completeSince=Infinity,epoch=0,lastPruned=-Infinity;
  function observeTrades(rows){
    const cutoff=now()-2*MIN,day=bucketTime(now(),DAY);
    for(const row of rows){
      // Older/delayed minutes are reconciled by venue snapshots. Keep only a small
      // dedup window, and minute accumulators rather than an entire day's trades.
      if(row.time<Math.max(completeSince,day,cutoff))continue;
      const time=bucketTime(row.time,MIN);if(confirmedMinutes.has(time))continue;
      const key=`${row.time}:${row.tid}`;if(seenTrades.has(key))continue;seenTrades.set(key,row.time);
      const last=streamMinutes.get(time),order=[row.time,row.tid];
      if(!last)streamMinutes.set(time,{bar:{time,open:row.price,high:row.price,low:row.price,close:row.price,volume:row.amount},first:order,last:order});
      else {
        const bar=last.bar;bar.high=Math.max(bar.high,row.price);bar.low=Math.min(bar.low,row.price);bar.volume+=row.amount;
        if(order[0]<last.first[0]||order[0]===last.first[0]&&order[1]<last.first[1]){bar.open=row.price;last.first=order;}
        if(order[0]>last.last[0]||order[0]===last.last[0]&&order[1]>last.last[1]){bar.close=row.price;last.last=order;}
      }
    }
    if(now()-lastPruned>=MIN){
      for(const [key,time] of seenTrades)if(time<cutoff)seenTrades.delete(key);
      for(const time of streamMinutes.keys())if(time<day)streamMinutes.delete(time);
      for(const time of confirmedMinutes)if(time<day)confirmedMinutes.delete(time);
      lastPruned=now();
    }
  }
  function reconnect(){epoch++;completeSince=bucketTime(now(),MIN)+MIN;streamMinutes.clear();seenTrades.clear();for(const entry of cache.values())entry.at=0;}
  async function snapshot(interval,startTime){
    const rows=await info({type:'candleSnapshot',req:{coin:'ETH',interval,startTime,endTime:now()}});
    const parsed=parseCandleSnapshot(rows,interval);
    if(!parsed.length)throw Error('Missing ETH timeframe history');return parsed;
  }
  async function get(interval){
    const ms=intervalMs(interval);
    if(interval==='1m')return {interval,intervalMs:ms,bars:state.bars.map(r=>({...r}))};
    let entry=cache.get(interval);
    if(!entry){entry={at:0,bucket:null,rows:[],pending:null};cache.set(interval,entry);}
    if(!entry.pending&&(!entry.at||entry.bucket!==bucketTime(now(),ms)||now()-entry.at>=15000)){
      const requestedAt=now(),generation=epoch,day=bucketTime(now(),DAY),requestedBucket=bucketTime(now(),ms),before=new Map(state.bars.map(row=>[row.time,row]));
      entry.pending=(async()=>{
        // <=1440 real minute bars supply the current daily/4h bucket, beyond the 2h journal.
        // Fetch together on demand; neither result is installed if one fails.
        const [history,prefix]=await Promise.all([snapshot(interval,bucketTime(now(),ms)-299*ms),snapshot('1m',day)]);
        if(generation!==epoch||requestedBucket!==bucketTime(now(),ms))return;
        entry.rows=history;entry.at=now();entry.bucket=requestedBucket;
        for(const row of prefix){
          minutes.set(row.time,row);
          // Delayed stream fills must not replace a complete venue minute with a
          // fresh, partial accumulator after its original accumulator was retired.
          if(row.time<bucketTime(requestedAt,MIN)){streamMinutes.delete(row.time);confirmedMinutes.add(row.time);}
        }
        for(const [time,row] of before)seenState.set(time,row);
      })().finally(()=>{entry.pending=null;});
    }
    if(entry.pending)await entry.pending;
    if(!entry.at||entry.bucket!==bucketTime(now(),ms))throw Error('Timeframe history recovering');
    for(const row of state.bars)if(seenState.get(row.time)!==row){minutes.set(row.time,row);seenState.set(row.time,row);}
    for(const time of minutes.keys())if(time<bucketTime(now(),DAY)){minutes.delete(time);seenState.delete(time);}
    const view=new Map(minutes);
    for(const {bar} of streamMinutes.values())view.set(bar.time,bar);
    // A partially observed startup/reconnect minute retains venue volume. Adding
    // ticks to that snapshot would count trades twice; venue 1m updates reconcile it.
    const current=bucketTime(now(),ms),result=new Map(entry.rows.map(r=>[r.time,r]));
    const aggregated=aggregateBars([...view.values()],interval);
    for(const row of aggregated)if(row.time>=bucketTime(now(),DAY))result.set(row.time,row);
    return {interval,intervalMs:ms,bars:[...result.values()].filter(r=>r.time<=current).sort((a,b)=>a.time-b.time)};
  }
  return {get,observeTrades,reconnect};
}
