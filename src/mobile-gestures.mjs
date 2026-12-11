// CSS-pixel interaction policy. No DOM, timers, datafeed access or render loops.
export const LONG_PRESS_MS=450;
export function offsetPoint(point,bounds,offset=64){return {x:Math.max(bounds.left,Math.min(bounds.right,point.x)),y:Math.max(bounds.top,Math.min(bounds.bottom,point.y-offset))};}
export function longPressReady(start,point,elapsed){return elapsed>=LONG_PRESS_MS&&Math.hypot(point.x-start.x,point.y-start.y)<=8;}
export function swipeDirection(start,end,elapsed){const dx=end.x-start.x,dy=end.y-start.y;return elapsed<=900&&Math.abs(dx)>=48&&Math.abs(dx)>Math.abs(dy)*1.5?(dx<0?1:-1):0;}
export function sheetHeight(viewport,safe=0,ratio=.55){return Math.max(0,Math.min(viewport*.55,viewport*Math.max(.25,Math.min(.55,ratio)))-Math.max(0,safe));}
export function createTouchState(){let start,mode='idle';return {get mode(){return mode;},start(point,drawing=false){start={...point};mode=drawing?'draw':'pending';},move(point,elapsed){if(mode==='pending')mode=longPressReady(start,point,elapsed)?'inspect':Math.hypot(point.x-start.x,point.y-start.y)>8?'pan':'pending';return mode;},hold(point,elapsed){if(mode==='pending'&&longPressReady(start,point,elapsed))mode='inspect';return mode;},cancel(){mode='idle';start=null;},release(){const result=mode;mode='idle';start=null;return result;}};}
