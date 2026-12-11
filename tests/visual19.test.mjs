import test from 'node:test';
import assert from 'node:assert/strict';
import {snapPixel,boundaryWeight} from '../src/pixel-grid.mjs';
import {DESIGN,designCSS} from '../src/design-tokens.mjs';
import {ICONS,iconSVG} from '../src/icons.mjs';
import {avatarURL,loadAvatarImage} from '../src/avatar-image.mjs';
import {checkedTrades} from '../src/data-validation.mjs';
import {checkedFlowTrade} from '../src/wallet-flow.mjs';
import {decayStep,smoothProgress,createKinetic} from '../src/kinetic.mjs';
import {zoomWindow,timeAxisTicks} from '../src/chart-series.mjs';
import {columnPieces} from '../src/effects-model.mjs';
test('canonical theme uses four-pixel spacing, declared scales/palette, and consistent stroke icons',()=>{
 assert.deepEqual([DESIGN.axis,DESIGN.legend,DESIGN.toolbar,DESIGN.title],[11,12,13,14]);assert.equal(DESIGN.up,'#089981');assert.equal(DESIGN.down,'#f23645');assert.ok(parseInt(DESIGN.grid.slice(-2),16)/255<=.06);for(let i=1;i<=9;i++)assert.ok(designCSS().includes('--space-'+i+':'+i*4+'px'));for(const name of Object.keys(ICONS)){const svg=iconSVG(name);assert.match(svg,/stroke-width="1.5"/);assert.match(svg,/width="18"/);assert.ok(!svg.includes('undefined'));}
});
test('pixel snapping aligns both physical edges at DPR 1/1.25/1.5/2/3 and remains within half a device pixel',()=>{
 for(const d of [1,1.25,1.5,2,3])for(const width of [1,1.5,2])for(const x of [0,.3,1,1.5,17.3]){const s=snapPixel(x,d,width),n=Math.max(1,Math.round(width*d));assert.ok(Math.abs(s-x)<=.50001/d);for(const edge of [s*d-n/2,s*d+n/2])assert.ok(Math.abs(edge-Math.round(edge))<1e-9);}
 assert.equal(boundaryWeight(Date.UTC(2026,0,1,12)),600);assert.equal(boundaryWeight(Date.UTC(2026,0,1,12,1)),400);const start=Date.UTC(2026,0,1,11,20),step=700/120;const marks=timeAxisTicks(start,start+120*60000,700,t=>(t-start)/60000,i=>i*step);assert.ok(marks.some(m=>m.time%3600000===0));
});
test('image aliases preserve real wallet identity and image loader uses anonymous CORS before src with generated fallback on error',()=>{
 const record={time:1,wallet:'A',side:'buy',price:1,amount:1,avatarUrl:'/portrait.svg'},flow={...record,size:1,image:'/portrait.svg'};assert.equal(checkedTrades([record])[0].avatar,'/portrait.svg');assert.equal(checkedFlowTrade(flow).avatar,'/portrait.svg');assert.equal(avatarURL('javascript:alert(1)','https://example.test/'),'');assert.equal(avatarURL('https://u:p@x.test/a.png','https://example.test/'),'');assert.equal(avatarURL('/image.svg','https://example.test/'),'https://example.test/image.svg');
 const classes=new Set(),node={isConnected:true,dataset:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},ownerDocument:{baseURI:'https://example.test/'},append(img){this.image=img;}},steps=[];class Image{set crossOrigin(v){steps.push(['cors',v]);}set src(v){steps.push(['src',v]);}remove(){steps.push(['removed']);}}const image=loadAvatarImage(node,'/a.svg',Image);assert.deepEqual(steps.slice(0,2),[['cors','anonymous'],['src','https://example.test/a.svg']]);image.onload();assert.ok(classes.has('has-image'));image.onerror();assert.equal(node.dataset.avatarImage,'fallback');assert.ok(!classes.has('has-image'));assert.deepEqual(steps.at(-1),['removed']);
});
test('kinetic decay is frame-rate independent, sign-preserving and convergent; zoom anchor stays within a slot',()=>{
 let v=.5,dx=0;for(let i=0;i<10;i++){const r=decayStep(v,16);dx+=r.delta;v=r.velocity;}const total=decayStep(.5,64),next=decayStep(total.velocity,64),last=decayStep(next.velocity,32);assert.ok(Math.abs(dx-total.delta-next.delta-last.delta)<1e-9);assert.ok(v>0&&v<.12);assert.equal(smoothProgress(0),0);assert.equal(smoothProgress(1),1);
 for(const fraction of [.05,.5,.95])for(const span of [30,90,300]){const s={count:1000,end:600,span,margin:3},a=Math.floor(s.end-span+fraction*(span+3)),z=zoomWindow({...s,fraction,target:span*.87});assert.ok(Math.abs(Math.floor(z.end-z.span+fraction*(z.span+3))-a)<=1);}
});
test('kinetic controller stops on input, honors bounds/reduced motion, and wheel reversal moves in the requested direction',()=>{
 let state={count:1000,end:600,span:90,width:900,margin:3},time=0,seq=0,allowed=true;const callbacks=new Map(),api=createKinetic({read:()=>state,pan:end=>state={...state,end},zoom:(span,fraction,anchor)=>{const next=zoomWindow({...state,target:span,fraction});state={...state,...next};},allowed:()=>allowed,request:fn=>{callbacks.set(++seq,fn);return seq;},cancel:id=>callbacks.delete(id),now:()=>time});const tick=t=>{time=t;const held=[...callbacks.values()];callbacks.clear();held.forEach(fn=>fn(time));};api.wheel(.87,.4);tick(160);assert.ok(state.span<90);const before=state.span;api.wheel(1.15,.4);tick(320);assert.ok(state.span>before);api.input('start',0);assert.equal(callbacks.size,0);api.input('move',10);time+=16;api.input('move',20);api.input('end');tick(352);assert.ok(state.end<=600);api.stop();assert.equal(callbacks.size,0);allowed=false;assert.equal(api.wheel(.87,.5),false);
});
test('candle highlight column subtracts protected bands and never paints their intersections',()=>{
 const box={left:40,right:50,top:0,bottom:200},protectedRects=[{left:0,right:100,top:10,bottom:30},{left:45,right:60,top:90,bottom:120}],parts=columnPieces(box,protectedRects);assert.deepEqual(parts.map(p=>[p.top,p.bottom]),[[0,10],[30,90],[120,200]]);for(const p of parts)for(const r of protectedRects)assert.ok(!(p.left<r.right&&p.right>r.left&&p.top<r.bottom&&p.bottom>r.top));
});
test('every eased zoom frame preserves the original cursor index, including a mid-flight reversal',()=>{
 let s={count:1000,end:600,span:90,width:900,margin:3},time=0,id=0;const q=new Map(),fraction=.371,anchor=()=>Math.floor(s.end-s.span+fraction*(s.span+3)+1e-8),start=anchor();const api=createKinetic({read:()=>s,pan:end=>s.end=end,zoom:(span,f,a)=>{s.span=Math.max(10,Math.min(s.count,Math.round(span)));s.end=Math.max(s.span,Math.min(s.count,Math.floor(a+1e-8)-Math.floor(f*(s.span+3)+1e-8)+s.span));},allowed:()=>true,request:fn=>{q.set(++id,fn);return id;},cancel:i=>q.delete(i),now:()=>time});api.wheel(.87,fraction);for(let i=1;i<=12;i++){time=i*16;const f=[...q.values()];q.clear();f.forEach(fn=>fn(time));assert.ok(Math.abs(anchor()-start)<=1);if(i===4)api.wheel(1.15,fraction);}api.stop();assert.equal(q.size,0);
});
