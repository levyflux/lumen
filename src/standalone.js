import {bindLanguage as bindStandaloneLanguage} from './ui-i18n.mjs';
let showReadoutMessage=message=>{document.getElementById('info').textContent=message;};
(async () => {
  const embedded=location.hash==='#embed' && parent!==window;
  // Localize the parsed page before the asynchronous WASM initialization.
  // Keep the same writer so later changes can recover each node's source text.
  let translate,onChange;
  const unbind=bindStandaloneLanguage(document.body,fn=>{translate=fn;onChange?.(fn);});
  function bindWorkspaceLanguage(body,listener){onChange=listener;listener(translate);return unbind;}
  let engine;
  if(!embedded){
    const bytes=Uint8Array.from(atob('WASM_BASE64'),c=>c.charCodeAt(0));
    const {instance}=await WebAssembly.instantiate(bytes);
    engine=instance.exports;
  }
  // Same-origin iframe functions can share definitions without serializing code.
  const externalDefinitions=window.frameElement?.lumenIndicatorDefinitions;
  if(embedded&&externalDefinitions){
    let imported=new Set();
    window.lumenSyncIndicators=()=>{
      const definitions=externalDefinitions(),ids=new Set(definitions.map(d=>d.id));
      for(const id of imported)if(!ids.has(id))unregisterIndicator(id);
      for(const def of definitions){const existing=listIndicators().find(d=>d.id===def.id);if(existing!==def){if(existing)unregisterIndicator(def.id);registerIndicator(def);}if(window.frameElement?.lumenIndicatorIsBuiltin?.(def.id))markBuiltinIndicator(def.id);}
      imported=ids;
    };
    window.lumenSyncIndicators();
  }
  const workspace=mountWorkspace({
    embedded,engine,bindWorkspaceLanguage,drawingScope:embedded?new URLSearchParams(location.search).get('drawingScope'):null
  });
  showReadoutMessage=workspace.showReadoutMessage;
  if(!embedded)return;
  const {data}=workspace;
  window.addEventListener('message',event=>{
    if(event.source===parent && event.origin===location.origin)data.apply(event.data);
  });
  window.lumenApplyTail=message=>data.tail(message,true);
  const capabilities={type:'lumen:ready',candleDeltas:true,tailBridge:true};
  const mounted=window.frameElement?.lumenOnLoad?.(capabilities,snapshot=>{
    data.apply(structuredClone(snapshot,{transfer:[snapshot.times.buffer,snapshot.values.buffer]}));
  });
  if(!mounted){
    parent.postMessage(capabilities,location.origin);
    window.addEventListener('load',()=>data.showEmpty(),{once:true});
  }
})().catch(error=>showReadoutMessage('图表加载失败 · '+error.message));
