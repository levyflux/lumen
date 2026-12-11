const supported=new Set(['crosshair','bar','trade','range']);
// Each plugin owns a cleanup stack. Failed setup and repeated dispose release
// subscriptions, controls and protection providers as well as canvas layers.
export function createPluginHost({addOverlay,addToolbarButton,on,onError=()=>{}}){
 const active=new Map();let destroyed=false;
 const use=plugin=>{
  if(destroyed)throw Error('Plugin host is destroyed');
  if(!plugin||typeof plugin.id!=='string'||!plugin.id.trim()||typeof plugin.setup!=='function')throw TypeError('Plugin requires id and setup(api)');
  if(active.has(plugin.id))throw TypeError('Plugin '+plugin.id+' is already installed');
  let live=true;const cleanups=new Set();
  function own(release){if(typeof release!=='function')throw TypeError('Plugin resource must return a cleanup');if(!live){release();throw Error('Plugin '+plugin.id+' is disposed');}let held=true;const dispose=()=>{if(!held)return;held=false;cleanups.delete(dispose);release();};cleanups.add(dispose);return dispose;}
  function dispose(){if(!live)return;live=false;active.delete(plugin.id);for(const release of [...cleanups].reverse())try{release();}catch(error){onError(error,plugin.id);}cleanups.clear();}
  const handle={id:plugin.id,dispose};active.set(plugin.id,handle);
  const api={addOverlay:spec=>own(addOverlay(spec,plugin.id)),addMarkers:markers=>own(addOverlay({markers},plugin.id)),on(event,cb){if(!supported.has(event)||typeof cb!=='function')throw TypeError('Plugin '+plugin.id+' invalid event '+event);return own(on(event,cb));},addToolbarButton:spec=>own(addToolbarButton(spec,plugin.id)),dispose};
  try{const cleanup=plugin.setup(api);if(cleanup&&typeof cleanup.then==='function'){Promise.resolve(cleanup).catch(()=>{});throw TypeError('Plugin '+plugin.id+' setup must be synchronous');}if(typeof cleanup==='function')own(cleanup);else if(cleanup&&typeof cleanup.dispose==='function')own(()=>cleanup.dispose());}catch(error){dispose();throw error;}
  return handle;
 };
 return {use,remove(id){const plugin=active.get(id);if(!plugin)return false;plugin.dispose();return true;},list:()=>[...active.keys()],destroy(){destroyed=true;for(const item of [...active.values()])item.dispose();}};
}
