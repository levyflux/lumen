import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {createUIRectCache} from '../src/render-cache.mjs';
import {paneExtent,candleExtent} from '../src/pane-extent.mjs';
import {flashNumberChange} from '../src/number-flash.mjs';
import {mountStudyChoices} from '../src/study-choices.mjs';
import {arrivalTracker} from '../src/effects-model.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext} from '../tools/draw-count.mjs';

test('embedded draws reuse settled exclusion boxes until the observer delivers new geometry',()=>{
  const {doc,node,frames,stats,reset}=createCountingDOM([],countingContext);
  let resized,redraws=0;
  doc.defaultView.ResizeObserver=class{constructor(callback){resized=callback;}observe(){}unobserve(){}disconnect(){}};
  doc.defaultView.MutationObserver=class{observe(){}takeRecords(){}disconnect(){}};
  const canvas=node('plot'),viewport=node('plot-scroll'),legend=node('chart-legend');
  const cache=createUIRectCache({root:doc,canvas,viewport,selector:'.chart-legend',onChange:()=>redraws++});
  const boxes=cache.read();
  assert.equal(boxes.length,1);reset();
  for(let i=0;i<120;i++){cache.invalidate();assert.equal(cache.read(true),boxes);}
  assert.equal(stats.reads.getBoundingClientRect??0,0);assert.equal(frames.size,1);
  legend.hidden=true;
  resized([{target:viewport,contentRect:{width:800,height:540}}]);
  assert.equal(cache.dimensions.viewport.width,800);assert.equal(cache.read().length,0);
  assert.equal(frames.size,0);assert.equal(redraws,1);
  resized([{target:viewport,contentRect:{width:800,height:540}}]);assert.equal(redraws,1);
  cache.invalidate();cache.destroy();assert.equal(frames.size,0);
});

test('live readout tints reuse chart colors and one motion preference per window',()=>{
  let queries=0,animations=0,change;
  const view={matchMedia(){queries++;return {matches:false,addEventListener(type,fn){assert.equal(type,'change');change=fn;}};},
    getComputedStyle(){assert.fail('style read after updating the readout');}};
  const node={ownerDocument:{defaultView:view},animate(){animations++;return {cancel(){}};}};
  const colors={up:'lime',down:'red'};
  for(let i=1;i<=120;i++)flashNumberChange(node,i,i+1,colors);
  assert.equal(queries,1);assert.equal(animations,120);
  change({matches:true});flashNumberChange(node,2,1,colors);assert.equal(animations,120);
  change({matches:false});flashNumberChange(node,2,1,colors);assert.equal(animations,121);
});

test('pane extrema skip retained samples and invalidate for discarded witnesses or revised data',()=>{
  const points=Array.from({length:10000},(_,i)=>Math.sin(i));
  points[8000]=-8;points[8050]=9;points[8040]=NaN;
  let reads=0;
  const values=new Proxy(points,{get(target,key){reads++;return target[key];}});
  const initial=paneExtent(values,7950,8110,1);assert.equal(reads,160);reads=0;
  const next=paneExtent(values,7951,8111,1);assert.equal(next,initial);assert.equal(reads,1);
  assert.equal(next.min,-8);assert.equal(next.max,9);
  for(const [start,end,revision] of [[7930,8200,1],[8040,8250,1],[8200,8210,1],[8041,8120,2],[8050,8050,2]]){
    if(revision===2)points[8050]=99;
    const extent=paneExtent(values,start,end,revision),sample=points.slice(start,end).filter(Number.isFinite);
    assert.equal(extent.min,Math.min(...sample));assert.equal(extent.max,Math.max(...sample));
  }
});

test('overlapping OHLC windows keep transformed price and raw volume witnesses independently',()=>{
  const raw=new Float64Array(10000*5),adjusted=new Float64Array(raw.length);
  for(let i=0;i<10000;i++){
    adjusted[i*5+1]=50+Math.sin(i);adjusted[i*5+2]=48+Math.cos(i);raw[i*5+4]=i%17;
  }
  adjusted[8030*5+1]=84;adjusted[8040*5+2]=20;raw[8050*5+4]=400;
  let samples=0;
  const observed=new Proxy(adjusted,{get(target,index){samples++;return target[index];}});
  candleExtent(observed,raw,8000,8160,1);assert.equal(samples,320);samples=0;
  const window=candleExtent(observed,raw,8001,8161,1);assert.equal(samples,2);
  assert.deepEqual([window.low,window.high,window.volume],[20,84,400]);
  adjusted[8040*5+2]=38;raw[8050*5+4]=10;
  const revised=candleExtent(observed,raw,8001,8161,2);
  assert.deepEqual([revised.low,revised.high,revised.volume],[38,84,16]);
});

test('an open inner study section builds choices only after opening its parent and preserves selection',async()=>{
  const {doc}=createCountingDOM([],countingContext),el=tag=>doc.createElement(tag);
  const outer=el('details'),inner=el('details'),root=el('div');
  outer.className='indicator-menu';outer.open=false;inner.open=true;outer.append(inner);inner.append(root);
  const control=()=>{const node=el('select'),summary=el('option');node.querySelector=()=>summary;node.value='关闭';return node;};
  const overlays=control(),panes=control(),group=el('optgroup');group.label='Panes';
  const option=Object.assign(el('option'),{value:'EMA_PANE',text:'EMA'});group.append(option);
  overlays.options=[];panes.querySelectorAll=selector=>selector==='optgroup'?[group]:[option];
  const source=await readFile(new URL('../src/legend.js',import.meta.url),'utf8');
  const mount=runInNewContext(source+'\nmountStudyPicker',{__DIRECT_ONLY__:false,mountStudyChoices});
  const picker=mount({overlays,panes,root,preset:el('button'),clear:el('button'),defaultPanes:[],initialPanes:['EMA_PANE'],onChange(){}});
  assert.equal(root.children.length,0);assert.ok(picker.panes.has('EMA_PANE'));
  outer.open=true;outer.dispatchEvent({type:'toggle'});
  const [checkbox]=root.querySelectorAll('input');assert.equal(checkbox.checked,true);
  checkbox.checked=false;checkbox.dispatchEvent({type:'change'});assert.equal(picker.panes.size,0);
  outer.dispatchEvent({type:'toggle'});assert.equal(root.querySelectorAll('input').length,1);
  picker.destroy();
});

test('taking pending trades preserves snapshot ownership across later arrivals',()=>{
  const t=arrivalTracker(),empty=t.take();
  t.ingest([]);t.ingest([{time:1,side:'buy',price:1}]);
  assert.equal(t.hasPending,true);assert.equal(empty.size,0);assert.equal(t.take().size,1);assert.equal(t.hasPending,false);
});

test('inactive widgets are absent from the evaluated direct workspace import graph',async()=>{
  const {outputs}=JSON.parse(await readFile(new URL('../dist/.build/bundle-metafile.json',import.meta.url),'utf8'));
  const workspace=Object.keys(outputs).find(k=>outputs[k].entryPoint==='post-paint:workspace');
  assert.ok(workspace);
  const sources=new Set(),seen=new Set();
  function visit(path){
    if(seen.has(path)||!outputs[path])return;
    seen.add(path);for(const file of Object.keys(outputs[path].inputs))sources.add(file);
    for(const item of outputs[path].imports)if(item.kind==='import-statement')visit(item.path);
  }
  visit(workspace);
  const {html}=await import('../dist/direct-assets.mjs');
  assert.match(html,/<section id=position-settings [^>]*hidden><\/section>/);
  assert.doesNotMatch(html,/id=position-risk\b/);
  const drawingChunk=Object.keys(outputs).find(k=>Object.hasOwn(outputs[k].inputs,'src/drawing-selection.mjs'));
  assert.match(await readFile(new URL('../'+drawingChunk,import.meta.url),'utf8'),/id=position-risk/);
  for(const feature of ['study-choices','appearance-sheet','avatar-preferences','history-overview','alert-list-view','drawing-extras','drawing-selection','plot-context','scripts-api','chart-appearance']){
    assert.ok(Object.values(outputs).some(out=>Object.hasOwn(out.inputs,'src/'+feature+'.mjs')),feature);
    assert.equal(sources.has('src/'+feature+'.mjs'),false,feature);
  }
});

test('the loaded drawing selection edits the current row and restores position controls',async()=>{
  const {mountDrawingSelection}=await import('../src/drawing-selection.mjs');
  const {doc,node}=createCountingDOM([],countingContext);
  const rows=[['多头仓位',[1,100],[2,100],{tp:110,sl:90,account:10000,risk:1}],['水平线',[1,100],[2,100]]];
  let selected=0,paints=0;
  const book={rows,edit(i,next){rows[i]=next;return true;}};
  const present=mountDrawingSelection({root:doc,book,getSelected:()=>selected,formatPrice:String,deleteSelection(){},redraw(){paints++;}});
  present(rows[0]);assert.equal(node('drawing-settings').hidden,false);
  node('position-risk').value='2';node('position-risk').oninput();assert.equal(rows[0][3].risk,2);
  selected=1;present(rows[1]);assert.equal(node('drawing-alert').hidden,false);assert.equal(node('drawing-settings').hidden,true);
  node('drawing-color').value='down';node('drawing-color').onchange();assert.equal(rows[1][4].color,'down');
  assert.equal(paints,2);
});
