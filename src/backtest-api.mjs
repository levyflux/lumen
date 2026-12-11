import {loadBuiltinIndicators} from './indicator-registry.mjs';
import {builtinStrategies,runBacktestAsync,abortError} from './backtest-engine.mjs';
import {sweepWithWorker} from './backtest-sweep.mjs';
import {mountBacktestPanel} from './backtest-panel.mjs';
export function createBacktestAPI({chart,snapshot,closed,panelFactory=mountBacktestPanel}){
 const strategies=new Map(Object.entries(builtinStrategies));let job=0,abort,panel,destroyed=false;
 const view=()=>panel??=panelFactory({chart,run,sweep,cancel});
 function cancel(notify=true){job++;abort?.abort();if(notify)panel?.error(abortError());}
 function resolve(options){const strategy=typeof options.strategy==='string'?strategies.get(options.strategy):options.strategy;if(options.strategy&&typeof strategy!=='function')throw TypeError('Unknown strategy '+options.strategy);return {...options,strategy:typeof options.strategy==='string'&&Object.hasOwn(builtinStrategies,options.strategy)?options.strategy:strategy??'EMA_CROSS'};}
 async function execute(options,sweepMode){if(destroyed||closed())throw Error('Chart is destroyed');cancel(false);const id=job;abort=new AbortController();const controller=abort,signal=controller.signal;const forward=()=>controller.abort();options.signal?.addEventListener('abort',forward,{once:true});if(options.signal?.aborted)abort.abort();
  try{await chart.ready;await loadBuiltinIndicators();if(signal.aborted)throw abortError();const data=snapshot(),args={intervalMs:data.intervalMs,volumeBasis:data.volumeBasis,...resolve(options),signal,onProgress:value=>{if(job===id)view().progress(value);options.onProgress?.(value);}};view().progress(sweepMode?{completed:0,total:0}:0);
   const result=await (sweepMode?sweepWithWorker(data.rows,args):runBacktestAsync(data.rows,args));if(signal.aborted||destroyed||closed()||job!==id)throw abortError();if(sweepMode)view().sweepResult(result,args);else await view().result(result,args,data.rows);if(signal.aborted||destroyed||closed()||job!==id)throw abortError();chart.element.dispatchEvent(new chart.element.ownerDocument.defaultView.CustomEvent(sweepMode?'sweep':'backtest',{detail:result}));return result;
  }catch(error){if(!destroyed&&job===id)view().error(error);throw error;}finally{options.signal?.removeEventListener('abort',forward);}
 }
 const onHistory=event=>{if(event.detail?.historical){cancel(false);panel?.clear();}};chart.element.addEventListener('bar',onHistory);
 const run=(options={})=>execute(options,false),sweep=(options={})=>execute(options,true);
 return {async present(result,rows){if(destroyed||closed())throw Error('Chart destroyed');cancel(false);await view().result(result,{strategy:result.strategy},rows);chart.element.dispatchEvent(new chart.element.ownerDocument.defaultView.CustomEvent('backtest',{detail:result}));return result;},run,sweep,cancel,show(){view().show();},clear(){cancel(false);panel?.clear();},register(id,fn){if(!/^[a-z][\w.-]*$/i.test(id)||typeof fn!=='function'||strategies.has(id))throw TypeError('Strategy requires a new id and function');strategies.set(id,fn);return id;},strategies:()=>[...strategies.keys()],destroy(){destroyed=true;cancel(false);chart.element.removeEventListener('bar',onHistory);panel?.destroy();}};
}
