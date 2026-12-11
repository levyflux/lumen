const overlap=(a,b,gap=2)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function placeDrawingToolbar({selection,bounds,width,height=28,protectedRects=[]}){
 width=Math.min(width,bounds.right-bounds.left-8);if(width<=0||height>bounds.bottom-bounds.top)return null;
 const xs=[(selection.left+selection.right-width)/2,bounds.left+4,bounds.right-width-4],ys=[selection.top-height-6,selection.bottom+6,bounds.top+4,bounds.bottom-height-4,...protectedRects.flatMap(r=>[r.top-height-3,r.bottom+3])];
 // Resolve in CSS pixels before collision checks and before comparing inline styles.
 const minX=Math.ceil(bounds.left+4),maxX=Math.floor(bounds.right-width-4);
 const minY=Math.ceil(bounds.top),maxY=Math.floor(bounds.bottom-height);
 if(minX>maxX||minY>maxY)return null;
 for(const requestedY of ys)for(const requestedX of xs){const left=clamp(Math.round(requestedX),minX,maxX),top=clamp(Math.round(requestedY),minY,maxY),box={left,right:left+width,top,bottom:top+height};if(!protectedRects.some(r=>overlap(box,r)))return box;}
 return null;
}
export function placeDrawingFlyout({button,parent,width,height,bounds,legends=[]}){
 if(width>bounds.right-bounds.left||height>bounds.bottom-bounds.top)return null;
 const left=clamp(button.right-parent.left+4,bounds.left,bounds.right-width),preferred=clamp(button.top-parent.top,bounds.top,bounds.bottom-height),ys=[preferred,...legends.map(r=>r.bottom+4),bounds.bottom-height];
 for(const y of ys){const top=clamp(y,bounds.top,bounds.bottom-height),box={left,right:left+width,top,bottom:top+height};if(!legends.some(r=>overlap(box,r)))return box;}
 // A very narrow plot may require the other side of the legend, still inside.
 const alternative=clamp(Math.max(...legends.map(r=>r.right+4),left),bounds.left,bounds.right-width),box={left:alternative,right:alternative+width,top:preferred,bottom:preferred+height};return legends.some(r=>overlap(box,r))?null:box;
}

// Observe only while a flyout is open. Absolutely positioned pane legends do
// not enlarge .chart-legend's box, so collect the actual visible rows too.
export function watchDrawingFlyout({root,menu,parent,button,canvas,getView,onBlocked}){
 const win=canvas.ownerDocument.defaultView,watched=new Set();let raf=0,closed=false,previous;
 const schedule=()=>{if(!closed&&!raf)raf=win.requestAnimationFrame(()=>{raf=0;if(!update())onBlocked();});};
 const resize=new win.ResizeObserver(schedule),mutation=new win.MutationObserver(schedule);
 resize.observe(parent);
 for(const node of root.querySelectorAll('.chart-legend,.pane-study-labels'))mutation.observe(node,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','style','class']});
 function update(){
  if(closed)return false;
  const origin=parent.getBoundingClientRect(),size=menu.getBoundingClientRect(),legends=[];
  for(const node of root.querySelectorAll('.chart-legend,.legend-row')){
   if(!watched.has(node)){watched.add(node);resize.observe(node);}
   const r=node.getBoundingClientRect();if(!r.width||!r.height||win.getComputedStyle(node).visibility==='hidden')continue;
   legends.push({left:r.left-origin.left,right:r.right-origin.left,top:r.top-origin.top,bottom:r.bottom-origin.top});
  }
  const box=placeDrawingFlyout({button:button.getBoundingClientRect(),parent:origin,width:size.width,height:size.height,bounds:{left:0,right:getView()?.width||canvas.clientWidth,top:0,bottom:canvas.clientHeight},legends});
  if(!box)return false;
  for(const key of ['left','top'])if(!previous||previous[key]!==box[key])menu.style[key]=box[key]+'px';
  previous=box;return true;
 }
 return {update,destroy(){closed=true;win.cancelAnimationFrame(raf);resize.disconnect();mutation.disconnect();watched.clear();}};
}
