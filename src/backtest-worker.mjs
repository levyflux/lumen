import {loadBuiltinIndicators} from './indicator-registry.mjs';
import {runSweep} from './backtest-sweep.mjs';
self.onmessage=async event=>{try{await loadBuiltinIndicators();const {bars,options}=event.data;const result=await runSweep(bars,{...options,onProgress:value=>self.postMessage({type:'progress',value})});self.postMessage({type:'result',value:result});}catch(error){self.postMessage({type:'error',message:error.message});}};
self.postMessage({type:'ready'});
