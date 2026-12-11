import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createLayoutSync} from '../src/layout-model.mjs';
// Execute the actual workspace range setters against its actual first-frame
// initializer. No DOM/browser is needed to reproduce a newly shown sync target.
const source=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
function fixture(){
 const ctx=vm.createContext({}),init=source.slice(source.indexOf('  function setLatestSpan('),source.indexOf('  function reset(')),pan=source.slice(source.indexOf('  function pan('),source.indexOf('  function zoomTo('));
 // Single-line methods end with a comma; extract them without swallowing peers.
 const publicRange=source.slice(source.indexOf('    setVisibleRange(key){'),source.indexOf('    setPaneVisible('));
 const single=name=>source.match(new RegExp('    '+name+'\\([^\\n]+'))[0];
 vm.runInContext(`const fx=null;let count=67,end=67,span=0,initialViewPending=true,defaultWindow=true,hover=null,inspectedTime=null,activeRange='reset';const canvas={clientWidth:600};const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),timeIndex=t=>t;function schedule(){};${init}${pan}const api={${single('scrollToTime')}${single('timeRange')}${publicRange}};globalThis.api=api;globalThis.frame=()=>{initializeView();if(defaultWindow&&end===count)span=Math.min(count,90);return {span,end};};`,ctx);return ctx;
}
test('time-aligned range set before the first frame survives initialization and subsequent resize frames',()=>{
 const c=fixture();c.api.timeRange(20,49);assert.equal(c.frame().span,30);assert.equal(c.frame().end,50);assert.equal(c.frame().span,30);
});
test('scrollToTime consumes pending first-frame initialization before panning',()=>{
 const c=fixture();c.api.timeRange(20,49);c.api.scrollToTime(25);assert.equal(c.frame().span,30);assert.equal(c.frame().end,40);
});
test('public setVisibleRange survives show and syncs all four pending first frames without range echo',()=>{
 const cells=Array.from({length:4},()=>{const state=fixture(),chart=new EventTarget();chart.exec=command=>{state.api.timeRange(command.from,command.to);return Promise.resolve({ok:true});};chart.inspectTime=()=>{};return {state,chart};}),sync=createLayoutSync({entries:()=>cells});cells.forEach(({chart},i)=>sync.attach(chart,i));sync.setRangeSync(true);sync.focus(0);cells[0].state.api.setVisibleRange({bars:30,end:50});for(const {state,chart}of cells){const view=state.frame();chart.dispatchEvent(new CustomEvent('range',{detail:{from:view.end-view.span,to:view.end-1}}));}for(const {state}of cells){assert.equal(state.frame().span,30);assert.equal(state.frame().end,50);}sync.destroy();
});
