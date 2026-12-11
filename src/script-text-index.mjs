// Per-frame spatial lookup. Coordinates/rectangles stay owned by the current
// frame; no stale viewport cache or object mutation can bypass protection.
export function createScriptTextIndex(rects=[],cell=64){const buckets=new Map(),boxes=[];let checks=0;
 const bounds=r=>[Math.floor(r.left/cell),Math.floor(r.right/cell),Math.floor(r.top/cell),Math.floor(r.bottom/cell)];
 function add(r){if(![r.left,r.right,r.top,r.bottom].every(Number.isFinite))return;const id=boxes.push(r)-1,[l,h,t,b]=bounds(r);if((h-l+1)*(b-t+1)>4096){global.push(id);return;}for(let x=l;x<=h;x++)for(let y=t;y<=b;y++){const key=x+':'+y;let a=buckets.get(key);if(!a)buckets.set(key,a=[]);a.push(id);}}
 const global=[],overlap=(r,id)=>{checks++;const b=boxes[id];return r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top;};
 function intersects(r){for(const id of global)if(overlap(r,id))return true;const [l,h,t,b]=bounds(r);if((h-l+1)*(b-t+1)>4096)return boxes.some((_,id)=>overlap(r,id));for(let x=l;x<=h;x++)for(let y=t;y<=b;y++){const a=buckets.get(x+':'+y);if(a)for(const id of a)if(overlap(r,id))return true;}return false;}
 for(const r of rects)add(r);return {add,intersects,get checks(){return checks;}};
}
