export const ease=t=>1-(1-Math.max(0,Math.min(1,t)))**3;
export const motionAllowed=(options,reduced)=>options.animations!==false&&!reduced;
export function markerStyle(trades,mobile,threshold,enabled=true,overflow=false){const whale=enabled&&!overflow&&trades.some(t=>Number.isFinite(t.usd)&&t.usd>=threshold);return {size:whale?(mobile?26:30):(mobile?22:24),pad:enabled&&!overflow?(whale?18:8):0,whale};}
const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
export function haloSafe(face,pad,rects,bounds){const box={left:face.left-pad,right:face.right+pad,top:face.top-pad,bottom:face.bottom+pad};return box.left>=0&&box.right<=bounds.width&&box.top>=bounds.top&&box.bottom<=bounds.bottom&&!rects.some(r=>intersects(box,r));}
export function safeTrail(a,b,rects){
 // Segment/expanded rectangle intersection (Liang–Barsky), not a loose diagonal bbox.
 if(Math.hypot(b.x-a.x,b.y-a.y)>160)return false;
 return !rects.some(r=>{let lo=0,hi=1;for(const [p,q]of [[a.x-b.x,a.x-r.left+1],[b.x-a.x,r.right+1-a.x],[a.y-b.y,a.y-r.top+1],[b.y-a.y,r.bottom+1-a.y]]){if(!p){if(q<0)return false;continue;}const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;}return true;});
}
export function priceFlash(){let previous,state;return {observe(value,time){if(!Number.isFinite(value))return;if(previous!==undefined&&previous!==value)state={direction:value>previous?'up':'down',start:time,value};previous=value;},reset(){previous=state=undefined;},at(time){if(!state)return null;const t=(time-state.start)/500;return t>=0&&t<1?{...state,progress:ease(t),alpha:1-ease(t)}:null;}};}
export function arrivalTracker(){let known=new Set(),latest=-Infinity,initialized=false,pending=new Set();const key=t=>[t.time,t.walletId||t.wallet,t.side,t.tx||t.source?.url,t.logIndex,t.price,t.quantity].join('|');return {key,ingest(rows){for(const t of rows){const id=key(t);if(initialized&&!known.has(id)&&t.time>=latest)pending.add(id);known.add(id);}latest=Math.max(latest,rows.at(-1)?.time??-Infinity);initialized=true;},get hasPending(){return pending.size>0;},take(){const out=pending;pending=new Set();return out;},reset(){known.clear();pending.clear();latest=-Infinity;initialized=false;}};}

export function columnPieces(box,rects){let parts=[box];for(const r of rects){if(r.right<=box.left||r.left>=box.right)continue;parts=parts.flatMap(p=>r.bottom<=p.top||r.top>=p.bottom?[p]:[...(r.top>p.top?[{...p,bottom:r.top}]:[]),...(r.bottom<p.bottom?[{...p,top:r.bottom}]:[])]);}return parts;}
