// The compatibility picker is rarely used; its extra algorithms do not belong
// to first paint. Original public definitions use study-core synchronously.
export function createStudyCache(options={}){
 let cache,input,count,pending;
 const load=()=>pending??=(import('./studies.js').then(module=>{cache=module.createStudyCache(options);if(input)cache.reset(input,count);options.onReady?.();}).catch(error=>{pending=null;options.onError?.(error);}));
 return {reset(bars,n){input=bars;count=n;cache?.reset(bars,n);},update(bars,n,index){input=bars;count=n;cache?.update(bars,n,index);},get(key){if(!cache){load();return;}return cache.get(key);}};
}
