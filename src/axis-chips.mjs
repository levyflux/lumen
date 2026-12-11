// Layout only: values and trade data are never rounded or moved by this pass.
export function resolveAxisChips(items,{left,right,top,bottom,gap=2}){
 if(items.length===1){
  const item=items[0],height=item.height||18,y=Math.max(top,Math.min(bottom-height,item.y-height/2));
  if(Number.isFinite(y))return y+height<=bottom?[{...item,index:0,left,right,top:y,bottom:y+height}]:[];
 }
 const placed=[];
 const ordered=items.map((item,index)=>({...item,index}));
 ordered.sort((a,b)=>(b.priority||0)-(a.priority||0));
 for(const item of ordered){
  const height=item.height||18,ideal=Math.max(top,Math.min(bottom-height,item.y-height/2));
  let nearest,distance=Infinity;
  // A free interval begins or ends at a boundary of the axis or a placed
  // label. Visit in the same priority/tie order without sorting candidates.
  for(let k=0;k<3+2*placed.length;k++){
   const neighbour=k>=3?placed[(k-3)>>1]:null;
   const y=k===0?ideal:k===1?top:k===2?bottom-height:k%2?neighbour.bottom+gap:neighbour.top-gap-height;
   if(!(y>=top&&y+height<=bottom))continue;
   const delta=Math.abs(y-ideal);
   if(nearest!==undefined&&!(delta<distance))continue;
   let free=true;
   for(const p of placed)if(y+height+gap>p.top&&y<p.bottom+gap){free=false;break;}
   if(free){nearest=y;distance=delta;if(delta===0)break;}
  }
  if(nearest!==undefined)placed.push({...item,left,right,top:nearest,bottom:nearest+height});
 }
 return placed;
}
export function barCountdown(open,interval,now=Date.now()){
 if(!Number.isFinite(open)||!Number.isFinite(interval)||interval<=0||interval>=86400000)return null;
 const seconds=Math.max(0,Math.ceil((open+interval-now)/1000));
 // Future bars are not an active market clock; recorded/closed bars show 00:00.
 if(now<open||seconds===0)return null;
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
export function paintAxisChips(ctx,chips,{formatPrice,ink,font}){
 if(!chips.length)return;ctx.save();if(ctx.font!==font)ctx.font=font;ctx.textAlign='right';
 for(const chip of chips){ctx.fillStyle=chip.color;ctx.beginPath();ctx.roundRect(chip.left,chip.top,chip.right-chip.left,chip.bottom-chip.top,3);ctx.fill();ctx.fillStyle=chip.textColor||ink;ctx.fillText(chip.text??formatPrice(chip.value),chip.right-4,chip.top+13,chip.right-chip.left-8);if(chip.countdown)ctx.fillText(chip.countdown,chip.right-4,chip.top+26,chip.right-chip.left-8);}
 ctx.restore();
}
export function paintAxisChip(ctx,chip,options){paintAxisChips(ctx,[chip],options);}
export const majorPriceTick=(value,step)=>step>0&&Math.abs(value/(step*5)-Math.round(value/(step*5)))<1e-7;
export function timeLabelX(x,width,textWidth){const half=Math.min(Math.max(0,width-6),textWidth)/2+3;return Math.max(half,Math.min(width-half,x));}
// Compare scalar inputs without serializing the whole chip list each frame.
export function createAxisLayoutCache(layout=resolveAxisChips){
 const fields=['kind','id','priority','y','value','text','color','textColor','height','countdown','series'],edges=['left','right','top','bottom','gap'];let previous,bounds,result;
 const cached=(items,area)=>{let same=!!previous&&previous.length===items.length;if(same)for(const k of edges)if(bounds[k]!==area[k]){same=false;break;}if(same)for(let i=0;i<items.length&&same;i++)for(const k of fields)if(!Object.is(items[i][k],previous[i][k])){same=false;break;}if(!same){previous=items.map(item=>({...item}));bounds={...area};result=layout(items,area);}return result;};
 return cached;
}
