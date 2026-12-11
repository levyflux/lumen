import {rectsOverlap} from './protected-rects.mjs';
// All coordinates are CSS pixels relative to the candle canvas. Never cover a
// protected zone just to show a preview; the click/receipt path remains available.
export function placeHoverCard({width,height,bounds,protectedRects=[],latestY,gap=8}){
 const left=bounds.left+gap,right=left+width;
 if(width<=0||height<=0||right>bounds.right-gap)return null;
 const legendFloor=Math.max(bounds.top,...protectedRects.filter(r=>r.kind==='legend'&&r.left<right&&r.right>left&&r.top<=bounds.top+32).map(r=>r.bottom));
 const top=Math.max(bounds.top+gap,legendFloor+gap),bottom=bounds.bottom-gap-height;
 const preferBottom=Number.isFinite(latestY)&&latestY<bounds.top+(bounds.bottom-bounds.top)/2;
 const candidates=preferBottom?[[bottom,'bottom-left'],[top,'top-left']]:[[top,'top-left'],[bottom,'bottom-left']];
 for(const [y,anchor] of candidates){
  const box={left,right,top:y,bottom:y+height};
  if(box.top>=bounds.top+gap&&box.bottom<=bounds.bottom-gap&&!protectedRects.some(r=>rectsOverlap(box,r,2)))return {box,anchor};
 }
 return null;
}
