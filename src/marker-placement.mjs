import {perfMeasure} from './perf-hooks.mjs';
import {rectsOverlap} from './protected-rects.mjs';
export {rectsOverlap,createProtectedRectRegistry} from './protected-rects.mjs';
function contains(bounds,box){return box.left>=bounds.left&&box.right<=bounds.right&&box.top>=bounds.top&&box.bottom<=bounds.bottom;}
function union(rects){return {left:Math.min(...rects.map(r=>r.left)),right:Math.max(...rects.map(r=>r.right)),top:Math.min(...rects.map(r=>r.top)),bottom:Math.max(...rects.map(r=>r.bottom))};}
export function placeMarkers(...args){return perfMeasure('placement',()=>place(...args));}
function place(markers,{bounds,edgeBounds,protectedRects=[],candleRects=[],slotWidth}){
  const placed=[],occupied=[];
  const safe=(box,area)=>contains(area,box)&&!protectedRects.some(r=>rectsOverlap(box,r,2))&&!occupied.some(r=>rectsOverlap(box,r));
  for(const marker of markers){
    const {size,x:anchorX,wickY,side,pillWidth=0,key,stackIndex=0,overflow=false,preferredNudge=0}=marker,buy=side==='buy';
    let result;
    // The fan may prefer either adjacent slot; every candidate stays within ±1 slot.
    const nudges=[...new Set([Math.max(-slotWidth,Math.min(slotWidth,preferredNudge)),0,-slotWidth,slotWidth])];
    for(const dx of marker.forceEdge?[]:nudges){
      for(const extra of [0,size*.5,size,size*1.5,size*2]){
        const fw=overflow?Math.max(18,pillWidth):size,fh=overflow?16:size;
        const x=anchorX+dx,y=wickY+(buy?1:-1)*(fh/2+8+stackIndex*(size+2)+extra);
        const face={left:x-fw/2,right:x+fw/2,top:y-fh/2,bottom:y+fh/2};
        const from=buy?face.top:face.bottom,targetY=Number.isFinite(marker.tradeY)?marker.tradeY:wickY;
        const vx=anchorX-x,vy=targetY-from,length=Math.hypot(vx,vy),ratio=Math.min(1,(stackIndex?1:14)/(length||1));
        const stem=overflow?null:{x,from,toX:x+vx*ratio,to:from+vy*ratio};
        const stemBox=stem?{left:Math.min(x,stem.toX)-.5,right:Math.max(x,stem.toX)+.5,top:Math.min(from,stem.to),bottom:Math.max(from,stem.to)}:face;
        for(const flip of [false,true]){
          const pill=!overflow&&pillWidth?{left:flip?face.left-3-pillWidth:face.right+3,right:flip?face.left-3:face.right+3+pillWidth,top:face.top+1,bottom:face.top+15}:null;
          const badge=!overflow?{left:face.right-12,right:face.right,top:face.bottom-12,bottom:face.bottom}:null;
          const glow=marker.effectPad?{left:face.left-marker.effectPad,right:face.right+marker.effectPad,top:face.top-marker.effectPad,bottom:face.bottom+marker.effectPad}:face;
          const box=union([glow,stemBox,...(pill?[pill]:[])]);
          if(safe(box,bounds)&&!candleRects.some(r=>rectsOverlap(glow,r,2)||pill&&rectsOverlap(pill,r,2))){result={key,mode:overflow?'overflow':'avatar',x,y,size:fw,height:fh,flip,box,face,pill,badge,stem};break;}
        }
        if(result)break;
      }
      if(result)break;
    }
    if(!result){
      const textWidth=Math.max(10,marker.edgeWidth||pillWidth),height=10,y=edgeBounds.top+(buy?18:6);
      const tickX=Math.max(edgeBounds.left+1,Math.min(edgeBounds.right-1,anchorX));
      const tick={left:tickX-1,right:tickX+1,top:y-3,bottom:y+3};
      for(const flip of [false,true]){
        const pill={left:flip?tickX-4-textWidth:tickX+4,right:flip?tickX-4:tickX+4+textWidth,top:y-height/2,bottom:y+height/2};
        const box=union([tick,pill]);
        if(safe(box,edgeBounds)){result={key,mode:'edge',x:(box.left+box.right)/2,y,size:box.right-box.left,height,box,tickX,tickOffset:tick.left-box.left,pillOffset:pill.left-box.left};break;}
      }
      // Fail closed if a caller reserves the complete axis as well as the plot.
      if(!result)result={key,mode:'edge',hidden:true,reason:'no-safe-axis-space'};
    }
    placed.push(result);if(!result.hidden)occupied.push(result.box);
  }
  // Portraits win. Add labels only after every portrait/count/stem is placed;
  // a label can never push a neighbouring avatar into a collapsed edge tick.
  const candidates=new Map(markers.map(marker=>[marker.key,marker]));
  for(const result of placed){const marker=candidates.get(result.key);if(result.hidden||result.mode!=='avatar'||!marker.labelWidth)continue;
    const {face}=result,width=marker.labelWidth,top=result.y-7,bottom=result.y+7;
    const right={left:face.right+4,right:face.right+4+width,top,bottom},left={left:face.left-4-width,right:face.left-4,top,bottom};
    for(const box of result.pill?(result.flip?[right,left]:[left,right]):[right,left]){const combined=union([result.box,box]);if(contains(bounds,combined)&&!protectedRects.some(r=>rectsOverlap(combined,r,2))&&!candleRects.some(r=>rectsOverlap(box,r,2))&&!occupied.some(r=>r!==result.box&&rectsOverlap(combined,r))){const at=occupied.indexOf(result.box);result.labelBox=box;result.box=combined;occupied[at]=combined;break;}}
  }
  return placed;
}
