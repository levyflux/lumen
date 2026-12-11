import {onWorkspaceIdle} from './idle-task.mjs';
// Only this small queue/restore probe joins first paint. No interpreter executes
// until a script exists or the user opens the editor.
export function mountScriptLauncher({root,element,collection,controls,queued}){
 let cancelRestore,api,pending,disposed=false,sequence=0,lastError,restoredScope,chain=Promise.resolve();let storage;try{storage=element.ownerDocument.defaultView.localStorage;}catch{}
 const args={root,element,collection,controls,storage,scope:()=>collection.scope},load=()=>pending??=import('./scripts-api.mjs').then(m=>{if(disposed)throw Error('Chart destroyed');return api=m.createScripts(args);}),run=fn=>{const p=chain.then(load).then(fn);chain=p.catch(()=>{});return p;};
 const methods={connect(host){args.host=host;api?.connect(host);},backtest:key=>run(a=>a.backtest(key)),add(source,options){const id=++sequence,key='script-'+Date.now()+'-'+id;lastError=null;run(a=>a.add(source,options,key)).catch(error=>{if(id===sequence)lastError=error;button.title=error.message;button.textContent='Lumen Script · 错误';});return key;},update:(...x)=>run(a=>a.update(...x)),remove:(...x)=>run(a=>a.remove(...x)),list:()=>api?.list()||[],compile:source=>run(a=>a.compile(source)),analyze:source=>import('./script-compile.mjs').then(m=>m.analyze(source,api,args)),ready:()=>run(a=>{if(lastError){const error=lastError;lastError=null;throw error;}return a.ready();}),open:key=>run(a=>a.open(key)),export:(...x)=>run(a=>a.export(...x)),import:(...x)=>run(a=>a.import(...x)),destroy(){disposed=true;cancelRestore?.();api?.destroy();root.removeEventListener('lumen:script-editor',open);}};
 methods.libraries={list:()=>api?.libraries.list()||[],save:(...x)=>run(a=>a.libraries.save(...x)),remove:(...x)=>run(a=>a.libraries.remove(...x))};
 methods.alerts={list:()=>api?.alerts.list()||[],set:(...x)=>run(a=>a.alerts.set(...x))};
 const button=root.getElementById('script-editor'),open=event=>{const sheet=root.getElementById('mobile-sheet');if(sheet.open)sheet.close();root.querySelector('.indicator-modal')?.close();methods.open(typeof event?.detail?.key==='string'?event.detail.key:undefined).catch(error=>{button.title=error.message;button.textContent='Lumen Script · 错误';});};button.onclick=open;root.addEventListener('lumen:script-editor',open);
 function restore(){if(restoredScope===collection.scope)return;restoredScope=collection.scope;try{if(api||storage?.getItem('lumen.scripts.v1:'+collection.scope))run(a=>a.ready()).catch(()=>{});}catch{}}
 methods.restore=()=>{if(!cancelRestore)restore();};
 if(queued)cancelRestore=onWorkspaceIdle(element.ownerDocument.defaultView,()=>{cancelRestore=undefined;if(!disposed)restore();});
 else restore();
 for(const row of queued||[])run(a=>a.add(row.source,row.inputs,row.key)).catch(error=>{lastError=error;});return methods;
}
