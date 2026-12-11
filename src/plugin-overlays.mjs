const point=p=>Array.isArray(p)&&p.length===2&&Number.isSafeInteger(p[0])&&Number.isFinite(p[1]);
function rectChecked(rect){if(!rect||![rect.left,rect.top,rect.right,rect.bottom].every(Number.isFinite)||rect.right<rect.left||rect.bottom<rect.top)throw TypeError('Plugin protected rect requires finite ordered bounds');return rect;}
export function validateOverlay(spec){
 if(!spec||typeof spec!=='object'||!['draw','lines','zones','markers'].some(k=>spec[k]!==undefined))throw TypeError('Overlay requires draw, lines, zones or markers');
 if(spec.draw!==undefined&&typeof spec.draw!=='function')throw TypeError('Overlay draw must be a function');
 if(spec.protectedRects!==undefined&&typeof spec.protectedRects!=='function'&&!Array.isArray(spec.protectedRects))throw TypeError('Overlay protectedRects must be an array or function');
 for(const kind of ['lines','zones','markers'])if(spec[kind]!==undefined){
  if(!Array.isArray(spec[kind]))throw TypeError('Overlay '+kind+' must be an array');
  for(const item of spec[kind]){
   if(kind==='markers'?!point([item?.time,item?.price]):!point(item?.from)||!point(item?.to))throw TypeError('Overlay '+kind+' requires (time, price) anchors');
   if(item.label!==undefined&&typeof item.label!=='string')throw TypeError('Overlay label must be text');
   if(item.color!==undefined&&typeof item.color!=='string')throw TypeError('Overlay color must be text');
   if(item.opacity!==undefined&&(!Number.isFinite(item.opacity)||item.opacity<0||item.opacity>1))throw TypeError('Overlay opacity must be between 0 and 1');
   if(item.size!==undefined&&(!Number.isFinite(item.size)||item.size<1)||item.width!==undefined&&(!Number.isFinite(item.width)||item.width<=0))throw TypeError('Overlay size/width must be positive');
  }
 }
 return spec;
}
export function drawPluginOverlay(ctx,spec,view){
 const rects=[],ink=value=>view.color(value||'accent')||value||'#7CC4FF';
 const add=box=>{rectChecked(box);const clipped={...box,left:Math.max(0,box.left),right:Math.min(view.width,box.right),top:Math.max(view.top,box.top),bottom:Math.min(view.bottom,box.bottom)};if(clipped.left<clipped.right&&clipped.top<clipped.bottom)rects.push(clipped);};
 ctx.save();
 try{
  ctx.beginPath();ctx.rect(0,view.top,view.width,view.bottom-view.top);ctx.clip();
  for(const zone of spec.zones||[]){const a=view.project(zone.from),b=view.project(zone.to),box={left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),top:Math.min(a.y,b.y),bottom:Math.max(a.y,b.y),kind:'plugin-zone'};ctx.fillStyle=ink(zone.color);ctx.globalAlpha=zone.opacity??.12;ctx.fillRect(box.left,box.top,box.right-box.left,box.bottom-box.top);ctx.globalAlpha=1;add(box);}
  for(const line of spec.lines||[]){const a=view.project(line.from),b=view.project(line.to),pad=(line.width??1.5)/2+2;ctx.strokeStyle=ink(line.color);ctx.lineWidth=line.width??1.5;ctx.setLineDash(line.dashed?[4,4]:[]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();add({left:Math.min(a.x,b.x)-pad,right:Math.max(a.x,b.x)+pad,top:Math.min(a.y,b.y)-pad,bottom:Math.max(a.y,b.y)+pad,kind:'plugin-line'});}
  ctx.setLineDash([]);ctx.font='11px '+(view.color('sans')||'sans-serif');
  for(const marker of spec.markers||[]){const p=view.project([marker.time,marker.price]),r=(marker.size??8)/2,label=marker.label||'';ctx.fillStyle=ink(marker.color);ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();if(label){ctx.textAlign='left';ctx.fillText(label,p.x+r+4,p.y+4);}add({left:p.x-r-2,right:p.x+r+6+(label?ctx.measureText(label).width:0),top:p.y-Math.max(r,9)-2,bottom:p.y+Math.max(r,5)+2,kind:'plugin-marker'});}
  if(spec.draw){
   const result=spec.draw(ctx,view),declared=typeof spec.protectedRects==='function'?spec.protectedRects(view):spec.protectedRects;
   // Custom code that omits bounds protects the whole price pane, never leaving
   // wallet portraits on top of unknown application pixels.
   for(const box of result??declared??[{left:0,right:view.width,top:view.top,bottom:view.bottom}])add({...box,kind:box.kind||'plugin-custom'});
  }
  return rects;
 }finally{ctx.restore();}
}
export function createOverlayLayer({registry,schedule,onError=()=>{}}){
 let sequence=0,rects=[],releases=[];const layers=new Map();
 function sync(next){rects=next;if(releases.length!==rects.length){releases.forEach(fn=>fn());releases=rects.map((_,i)=>registry.register('plugin:'+i,()=>rects[i]));}}
 return {add(input,owner='custom'){const spec=validateOverlay(input),id=++sequence;layers.set(id,{spec,owner});schedule();let live=true;return ()=>{if(live){live=false;layers.delete(id);sync([]);schedule();}};},
  draw(ctx,view){const next=[];for(const {spec,owner} of layers.values())try{next.push(...drawPluginOverlay(ctx,spec,view));}catch(error){next.push({left:0,right:view.width,top:view.top,bottom:view.bottom,kind:'plugin-error'});onError(error,owner);}sync(next);return next;},
  get count(){return layers.size;},destroy(){layers.clear();sync([]);}
 };
}
