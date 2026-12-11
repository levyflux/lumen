// Test-only pure rules; never relax a bar assertion unless a source-tail rollover
// was actually observed between the two snapshots.
export function sameBarOrOneRollover(actual,expected,before,after){
 if(!Number.isFinite(actual)||!Number.isFinite(expected))return false;
 if(actual===expected)return true;
 const interval=before.intervalMs,countDelta=after.count-before.count,first=v=>v.barTimes?.[0]??v.defaultFirstTime;
 return interval>0&&after.intervalMs===interval&&Math.abs(actual-expected)===interval&&after.defaultLastTime-before.defaultLastTime===interval&&[0,1].includes(countDelta)&&[0,interval].includes(first(after)-first(before));
}
export function walletCandidateBars(trades,times,interval){
 const counts=new Map();for(const t of trades){if(!Number.isFinite(t.time))continue;let lo=0,hi=times.length;while(lo<hi){const mid=(lo+hi)>>1;if(times[mid]<=t.time)lo=mid+1;else hi=mid;}const i=lo-1;if(i>=0&&t.time<times[i]+interval)counts.set(i,(counts.get(i)||0)+1);}
 return [...counts].map(([index,count])=>({index,count,time:times[index]})).sort((a,b)=>(a.index>=times.length-3)-(b.index>=times.length-3)||a.count-b.count||Math.abs(a.index-(times.length-1)/2)-Math.abs(b.index-(times.length-1)/2));
}
// Rounded spans can equal the destination before the 150ms kinetic task ends.
// Require a 200ms unchanged destination before issuing another wheel gesture.
export const WHEEL_QUIET_MS=200;
export function wheelSpan(span,direction,count){return Math.max(Math.min(10,count),Math.min(count,Math.round(span*(direction<0?.87:1.15))));}
export function wheelPathTo(span,target,count){const queue=[{span,path:[]}],seen=new Set([span]);for(let i=0;i<queue.length;i++){const node=queue[i];if(node.span===target)return node.path;for(const direction of [-1,1]){const next=wheelSpan(node.span,direction,count);if(!seen.has(next)){seen.add(next);queue.push({span:next,path:[...node.path,direction]});}}}return null;}
