export function drawingBefore(row,until){if(until==null)return true;const points=[row[1],row[2]];if(Array.isArray(row[3]))points.push(...(Array.isArray(row[3][0])?row[3]:[row[3]]));return points.every(p=>p[0]<until);}
let extendedBounds;export function registerDrawingBounds(fn){extendedBounds=fn;}
export const DRAWING_COLORS=['accent','up','down','ink','study-3'];
export const isPosition=kind=>kind==='多头仓位'||kind==='空头仓位';
export function positionSize(side,entry,tp,sl,account=10000,risk=1){
  if(!['long','short'].includes(side)||![entry,tp,sl,account,risk].every(Number.isFinite)||Math.min(entry,tp,sl,account,risk)<=0||risk>100||
    (side==='long'?!(tp>entry&&sl<entry):!(tp<entry&&sl>entry)))return null;
  const loss=Math.abs(entry-sl),reward=Math.abs(tp-entry),quantity=account*risk/100/loss;
  if(!Number.isFinite(quantity)||!Number.isFinite(quantity*entry))return null;
  return {quantity,notional:quantity*entry,riskAmount:account*risk/100,rr:reward/loss,loss,reward};
}
export function initialPosition(kind,point,endTime,priceRange){
  const sign=kind==='多头仓位'?1:-1,delta=Math.max(point[1]*.001,Math.min(priceRange*.15,point[1]*.1));
  return [kind,[...point],[endTime,point[1]],{tp:point[1]+sign*delta*2,sl:point[1]-sign*delta,account:10000,risk:1}];
}
// Interpolate coordinates, not candles: the source bar sequence stays untouched.
export function timeAtFraction(times,index,intervalMs=60000){
  if(!times.length)return NaN;if(times.length===1)return times[0]+index*intervalMs;
  const left=Math.max(0,Math.min(times.length-2,Math.floor(index)));
  return times[left]+(times[left+1]-times[left])*(index-left);
}
export function fractionAtTime(times,time,intervalMs=60000){
  if(times.length<2)return times.length?(time-times[0])/intervalMs:NaN;
  let lo=0,hi=times.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(times[mid]<time)lo=mid+1;else hi=mid;}
  const right=Math.max(1,lo);return right-1+(time-times[right-1])/(times[right]-times[right-1]);
}
export function createCoordinateMap({times,left=0,step,top,bottom,low,high,intervalMs=60000,scale=v=>v,unscale=v=>v}){
  const scaledLow=scale(low),range=scale(high)-scaledLow,height=bottom-top;
  let last=-1;
  // Overlay polylines usually visit exact bars in order. A gap, midpoint or
  // extrapolated time still goes through the same interpolation as drawings.
  function index(time){
    if(last+1<times.length&&times[last+1]===time)return ++last;
    const guess=Math.round((time-times[0])/intervalMs);
    if(guess>=0&&guess<times.length&&times[guess]===time)return last=guess;
    const found=fractionAtTime(times,time,intervalMs);
    last=Math.floor(found);return found;
  }
  return {project:([time,price])=>({x:left+(index(time)+.5)*step,y:bottom-(scale(price)-scaledLow)/range*height}),
    unproject:({x,y})=>[Math.round(timeAtFraction(times,(x-left)/step-.5,intervalMs)),unscale(scaledLow+(bottom-y)/height*range)]};
}
export function rayEndpoint(ax,ay,bx,by,{width,top,bottom}){
  if(Math.abs(bx-ax)<.001)return [ax,by>=ay?bottom:top];
  const edge=bx>=ax?width:0;return [edge,ay+(by-ay)*(edge-ax)/(bx-ax)];
}
export function drawingBounds(row,view){
  const {x,y,width,top,bottom}=view,[kind,a,b,params]=row,ax=x(a[0]),ay=y(a[1]),bx=x(b[0]),by=y(b[1]);
  const box=(left,right,t,b,kind='drawing')=>({left:Math.max(0,left),right:Math.min(width,right),top:Math.max(top,t),bottom:Math.min(bottom,b),kind});
  if(isPosition(kind))return [box(Math.min(ax,bx),Math.max(ax,bx),Math.min(ay,y(params.tp)),Math.max(ay,y(params.tp)),'position-tp'),box(Math.min(ax,bx),Math.max(ax,bx),Math.min(ay,y(params.sl)),Math.max(ay,y(params.sl)),'position-sl')];
  if(row[4]?.hidden||!drawingBefore(row,view.until))return [];
  const extra=extendedBounds?.(row,view);if(extra)return extra;
  if(kind==='水平线')return [box(0,width,ay-4,ay+4)];
  if(kind==='垂直线')return [box(ax-4,ax+4,top,bottom)];
  if(kind==='箭头标记')return [box(ax-12,ax+12,ay-12,ay+12)];
  if(kind==='文字')return [box(ax-3,ax+(view.textWidth?.(params)||String(params).length*8)+6,ay-18,ay+5)];
  if(kind==='平行通道'){const points=[...channelPoints(row,view),{x:x(params[0]),y:y(params[1])}];return [box(Math.min(...points.map(p=>p.x))-4,Math.max(...points.map(p=>p.x))+4,Math.min(...points.map(p=>p.y))-4,Math.max(...points.map(p=>p.y))+4)];}
  if(kind==='斐波那契'||kind==='测量')return [box(Math.min(ax,bx)-5,width,Math.min(ay,by)-20,Math.max(ay,by)+5)];
  if(kind==='箭头')return [box(Math.min(ax,bx)-12,Math.max(ax,bx)+12,Math.min(ay,by)-12,Math.max(ay,by)+12)];
  if(kind==='延长线'){const p=rayEndpoint(ax,ay,bx,by,view),q=rayEndpoint(bx,by,ax,ay,view);return [box(Math.min(p[0],q[0])-4,Math.max(p[0],q[0])+4,Math.min(p[1],q[1])-4,Math.max(p[1],q[1])+4)];}
  if(kind==='射线'){
    const [edge,yy]=rayEndpoint(ax,ay,bx,by,view);
    return [box(Math.min(ax,edge)-4,Math.max(ax,edge)+4,Math.min(ay,yy)-4,Math.max(ay,yy)+4)];
  }
  return [box(Math.min(ax,bx)-5,Math.max(ax,bx)+5,Math.min(ay,by)-5,Math.max(ay,by)+5)];
}

export function constrainPoint(origin,point){const dx=point.x-origin.x,dy=point.y-origin.y,angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4,length=Math.hypot(dx,dy);return {x:origin.x+Math.cos(angle)*length,y:origin.y+Math.sin(angle)*length};}
export function magnetPoint(point,bars,view,radius=12){let best=null,distance=radius;for(const bar of bars)for(const price of [bar.open,bar.high,bar.low,bar.close]){const target={x:view.x(bar.time),y:view.y(price)},d=Math.hypot(point.x-target.x,point.y-target.y);if(d<=distance){distance=d;best=[bar.time,price];}}return best;}
export function channelPoints(row,view){const a={x:view.x(row[1][0]),y:view.y(row[1][1])},b={x:view.x(row[2][0]),y:view.y(row[2][1])},c={x:view.x(row[3][0]),y:view.y(row[3][1])},dx=b.x-a.x,dy=b.y-a.y,t=((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1),ox=c.x-a.x-t*dx,oy=c.y-a.y-t*dy;return [a,b,{x:b.x+ox,y:b.y+oy},{x:a.x+ox,y:a.y+oy}];}
