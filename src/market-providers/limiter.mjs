import {marketError,waitFor} from './policy.mjs';
// Serial reservation, independent token buckets + UTC daily counter. Stored
// counters are re-read before each reservation so remounts do not reset quotas.
export function createLimiter(id,limits,{now=Date.now,sleep=waitFor,storage,scope='default'}={}){
 const key='lumen.providers.quota.v1:'+id+':'+scope,periods=[['second',1000],['minute',60000]].filter(([n])=>limits[n]);let state,queue=Promise.resolve();
 function read(){try{const v=JSON.parse(storage?.getItem(key)||'null');if(v&&v.version===1)state=v;}catch{}const t=now(),day=Math.floor(t/86400000);state??={version:1,day,used:0,buckets:{}};if(state.day!==day){state.day=day;state.used=0;}state.windows??={};for(const [n,period]of periods){const b=state.buckets?.[n],cap=limits[n];state.buckets??={};state.buckets[n]={tokens:Math.min(cap,b&&Number.isFinite(b.tokens)&&Number.isFinite(b.at)?Math.max(0,b.tokens)+(Math.max(0,t-b.at))*cap/period:cap),at:t};state.windows[n]=(Array.isArray(state.windows[n])?state.windows[n]:[]).filter(at=>Number.isFinite(at)&&at>t-period&&at<=t);}return t;}
 function save(){try{storage?.setItem(key,JSON.stringify(state));}catch{}}
 async function acquire(signal){while(true){if(signal?.aborted)throw marketError('ABORT',id);const t=read();if(limits.day&&state.used>=limits.day)throw marketError('QUOTA',id,{retryAt:(state.day+1)*86400000});let delay=0;for(const [n,period]of periods){delay=Math.max(delay,(1-state.buckets[n].tokens)*period/limits[n]);if(state.windows[n].length>=limits[n])delay=Math.max(delay,state.windows[n][state.windows[n].length-limits[n]]+period-t);}if(delay>0){await sleep(Math.ceil(delay),signal);continue;}for(const [n]of periods){state.buckets[n].tokens--;state.windows[n].push(t);}state.used++;save();return;}}
 return {take(signal){const p=queue.then(()=>acquire(signal));queue=p.catch(()=>{});return p;},remaining(){read();return {day:limits.day?Math.max(0,limits.day-state.used):null,resetAt:(state.day+1)*86400000};}};
}
