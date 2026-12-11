import test from 'node:test';
import assert from 'node:assert/strict';
import {createDrawingBook,findDrawing,validShape} from '../src/drawings.mjs';
import {createCoordinateMap,positionSize,initialPosition,drawingBounds,rayEndpoint} from '../src/drawing-model.mjs';
import {renderDrawingLayer} from '../src/drawing-renderer.mjs';
import {placeMarkers} from '../src/marker-placement.mjs';
const at=Date.UTC(2026,11,3),minute=60000;
const row=['趋势线',[at,100],[at+minute*3,110]];
const storage=()=>{const data=new Map();return {get length(){return data.size;},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
test('data coordinates round-trip across sparse timestamps, zoom/pan and single-bar higher timeframes',()=>{
 const times=[at,at+minute,at+minute*5,at+minute*8];
 for(const step of [8,20,120])for(const left of [-30,0,80]){
  const map=createCoordinateMap({times,left,step,top:10,bottom:510,low:80,high:200});
  for(const point of [[at,100],[at+minute*3,120],[at-minute,90],[at+minute*10,180]]){
   const restored=map.unproject(map.project(point));assert.ok(Math.abs(restored[0]-point[0])<=1);assert.ok(Math.abs(restored[1]-point[1])<1e-10);
  }
 }
 const logarithmic=createCoordinateMap({times,step:20,top:10,bottom:300,low:10,high:1000,scale:Math.log,unscale:Math.exp});
 const lp=[at+minute*2,155];const lr=logarithmic.unproject(logarithmic.project(lp));assert.equal(lr[0],lp[0]);assert.ok(Math.abs(lr[1]-lp[1])<1e-9);
 const daily=createCoordinateMap({times:[at],step:24,top:10,bottom:300,low:90,high:110,intervalMs:86400000});
 const point=[at+3600000,101];assert.deepEqual(daily.unproject(daily.project(point)),point);
});
test('hit testing distinguishes line/rectangle edges, rays and all position handles with 6px tolerance',()=>{
 const view={x:t=>(t-at)/minute*20,y:p=>300-p,width:400,top:0,bottom:300,textWidth:s=>s.length*7};
 assert.deepEqual(findDrawing([row],{x:30,y:195},view,6),{index:0,handle:0});
 assert.equal(findDrawing([row],{x:30,y:170},view,6),null);
 assert.deepEqual(findDrawing([row],{x:0,y:200},view,6),{index:0,handle:1});
 assert.ok(findDrawing([['射线',...row.slice(1)]],{x:120,y:180},view,6));
 const rect=['矩形',[at,100],[at+minute*5,150]];
 assert.equal(findDrawing([rect],{x:50,y:175},view,6),null);assert.ok(findDrawing([rect],{x:50,y:150},view,6));
 const pos=initialPosition('多头仓位',[at+minute,100],at+minute*8,20);
 const tp=view.y(pos[3].tp),sl=view.y(pos[3].sl);
 assert.equal(findDrawing([pos],{x:20,y:tp},view,1).handle,3);
 assert.equal(findDrawing([pos],{x:20,y:sl},view,1).handle,4);
 assert.deepEqual(rayEndpoint(40,100,40,50,view),[40,0]);
});
test('versioned symbol persistence survives timeframe identities, migrates v1 and rejects malformed/future schemas',()=>{
 const s=storage(),legacy='lumen.drawings.v1.'+JSON.stringify(['embed',null,'WETH / USDC',60000,'base']);
 s.setItem('lumen.drawings.v1.bad','invalid');s.setItem(legacy,JSON.stringify([row,['bogus',[],[]]]));
 const identity=['symbol','WETH/USDC','WETH / USDC'],key='lumen.drawings.v3.'+JSON.stringify(identity.slice(0,2)),book=createDrawingBook(s);
 book.open(identity,true);assert.deepEqual(book.rows,[row]);assert.equal(JSON.parse(s.getItem(key)).version,3);
 const position=initialPosition('空头仓位',[at,100],at+10*minute,20);assert.equal(book.edit(1,position),true);
 const restored=createDrawingBook(s);restored.open(['symbol','WETH/USDC','Display label changed'],true);assert.deepEqual(restored.rows,[row,position]);
 restored.edit(0,null);restored.undo();assert.deepEqual(restored.rows,[row,position]);restored.redo();assert.deepEqual(restored.rows,[position]);
 assert.ok(s.getItem(legacy),'migration retains the old source');
 restored.edit(0,null);const cleared=createDrawingBook(s);cleared.open(identity,true);assert.deepEqual(cleared.rows,[],'deleting all drawings leaves a v3 tombstone so v1 migration cannot resurrect them');
 const other=createDrawingBook(s);other.open(['symbol','ETH','ETH PERP'],true);assert.equal(other.rows.length,0);
 s.setItem(key,JSON.stringify({version:99,drawings:[row]}));const future=createDrawingBook(s);future.open(identity,true);assert.deepEqual(future.rows,[]);
 assert.equal(validShape(['多头仓位',[at,100],[at+1,100],{tp:90,sl:110,account:1,risk:1}]),false);
 assert.equal(book.edit(0,[...row,undefined,{color:'red',style:'solid'}]),false);
});
test('long and short risk sizing use entry/stop distance and reject zero, invalid or inverted inputs',()=>{
 for(const [side,tp,sl] of [['long',110,95],['short',90,105]]){
  const result=positionSize(side,100,tp,sl);assert.deepEqual(result,{quantity:20,notional:2000,riskAmount:100,rr:2,loss:5,reward:10});
  assert.equal(positionSize(side,100,tp,sl,20000,2).quantity,80);
 }
 for(const values of [['long',100,110,100],['long',100,90,95],['short',100,110,105],['short',100,90,95],['x',100,110,95],['long',NaN,110,95],['long',100,110,95,0],['long',100,110,95,10000,0],['long',100,110,95,10000,101],['long',100,110,95,Infinity,1]])assert.equal(positionSize(...values),null);
});
test('drawing and TP/SL bounds reserve the wallet placement pass without changing fill data',()=>{
 const view={x:t=>(t-at)/minute*20,y:p=>300-p,width:400,top:0,bottom:300};
 const pos=initialPosition('多头仓位',[at+minute*3,100],at+minute*10,100);
 const rects=drawingBounds(pos,view);assert.deepEqual(rects.map(r=>r.kind),['position-tp','position-sl']);
 const markers=[{key:'wallet',x:120,wickY:195,side:'buy',size:18,pillWidth:20}];
 const placed=placeMarkers(markers,{bounds:{left:0,top:0,right:400,bottom:300},edgeBounds:{left:0,top:300,right:400,bottom:326},slotWidth:20,protectedRects:rects});
 for(const result of placed)if(!result.hidden)for(const r of rects)assert.ok(!(result.box.left<r.right&&result.box.right>r.left&&result.box.top<r.bottom&&result.box.bottom>r.top));
 assert.equal(markers[0].wickY,195);
});

test('position drawing uses 12 percent zone fills, unclipped readable labels and four edit handles',()=>{
 const texts=[],fills=[],stack=[],ctx={globalAlpha:1,save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();},beginPath(){},rect(){},clip(){},setLineDash(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){},roundRect(){},strokeRect(){},
  measureText:text=>({width:text.length*5}),fillText(text,x,y){texts.push({text,x,y});},fillRect(x,y,w,h){fills.push({x,y,w,h,alpha:this.globalAlpha});}};
 const pos=initialPosition('多头仓位',[at,100],at+20*minute,100);
 const view={x:t=>20+(t-at)/minute*12,y:p=>350-2*p,width:300,axisRight:356,top:10,bottom:280,color:t=>t,formatPrice:p=>p.toFixed(2)};
 const result=renderDrawingLayer(ctx,[pos],view,0);
 assert.equal(fills.length,2);assert.ok(fills.every(r=>r.alpha===.12));assert.equal(result.diagnostics[0].handles.length,4);
 assert.ok(texts.some(t=>t.text.startsWith('TP')));assert.ok(texts.some(t=>t.text.startsWith('SL')));assert.ok(texts.some(t=>t.text.includes('R:R')));
 assert.ok(texts.every(t=>t.x>=0&&t.x+ctx.measureText(t.text).width<=view.width&&t.y>=view.top&&t.y<=view.bottom));
});

test('public drawing import replaces atomically, clones anchors and persists schema v3',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k),length:0};
 const book=createDrawingBook(storage);book.open(['symbol','import-test'],true);
 const rows=[['水平线',[1760000000000,123],[1760000000000,123],null,{color:'accent',style:'solid'}]];
 book.replace(rows);rows[0][1][1]=0;assert.equal(book.rows[0][1][1],123);
 assert.throws(()=>book.replace([['unknown',[1,2],[3,4]]]),/Invalid drawings/);assert.equal(book.rows.length,1);
 const restored=createDrawingBook(storage);restored.open(['symbol','import-test'],true);assert.equal(restored.rows[0][1][1],123);book.replace([]);assert.equal(book.rows.length,0);
});
