// Canvas callbacks return exact CSS-pixel bounds for wallet-portrait protection.
export function sessionHighlight({hour=8,duration=2,color='accent'}={}){
 return {id:'utc-session',setup(api){
  let visible=true;
  const overlay={draw(ctx,view){
   if(!visible)return [];
   const day=86400000,rects=[];ctx.fillStyle=view.color(color)||color;ctx.globalAlpha=.08;
   for(let time=Math.floor(view.from/day)*day+hour*3600000;time<view.to;time+=day){
    const a=view.project([time,view.high]),b=view.project([time+duration*3600000,view.low]);
    const left=Math.max(0,a.x),right=Math.min(view.width,b.x);if(right<=left)continue;
    ctx.fillRect(left,view.top,right-left,view.bottom-view.top);ctx.globalAlpha=.7;const label='UTC '+hour+':00';if(right-left>ctx.measureText(label).width+8)ctx.fillText(label,left+4,view.top+42);ctx.globalAlpha=.08;
    rects.push({left,right,top:view.top,bottom:view.bottom,kind:'plugin-session'});
   }
   return rects;
  }};
  let release=api.addOverlay(overlay);
  api.addToolbarButton({label:'UTC session',onClick(){visible=!visible;release();release=api.addOverlay(overlay);}});
  return ()=>release();
 }};
}
export function eventMarkers(markers){return {id:'event-markers',setup(api){api.addMarkers(markers);}};}
