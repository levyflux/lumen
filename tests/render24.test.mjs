import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {drawCandles,zoomWindow,drawAxisTicks,axisLabelVisible} from '../src/chart-series.mjs';
import {snapPixel,pixelWidth} from '../src/pixel-grid.mjs';
import {candleColumns} from '../src/dense-series.mjs';
import {createKinetic} from '../src/kinetic.mjs';
import {runDrawCount} from '../tools/draw-count.mjs';
import {paintAxisChips} from '../src/axis-chips.mjs';

test('wheel on right-edge marker/axis overlays bubbles to the plot exactly once and settles to the original exact factor',()=>{
 const source=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
 for(const animated of [false,true]){
  let clock=0,id=0,listener,options,scheduled=0;const frames=new Map();
  const state={count:79,span:79,end:79,embedded:true,extraStudyHeight:0,hover:null,defaultWindow:true,activeRange:null,
   clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),zoomWindow,initializeView(){},schedule(){scheduled++;},plotWidth:()=>600,
   pointerPosition:e=>({x:e.clientX,y:e.clientY}),plotStack:{addEventListener(type,fn,opts){assert.equal(type,'wheel');listener=fn;options=opts;}}};
  const zooms=source.slice(source.indexOf('  function pan(target)'),source.indexOf('  function pointerPosition('));
  const wheel=source.slice(source.indexOf('  const onPlotWheel='),source.indexOf('  canvas.oncontextmenu='));
  const api=runInNewContext(zooms+'\n'+wheel+'\n({zoomTo})',state);
  state.fx=createKinetic({read:()=>({...state,width:600,margin:3}),zoom:api.zoomTo,pan:end=>{state.end=end;},allowed:()=>animated,now:()=>clock,request:fn=>{frames.set(++id,fn);return id;},cancel:i=>frames.delete(i)});
  assert.equal(options.passive,false);
  const fire=(direction,tag='marker')=>{let prevented=0;listener({clientX:600*.999,clientY:140,deltaY:direction*120,target:{closest:()=>tag==='input'?{}:null},preventDefault(){prevented++;}});return prevented;};
  // Mixed directions, including rounding plateaus and the 10-bar lower bound.
  for(const direction of [-1,-1,-1,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,1,1,-1,1]){
   const before={...state},expected=Math.max(10,Math.min(79,Math.round(before.span*(direction<0?.87:1.15))));
   assert.equal(fire(direction),1);
   for(let n=0;n<12&&frames.size;n++){clock+=16;const callbacks=[...frames.values()];frames.clear();callbacks.forEach(fn=>fn(clock));}
   assert.equal(frames.size,0);assert.equal(state.span,expected);assert.equal(state.end,79);
   const anchor=s=>Math.floor(s.end-s.span+.999*(s.span+3)+1e-8);
   assert.ok(Math.abs(anchor(state)-anchor(before))<=1);
  }
  const before=state.span;assert.equal(fire(-1,'input'),0);assert.equal(state.span,before);assert.ok(scheduled>0);
 }
 assert.ok(!source.includes('canvas.onwheel='),'overlay forwarding must not apply the factor twice');
 assert.ok(source.includes("plotStack.removeEventListener('wheel',onPlotWheel)"));
});

function trace(dpr){
 const columns=new Map();let path=[],ink,fill;
 const at=x=>{if(!columns.has(x))columns.set(x,[]);return columns.get(x);};
 const ctx={getTransform:()=>({a:dpr}),beginPath(){path=[];},moveTo(x,y){path.push([x,y]);},lineTo(x,y){path.push([x,y]);},stroke(){for(let i=0;i<path.length;i+=2)at(path[i][0]).push(['wick',ink,...path[i],...path[i+1]]);},fillRect(x,y,w,h){at(snapPixel(x,dpr)).push(['body',fill,x,y,w,h]);},set strokeStyle(v){ink=v;},set fillStyle(v){fill=v;}};
 return {ctx,columns};
}
test('batched dense candles preserve every column’s original wick/body geometry, color and painter order at DPR 1; other DPRs keep the old order',()=>{
 const bars=Float64Array.from(Array.from({length:10000},(_,i)=>{const o=100+Math.sin(i*.13)*5,c=o+Math.sin(i*1.7);return [o,Math.max(o,c)+1,Math.min(o,c)-1,c,1];}).flat());
 const x=i=>i/8,y=v=>200-v*.7,dense=candleColumns(bars,0,10000,x);
 for(const dpr of [1,1.25,1.5,2,3]){
  const old=trace(dpr),next=trace(dpr),ctx=old.ctx;
  // rc.23 dense renderer reference, copied before batching: one wick then body per column.
  ctx.lineWidth=pixelWidth(dpr);
  for(const c of dense){const px=snapPixel(c.pixel,dpr);ctx.strokeStyle=ctx.fillStyle=c.close>=c.open?'green':'red';ctx.beginPath();ctx.moveTo(px,snapPixel(y(c.high),dpr));ctx.lineTo(px,snapPixel(y(c.low),dpr));ctx.stroke();ctx.fillRect(c.pixel,Math.min(y(c.open),y(c.close)),1,Math.max(1,Math.abs(y(c.open)-y(c.close))));}
  drawCandles(next.ctx,bars,0,10000,x,y,.125,'green','red',undefined,dense);
  assert.deepEqual(next.columns,old.columns,'DPR '+dpr);
 }
});

test('axis chip batching retains each price/countdown and restores styles with a single save/restore',()=>{
 let saves=0,restores=0,fonts=0;const calls=[],ctx={font:'11px Arial',save(){saves++;},restore(){restores++;},beginPath(){},roundRect(){},fill(){},fillText(...args){calls.push(args);}};
 const font=ctx.font;Object.defineProperty(ctx,'font',{get:()=>font,set(){fonts++;}});
 paintAxisChips(ctx,[{left:0,right:72,top:0,bottom:32,color:'green',text:'100.00',countdown:'00:42'},{left:0,right:72,top:40,bottom:58,color:'blue',value:99}],{font,ink:'white',formatPrice:v=>v.toFixed(2)});
 assert.deepEqual(calls.map(c=>c[0]),['100.00','00:42','99.00']);assert.equal(saves,1);assert.equal(restores,1);assert.equal(fonts,0);
});

test('font-grouped axis labels retain major ticks, edge clamping, and the 2px price/time chip clearance',()=>{
 const labels=[],ctx={font:'11px Arial',fillText(text,x,y){labels.push({text,x,y,font:this.font});}},occupied=[{kind:'price',left:200,right:270,top:50,bottom:70},{kind:'time',left:72,right:140,top:170,bottom:195}];
 const boxes=drawAxisTicks(ctx,{priceTickLabels:[{text:'100',baseline:65},{text:'150',baseline:120,bold:true}],paneTickLabels:[{text:'20',baseline:155}],marks:[{label:'00:00',time:0,px:0},{label:'00:30',time:1800000,px:100},{label:'01:00',time:3600000,px:200}],occupied,font:'11px Arial',muted:'#9598a1',w:270,width:200,h:200,interval:60000,measureText:t=>({width:t.length*6,actualBoundingBoxAscent:9,actualBoundingBoxDescent:3})});
 assert.deepEqual(labels.map(l=>l.text),['20','150','00:00','01:00']);assert.equal(labels[1].font,'600 11px Arial');assert.equal(labels[2].font,'600 11px Arial');assert.equal(ctx.font,'11px Arial');
 for(const box of boxes){assert.ok(axisLabelVisible(box,occupied,2));assert.ok(box.left>=0&&box.right<=270);}
 for(let i=0;i<boxes.length;i++)assert.ok(axisLabelVisible(boxes[i],boxes.slice(0,i),2));
});

test('batched horizontal grid retains the old unsnapped x endpoints and crisp y at every DPR',()=>{
 const source=readFileSync(new URL('../src/app.js',import.meta.url),'utf8'),code=source.slice(source.indexOf('    const priceTickLabels=[]'),source.indexOf('    const boll=overlays.find'));
 for(const d of [1,1.25,1.5,2,3])for(const minimal of [false,true]){
  const lines=[];let paths=0,strokes=0;
  runInNewContext(code,{ctx:{beginPath(){paths++;},stroke(){strokes++;},moveTo(...p){lines.push(p);},lineTo(...p){lines.push(p);}},d,minimal,grid:'#ffffff0a',width:900,low:0,high:100,top:8,bottom:400,pixelWidth,snapPixel,priceAxisTicks:()=>[0,20,40],majorPriceTick:()=>false,axisPrice:String,y:v=>400-v*3});
  assert.equal(strokes,minimal?0:1);assert.equal(paths,minimal?0:1);
  assert.deepEqual(lines,minimal?[]:[0,20,40].flatMap(v=>[[0,snapPixel(400-v*3,d)],[900,snapPixel(400-v*3,d)]]));
 }
});

test('actual panned draw frame bounds native canvas submissions while retaining ticks and the full visible bar count',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 for(const opts of [{candles:10000,trades:2000,visible:2000},{candles:10000,trades:10000,visible:5000},{candles:100000,trades:10000,visible:5000}]){
  const result=await runDrawCount(root,opts),c=result.byCanvas.plot;
  assert.equal(result.actualBars,opts.visible);assert.ok(c.stroke<=16);assert.ok(c.beginPath<=28);assert.ok(c['set:font']<=6);assert.ok(c.fillText>=24);assert.ok(c.measureText<=36);assert.equal(c.createLinearGradient||0,0);
 }
});
