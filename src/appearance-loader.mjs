// Optional settings/rendering are loaded only on use or a saved per-chart record.
export function createAppearanceBridge(args){
 let api,pending,closed=false;const key='lumen.chart-appearance.v2:'+args.scope;
 const load=()=>pending??=import('./chart-appearance.mjs').then(m=>{if(closed)return;return api=m.mountChartAppearance({...args,key});});
 let saved=false;try{saved=!!args.canvas.ownerDocument.defaultView.localStorage.getItem(key);}catch{}
 if(saved)load();
 return {get view(){return api?.view;},get ready(){return pending||Promise.resolve();},apply:options=>load().then(a=>a?.applyOptions(options)),open:()=>load().then(a=>a?.open()),destroy(){closed=true;api?.destroy();}};
}
