import {parseMarketImportCore} from './import.mjs';
self.onmessage=async e=>{try{
 const {rows,...summary}=await parseMarketImportCore(e.data.input,{...e.data.options,onProgress:progress=>self.postMessage({progress})});
 // Transfer one buffer, not a million structured-cloned objects on the UI thread.
 const packed=new Float64Array(rows.length*6);for(let i=0;i<rows.length;i++){const b=rows[i];packed.set([b.time,b.open,b.high,b.low,b.close,b.volume],i*6);}
 self.postMessage({result:summary,packed},[packed.buffer]);
}catch(error){self.postMessage({error:error?.name==='MarketProviderError'?error.code:'DATA'});}};
