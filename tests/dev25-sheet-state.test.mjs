import test from 'node:test';import assert from 'node:assert/strict';
import {appearanceSettings,settledSheetSnapshot,readSheetSnapshot} from '../tools/dev25-sheet-state.mjs';
const state=(overrides={})=>({identity:'appearance-dialog lumen-mobile-sheet',open:true,height:379,top:413,bottom:792,hit:{height:44,top:413,bottom:457},pill:{height:4,width:36},checkboxes:[],price:{top:90,bottom:370,height:280},layout:{canvasHeight:600,viewHeight:600,canvasTop:82,reserve:'379px',extra:'100px'},...overrides});
test('appearance locator excludes the identically named legacy settings dialog during lazy opening',()=>{
 const nodes=[{name:'图表设置',className:'legacy',open:true},{name:'图表设置',className:'appearance-dialog',open:true}];
 const locator=items=>({items,and(other){return locator(items.filter(n=>other.items.includes(n)));}});
 const page={getByRole(role,options){assert.equal(role,'dialog');assert.equal(options.name,'图表设置');assert.equal(options.exact,true);return locator(nodes);},locator(selector){assert.equal(selector,'.appearance-dialog[open]');return locator(nodes.filter(n=>n.className==='appearance-dialog'&&n.open));}};
 assert.deepEqual(appearanceSettings(page).items,[nodes[1]]);
});
test('matching OLD canvas dimensions do not count as settled while sheet/budget geometry changes',async()=>{
 const frames=[state({identity:'mobile-sheet'}),state({layout:{canvasHeight:800,viewHeight:600}}),state({price:{top:90,bottom:650,height:560}}),state(),state()];let index=0,ticks=0;
 const result=await settledSheetSnapshot(async()=>frames[Math.min(index++,frames.length-1)],async()=>ticks++);
 assert.equal(ticks,4);assert.equal(result.price.bottom,370);assert.equal(result.top,413);
});
test('settling does NOT excuse persistent overlap or lower the280px/55% assertion boundaries',async()=>{
 const overlap=state({price:{top:90,bottom:450,height:360}}),result=await settledSheetSnapshot(async()=>overlap,async()=>{});
 assert.equal(result.price.bottom,450);assert.throws(()=>assert.ok(result.price.bottom<=result.top+2));
 const short=state({price:{top:90,bottom:369,height:279}});assert.throws(()=>assert.ok(short.price.height>=280));
 const tall=state({height:466});assert.throws(()=>assert.ok(tall.height<=844*.55+1));
});
test('closed/stale geometry times out explicitly with the last diagnostic, rather than asserting mixed frames',async()=>{
 await assert.rejects(settledSheetSnapshot(async()=>state({open:false}),async()=>{},{attempts:3}),/did not settle/);
 await assert.rejects(settledSheetSnapshot(async()=>state({layout:{canvasHeight:600,viewHeight:800}}),async()=>{},{attempts:3}),/viewHeight/);
});
test('sheet and price boxes are sampled together, including logical price bottom, not lower subpanes',()=>{
 let reads=0;const sheet={id:'',className:'appearance-dialog',tagName:'DIALOG',open:true,getBoundingClientRect(){reads++;return {top:413,bottom:792,height:379};},querySelector(){return null;},querySelectorAll(){return [];}};
 const root={getElementById:()=>({clientHeight:310}),querySelector:()=>({style:{getPropertyValue:key=>key==='--thumb-reserve'?'379px':'100px'}})};
 const canvas={clientHeight:600,lumenView:{height:600,top:8,bottom:288},getRootNode:()=>root,getBoundingClientRect(){reads++;return {top:82,height:600};}};
 const result=readSheetSnapshot(sheet,canvas);assert.equal(reads,2);assert.deepEqual(result.price,{top:90,bottom:370,height:280});assert.equal(result.layout.canvasHeight,600);assert.ok(result.price.bottom<=result.top+2,'lower panes can overflow; price pane must not');
});
