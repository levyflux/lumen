import {marketError} from './policy.mjs';
// Opt-in official quote streams. No reconnect machinery: the user can resubscribe.
export function openPriceStream(id,symbol,{getKey,WebSocket:Socket=globalThis.WebSocket,onTrade,onStatus=()=>{}}){
 if(!['twelve','finnhub'].includes(id))return ()=>{};const key=getKey(id);if(!key)throw marketError('AUTH',id);let ws,disposed=false;
 const status=code=>onStatus(marketError(code,id));try{ws=new Socket(id==='twelve'?'wss://ws.twelvedata.com/v1/quotes/price?apikey='+encodeURIComponent(key):'wss://ws.finnhub.io?token='+encodeURIComponent(key));}catch{status('NETWORK');return ()=>{};}
 ws.onopen=()=>{if(disposed)return;ws.send(JSON.stringify(id==='twelve'?{action:'subscribe',params:{symbols:symbol}}:{type:'subscribe',symbol}));};
 ws.onmessage=e=>{if(disposed)return;try{if(typeof e.data!=='string'||e.data.length>1048576){status('DATA');return;}const d=JSON.parse(e.data);if(d.status==='warning'||d.status==='error'||d.type==='error'){status(Number(d.code)===401||/(?:invalid|unknown).*?(?:key|token)/i.test(String(d.message||d.msg||d.error||''))?'AUTH':'PREMIUM');return;}if(id==='twelve'&&d.event==='price'&&d.symbol===symbol)onTrade({time:Math.round(+d.timestamp*1000),price:+d.price,size:0});else if(id==='finnhub'&&d.type==='trade'&&Array.isArray(d.data))for(const t of d.data)if(t.s===symbol)onTrade({time:t.t,price:t.p,size:t.v});}catch{status('DATA');}};
 ws.onerror=()=>{if(!disposed)status('NETWORK');};ws.onclose=()=>{if(!disposed)status('NETWORK');};return ()=>{disposed=true;ws.onopen=ws.onmessage=ws.onerror=ws.onclose=null;try{ws.close();}catch{}};
}
