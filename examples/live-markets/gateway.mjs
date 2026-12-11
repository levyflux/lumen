import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {empty,WINDOW,minute,merge,tickKey,tick,candle,recordContext,recordGap,scan,aggregate,olderTrades} from './market.mjs';
import * as network from './transport.mjs';
import {createTimeframeHistory} from './timeframe-history.mjs';
import {createAlertFeed} from './alert-feed.mjs';

export async function openJournal(dir){
  await mkdir(dir,{recursive:true});
  const file=join(dir,'markets-v1.json');
  let state=empty();
  try{
    state=JSON.parse(await readFile(file,'utf8'));
    if(state.version!==1 || !['bars','ticks','swaps','contexts','gaps','settlements'].every(k=>Array.isArray(state[k])))throw Error('Unsupported market journal');
  }catch(e){if(e.code!=='ENOENT')throw e;}
  return {state,async save(){await writeFile(file+'.tmp',JSON.stringify(state));await rename(file+'.tmp',file);}};
}
export function reconcileTape(state,recent,previous,now){
  const rows=recent.map(tick);
  if(previous && rows.length && !rows.some(t=>tickKey(t)===tickKey(previous))){
    const first=Math.min(...rows.map(r=>r.time));
    if(first>previous.time)recordGap(state,'永续逐笔成交',previous.time,first);
  }
  state.ticks=merge(state.ticks,rows,tickKey,now-WINDOW,8000);
}
export function startGateway(journal, {rpc=network.rpc,batch=network.batch,info=network.info,
    connect=()=>new WebSocket('wss://api.hyperliquid.xyz/ws'),chainMs=6500,retryMs=1000}={}){
  const {state}=journal;
  const timeframes=createTimeframeHistory(state,info);
  const alertFeed=createAlertFeed();
  const status={dex:'连接中',perp:'连接中',history:'同步中',disk:'正常'};
  let closed=false, ws, heartbeat, reconnect, delay=retryMs, revision=0;
  let recoverFrom=state.ticks.at(-1), recoveryEpoch=0, historyRunning=false, recovering=true;
  let pendingSave=Promise.resolve(), saved=-1;
  const timers=new Set(), pending=new Set();
  function track(fn){
    const task=fn();pending.add(task);task.finally(()=>pending.delete(task));
  }
  function after(fn,ms){const t=setTimeout(()=>{timers.delete(t);if(!closed)fn();},ms);timers.add(t);return t;}
  const changed=()=>revision++;
  function set(k,v){if(status[k]!==v){status[k]=v;changed();}}
  async function chain(){
    let wait=chainMs;
    try{
      const before=new Set(state.swaps.map(t=>t.tx+':'+t.logIndex)),wasReady=status.dex==='已连接';
      const done=await scan(state,rpc,batch);
      if(done&&wasReady)alertFeed.push('spot',state.swaps.filter(t=>!before.has(t.tx+':'+t.logIndex)),t=>t.tx+':'+t.logIndex);
      alertFeed.ready('spot',done);changed();set('dex',done?'已连接':'回补中');if(!done)wait=150;
    }catch{alertFeed.ready('spot',false);set('dex','重试中');}
    if(!closed)after(()=>track(chain),wait);
  }
  function save(){
    pendingSave=pendingSave.then(async()=>{
      if(saved===revision)return;
      const captured=revision;
      try{await journal.save();saved=captured;set('disk','正常');}
      catch{set('disk','缓存写入失败');}
    });
    return pendingSave;
  }
  function tickRows(rows,now){
    const normalized=rows.map(tick);
    timeframes.observeTrades(normalized);
    if(!recovering&&status.perp==='已连接')alertFeed.push('perp',normalized,tickKey);
    state.ticks=merge(state.ticks,normalized,tickKey,now-WINDOW,8000);changed();
  }
  let readingTape,readingEpoch;
  function recentTrades(){
    if(readingTape)return readingEpoch===recoveryEpoch?readingTape:readingTape.then(recentTrades);
    readingEpoch=recoveryEpoch;
    const epoch=recoveryEpoch,boundary=recoverFrom;
    readingTape=info({type:'recentTrades',coin:'ETH'}).then(raw=>{
      const check=epoch===recoveryEpoch&&recovering;
      reconcileTape(state,raw,check?boundary:null,Date.now());
      if(check && raw.length){
        const latest=raw.map(tick).sort((a,b)=>b.time-a.time)[0];
        if(!recoverFrom || latest.time>=recoverFrom.time)recoverFrom=latest;
      }
      changed();
    }).finally(()=>{readingTape=null;});
    return readingTape;
  }
  async function history(){
    if(historyRunning || closed)return;
    historyRunning=true;
    const epoch=recoveryEpoch, now=Date.now();
    const hadBars=new Map(state.bars.map(b=>[b.time,b]));
    const lastSample=state.lastCtx;
    const settled=await Promise.allSettled([
      info({type:'candleSnapshot',req:{coin:'ETH',interval:'1m',startTime:minute(now-WINDOW),endTime:now}}).then(raw=>{
        if(!raw.length)throw Error('Missing ETH candle history');
        const rows=raw.map(candle);
        // A newer socket candle may arrive while the HTTP snapshot is in flight.
        const updated=state.bars.filter(b=>hadBars.get(b.time)!==b);
        state.bars=merge(state.bars,[...rows,...updated],b=>b.time,minute(now-WINDOW));changed();
      }),
      recentTrades(),
      info({type:'fundingHistory',coin:'ETH',startTime:now-WINDOW,endTime:now}).then(raw=>{
        const rows=raw.map(r=>{
          if(r.coin!=='ETH'||!Number.isSafeInteger(r.time)||!Number.isFinite(+r.fundingRate))throw Error('Invalid funding history');
          return {time:r.time,value:+r.fundingRate*100};
        });
        state.settlements=merge(state.settlements,rows,r=>r.time,now-WINDOW);changed();
      }),
      // Without a socket, REST can still recover real observations at polling times.
      info({type:'metaAndAssetCtxs'}).then(([meta,ctx])=>{
        if(state.lastCtx!==lastSample)return;
        const i=meta.universe.findIndex(a=>a.name==='ETH');
        recordContext(state,ctx[i],Date.now());changed();
      })
    ]);
    if(epoch===recoveryEpoch){
      const ok=settled.every(s=>s.status==='fulfilled');
      set('history',ok?'已同步':'回补重试中');
      if(ok && status.perp==='已连接'){recovering=false;alertFeed.ready('perp',true);}
    }
    historyRunning=false;
    if(!closed && epoch!==recoveryEpoch)after(()=>track(history),0);
  }
  function socket(){
    let last=Date.now(), received=new Set();
    const client=connect();ws=client;
    client.onopen=()=>{
      if(closed)return;
      timeframes.reconnect();
      for(const subscription of [{type:'trades',coin:'ETH'},{type:'activeAssetCtx',coin:'ETH'},{type:'candle',coin:'ETH',interval:'1m'}])
        client.send(JSON.stringify({method:'subscribe',subscription}));
      heartbeat=setInterval(()=>{
        if(Date.now()-last>30000){client.close();return;}
        if(client.readyState===1)client.send(JSON.stringify({method:'ping'}));
      },10000);
    };
    client.onmessage=({data})=>{
      if(closed || client!==ws)return;
      try{
        const m=JSON.parse(data), now=Date.now();last=now;
        if(m.channel==='trades'){tickRows(m.data,now);}
        else if(m.channel==='activeAssetCtx' && m.data.coin==='ETH'){recordContext(state,m.data.ctx,now);changed();}
        else if(m.channel==='candle'){state.bars=merge(state.bars,[candle(m.data)],r=>r.time,minute(now-WINDOW));changed();}
        else return;
        received.add(m.channel);
        if(received.size===3 && status.perp!=='已连接'){delay=retryMs;set('perp','已连接');set('history','同步中');recoveryEpoch++;track(history);}
      }catch{client.close();}
    };
    client.onerror=()=>{try{client.close();}catch{}};
    client.onclose=()=>{
      clearInterval(heartbeat);
      timeframes.reconnect();alertFeed.ready('perp',false);
      if(closed)return;
      if(!recovering || !recoverFrom)recoverFrom=state.ticks.at(-1);
      recovering=true;recoveryEpoch++;set('perp','重连中');set('history','同步中');
      reconnect=after(socket,delay);delay=Math.min(30000,delay*2);track(history);
    };
  }
  track(chain);socket();track(history);
  // The public recent-trades window is short. Keep checking for overlap during socket backoff.
  const fallback=setInterval(()=>{
    if(status.perp==='重连中')track(()=>recentTrades().catch(()=>set('history','回补重试中')));
  },2000);
  const rest=setInterval(()=>track(history),15000), disk=setInterval(save,5000);
  return {
    candles(interval){
      if(closed)return Promise.reject(Error('Gateway closed'));
      const task=timeframes.get(interval);pending.add(task);
      task.then(()=>pending.delete(task),()=>pending.delete(task));return task;
    },
    older:(before,tid)=>olderTrades(state.ticks,before,tid),
    view(knownBlock){
      const since=minute(Date.now()-WINDOW);
      const swaps=knownBlock && knownBlock===state.cursor?.hash?undefined:state.swaps.filter(t=>t.time>=since);
      return {revision,alertTicks:alertFeed.view(),status:{...status},cursor:state.cursor,swaps,spot:swaps&&aggregate(swaps),bars:state.bars.filter(b=>b.time>=since),
        ticks:state.ticks.filter(t=>t.time>=since).slice(-100),contexts:state.contexts.filter(t=>t.time>=since),
        settlements:state.settlements.filter(t=>t.time>=since),gaps:state.gaps.filter(g=>g.to>=since)};
    },
    async close(){closed=true;for(const t of timers)clearTimeout(t);clearTimeout(reconnect);clearInterval(heartbeat);
      clearInterval(rest);clearInterval(fallback);clearInterval(disk);ws?.close();await Promise.allSettled([...pending]);await save();}
  };
}
