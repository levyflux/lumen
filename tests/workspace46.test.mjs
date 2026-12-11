import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {firstChartBytes} from '../tools/first-chart-bytes.mjs';
import {onWorkspaceIdle} from '../src/idle-task.mjs';

test('direct response graphs keep marker UI optional and preserve both runtime budgets',async()=>{
 const report=await firstChartBytes();
 const {outputs}=JSON.parse(await readFile(new URL('../dist/.build/bundle-metafile.json',import.meta.url)));
 const imports=outputs['dist/direct.mjs'].imports.filter(row=>row.kind==='dynamic-import').map(row=>row.path);
 assert.ok(imports.includes('./direct-assets.mjs'));
 assert.ok(imports.some(path=>path.startsWith('dist/direct-workspace-')));
 for(const [scenario,budget] of [['default',111120],['extrasOff',108038]]){
  const phases=report.phases[scenario];
  assert.ok(phases.beforePaint.gzipBytes<=40000);
  assert.ok(phases.wholeRun.gzipBytes<=budget);
  assert.deepEqual(phases.beforeVisibleUI,phases.afterIdle);
  const files=phases.beforeVisibleUI.files.map(row=>row.file);
  assert.ok(files.some(name=>name.startsWith('direct-workspace-')));
  assert.ok(files.includes('direct-assets.mjs'));
  assert.ok(!files.some(name=>/^direct-(markers-|scripts-api-|alert-advanced-|agent-commands-|chart-sessions-)/.test(name)));
  assert.equal(files.some(name=>name.startsWith('direct-chart-appearance-')),scenario==='extrasOff');
 }
 assert.ok(report.otherOptional.files.some(row=>row.file.startsWith('direct-markers-')));
});

test('idle setup has a deadline and can be canceled on both scheduler paths',async()=>{
 let pending,timeout;
 const win={requestIdleCallback(fn,options){pending=fn;timeout=options.timeout;return 7;},cancelIdleCallback(id){assert.equal(id,7);pending=null;}};
 const cancel=onWorkspaceIdle(win,()=>{});
 assert.ok(pending&&timeout>0);
 cancel();assert.equal(pending,null);
 let count=0;
 onWorkspaceIdle({},()=>count++)();
 await new Promise(resolve=>onWorkspaceIdle({},resolve));
 assert.equal(count,0);
});

test('workspace takes the original canvas and its backing store, with the production accessibility attributes',async()=>{
 const {adoptPlotCanvas}=await import('../src/workspace-shell.mjs');
 const attributes=new Map([['style','width:500px'],['id','first-chart-canvas']]);
 const canvas={width:1000,height:600,dataset:{count:'5'},lumenFoundationView:{count:5},
  removeAttribute:key=>attributes.delete(key),setAttribute:(key,value)=>attributes.set(key,value)};
 const plot={attributes:[{name:'id',value:'plot'},{name:'aria-describedby',value:'keyboard'}],
  replaceWith(node){assert.equal(node,canvas);}};
 adoptPlotCanvas({getElementById:id=>id==='plot'?plot:null},canvas);
 assert.deepEqual([...attributes],[['id','plot'],['aria-describedby','keyboard']]);
 assert.equal(canvas.lumenFoundationView,undefined);
 assert.equal(canvas.lumenView,undefined);
 assert.deepEqual([canvas.width,canvas.height],[1000,600]);
});

test('a document parses the shell and stylesheet once and clones independent pane fragments',async()=>{
 const {cloneWorkspaceShell}=await import('../src/workspace-shell.mjs');
 const parses=[],styles=[];
 const doc={
  createElement(tag){
   if(tag==='template')return {content:{prepend:style=>styles.push(style)},set innerHTML(html){parses.push(html);}};
   return {textContent:''};
  },
  importNode(template,deep){assert.ok(deep);return {template};}
 };
 const panes=Array.from({length:16},()=>cloneWorkspaceShell(doc,'css','markup'));
 assert.deepEqual(parses,['markup']);
 assert.deepEqual(styles,[{textContent:'css'}]);
 assert.equal(new Set(panes).size,16);
 assert.equal(new Set(panes.map(pane=>pane.template)).size,1);
});
