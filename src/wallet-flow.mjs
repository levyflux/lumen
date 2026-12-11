import {tradeSource} from './data-validation.mjs';
const fail=message=>{throw TypeError('WalletFlow: '+message);};
const same=(a,b)=>!!b&&['time','price','size','side','wallet','chain','tx','logIndex','id','usd','walletId','avatar'].every(k=>a[k]===b[k])&&a.labels.length===b.labels.length&&a.labels.every((v,i)=>v===b.labels[i])&&a.source?.url===b.source?.url&&a.source?.label===b.source?.label;
const copy=t=>({...t,labels:[...t.labels],source:t.source&&{...t.source}});
export function checkedFlowTrade(input){
 if(!input||typeof input!=='object')fail('trade must be an object');
 const {time,price,size,side,wallet,usd,tx,chain,logIndex,id}=input;
 if(!Number.isSafeInteger(time)||Math.abs(time)>8.64e15)fail('time must be UTC milliseconds');
 if(!Number.isFinite(price)||price<=0||!Number.isFinite(size)||size<0)fail('price > 0 and size >= 0 must be finite');
 if(!['buy','sell'].includes(side)||typeof wallet!=='string'||!wallet.trim())fail('side and wallet are required');
 if(usd!==undefined&&(!Number.isFinite(usd)||usd<0))fail('usd must be finite and nonnegative');
 for(const [name,value] of [['chain',chain],['tx',tx]])if(value!==undefined&&(typeof value!=='string'||!value.trim()))fail(name+' must be text');
 if(logIndex!==undefined&&(!Number.isSafeInteger(logIndex)||logIndex<0))fail('logIndex must be a nonnegative integer');
 if(id!==undefined&&!(typeof id==='string'&&id.trim()||Number.isSafeInteger(id)))fail('id must be a string or safe integer');
 if(input.labels!==undefined&&(!Array.isArray(input.labels)||input.labels.some(l=>typeof l!=='string'||!l.trim())))fail('labels must be text[]');
 for(const key of ['walletId','avatar','avatarUrl','image'])if(input[key]!==undefined&&typeof input[key]!=='string')fail(key+' must be text');
 const result={time,price,size,side,wallet:wallet.trim(),chain:chain?.trim()||'unspecified',labels:[...new Set((input.labels||[]).map(l=>l.trim()))]};
 for(const key of ['usd','tx','logIndex','id','avatar','walletId'])if(input[key]!==undefined)result[key]=input[key];
 if(result.avatar===undefined&&(input.avatarUrl||input.image))result.avatar=input.avatarUrl||input.image;
 if(input.source!==undefined){result.source=tradeSource(input.source);if(!result.source)fail('source must be labelled HTTPS');}
 return result;
}
export function flowTradeKey(t){
 const discriminator=t.logIndex!==undefined?['log',t.logIndex]:t.id!==undefined?['id',t.id]:null;
 return JSON.stringify(discriminator?[t.chain,t.tx||'',...discriminator]:[t.chain,t.tx||'',t.time,t.wallet,t.side,t.price,t.size]);
}
export function tradeUsd(t,options){if(t.usd!==undefined)return t.usd;if(options.quoteIsUsd){const n=t.price*t.size;return Number.isFinite(n)?n:null;}return null;}
export function flowGroups(t,options){const groups=new Set(t.labels);const usd=tradeUsd(t,options);if(usd!==null&&usd>=options.whaleUsd)groups.add('whale');else groups.delete('whale');if(options.watched.includes(t.walletId||t.wallet)||options.watched.includes(t.wallet))groups.add('watched');return [...groups];}
const defaults={enabled:false,unit:'usd',quoteIsUsd:false,whaleUsd:100000,watched:[]};
function optionsChecked(input){const o=Object.fromEntries(Object.keys(defaults).map(k=>[k,input[k]??defaults[k]]));if(typeof o.enabled!=='boolean'||typeof o.quoteIsUsd!=='boolean'||!['usd','base'].includes(o.unit)||!Number.isFinite(o.whaleUsd)||o.whaleUsd<0||!Array.isArray(o.watched)||o.watched.some(w=>typeof w!=='string'))fail('invalid enabled/unit/quoteIsUsd/whaleUsd/watched options');return {...o,watched:[...o.watched]};}
function filterChecked(input){const f={group:'all',label:'',minUsd:0,...input};if(!['all','whale','watched','custom'].includes(f.group)||typeof f.label!=='string'||!Number.isFinite(f.minUsd)||f.minUsd<0)fail('invalid group/label/minUsd filter');return f;}
export function filterFlowTrade(t,filter,options){const groups=flowGroups(t,options),usd=tradeUsd(t,options);if(filter.minUsd>0&&(usd===null||usd<filter.minUsd))return false;if(filter.group==='all')return true;if(filter.group==='custom')return filter.label?groups.includes(filter.label):t.labels.some(l=>!['whale','watched'].includes(l));return groups.includes(filter.group);}
export function aggregateWalletFlow(trades,times,intervalMs,{unit='usd',quoteIsUsd=false}={}){
 const length=times.length,net=new Float64Array(length),cumulative=new Float64Array(length),buys=new Uint32Array(length),sells=new Uint32Array(length),unknown=new Uint32Array(length);let bar=0;
 for(const t of trades){while(bar+1<length&&times[bar+1]<=t.time)bar++;if(!length||t.time<times[bar]||t.time>=times[bar]+intervalMs)continue;
  (t.side==='buy'?buys:sells)[bar]++;const value=unit==='base'?t.size:tradeUsd(t,{quoteIsUsd});if(value===null){unknown[bar]++;continue;}net[bar]+=(t.side==='buy'?1:-1)*value;
 }
 let sum=0;for(let i=0;i<length;i++){sum+=net[i];cumulative[i]=sum;}return {net,cumulative,buys,sells,unknown};
}
function storageDefault(){try{return globalThis.localStorage;}catch{}}
export function createWalletFlow({scope='chart',options={},storage=storageDefault(),onChange=()=>{}}={}){
 const key='lumen.wallet-flow.v1:'+scope;let config=optionsChecked(options),filter=filterChecked({}),rows=[],records=new Map(),revision=0,cachedFilter,cachedAggregate,enabledChosen=options.enabled!==undefined;
 try{const saved=JSON.parse(storage?.getItem(key)||'null');if(saved?.version===1)filter=filterChecked(saved.filter);}catch{}
 function changed(){revision++;cachedFilter=cachedAggregate=null;onChange();}
 function filtered(){return cachedFilter??=(rows.filter(t=>filterFlowTrade(t,filter,config)));}
 function replace(input,append){
  if(!Array.isArray(input))fail('trades must be an array');const checked=input.map(checkedFlowTrade);
  if(append){const added=[],batch=new Set();for(const t of checked){const id=flowTradeKey(t);if(!records.has(id)&&!batch.has(id)){batch.add(id);added.push([id,t]);}}if(!added.length)return 0;
   for(const [id,t] of added)records.set(id,t);const next=added.map(([,t])=>t);const ordered=next.every((t,i)=>!i||t.time>=next[i-1].time);if(ordered&&(!rows.length||next[0].time>=rows.at(-1).time))rows.push(...next);else rows=[...rows,...next].sort((a,b)=>a.time-b.time);
   if(!enabledChosen)config.enabled=true;changed();return added.length;
  }
  const next=new Map();for(const t of checked){const id=flowTradeKey(t);if(!next.has(id))next.set(id,same(t,records.get(id))?records.get(id):t);}
  if(next.size===records.size&&[...next].every(([id,t])=>records.get(id)===t))return 0;
  const added=[...next.keys()].filter(id=>!records.has(id)).length;records=next;rows=[...records.values()].sort((a,b)=>a.time-b.time);if(input.length&&!enabledChosen)config.enabled=true;changed();return added;
 }
 return {addTrades:input=>replace(input,true),replaceTrades:input=>replace(input,false),clear(){if(rows.length){records.clear();rows=[];changed();}},
  list:()=>rows.map(copy),filtered:()=>filtered().map(copy),get count(){return rows.length;},get revision(){return revision;},get options(){return {...config,watched:[...config.watched]};},get filter(){return {...filter};},
  setFilter(next){const value=filterChecked({...filter,...next});if(JSON.stringify(value)===JSON.stringify(filter))return;filter=value;try{storage?.setItem(key,JSON.stringify({version:1,filter}));}catch{}changed();},
  configure(next){const checked=optionsChecked({...config,...next});if(next.enabled!==undefined)enabledChosen=true;config=checked;changed();},setWatched(watched){config=optionsChecked({...config,watched});changed();},
  markerTrades(){return filtered().map(t=>({time:t.time,price:t.price,amount:t.size,usd:tradeUsd(t,config),side:t.side,wallet:t.wallet,walletId:t.walletId||t.chain+':'+t.wallet,_caseSensitive:!(/^(ethereum|evm|eip155:)/i.test(t.chain)),avatar:t.avatar,source:t.source,tx:t.tx,chain:t.chain,logIndex:t.logIndex}));},
  labels(){return [...new Set(rows.flatMap(t=>t.labels).filter(l=>!['whale','watched'].includes(l)))].sort();},
  aggregate(times,intervalMs,identity=times){const key=[revision,identity,times.length,times[0],times.at(-1),intervalMs];if(cachedAggregate&&key.every((v,i)=>Object.is(v,cachedAggregate.key[i])))return cachedAggregate.value;const value=aggregateWalletFlow(filtered(),times,intervalMs,config);cachedAggregate={key,value};return value;}
 };
}
