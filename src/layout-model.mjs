export function restoreLayout(value,defaults,symbols){
 let saved;try{saved=typeof value==='string'?JSON.parse(value):value;}catch{}
 if(saved?.version!==1)saved=undefined;
 const count=[1,2,4].includes(saved?.layout)?saved.layout:1,syncRange=typeof saved?.syncRange==='boolean'?saved.syncRange:false;
 const cells=Array.from({length:4},(_,i)=>{const fallback=defaults[i]||defaults[0]||{symbol:symbols[0],interval:'1m'},row=saved?.version===1?saved.cells?.[i]:undefined;return {symbol:symbols.includes(row?.symbol)?row.symbol:fallback.symbol,interval:typeof row?.interval==='string'&&/^\d+[smhdw]$/i.test(row.interval)?row.interval:fallback.interval||'1m'};});
 return {version:1,layout:count,syncRange,cells};
}
// Only the cell under user control originates sync. Programmatic target events
// cannot feed back, even when their data/range clamps differ asynchronously.
export function createLayoutSync({entries,applyRange=async(chart,range)=>chart.exec({cmd:'setRange',from:range.from,to:range.to})}){
 let active=0,lastTime,lastRange,syncRange=false,disposed=false;const releases=[];
 return {focus(index){if(active!==index){active=index;lastTime=lastRange=undefined;}},setRangeSync(value){syncRange=!!value;lastRange=undefined;},attach(chart,index){
  const source=()=>!disposed&&index===active&&entries().some(e=>e.chart===chart);
  const crosshair=event=>{if(!source())return;const value=event.detail,time=value?.time??null;if(time!==null&&!Number.isSafeInteger(time)||lastTime===time)return;lastTime=time;for(const peer of entries())if(peer.chart!==chart)peer.chart.inspectTime(time);};
  const range=event=>{if(!syncRange||!source())return;const r=event.detail;if(!r||![r.from,r.to].every(Number.isSafeInteger)||r.to<r.from)return;const key=r.from+':'+r.to;if(key===lastRange)return;lastRange=key;for(const peer of entries())if(peer.chart!==chart)Promise.resolve(applyRange(peer.chart,r)).catch(()=>{});};
  chart.addEventListener('crosshair',crosshair);chart.addEventListener('range',range);const release=()=>{chart.removeEventListener('crosshair',crosshair);chart.removeEventListener('range',range);};releases.push(release);return release;
 },destroy(){disposed=true;releases.splice(0).forEach(fn=>fn());}};
}

// Enter can be synthesized when layout appears under a stationary pointer.
// Only real motion, a press or keyboard focus may change the sync source.
export function attachLayoutFocus(node,focus){
 node.onpointerdown=node.onfocusin=()=>focus();
 node.onpointermove=event=>{if(event.movementX||event.movementY)focus();};
}
