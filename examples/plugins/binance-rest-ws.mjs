// Public data only. Defer WS until REST history succeeds, avoiding two failing
// connections in regions where the initial REST request is blocked by CORS/451.
export function createBinanceFeed({symbol='ETHUSDT',fetch:request=globalThis.fetch,WebSocket:Socket=globalThis.WebSocket,onError=()=>{}}={}){
 const intervals=['1m','5m','15m','1h','4h','1d'],waiting=new Set();let readyInterval;
 const bar=k=>({time:Number(k[0]),open:Number(k[1]),high:Number(k[2]),low:Number(k[3]),close:Number(k[4]),volume:Number(k[5])});
 return {
  info:()=>({symbol,priceScale:100,intervals:[...intervals]}),
  async history({interval,from,to,limit}){
   if(!intervals.includes(interval))throw RangeError('Unsupported Binance interval '+interval);
   const query=new URLSearchParams({symbol,interval,startTime:String(from),endTime:String(to),limit:String(Math.min(1000,limit))});
   const response=await request('https://api.binance.com/api/v3/klines?'+query,{signal:AbortSignal.timeout(6000)});
   if(!response.ok)throw Error('Binance history HTTP '+response.status);
   const rows=await response.json();if(!Array.isArray(rows))throw TypeError('Invalid Binance klines');
   readyInterval=interval;for(const pending of waiting)if(pending.interval===interval)pending.start();return rows.map(bar);
  },
  subscribe({interval},onBar){
   if(!intervals.includes(interval))throw RangeError('Unsupported Binance interval '+interval);
   let live=true,socket,reported=false;
   const report=error=>{if(live&&!reported){reported=true;onError(error);}};
   const pending={interval,start(){if(!live||socket)return;try{
    socket=new Socket('wss://stream.binance.com:9443/ws/'+symbol.toLowerCase()+'@kline_'+interval);
    socket.onmessage=event=>{if(!live)return;try{const {k}=JSON.parse(event.data);if(k)onBar(bar([k.t,k.o,k.h,k.l,k.c,k.v]));}catch(error){report(error);}};
    socket.onerror=()=>report(Error('Binance stream unavailable (network/region restrictions possible)'));
    socket.onclose=()=>report(Error('Binance stream closed; choose the feed again to reconnect'));
   }catch(error){report(error);}}};
   waiting.add(pending);if(readyInterval===interval)pending.start();
   return ()=>{live=false;waiting.delete(pending);if(socket){socket.onmessage=socket.onerror=socket.onclose=null;socket.close();}};
  }
 };
}
