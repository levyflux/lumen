export function checkedAgentBridge(options){
 if(options===undefined)return null;
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['origin','readOnly','id'].includes(k)))throw TypeError('agentBridge requires origin/readOnly/id');
 if(options.readOnly!==undefined&&typeof options.readOnly!=='boolean')throw TypeError('agentBridge.readOnly must be boolean');
 if(options.id!==undefined&&(typeof options.id!=='string'||!options.id||options.id.length>200))throw TypeError('agentBridge.id must be a nonempty string');
 const origins=Object.hasOwn(options,'origin')?options.origin:[];if(!Array.isArray(origins)||origins.some(origin=>{try{return typeof origin!=='string'||!/^https?:/.test(origin)||new URL(origin).origin!==origin;}catch{return true;}}))throw TypeError('agentBridge.origin requires exact http(s) origins; no wildcard');
 return {...options,origin:[...new Set(origins)]};
}
export function attachAgentBridge({window:win,options,id,exec,closed}){
 if(!options?.origin.length)return ()=>{};
 const listener=async event=>{
  const d=event.data;if(!options.origin.includes(event.origin)||!event.source||typeof event.source.postMessage!=='function'||d?.type!=='lumen:agent'||d.chart!==id||typeof d.id!=='string'||d.id.length>128)return;
  const result=await exec(d.command);if(!closed())event.source.postMessage({type:'lumen:agent:result',chart:id,id:d.id,result},event.origin);
 };
 win.addEventListener('message',listener);return ()=>win.removeEventListener('message',listener);
}
