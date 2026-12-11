import {checkedFlowTrade} from './wallet-flow.mjs';
import {checkedCandle,checkedTrades} from './data-validation.mjs';
const registry=globalThis[Symbol.for('lumen.datafeeds.v1')]??=new Map();
export function intervalMilliseconds(interval){
 const m=/^([1-9]\d*)(s|m|h|d|D|w)$/.exec(String(interval)),units={s:1000,m:60000,h:3600000,d:86400000,D:86400000,w:604800000};
 const value=m&&Number(m[1])*units[m[2]];if(!Number.isSafeInteger(value)||value<=0)throw TypeError('Datafeed interval must use a positive integer with s/m/h/d/w');return value;
}
export function checkedFeedInfo(feed){
 if(!feed||typeof feed.info!=='function'||typeof feed.history!=='function'||typeof feed.subscribe!=='function')throw TypeError('Datafeed requires info, history and subscribe functions');
 const info=feed.info();if(!info||typeof info.symbol!=='string'||!info.symbol.trim())throw TypeError('Datafeed info.symbol must be nonempty');
 if(!Number.isSafeInteger(info.priceScale)||info.priceScale<1||!Number.isInteger(Math.log10(info.priceScale)))throw TypeError('Datafeed info.priceScale must be a positive power of ten');
 if(!Array.isArray(info.intervals)||!info.intervals.length||new Set(info.intervals).size!==info.intervals.length)throw TypeError('Datafeed info.intervals must be a nonempty unique array');
 info.intervals.forEach(intervalMilliseconds);return {...info,intervals:[...info.intervals]};
}
export function registerDatafeed(id,feed){if(typeof id!=='string'||!id.trim())throw TypeError('Datafeed id must be nonempty');checkedFeedInfo(feed);if(registry.has(id))throw TypeError('Datafeed '+id+' is already registered');registry.set(id,feed);return id;}
export function unregisterDatafeed(id){return registry.delete(id);}
export function listDatafeeds(){return [...registry.keys()];}
export function resolveDatafeed(input){if(typeof input!=='string')return input;const feed=registry.get(input);if(!feed)throw TypeError('Unknown datafeed '+input);return feed;}
export function dataGaps(rows,interval){const step=intervalMilliseconds(interval),gaps=[];for(let i=1;i<rows.length;i++)if(rows[i].time-rows[i-1].time>step)gaps.push({from:rows[i-1].time+step,to:rows[i].time,missing:Math.max(1,Math.ceil((rows[i].time-rows[i-1].time)/step)-1)});return gaps;}
function historyRows(rows){if(!Array.isArray(rows))throw TypeError('Datafeed history must return Bar[]');const checked=rows.map(checkedCandle);for(let i=1;i<checked.length;i++)if(checked[i].time<=checked[i-1].time)throw RangeError('Datafeed history requires ordered unique timestamps');return checked;}
// This opt-in host adapter never touches the ETH gateway, its journal or recovery.
// A generation owns all async work; old intervals and destroyed hosts cannot write.
export function createDatafeedController(target,{emit=()=>{},now=Date.now}={}){
 let generation=0,unsubscribe,feed,info,interval,rows=[],trades=[],reportedGaps=[],disposed=false;
 const reported=new WeakSet(),normalize=error=>error instanceof Error?error:new Error(String(error?.message||error));
 const report=error=>{error=normalize(error);if(reported.has(error))return;reported.add(error);emit('error',{source:'datafeed',message:error.message,error});};
 function stop(){generation++;if(unsubscribe){const release=unsubscribe;unsubscribe=undefined;try{release();}catch(error){report(error);}}}
 async function runLoad(input,selected,options={}){
  if(disposed)throw Error('Datafeed controller is destroyed');
  const next=resolveDatafeed(input),meta=checkedFeedInfo(next);selected??=meta.intervals[0];if(!meta.intervals.includes(selected))throw RangeError('Datafeed '+meta.symbol+' does not support interval '+selected);
  const ms=intervalMilliseconds(selected),limit=options.limit??300,to=options.to??now(),from=options.from??to-ms*limit;
  if(!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from>to)throw RangeError('Datafeed history requires valid from/to/limit');
  const changingSource=!!feed&&feed!==next;stop();if(changingSource)target.resetWalletFlow?.();const token=generation;feed=next;info=meta;interval=selected;rows=[];trades=[];reportedGaps=[];
  const pendingBars=[],pendingTrades=[];let loading=true;
  target.setData([],meta.symbol,{intervalMs:ms});target.setLoading?.(true);target.setPriceScale?.(meta.priceScale);target.setHistoryNote?.('');target.setTrades?.([]);
  const publishGaps=()=>{emit('gap',{symbol:meta.symbol,interval:selected,gaps:reportedGaps.map(g=>({...g}))});target.setHistoryNote?.(!rows.length?'所选区间暂无 K 线':reportedGaps.length?'部分时段无成交 · '+reportedGaps.length+' 段数据缺口':'');};
  function bar(input){if(disposed||generation!==token)return;try{const value=checkedCandle(input);if(loading){pendingBars.push(value);return;}const last=rows.at(-1);if(last&&value.time<last.time)throw RangeError('Datafeed live bar is older than the current tail');if(last?.time===value.time)rows[rows.length-1]=value;else rows.push(value);target.update(value);if(!last)publishGaps();else if(value.time>last.time){const added=dataGaps([last,value],selected);if(added.length){reportedGaps.push(...added);publishGaps();}}}catch(error){report(error);}}
  function trade(input){if(disposed||generation!==token)return;try{const flow=input&&Object.hasOwn(input,'size'),value=flow?checkedFlowTrade(input):checkedTrades([input])[0];if(loading){pendingTrades.push(value);return;}if(flow){if(typeof target.addWalletTrades!=='function')throw TypeError('Datafeed target does not support walletFlow');target.addWalletTrades([value]);}else{trades.push(value);target.setTrades(trades);}emit('trade',{trade:{...value,labels:value.labels&&[...value.labels],source:value.source&&{...value.source}},historical:false});}catch(error){report(error);}}
  try{
   const release=next.subscribe({interval:selected},bar,trade);if(typeof release!=='function')throw TypeError('Datafeed subscribe must return an unsubscribe function');unsubscribe=release;
   const history=historyRows(await next.history({interval:selected,from,to,limit}));if(disposed||generation!==token)return;
   // Stream updates win over history for equal timestamps. Never fill empty buckets.
   rows=[...new Map([...history,...pendingBars].map(b=>[b.time,b])).values()].sort((a,b)=>a.time-b.time);
   loading=false;target.setData(rows,meta.symbol,{intervalMs:ms});target.setAlertBaseline?.(rows.at(-1)?.close??null);
   for(const value of pendingTrades)trade(value);target.setLoading?.(false);reportedGaps=dataGaps(rows,selected);publishGaps();emit('ready',{info:{...meta,intervals:[...meta.intervals]},interval:selected,count:rows.length});
  }catch(error){if(generation===token&&!disposed){stop();target.setLoading?.(false);target.setHistoryNote?.('数据源暂不可用');}throw error;}
 }
 const load=(...args)=>runLoad(...args).catch(error=>{const normalized=normalize(error);report(normalized);throw normalized;});
 return {load,clear(){stop();feed=info=interval=undefined;rows=[];trades=[];reportedGaps=[];target.setLoading?.(false);},setInterval(selected,options){if(!feed)throw Error('No datafeed selected');return load(feed,selected,options);},get info(){return info&&{...info,intervals:[...info.intervals]};},get interval(){return interval;},get gaps(){return reportedGaps.map(g=>({...g}));},destroy(){disposed=true;stop();}};
}
