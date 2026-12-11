import {assetClass,marketError} from './policy.mjs';import {checkedBars} from './bars.mjs';
export function finnhubAdapter(request){return {
 async search(query,{signal}={}){const d=await request('/api/v1/search',{q:query},{signal});return (d.result||[]).map(x=>({symbol:x.symbol,name:x.description||x.symbol,exchange:x.displaySymbol||'',assetClass:assetClass(x.type),timeZone:'America/New_York'}));},
 async history({symbol,interval,from,to,signal}){const resolution={'1m':'1','5m':'5','15m':'15','1h':'60','1d':'D'}[interval];if(!resolution)throw marketError('INTERVAL','finnhub');const d=await request('/api/v1/stock/candle',{symbol,resolution,from:Math.floor(from/1000),to:Math.floor(to/1000)},{signal});if(d.s==='no_data')return {rows:[],meta:{}};if(d.s!=='ok'||!Array.isArray(d.t))throw marketError('DATA','finnhub');return {rows:checkedBars(d.t.map((t,i)=>({time:t*1000,open:d.o[i],high:d.h[i],low:d.l[i],close:d.c[i],volume:d.v[i]})),'finnhub'),meta:{timeZone:'America/New_York'}};},
 test:()=>request('/api/v1/search',{q:'AAPL'}),marketState:({exchange='US'})=>request('/api/v1/stock/market-status',{exchange})
};}
