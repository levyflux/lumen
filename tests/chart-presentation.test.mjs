import test from 'node:test';
import assert from 'node:assert/strict';
import {drawCandles,drawStepArea,stepSamples,axisLabelVisible,fundingScale,fundingReadout,drawFundingStep,zoomWindow,panWindow,rangeWindow,fundingTick,timeAxisTicks} from '../src/chart-series.mjs';

test('short and full histories spread time labels across the same plot width',()=>{
 for(const count of [30,90]){
  const width=700,minute=60000,start=Date.UTC(2026,11,2),step=width/(count+3);
  const marks=timeAxisTicks(start,start+(count-1)*minute,width,t=>(t-start)/minute,i=>(i+.5)*step);
  assert.ok(marks.length>=6&&marks.length<=8);
  assert.equal(marks[0].px,18);assert.equal(marks.at(-1).px,width-18);
  const distance=marks[1].px-marks[0].px;
  for(let i=2;i<marks.length;i++)if(count<60)assert.ok(Math.abs(marks[i].px-marks[i-1].px-distance)<1e-8);else assert.ok(marks[i].px-marks[i-1].px>=40,'boundary-aware ticks remain separated');
  assert.equal(new Set(marks.map(m=>m.label)).size,marks.length);
 }
});

test('single-candle history has one valid time label instead of invalid extrapolated dates',()=>{
 const stamp=Date.UTC(2026,11,2);
 assert.deepEqual(timeAxisTicks(stamp,stamp,300,()=>0,()=>40),[{label:'00:00',px:40}]);
});

test('candle bodies cap at 10px and a doji never becomes an outlined block',()=>{
 const rectangles=[],strokes=[];let path=[];
 const pen={beginPath(){path=[];},moveTo(...p){path.push(p);},lineTo(...p){path.push(p);},stroke(){strokes.push(path);},fillRect(...r){rectangles.push(r);}};
 drawCandles(pen,[10,14,8,12,3,12,14,8,12,0],0,2,i=>i*40,v=>100-v,40,'up','down');
 assert.deepEqual(rectangles,[[.5-5,88,10,2]]);
 assert.equal(strokes.length,2);assert.equal(strokes.reduce((n,p)=>n+p.length,0),6,'both wick segments and the separate doji remain');assert.equal(pen.lineWidth,1);
 assert.equal(strokes.at(-1)[0][1],strokes.at(-1)[1][1]);
});


function drawingPen(){
 const paths=[],stops=[];let path=[];
 const pen={globalAlpha:1,save(){},restore(){},setLineDash(value){this.dash=value;},beginPath(){path=[];},moveTo(...p){path.push(['move',...p]);},lineTo(...p){path.push(['line',...p]);},arc(...p){path.push(['arc',...p]);},closePath(){},stroke(){paths.push({kind:'stroke',ink:this.strokeStyle,alpha:this.globalAlpha,width:this.lineWidth,dash:[...(this.dash||[])],path});},fill(){paths.push({kind:'fill',path});},createLinearGradient(){return {addColorStop(...s){stops.push(s);}};}};
 return {pen,paths,stops};
}

test('OI holds sparse samples through the right edge, with one latest-value dot',()=>{
 const {pen,paths,stops}=drawingPen();
 const series=[NaN,10,12,NaN,13],before=series.slice();
 drawStepArea(pen,series,{start:0,end:5,x:i=>i*10,y:v=>100-v,bottom:100,top:0,right:70,ink:'#7CC4FF'});
 assert.deepEqual(series,before);
 assert.deepEqual(paths[0].path,[['move',10,90],['line',20,90],['line',20,88],['line',40,88],['line',40,87],['line',70,87]]);
 assert.equal(Math.min(...paths[1].path.map(p=>p[1])),10);
 assert.deepEqual(paths[2].path[0].slice(0,4),['arc',67,87,3]);
 assert.deepEqual(stops,[[0,'#7CC4FF14'],[1,'#7CC4FF00']]);
});

test('a sample before the viewport carries in, while history before any sample stays blank',()=>{
 const series=[12,NaN,NaN,15,NaN];
 assert.deepEqual(stepSamples(series,2,5),[{index:0,value:12},{index:3,value:15}]);
 const {pen,paths}=drawingPen();
 drawStepArea(pen,series,{start:2,end:5,x:i=>(i-2)*10,y:v=>100-v,bottom:100,top:0,right:50,ink:'#7CC4FF'});
 assert.deepEqual(paths[0].path[0],['move',0,88]);
});

test('funding steps use positive/negative colors at 70 percent and no area or dot',()=>{
 const {pen,paths}=drawingPen();
 drawStepArea(pen,[1,NaN,-1],{start:0,end:3,x:i=>i*10,y:v=>100-v,bottom:100,top:0,right:40,ink:'up',negativeInk:'down',opacity:.7,area:false,dot:false});
 assert.ok(paths.every(p=>p.kind==='stroke'&&p.alpha===.7));
 assert.ok(paths.some(p=>p.ink==='up'));assert.ok(paths.some(p=>p.ink==='down'));
 assert.deepEqual(paths.at(-1).path.at(-1),['line',40,101]);
});


test('axis labels avoid price and time tags with a two-pixel clearance',()=>{
 const priceTag={left:500,right:570,top:100,bottom:118};
 assert.equal(axisLabelVisible({left:520,right:565,top:116,bottom:126},[priceTag]),false);
 assert.equal(axisLabelVisible({left:520,right:565,top:119,bottom:129},[priceTag]),false);
 assert.equal(axisLabelVisible({left:520,right:565,top:120,bottom:130},[priceTag]),true);
 const timeTag={left:120,right:240,top:382,bottom:400};
 assert.equal(axisLabelVisible({left:225,right:255,top:386,bottom:397},[timeTag]),false);
 assert.equal(axisLabelVisible({left:260,right:290,top:386,bottom:397},[timeTag]),true);
 assert.equal(axisLabelVisible({left:260,right:290,top:386,bottom:397},[]),true);
});


test('funding scale is symmetric, padded twenty percent, with a tiny-rate floor',()=>{
 assert.deepEqual(fundingScale([.00125]),{min:-.002,max:.002,ticks:[-.002,0,.002]});
 const scale=fundingScale([-.01,.005]);assert.equal(scale.max,.012);assert.equal(scale.min,-.012);
 assert.deepEqual(fundingReadout(.00125),{hourly:'0.00125%/h',annualized:'10.95%',positive:true});
 assert.equal(fundingReadout(-.00125,8).annualized,'-1.37%');
});

test('funding holds sparse rates as a thin step with 12 percent fill and a dashed zero baseline',()=>{
 const series=[NaN,.001,NaN,-.001],before=series.slice(),fills=[];
 const {pen,paths}=drawingPen();pen.fillRect=(...rect)=>fills.push({rect,ink:pen.fillStyle,alpha:pen.globalAlpha});
 drawFundingStep(pen,series,{start:0,end:4,x:i=>i*10+5,y:v=>50-v*10000,right:60,up:'up',down:'down',zeroInk:'zero'});
 assert.deepEqual(series,before);assert.equal(fills.length,2);assert.deepEqual(fills.map(f=>f.ink),['up','down']);assert.ok(fills.every(f=>f.alpha===.12));
 assert.deepEqual(paths[0].dash,[3,3]);assert.equal(paths[0].ink,'zero');
 const line=paths.slice(1);assert.ok(line.every(p=>p.width===1.5&&p.dash.length===0));assert.ok(line.every(p=>p.path.every(vertex=>vertex[0]!=='arc')));
 assert.equal(line.at(-1).path.at(-1)[1],60,'latest rate carries to the pane edge');
});

test('zoom stays bounded and preserves the candle under the cursor away from pan limits',()=>{
 const view={count:1000,end:650,span:90,fraction:.4,margin:3};
 const zoom=zoomWindow({...view,target:45});
 const before=Math.floor(view.end-view.span+view.fraction*(view.span+3));
 const after=Math.floor(zoom.end-zoom.span+view.fraction*(zoom.span+3));
 assert.equal(before,after);
 assert.equal(zoomWindow({...view,target:1}).span,10);
 assert.equal(zoomWindow({...view,target:9999}).span,1000);
 assert.deepEqual(zoomWindow({count:3,end:3,span:3,target:1,fraction:.5,margin:3}),{span:3,end:3});
 for(const fraction of [0,.5,1])for(const end of [90,1000]){const next=zoomWindow({...view,end,fraction,target:500});assert.ok(next.end<=1000&&next.end>=next.span);}
});


test('funding tick labels are compact and zero has no redundant decimal places',()=>{
 assert.equal(fundingTick(.002),'0.002%');assert.equal(fundingTick(0),'0');assert.equal(fundingTick(-.002),'-0.002%');
});

test('drag-pan uses the pointer-down projection and clamps both history edges',()=>{
 const before={count:79,end:59,span:39,slotWidth:15};
 assert.equal(panWindow({...before,deltaX:-300}),79);
 assert.equal(panWindow({...before,deltaX:300}),39);
 assert.equal(panWindow({...before,deltaX:-9000}),79);
 assert.equal(panWindow({...before,deltaX:9000}),39);
 assert.equal(panWindow({...before,deltaX:150}),49);
});

test('range presets include only available history and never invent candles in gaps',()=>{
 const times=Float64Array.from({length:79},(_,i)=>i*60000);
 assert.deepEqual(rangeWindow(times,30),{span:30,end:79});
 assert.deepEqual(rangeWindow(times,60),{span:60,end:79});
 assert.equal(rangeWindow(times,90),null);
 const sparse=Array.from(times).filter((_,i)=>i%3!==0),copy=sparse.slice();
 const view=rangeWindow(sparse,30);assert.ok(view.span<30);assert.equal(sparse[sparse.length-view.span]>=sparse.at(-1)+60000-30*60000,true);
 assert.deepEqual(sparse,copy);assert.equal(rangeWindow([],30),null);
});


test('the interaction script has movable zoomed windows and stable cursor anchors',()=>{
 for(const count of [20,79,120,1000]){
  let view={count,end:count,span:Math.min(count,90)};const fraction=.48,width=620;
  for(const factor of [.87,.87,.87,.87,.87,1.15,1.15,1.15,1.15,1.15]){
   const anchor=Math.floor(view.end-view.span+fraction*(view.span+3));
   const next=zoomWindow({...view,target:view.span*factor,fraction,margin:3});
   const pixel=(anchor-(next.end-next.span)+.5)*width/(next.span+3);
   assert.ok(Math.abs(pixel-fraction*width)<=width/(next.span+3));view={...view,...next};
  }
  view={count,end:count,span:Math.min(count,90)};
  for(let n=0;n<5;n++)view={...view,...zoomWindow({...view,target:view.span*.87,fraction,margin:3})};
  assert.ok(view.span<count);
  const end=panWindow({...view,deltaX:-300,slotWidth:width/(view.span+3)});assert.ok(end>view.end);
  assert.ok(panWindow({...view,end,deltaX:300,slotWidth:width/(view.span+3)})<end);
 }
});


test('constant funding uses the same thin step at dense and wide zoom, never a thick column band',()=>{
 for(const step of [2,7,24]){
  const {pen,paths}=drawingPen(),fills=[];pen.fillRect=(...rect)=>fills.push({rect,alpha:pen.globalAlpha});
  const mode=drawFundingStep(pen,[.001,NaN,NaN,NaN],{start:0,end:4,x:i=>(i+.5)*step,y:v=>50-v*10000,right:100,up:'up',down:'down'});
  assert.equal(mode,'step');assert.equal(fills.length,1);assert.equal(fills[0].alpha,.12);
  const lines=paths.slice(1);assert.ok(lines.length>0);assert.ok(lines.every(p=>p.width===1.5));
 }
});

test('daily and multi-day timeframe axes show dates rather than repeating midnight labels',()=>{
 const first=Date.UTC(2026,10,1),day=86400000;
 const daily=timeAxisTicks(first,first+89*day,560,t=>(t-first)/day,i=>i*6,day);
 assert.ok(daily.every(t=>/^\d{2}-\d{2}$/.test(t.label)));assert.ok(new Set(daily.map(t=>t.label)).size>1);
 const hourly=timeAxisTicks(first,first+89*3600000,280,t=>(t-first)/3600000,i=>i*3,3600000);
 assert.ok(hourly.every(t=>/^\d{2}-\d{2} \d{2}:\d{2}$/.test(t.label)));assert.equal(hourly.length,2);
 assert.deepEqual(timeAxisTicks(first,first,280,()=>0,()=>40,day),[{label:'11-01',px:40}]);
});

test('sparse higher-timeframe time labels never exceed the last real bucket plus three intervals',()=>{
 const hour=3600000,first=Date.UTC(2026,11,3),last=first+5*hour;
 const marks=timeAxisTicks(first,last,560,t=>(t-first)/(5*hour),i=>440+(i+.5)*24,hour);
 assert.ok(marks.every(mark=>mark.time<=last+3*hour));
});
