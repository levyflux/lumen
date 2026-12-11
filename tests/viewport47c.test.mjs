import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {flashNumberChange} from '../src/number-flash.mjs';
import {createViewEvents} from '../src/view-events.mjs';
import {prepareWorkspaceShell} from '../src/workspace-shell.mjs';
import {drawAxisTicks} from '../src/chart-series.mjs';

test('view notifications only publish transitions and listeners can mutate their own details',()=>{
  const events=[];
  const {onPublicRange:range,onPublicCrosshair:cross}=createViewEvents((type,detail)=>{
    events.push([type,detail&&{...detail}]);
    if(detail)Object.assign(detail,{from:-1,price:-1});
  });
  for(let i=0;i<120;i++){range(10,20,11,1000);cross(null);}
  range(10,20,11,2000);
  cross(20,5,15,42);cross(20,5,15,42);cross(20,null,15,null);cross(null);cross(null);
  assert.deepEqual(events,[
    ['range',{from:10,to:20,count:11,intervalMs:1000}],['crosshair',null],
    ['range',{from:10,to:20,count:11,intervalMs:2000}],
    ['crosshair',{time:20,price:5,x:15,y:42}],['crosshair',{time:20,price:null,x:15,y:null}],['crosshair',null]
  ]);
});

test('live number changes restart one native tint and replace keyframes on a color change',()=>{
  let queries=0,starts=0,replays=0,frames;
  const view={matchMedia(){queries++;return {matches:false};}};
  const animation={playState:'running',play(){replays++;},effect:{setKeyframes(value){frames=value;}}};
  const node={ownerDocument:{defaultView:view},animate(value){starts++;frames=value;return animation;}};
  const colors={up:'green',down:'red'};
  for(let i=0;i<120;i++)flashNumberChange(node,i,i+1,colors);
  assert.equal(queries,1);assert.equal(starts,1);assert.equal(replays,0);
  animation.currentTime=114;animation.playState='finished';
  flashNumberChange(node,120,119,colors);
  assert.equal(animation.currentTime,0);assert.equal(replays,1);assert.equal(starts,1);
  assert.match(frames[0].backgroundColor,/red/);
  flashNumberChange(node,119,118,{down:'gold'});
  assert.match(frames[0].backgroundColor,/gold/);
});

test('history slider keeps its range, accessibility and thumb in sync with incremental writes',async()=>{
  const source=await readFile(new URL('../src/presentation.js',import.meta.url),'utf8');
  const make=runInNewContext(source+';historyOverview',{__DIRECT_ONLY__:true});
  const writes=[];
  const record=()=>new Proxy({},{set(target,key,value){writes.push(key);target[key]=value;return true;}});
  const slider=record(),box=record();
  slider.setAttribute=(key,value)=>{slider[key]=value;};box.style=record();
  const update=make({closest:()=>true},slider,box);
  update([],100,100,20,'A');writes.length=0;
  update([],100,90,20,'B');
  assert.deepEqual(writes,['value','aria-valuetext','left']);
  assert.equal(slider.value,'70');assert.equal(box.style.left,'70%');assert.equal(box.style.width,'20%');
  writes.length=0;update([],100,90,20,'B');assert.deepEqual(writes,[]);
  update([],100,100,100,'C');
  assert.equal(slider.max,'0');assert.equal(slider.disabled,true);assert.equal(box.style.width,'100%');
  update([],0,0,0,'');assert.equal(slider.hidden,true);assert.equal(box.hidden,true);
});

test('the shared workspace template gives the HTML parser only markup and preserves the CSS cascade',()=>{
  const parses=[],styles=[],moves=[];
  const buttons={panels:{},'mobile-tools':{}};
  const content={prepend:style=>styles.push(style),querySelector:()=>({append:(...nodes)=>moves.push(nodes)}),getElementById:id=>buttons[id]};
  const doc={createElement:tag=>tag==='template'?{content,set innerHTML(html){parses.push(html);}}:{}};
  for(let i=0;i<16;i++)prepareWorkspaceShell(doc,':host{display:block}','<style>.lw{color:red}</style><main></main>');
  assert.deepEqual(parses,['<main></main>']);assert.deepEqual(styles,[{textContent:':host{display:block}\n.lw{color:red}'}]);
  assert.deepEqual(moves,[[buttons['mobile-tools'],buttons.panels]]);
});

test('a regular-only axis never selects a bold font and still excludes blocked text',()=>{
  const faces=[],painted=[];
  let font='11px Arial';
  const ctx={get font(){return font;},set font(value){faces.push(value);font=value;},fillText(text){painted.push(text);}};
  const boxes=drawAxisTicks(ctx,{font,priceTickLabels:[{text:'A',baseline:25},{text:'B',baseline:65}],paneTickLabels:[],marks:[],
    occupied:[{left:195,right:240,top:0,bottom:40}],muted:'gray',w:240,width:180,h:100,interval:60000,measureText:()=>({width:10})});
  assert.deepEqual(faces,[]);assert.deepEqual(painted,['B']);assert.equal(boxes.length,1);
});
