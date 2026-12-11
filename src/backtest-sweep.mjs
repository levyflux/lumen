import {runBacktestAsync,abortError} from './backtest-engine.mjs';
export function sweepGrid(grid){if(!grid||typeof grid!=='object'||Array.isArray(grid))throw TypeError('Sweep grid must be an object');const keys=Object.keys(grid);if(keys.length<1||keys.length>2)throw RangeError('Sweep supports one or two parameter dimensions');let total=1;for(const key of keys){if(['__proto__','constructor','prototype'].includes(key)||!Array.isArray(grid[key])||!grid[key].length||grid[key].some(v=>!['number','string','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v)))throw TypeError('Invalid sweep grid '+key);total*=grid[key].length;}if(!Number.isSafeInteger(total))throw RangeError('Sweep grid is too large');return {keys,total};}
export async function runSweep(bars,options={}){const {keys,total}=sweepGrid(options.grid),cells=[];for(let index=0;index<total;index++){if(options.signal?.aborted)throw abortError();const params={...options.params,[keys[0]]:options.grid[keys[0]][Math.floor(index/(keys[1]?options.grid[keys[1]].length:1))]};if(keys[1])params[keys[1]]=options.grid[keys[1]][index%options.grid[keys[1]].length];if((options.strategy===undefined||options.strategy==='EMA_CROSS')&&(params.fast??9)>=(params.slow??21))cells.push({params,valid:false,reason:'EMA_CROSS 需要 fast < slow',stats:null});else{const result=await runBacktestAsync(bars,{...options,params,onProgress:undefined});cells.push({params,stats:result.stats});}options.onProgress?.({completed:index+1,total});await new Promise(r=>setTimeout(r,0));}return {keys,grid:options.grid,cells,total};}
// User closures cannot be cloned into a Worker. Named bundled strategies can;
// other trusted JS strategies use the same cancellable, yielding main runner.
export function sweepWithWorker(bars,options={},environment=globalThis){
 const supported=typeof options.strategy!=='function'&&(!options.strategy||options.strategy==='EMA_CROSS')&&environment.Worker&&environment.Blob&&environment.URL?.createObjectURL;
 if(!supported)return runSweep(bars,options).then(result=>({...result,execution:'cooperative'}));
 return new Promise((resolve,reject)=>{
  let worker,url,timer,settled=false,started=false;const signal=options.signal;
  const clean=()=>{clearTimeout(timer);worker?.terminate();if(url)environment.URL.revokeObjectURL(url);signal?.removeEventListener?.('abort',cancel);};
  const cancel=()=>{if(settled)return;settled=true;clean();reject(abortError());};
  const fallback=()=>{if(settled)return;clean();settled=true;if(signal?.aborted){reject(abortError());return;}runSweep(bars,options).then(r=>resolve({...r,execution:'cooperative'}),reject);};
  try{
   if(signal?.aborted){cancel();return;}
   const source='import '+JSON.stringify((typeof __DIRECT_ONLY__!=='undefined'&&!__DIRECT_ONLY__?new URL('./direct-backtest-worker.mjs',document.baseURI):new URL('./direct-backtest-worker.mjs',import.meta.url)).href)+';';url=environment.URL.createObjectURL(new environment.Blob([source],{type:'text/javascript'}));worker=new environment.Worker(url,{type:'module'});
   timer=setTimeout(fallback,5000);worker.onmessage=event=>{if(settled)return;const m=event.data;if(m.type==='ready'){clearTimeout(timer);started=true;const {onProgress,signal,...serial}=options;worker.postMessage({bars,options:serial});}else if(m.type==='progress')options.onProgress?.(m.value);else if(m.type==='result'){settled=true;clean();resolve({...m.value,execution:'worker'});}else if(m.type==='error'){settled=true;clean();reject(Error(m.message));}};
   worker.onerror=event=>{event.preventDefault?.();if(!started)fallback();else{settled=true;clean();reject(Error(event.message||'Sweep worker failed'));}};signal?.addEventListener?.('abort',cancel,{once:true});
  }catch{fallback();}
 });
}
