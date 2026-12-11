import {randomUUID} from 'node:crypto';
// Ephemeral provenance channel, never part of the journal/checkpoint or recovery state.
export function createAlertFeed(now=Date.now){
 const session=randomUUID(),states={spot:{epoch:0,ready:false,fence:Infinity,last:0},perp:{epoch:0,ready:false,fence:Infinity,last:0}};
 let seq=0,events=[];const seen=new Map();
 function ready(symbol,value){const state=states[symbol];if(state.ready===value)return;state.ready=value;state.fence=now();state.last=0;state.epoch++;}
 return {ready,
  push(symbol,rows,keyOf){
   const state=states[symbol],receivedAt=now();if(!state.ready)return;
   for(const row of [...rows].sort((a,b)=>a.time-b.time)){
    const key=symbol+':'+keyOf(row);
    if(!Number.isSafeInteger(row.time)||!Number.isFinite(row.price)||row.price<=0||row.time<=state.fence||row.time<state.last||row.time>receivedAt+1000||seen.has(key))continue;
    state.last=row.time;seen.set(key,receivedAt);events.push({seq:++seq,symbol,epoch:state.epoch,time:row.time,receivedAt,price:row.price,source:'live'});
   }
   events=events.filter(e=>e.receivedAt>receivedAt-10000).slice(-2000);
   for(const [key,time] of seen)if(time<receivedAt-60000)seen.delete(key);
  },
  view:()=>({session,seq,states:Object.fromEntries(Object.entries(states).map(([key,state])=>[key,{epoch:state.epoch,ready:state.ready}])),events:events.map(e=>({...e}))})
 };
}
