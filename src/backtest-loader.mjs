// Keep a stable callable API without loading the feature at mount. Cancellation
// also invalidates requests waiting for the chunk, not just an active Worker.
export function deferredBacktest(load){
 let pending,api,sequence=0,cleared=0,closed=false;
 const aborted=()=>Object.assign(Error('Backtest cancelled'),{name:'AbortError'});
 const get=()=>pending??=(Promise.resolve().then(load).then(value=>{if(closed){value.destroy();throw aborted();}return api=value;}).catch(error=>{pending=undefined;throw closed?aborted():error;}));
 const call=(name,args,work=false)=>{const token=work?++sequence:sequence,epoch=cleared;if(closed)return Promise.reject(aborted());return get().then(value=>{if(closed||work&&token!==sequence||name==='show'&&epoch!==cleared)throw aborted();return value[name](...args);});};
 const backtest=Object.assign(options=>call('run',[options],true),Object.fromEntries(['show','register','strategies','present'].map(name=>[name,(...args)=>call(name,args)])),{sweep:options=>call('sweep',[options],true),cancel(){sequence++;api?.cancel();},clear(){sequence++;cleared++;api?.clear();}});
 return {backtest,destroy(){closed=true;sequence++;api?.destroy();}};
}
