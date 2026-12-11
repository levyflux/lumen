// Host launcher: the watchlist itself loads only on an explicit user action.
export function installWatchlistLauncher({entries,dock,toolbar,scope='workspace'}){
 const doc=toolbar.ownerDocument,button=doc.createElement('button');button.type='button';button.textContent='自选';button.dataset.watchlistOpen='';button.setAttribute('aria-expanded','false');toolbar.append(button);
 const responsive=doc.createElement('style');responsive.textContent='@media(max-width:800px){[data-watchlist-open]{display:none!important}}';doc.head.append(responsive);
 let instance,pending,disposed=false;
 async function open(restore=false){try{if(!instance){pending??=import('../lib/watchlist.mjs');const {mountWatchlist}=await pending;if(disposed)return;instance=mountWatchlist({entries,dock,button,scope});instance.setOpen(true);}else if(!restore)instance.toggle();}catch{pending=null;button.textContent='自选 · 重试';}}
 button.onclick=()=>open();
 const transfer=doc.createElement('button');transfer.type='button';transfer.textContent='自选导入/导出';transfer.onclick=()=>entries[0]?.chart.watchlist?.open();toolbar.append(transfer);
 const plugins=entries.map((entry,i)=>entry.chart.plugins.use({id:'watchlist-launcher-'+i,setup(api){api.addToolbarButton({label:'自选',onClick:()=>open()});api.addToolbarButton({label:'自选导入/导出',onClick:()=>entry.chart.watchlist?.open()});}}));
 try{if(doc.defaultView.localStorage.getItem('lumen.watchlist.v1:'+scope)==='open')doc.defaultView.requestAnimationFrame(()=>open(true));}catch{}
 return {open,destroy(){disposed=true;instance?.destroy();transfer.remove();button.remove();responsive.remove();plugins.forEach(p=>p.dispose());}};
}
