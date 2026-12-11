import {marketError,PROVIDERS,keyFingerprint,waitFor} from './policy.mjs';
import {createLimiter} from './limiter.mjs';
const hosts={twelve:'https://api.twelvedata.com',alpha:'https://www.alphavantage.co',massive:'https://api.massive.com',finnhub:'https://finnhub.io'};
export function createTransport(id,{getKey,fetch:fetcher=globalThis.fetch,now=Date.now,sleep=waitFor,storage,timeout=15000,retries=2}={}){
 const limiters=new Map();
 function limiter(key){const scope=keyFingerprint(key);if(!limiters.has(scope))limiters.set(scope,createLimiter(id,PROVIDERS[id].limits,{now,sleep,storage,scope}));return limiters.get(scope);}
 function jsonError(data){const raw=String(data?.message||data?.error||data?.['Error Message']||data?.Information||data?.Note||''),code=Number(data?.code||0);if(/(?:invalid|unknown|missing).*?(?:key|api)|(?:key|api).*(?:invalid|missing)|apikey.*missing/i.test(raw)||code===401||data?.status==='NOT_AUTHENTICATED')return 'AUTH';if(data?.Information||data?.Note)return /premium|subscription|entitlement/i.test(raw)?'PREMIUM':'QUOTA';if(code===429)return 'QUOTA';if(code===403||data?.status==='NOT_AUTHORIZED'||/NOT_AUTHORIZED|premium|access to this resource|subscription/i.test(raw))return 'PREMIUM';if(data?.status==='error'||data?.status==='ERROR'||data?.error||data?.['Error Message'])return 'DATA';return null;}
 return {async request(path,params={}, {signal}={}){
  const key=getKey?.(id);if(!key)throw marketError('AUTH',id);const bucket=limiter(key);
  for(let attempt=0;;attempt++){
   await bucket.take(signal);if(getKey?.(id)!==key)throw marketError('ABORT',id);if(signal?.aborted)throw marketError('ABORT',id);
   const url=new URL(path,hosts[id]);if(url.origin!==hosts[id])throw marketError('CONFIG',id);
   for(const [k,v]of Object.entries(params))if(v!==undefined)url.searchParams.set(k,String(v));url.searchParams.set(id==='finnhub'?'token':id==='massive'?'apiKey':'apikey',key);
   const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});const timer=setTimeout(abort,timeout);
   let response,data;try{response=await fetcher(url.href,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});try{data=await response.json();}catch{data=null;}}catch{throw marketError(signal?.aborted?'ABORT':'NETWORK',id);}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
   const jsonCode=jsonError(data);let code=response.status===401||jsonCode==='AUTH'?'AUTH':response.status===403?'PREMIUM':response.status===429?'QUOTA':!response.ok?'NETWORK':jsonCode;
   if(!code){if(data===null)throw marketError('DATA',id);return data;}
   if(code==='QUOTA'||code==='RATE'){
    const daily=id==='alpha'&&(data?.Information||data?.Note)||/daily|per day|daily limit|800.*day/i.test(String(data?.message||''));if(daily)throw marketError('QUOTA',id,{retryAt:(Math.floor(now()/86400000)+1)*86400000});
    const header=response.headers?.get?.('retry-after'),seconds=Number(header),date=Date.parse(header||''),delay=Math.max(1000,Number.isFinite(seconds)&&header!==null?seconds*1000:Number.isFinite(date)?date-now():1000*2**attempt),retryAt=now()+delay;
    if(attempt<retries&&delay<=60000){await sleep(delay,signal);continue;}throw marketError(code,id,{retryAt});
   }
   throw marketError(code,id);
  }
 },remaining(){const key=getKey?.(id);return key?limiter(key).remaining():null;}};
}
