// Snapshot values only establish a baseline. Only newly tagged live events can trigger.
export function createAlertStreamConsumer(symbol,{baseline,tick,now=Date.now}){
 let session,epoch,cursor=0,lastRead=0,reset=true;
 return {disconnect(){reset=true;},heartbeat(){lastRead=now();},read(feed,price){
  const at=now(),state=feed?.states?.[symbol];
  if(!feed||!state||!state.ready||reset||session!==feed.session||epoch!==state.epoch||at-lastRead>5000){
   baseline(price);session=feed?.session;epoch=state?.epoch;cursor=feed?.seq??0;lastRead=at;reset=!state?.ready;return;
  }
  for(const event of feed.events??[])if(event.seq>cursor&&event.symbol===symbol&&event.epoch===epoch&&event.source==='live')tick(event);
  cursor=feed.seq;lastRead=at;
 }};
}
