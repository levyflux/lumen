// Only hidden editors are deferred. Their models, drawing and public APIs stay
// synchronous. Import failure leaves the model intact and offers a local retry.
export function mountDeferredUI({root,menu,load,mount,args}){
 let instance,pending,disposed=false;
 async function ensure(){
  if(disposed||instance)return instance;if(pending)return pending;
  root.setAttribute('aria-busy','true');root.textContent='正在载入…';
  pending=(async()=>{try{const module=await load();if(disposed)return;root.replaceChildren();instance=module[mount]({...args,root});return instance;}
   catch(error){if(!disposed){root.replaceChildren();const message=root.ownerDocument.createElement('span');message.setAttribute('role','alert');message.textContent='组件载入失败 · ';const retry=root.ownerDocument.createElement('button');retry.type='button';retry.textContent='重试';retry.onclick=()=>{ensure();};root.append(message,retry);}}
   finally{pending=null;if(!disposed)root.setAttribute('aria-busy','false');}})();return pending;
 }
 const onToggle=()=>{if(menu.open)ensure();};menu.addEventListener('toggle',onToggle);if(menu.open)ensure();
 return {load:ensure,refresh(){instance?.refresh();},destroy(){disposed=true;menu.removeEventListener('toggle',onToggle);instance?.destroy?.();}};
}
