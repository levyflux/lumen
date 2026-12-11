import test from 'node:test';
import assert from 'node:assert/strict';
import {indicatorPaneLayout} from '../src/indicator-layout.mjs';
import {preG3cPaneLayout} from './fixtures/pre-g3c-pane-layout.mjs';
const publicPane=()=>true;
import {drawIndicator,indicatorTick} from '../src/indicator-renderer.mjs';
import {extendedIndicators} from '../src/indicator-extended.mjs';

test('three desktop oscillator panes have at least 64px of data height, fit a normal card and reserve price space',()=>{
 for(const height of [600,650,720]){
  const result=indicatorPaneLayout(height,['ADX','STOCHRSI','MFI'],{embedded:true,isPublic:publicPane});
  assert.ok(result.sizes.every(n=>n-32>=64));assert.equal(result.extra,0,'ordinary three-pane cards fit');
  assert.ok(height-26-result.total>=280,'main allocation retained');
 }
 assert.deepEqual(indicatorPaneLayout(400,['RSI','ADX'],{compact:true,embedded:true,isPublic:publicPane}),{sizes:[87,87],total:174,extra:0},'compact public panes retain the old allocation');
 const one=indicatorPaneLayout(650,['RSI'],{embedded:true,isPublic:publicPane}),three=indicatorPaneLayout(650,['ADX','STOCHRSI','MFI'],{embedded:true,isPublic:publicPane});assert.ok(one.total<three.total,'price allocation shrinks proportionally');
});
test('small cards and many panes use internal overflow, not paper-thin data panes',()=>{
 const result=indicatorPaneLayout(400,Array(8).fill('RSI'),{embedded:true,isPublic:publicPane});assert.ok(result.sizes.every(n=>n>=96));assert.ok(result.extra>0);assert.ok(400+result.extra-26-result.total>=280);
 const mobile=indicatorPaneLayout(560,['ADX','STOCHRSI','MFI'],{compact:true,embedded:true,mobile:true,isPublic:publicPane});assert.deepEqual(mobile,{sizes:[54,54,54],total:162,extra:0});
});
test('live OI/funding and wallet-flow heights retain their independent sizing; no-pane cards never overflow',()=>{
 assert.deepEqual(indicatorPaneLayout(650,['OI','FUNDING'],{embedded:true}).sizes,[90,64]);
 assert.deepEqual(indicatorPaneLayout(640,['OI','FUNDING'],{compact:true,embedded:true,mobile:true}).sizes,[64,64]);
 assert.deepEqual(indicatorPaneLayout(600,['WALLET_FLOW'],{compact:true,embedded:true,mobile:true}).sizes,[104]);
 assert.deepEqual(indicatorPaneLayout(0,[],{}),{sizes:[],total:0,extra:0});
});
test('400px compact live OI+funding preserves zero extra, including a hidden chart before resize',()=>{
 assert.deepEqual(indicatorPaneLayout(400,['OI','FUNDING'],{compact:true,embedded:true,mobile:true}),{sizes:[64,64],total:128,extra:0});
 assert.deepEqual(indicatorPaneLayout(400,['OI','FUNDING'],{compact:true,embedded:true,mobile:false}),{sizes:[90,64],total:154,extra:0});
 for(const height of [0,1,320,400,650])assert.deepEqual(indicatorPaneLayout(height,['OI','FUNDING'],{compact:true,embedded:true,mobile:true}),preG3cPaneLayout(height,['OI','FUNDING'],{compact:true,embedded:true,mobile:true}));
});
test('all collected/compact allocations match the frozen old algorithm throughout live-browser viewport heights',()=>{
 const views=[[1440,900],[1280,720],[390,844],[360,800],[320,740]],sets=[[],['OI'],['FUNDING'],['OI','FUNDING'],['WALLET_FLOW'],['OI','FUNDING','indicator-1'],['indicator-1','indicator-2','indicator-3']];
 for(const [width,pageHeight]of views)for(const compact of [false,true])for(const embedded of [false,true])for(const names of sets){
  if(!compact&&!names.some(n=>n==='OI'||n==='FUNDING')&&names.some(n=>n.startsWith('indicator-')))continue;
  const options={compact,embedded,mobile:width<801,isPublic:n=>n.startsWith('indicator-')};
  // The canvas is smaller than its page viewport. Cover every possible integer
  // clientHeight, not an invented CSS-derived height or the page height alone.
  for(let height=0;height<=pageHeight;height++)assert.deepEqual(indicatorPaneLayout(height,names,options),preG3cPaneLayout(height,names,options),`${width}x${pageHeight}: canvas ${height} ${names} compact=${compact} embedded=${embedded}`);
 }
});
test('a wide embedded demo keeps the larger public panes; mixed collected panes override that branch',()=>{
 const names=['indicator-1','indicator-2','indicator-3'],options={embedded:true,isPublic:n=>n.startsWith('indicator-')};
 assert.deepEqual(indicatorPaneLayout(650,names,options),{sizes:[96,96,96],total:288,extra:0});
 for(const collected of ['OI','FUNDING'])assert.deepEqual(indicatorPaneLayout(400,[collected,...names],options),preG3cPaneLayout(400,[collected,...names],options));
 const mixed=indicatorPaneLayout(400,['RSI','indicator-1'],options);assert.ok(mixed.sizes[0]<96);assert.equal(mixed.sizes[1],96,'only the registered pane receives the minimum');
});
function pen(){const strokes=[];let path=[];return {strokes,save(){},restore(){},rect(){},clip(){},beginPath(){path=[];},moveTo(x,y){path.push(['M',x,y]);},lineTo(x,y){path.push(['L',x,y]);},stroke(){strokes.push({path:[...path],width:this.lineWidth,ink:this.strokeStyle});}};}
const options={start:0,end:5,x:i=>i*10,y:v=>50-v,top:0,bottom:100,width:80,step:10,color:k=>({up:'#00ff00',down:'#ff0000'}[k]||'#888888')};
test('Supertrend is a 2.5px up/down step path that never joins inactive samples',()=>{
 const def=extendedIndicators().find(d=>d.id==='SUPER'),ctx=pen();
 drawIndicator(ctx,def,{up:[3,4,NaN,6,6],down:[NaN,NaN,5,NaN,NaN]},options);
 assert.equal(ctx.strokes.length,2);assert.ok(ctx.strokes.every(s=>s.width===2.5));assert.deepEqual(ctx.strokes.map(s=>s.ink),['#00ff00','#ff0000']);
 assert.deepEqual(ctx.strokes[0].path,[['M',0,47],['L',10,47],['L',10,46],['M',30,44],['L',40,44],['L',40,44]]);assert.deepEqual(ctx.strokes[1].path,[['M',20,45]]);
});
test('dense Supertrend keeps extrema, orthogonal steps and NaN breaks; Ichimoku remains thin',()=>{
 const def=extendedIndicators().find(d=>d.id==='SUPER'),ctx=pen(),values=[2,9,-4,3,NaN,5,4];
 drawIndicator(ctx,def,{up:values,down:Array(7).fill(NaN)},{...options,end:7,x:i=>i*.1,step:.1});
 const path=ctx.strokes[0].path;assert.ok(path.some(p=>p[2]===41));assert.ok(path.some(p=>p[2]===54));assert.equal(path.filter(p=>p[0]==='M').length,2);
 let previous;for(const [type,x,y]of path){if(type==='L')assert.ok(previous[0]===x||previous[1]===y,'no diagonal trend interpolation');previous=[x,y];}
 const thin=pen();drawIndicator(thin,{id:'ICHIMOKU',inputs:[],outputs:[{key:'v',color:'accent',style:'line'}]},{v:[1,2,3,4,5]},options);assert.equal(thin.strokes[0].width,1);
});
test('bounded oscillator reference levels are integer and separated across the data area',()=>{
 const defs=extendedIndicators();for(const id of ['ADX','STOCHRSI','MFI']){const d=defs.find(d=>d.id===id);assert.deepEqual(d.levels.map(l=>l.value),id==='ADX'?[25,50,75]:[20,50,80]);assert.ok(d.levels.every(l=>l.label===String(l.value)));assert.equal(d.range.max-d.range.min,100);}
});

test('fixed 0–100 price-axis guides use integers while amount/ratio/price precision is preserved',()=>{
 assert.equal(indicatorTick({id:'ADX',range:{min:0,max:100},precision:2},25),'25');
 assert.equal(indicatorTick({id:'WR',range:{min:-100,max:0}},-80),'-80');
 assert.equal(indicatorTick({id:'CMF',range:{min:-1,max:1},precision:4},.125),'0.1250');
 assert.equal(indicatorTick({id:'ATR',range:'auto',precision:2},2.345),'2.35');
 assert.equal(indicatorTick({id:'VOL'},1234), '1.23K');
});
