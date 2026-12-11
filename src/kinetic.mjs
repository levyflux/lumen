import {zoomWindow} from './chart-series.mjs';
export function decayStep(velocity,dt){const tau=105,decay=Math.exp(-Math.min(64,Math.max(0,dt))/tau);return {velocity:velocity*decay,delta:velocity*tau*(1-decay)};}
export const smoothProgress=t=>1-(1-Math.max(0,Math.min(1,t)))**3;
// Mouse drags stop at release; inertia needs a deliberate accelerating flick.
// Touch swipes may coast at constant brisk velocity. Use a time window rather
// than the final event's interval, which varies with browser event batching.
export function flickVelocity(drag,time){
 const tail=drag.samples.at(-1),head=drag.samples[0],dt=tail.time-head.time;
 if(time-tail.time>70||dt<=0)return 0;
 const velocity=(tail.x-head.x)/dt,speed=Math.abs(velocity),duration=tail.time-drag.startTime;
 if(speed<.9)return 0;
 if(drag.pointerType!=='touch'&&(duration<80||speed<1.4*Math.abs(tail.x-drag.startX)/Math.max(1,duration)))return 0;
 return Math.max(-2,Math.min(2,velocity));
}
export function createKinetic({read,pan,zoom,allowed,request,cancel,now}){
 let frame=0,drag,task,target,direction=0;
 const stop=()=>{cancel(frame);frame=0;task=undefined;target=undefined;direction=0;};
 const tick=time=>{frame=0;if(!allowed()||!task){stop();return;}const s=read();if(task.kind==='zoom'){const p=Math.min(1,(time-task.time)/150),span=task.from+(target-task.from)*smoothProgress(p);zoom(span,task.fraction,task.anchor);if(p>=1){stop();return;}}else{const step=decayStep(task.velocity,time-task.time),delta=Math.max(-task.remaining,Math.min(task.remaining,step.delta));task.remaining-=Math.abs(delta);task.velocity=step.velocity;task.time=time;task.pixels+=delta;const end=Math.max(s.span,Math.min(s.count,Math.round(task.end-task.pixels/task.slot)));pan(end);if(task.remaining<.1||Math.abs(step.velocity)<.015||end===s.span&&delta>0||end===s.count&&delta<0){stop();return;}}frame=request(tick);};
 return {stop,input(kind,x,pointerType='mouse',stamp=now()){if(kind==='stop'){stop();drag=undefined;return;}if(kind==='start'){stop();drag={startX:x,startTime:stamp,pointerType,samples:[{x,time:stamp}]};return;}if(kind==='move'&&drag){const t=stamp;drag.samples.push({x,time:t});while(drag.samples.length>2&&drag.samples[0].time<t-60)drag.samples.shift();return;}if(kind==='end'){const velocity=drag&&flickVelocity(drag,stamp);if(!velocity||!allowed()){drag=undefined;return;}const s=read(),slot=s.width/(s.span+s.margin);task={kind:'pan',time:now(),velocity,pixels:0,end:s.end,slot,remaining:Math.min(120,2*slot)};drag=undefined;frame=request(tick);}},wheel(factor,fraction){if(!allowed())return false;const s=read(),sign=factor>1?1:-1,base=direction===sign&&target!==undefined?target:s.span;cancel(frame);target=zoomWindow({...s,target:base*factor,fraction}).span;direction=sign;task={kind:'zoom',from:s.span,time:now(),fraction,anchor:Math.floor(s.end-s.span+fraction*(s.span+s.margin)+1e-8)};frame=request(tick);return true;},get active(){return !!frame;}};
}
