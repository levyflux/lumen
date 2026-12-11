import {perfMeasure} from './perf-hooks.mjs';
// Small bounded caches. Keys contain drawing inputs, never market-policy state.
export function createMemo(compute){let previous,result;return (key,...args)=>{if(key!==previous){previous=key;result=compute(...args);}return result;};}
export function createTextMeasurer(ctx,limit=512){const entries=new Map();return (text,font=ctx.font,align=ctx.textAlign)=>{const key=font+'|'+align+'|'+text;let m=entries.get(key);if(!m){m=ctx.measureText(text);if(entries.size>=limit)entries.delete(entries.keys().next().value);entries.set(key,m);}return m;};}
const plotTokens='up down axis grid panel line raised ink chip sans accent price-label-ink plot-top study-1 study-2 study-3 study-4 study-5 drawing-ink'.split(' ');

export function createPlotStyle(body,onChange){
 const win=body.ownerDocument.defaultView;
 let snapshot;
 function invalidate(){snapshot=undefined;}
 function changed(){invalidate();onChange();}
 const observer=win.MutationObserver&&new win.MutationObserver(changed);
 // Custom properties inherit across the shadow host and its ancestors.
 if(observer){
  const observed=new Set();
  for(let node=body;node&&!observed.has(node);node=node.parentElement||node.getRootNode()?.host){
   observed.add(node);
   observer.observe(node,{attributes:true,attributeFilter:['class','style','data-theme','data-scheme','data-colors','data-mobile']});
  }
 }
 const media=['(prefers-color-scheme: dark)','(forced-colors: active)','(prefers-contrast: more)','(hover: none)','(prefers-reduced-motion: reduce)'].map(query=>win.matchMedia(query));
 for(const query of media)query.addEventListener('change',changed);
 win.addEventListener('resize',changed);
 return {invalidate,flush(){
  // A synchronous screenshot or tail draw can precede mutation delivery.
  if(observer?.takeRecords?.()?.length)changed();
 },read(){
  if(!snapshot){
   const style=win.getComputedStyle(body),colors=Object.create(null);
   const color=name=>colors[name]??=style.getPropertyValue('--'+name).trim();
   for(const token of plotTokens)color(token);
   const palette=[null,color('study-1'),color('study-2'),color('study-3')];
   snapshot={colors,color,palette,fullPalette:[...palette,color('study-4'),color('study-5')]};
  }
  return snapshot;
 },destroy(){
  observer?.disconnect();
  win.removeEventListener('resize',changed);
  for(const query of media)query.removeEventListener('change',changed);
 }};
}

export function observePlotLegend(root,onChange){
 const legend=root.getElementById('chart-legend'),summary=root.getElementById('study-values');
 const measure=()=>({top:legend.offsetTop,height:legend.offsetHeight,summary:summary.offsetHeight>0});
 let box;
 const win=legend.ownerDocument.defaultView;
 const observer=new win.ResizeObserver(()=>{
  const next=measure(),previous=box;
  box=next;
  if(!previous||previous.top!==next.top||previous.height!==next.height||previous.summary!==next.summary)onChange();
 });
 observer.observe(legend);observer.observe(summary);
 return {read:()=>box??=measure(),invalidate(){box=undefined;},destroy(){observer.disconnect();}};
}

export function createUIRectCache({root,canvas,selector,footer,onChange,viewport}){
 const win=canvas.ownerDocument.defaultView,tracked=new Set(),dimensions={},frameSizes=new Map();
 let dirty=true,rects=[],measuredSize,initialized=false,pending=0;
 // Observer entries can cover different layout passes, especially when the
 // host breakpoint changes. Use them to invalidate both boxes. Only a draw
 // samples their current client sizes, after any pane-height write for canvas.
 function readSize(node,force=false){
  if(!viewport)return;
  let size=frameSizes.get(node);
  // A hidden box can become visible before the observer delivers its next batch.
  if(force||!size||size.width===0||size.height===0){
   size={width:node.clientWidth,height:node.clientHeight};
   frameSizes.set(node,size);
  }
  return size;
 }
 function measure(){
  const origin=canvas.getBoundingClientRect(),elements=[...root.querySelectorAll(selector)];
  const foot=footer?.();if(foot)elements.push(foot);
  if(viewport){
   const next=new Set(elements);
   for(const node of tracked)if(!next.has(node)){resize.unobserve(node);tracked.delete(node);}
   for(const node of next)if(!tracked.has(node)){resize.observe(node);tracked.add(node);}
  }
  if(measuredSize!==null)measuredSize=origin;
  observer.takeRecords?.();
  const next=[];
  for(const node of elements){
   const r=node.getBoundingClientRect();
   if(r.width&&r.height)next.push({left:r.left-origin.left,right:r.right-origin.left,top:r.top-origin.top,bottom:r.bottom-origin.top,kind:node.id==='drawing-selection'?'drawing-toolbar':'legend'});
  }
  const changed=!initialized||next.length!==rects.length||next.some((r,i)=>{const p=rects[i];return r.left!==p.left||r.right!==p.right||r.top!==p.top||r.bottom!==p.bottom||r.kind!==p.kind;});
  if(changed||!viewport)rects=next;
  initialized=true;dirty=false;return changed;
 }
 function refresh(sizeChanged=false){
  if(pending)win.cancelAnimationFrame(pending);
  pending=0;
  if(perfMeasure('uiRects',measure)||sizeChanged===true)onChange();
 }
 function invalidate(){
  dirty=true;
  if(viewport&&initialized&&!pending)pending=win.requestAnimationFrame(refresh);
 }
 function invalidateLayout(beforeDraw=false){
  frameSizes.clear();
  // Host styles can move controls without resizing them. Sample on the next
  // draw, even if its rAF was queued before the observer's refresh.
  if(beforeDraw)initialized=false;
  invalidate();
 }
 function windowResized(){invalidateLayout(true);if(viewport)onChange();}
 const observer=new win.MutationObserver(records=>{
  for(const r of records){
   if(r.target===canvas||r.target.closest?.('#trade-layer,.lumen-effects'))continue;
   if(r.type==='attributes'&&r.oldValue===r.target.getAttribute(r.attributeName))continue;
   const el=r.target.nodeType===3?r.target.parentElement:r.target;
   if(r.attributeName==='class'&&(el?.id==='info'||el?.classList?.contains('series-annualized')))continue;
   if(el?.closest?.('.chart-legend,.pane-study-labels,#history-note,#drawing-selection,#position-settings,#alert-axis-create,#alert-toast,.plot-context-menu,.drawing-flyout,.drawing-text-editor,.chart-tools')||r.type==='childList'&&r.target===canvas.parentElement){
    if(!dirty){invalidate();if(!viewport)onChange();}break;
   }
  }
 });
 const config={subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:['hidden','style','class']};
 observer.observe(canvas.parentElement,config);
 for(const el of root.querySelectorAll('.chart-tools,#drawing-selection,#position-settings,#alert-toast'))observer.observe(el,config);
 const resize=new win.ResizeObserver(entries=>{
  if(viewport){
   let sizeChanged=false;
   for(const {target,contentRect} of entries){
    if(target===canvas||target===viewport||target===root.host){
     const key=target===canvas?'canvas':target===viewport?'viewport':'host';
     const width=Math.round(contentRect.width),height=Math.round(contentRect.height);
     const previous=dimensions[key],drawn=frameSizes.get(target);
     if(previous?.width!==width||previous.height!==height){
      dimensions[key]={width,height};sizeChanged=true;
     }else if(drawn&&(drawn.width!==width||drawn.height!==height)){
      // A draw can sample an intermediate resize that the observer skipped.
      sizeChanged=true;
     }
    }
   }
   if(sizeChanged)frameSizes.clear();
   if(initialized)refresh(sizeChanged);
   else if(sizeChanged)onChange();
   return;
  }
  const first=measuredSize;measuredSize=null;
  if(first&&entries[0].contentRect.width===first.width&&entries[0].contentRect.height===first.height)return;
  dirty=true;onChange();
 });
 resize.observe(canvas);if(viewport){resize.observe(viewport);if(root.host)resize.observe(root.host);}
 win.addEventListener('resize',windowResized);win.addEventListener('scroll',invalidate,true);
 return {invalidate:invalidateLayout,dimensions,readSize,read(force=false){
  // ResizeObserver supplies the settled border boxes after layout. During a
  // plot draw every consumer sees the same snapshot, even as readouts change.
  if(!initialized||(!viewport&&(force||dirty)))perfMeasure('uiRects',measure);
  return rects;
 },destroy(){if(pending)win.cancelAnimationFrame(pending);observer.disconnect();resize.disconnect();tracked.clear();frameSizes.clear();win.removeEventListener('resize',windowResized);win.removeEventListener('scroll',invalidate,true);}};
}
