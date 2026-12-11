const overlaps=(a,b)=>a.left<b.right+2&&a.right>b.left-2&&a.top<b.bottom+2&&a.bottom>b.top-2;
// Backtest glyphs are simulated events, never wallet trades or receipt targets.
// Their emitted bounds join the existing plugin protection registry before the
// wallet pass. Unplaceable glyphs are omitted, never painted over key labels.
export function placeBacktestEvents(events,view,protectedRects){
 const placed=[],avoid=protectedRects.filter(r=>r.kind!=='backtest-event');
 for(const event of events){if(event.time<view.from||event.time>=view.to)continue;const p=view.project([event.time,event.price]);let box;
  for(const offset of [14,28,42])for(const dx of [0,-view.step,view.step]){if(box)continue;const y=p.y+(event.side==='buy'?offset:-offset),x=p.x+dx,candidate={left:x-13,right:x+13,top:y-7,bottom:y+7,kind:'backtest-event'};if(candidate.left>=0&&candidate.right<=view.width&&candidate.top>=view.top&&candidate.bottom<=view.bottom&&!avoid.some(r=>overlaps(candidate,r))){box=candidate;avoid.push(box);placed.push({event,box,x,y});}}
 }
 return placed;
}
