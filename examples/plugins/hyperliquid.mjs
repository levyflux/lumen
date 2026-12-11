// Public candles only; anonymous exchange trades cannot identify real wallets.
// https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions
export function createHyperliquidFeed({coin='ETH',fetch:request=globalThis.fetch,WebSocket:Socket=globalThis.WebSocket,onError=()=>{},meta,symbols=[coin]}={}){
 const intervals=['1m','5m','15m','1h','4h','1d'],waiting=new Set();let readyInterval;
 const bar=k=>({time:Number(k.t),open:Number(k.o),high:Number(k.h),low:Number(k.l),close:Number(k.c),volume:Number(k.v)});
 const check=interval=>{if(!intervals.includes(interval))throw RangeError('Unsupported Hyperliquid interval '+interval);};
 const known=[...new Set([coin,...symbols,...(meta?.universe||[]).map(r=>r.name)].filter(v=>typeof v==='string'&&v.trim()))];
 return {
  searchSymbols:async(query,{signal}={})=>{if(signal?.aborted)throw signal.reason||Object.assign(Error('Aborted'),{name:'AbortError'});return known.filter(s=>s.toLowerCase().includes(query.toLowerCase())).map(s=>({symbol:s+' PERP',name:s+' perpetual',exchange:'Hyperliquid',type:'perpetual'}));},
  forSymbol(symbol){const selected=known.find(s=>s+' PERP'===symbol);if(!selected)throw RangeError('Symbol is not in cached/configured Hyperliquid universe');return createHyperliquidFeed({coin:selected,fetch:request,WebSocket:Socket,onError,meta,symbols:known});},
  info:()=>({name:'Hyperliquid',symbol:coin+' PERP',priceScale:100,intervals:[...intervals]}),
  async history({interval,from,to,limit=300}){
   check(interval);
   const response=await request('https://api.hyperliquid.xyz/info',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'candleSnapshot',req:{coin,interval,startTime:from,endTime:to}}),signal:AbortSignal.timeout(6000)});
   if(!response.ok)throw Error('Hyperliquid history HTTP '+response.status);
   const rows=await response.json();if(!Array.isArray(rows))throw TypeError('Invalid Hyperliquid candles');
   const bars=rows.map(bar).filter(b=>b.time>=from&&b.time<=to).sort((a,b)=>a.time-b.time).slice(-limit);
   if(!bars.length)throw Error('Hyperliquid returned no candles');
   readyInterval=interval;for(const pending of waiting)if(pending.interval===interval)pending.start();return bars;
  },
  subscribe({interval},onBar){
   check(interval);let live=true,socket,reported=false;
   const subscription={type:'candle',coin,interval},report=error=>{if(live&&!reported){reported=true;onError(error);}};
   const pending={interval,start(){if(!live||socket)return;try{
    socket=new Socket('wss://api.hyperliquid.xyz/ws');
    socket.onopen=()=>{if(live)socket.send(JSON.stringify({method:'subscribe',subscription}));};
    socket.onmessage=event=>{if(!live)return;try{const msg=JSON.parse(event.data);if(msg.channel!=='candle')return;for(const row of Array.isArray(msg.data)?msg.data:[msg.data])if(row&&(!row.s||row.s===coin)&&(!row.i||row.i===interval))onBar(bar(row));}catch(error){report(error);}};
    socket.onerror=()=>report(Error('Hyperliquid stream unavailable'));
    socket.onclose=()=>report(Error('Hyperliquid stream closed; choose the feed again to reconnect'));
   }catch(error){report(error);}}};
   waiting.add(pending);if(readyInterval===interval)pending.start();
   return ()=>{live=false;waiting.delete(pending);if(socket){socket.onopen=socket.onmessage=socket.onerror=socket.onclose=null;if(socket.readyState===1)socket.send(JSON.stringify({method:'unsubscribe',subscription}));socket.close();}};
  }
 };
}
