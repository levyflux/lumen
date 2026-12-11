// Serializable Playwright callback. The public Chart facade exposes element,
// not the internal workspace's protectedRects() method.
export function scriptProtectedRects(kind){
 const rects=globalThis.chart?.element?.shadowRoot?.querySelector('#plot')?.lumenView?.protectedRects;
 if(kind)return Array.isArray(rects)&&rects.some(r=>r.kind===kind);
 if(!Array.isArray(rects))throw Error('Chart plot protected-rectangle diagnostics are not ready');
 return rects;
}

export function assertScriptProtection(rects){
 const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 const keyInfo=rects.filter(r=>['legend','last-price-band','recent-candle','price','price-tag','crosshair-price','crosshair-time','time','drawing-toolbar'].includes(r.kind));
 const check=(ok,message,o,p)=>{if(!ok)throw Error(message+' '+JSON.stringify({objectKind:o.objectKind,objectId:o.objectId,role:o.role,layer:o.layer,rect:{left:o.left,right:o.right,top:o.top,bottom:o.bottom},protected:p}));};
 for(const o of rects.filter(r=>['script-object','script-table'].includes(r.kind))){
  check(['text','geometry'].includes(o.role),'script object lacks render classification',o);
  if(o.role==='geometry')check(o.layer==='below-price'&&['line','box'].includes(o.objectKind),'geometry must render under price series',o);
  else for(const p of keyInfo)check(!overlaps(o,p),'script text covers protected information',o,p);
 }
}
