// Keep the comparison separate from the mutable detail handed to DOM listeners.
export function createViewEvents(emit){
  let lastFrom,lastTo,lastCount,lastInterval,crosshairTime,lastPrice,lastX,lastY;
  function onPublicRange(from,to,count,intervalMs){
    if(from===lastFrom&&to===lastTo&&count===lastCount&&intervalMs===lastInterval)return;
    lastFrom=from;lastTo=to;lastCount=count;lastInterval=intervalMs;
    emit('range',{from,to,count,intervalMs});
  }
  function onPublicCrosshair(time,price,x,y){
    if(time===crosshairTime&&price===lastPrice&&x===lastX&&y===lastY)return;
    crosshairTime=time;lastPrice=price;lastX=x;lastY=y;
    emit('crosshair',time===null?null:{time,price,x,y});
  }
  return {onPublicRange,onPublicCrosshair};
}
