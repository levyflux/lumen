import {securityResolution,aggregateSecurity} from '../../src/script-security.mjs';
import {aggregateBars,INTERVALS} from '../live-markets/timeframes.mjs';
export function recordedFeed(record,{symbol=record.symbol||'ETH / USDC · recorded sample'}={}){
 let rows=record.bars;
 return {info:()=>({name:'Demo',symbol,priceScale:100,intervals:Object.keys(INTERVALS)}),
  async getSecurityBars({symbol:requested,resolution,from,to}){const res=securityResolution(resolution,60000,(_,message)=>{throw RangeError(message);});if(requested===symbol){const packed={length:record.bars.length,bars:Float64Array.from(record.bars.flatMap(b=>[b.open,b.high,b.low,b.close,b.volume])),times:Float64Array.from(record.bars,b=>b.time)};const grouped=aggregateSecurity(packed,res);return Array.from({length:grouped.length},(_,i)=>({time:grouped.times[i],open:grouped.bars[i*5],high:grouped.bars[i*5+1],low:grouped.bars[i*5+2],close:grouped.bars[i*5+3],volume:grouped.bars[i*5+4]})).filter(b=>b.time>=from&&b.time<=to);}if(requested!=='BTC SYNTHETIC')throw Error('Unknown local sample symbol');const first=Math.ceil((from-res.offset)/res.interval)*res.interval+res.offset,count=Math.min(5000,Math.max(0,Math.floor((to-first)/res.interval)+1));return Array.from({length:count},(_,i)=>{const time=first+i*res.interval,c=30000+Math.sin(time/3600000)*400+(time/60000%1000);return {time,open:c-20,high:c+80,low:c-90,close:c,volume:100};});},
  searchSymbols:async(query,{signal}={})=>{if(signal?.aborted)throw signal.reason||Object.assign(Error('Aborted'),{name:'AbortError'});return (symbol+' Demo').toLowerCase().includes(query.toLowerCase())?[{symbol,name:symbol,exchange:'Demo',type:'recorded'}]:[];},
  forSymbol(value){if(value!==symbol)throw RangeError('Only collected sample symbols are available');return recordedFeed(record,{symbol});},
  async history({interval}){rows=aggregateBars(record.bars,interval);return rows;},subscribe(){return ()=>{};},last:()=>rows.at(-1),first:()=>rows[0]};
}
