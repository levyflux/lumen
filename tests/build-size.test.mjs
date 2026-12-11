import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {dedupeCSS,minifyMarkup} from '../scripts/asset-minify.mjs';
import {runtimeNotices} from '../scripts/runtime-notices.mjs';
import {mountDeferredUI} from '../src/deferred-ui.mjs';

test('CSS dedupe preserves priority, contexts, invalid-value fallbacks and public tokens',()=>{
 const css='.x{width:10px;color:#fff;--size:1px}.y{width:2px}.x{width:20px;color:#000;--size:2px}@media (max-width:600px){.x{width:30px}}';
 const out=dedupeCSS(css);assert.equal(out.removed,3);assert.match(out.css,/width:20px/);assert.match(out.css,/--size:2px/);assert.match(out.css,/@media[^]*width:30px/);assert.match(out.css,/\.y\{width:2px/);
 const priority=dedupeCSS('.x{width:1px!important}.x{width:2px}').css;assert.match(priority,/width:1px!important/);assert.match(priority,/width:2px/);
 const fallback=dedupeCSS('.x{width:10px;height:100vh}.x{width:none;height:100dvh}').css;assert.match(fallback,/width:10px/);assert.match(fallback,/height:100vh/);
 const multi=dedupeCSS('.x,.y{color:#fff}.x{color:#000}').css;assert.match(multi,/color:#fff/,'do not mutate a selector-list subset');
 const quoted=dedupeCSS('.x{content:"a;b:{c}"}.x{color:#fff}').css;assert.match(quoted,/content:"a;b:\{c\}"/);
});
test('HTML minification keeps inline text separation, safe attributes, and rejects raw-text assets',()=>{
 const html=minifyMarkup('<div class="root"><span id="one">A</span>\n  <span>B</span></div>');assert.equal(html,'<div class=root><span id=one>A</span> <span>B</span></div>');assert.throws(()=>minifyMarkup('<script>hi</script>'),/raw-text/);
});
test('runtime notice selection preserves actual bundled licenses and is conservative for unknown deps',async()=>{
 const full=await readFile(new URL('../THIRD_PARTY_NOTICES.txt',import.meta.url),'utf8');const selected=runtimeNotices(full,{inputs:{'/node_modules/d3-array/dist/x.js':{}}});assert.match(selected,/Copyright 2010-2026 Mike Bostock/);assert.match(selected,/Copyright 2021/);assert.match(selected,/Permission to use/);assert.doesNotMatch(selected,/Scott Logic/);assert.equal(runtimeNotices(full,{inputs:{'/node_modules/other/x.js':{}}}),full);
});
function fixture(load,model='sync'){
 class Menu extends EventTarget{open=false;}
 const menu=new Menu(),root={children:[],attributes:{},ownerDocument:{createElement(){return {setAttribute(){}};}},setAttribute(k,v){this.attributes[k]=v;},replaceChildren(){this.children=[];},append(...nodes){this.children.push(...nodes);}};
 const control=mountDeferredUI({root,menu,load,mount:'mount',args:{model}});return {menu,root,control};
}
test('lazy editor loads once on open, retains latest model, refreshes synchronously after mount, and disposes',async()=>{
 let imports=0,refreshes=0,disposed=0;
 const f=fixture(async()=>{imports++;return {mount(args){assert.equal(args.model,'sync');return {refresh(){refreshes++;},destroy(){disposed++;}};}};});
 assert.equal(imports,0);f.control.refresh();f.menu.open=true;f.menu.dispatchEvent(new Event('toggle'));await f.control.load();assert.equal(imports,1);assert.equal(f.root.attributes['aria-busy'],'false');f.control.refresh();assert.equal(refreshes,1);await f.control.load();assert.equal(imports,1);f.control.destroy();assert.equal(disposed,1);
});
test('lazy editor retry and destruction during import do not lose model state or mount into disposed charts',async()=>{
 let attempt=0;const f=fixture(async()=>{if(++attempt===1)throw Error('offline');return {mount(){return {};}};});await f.control.load();assert.equal(f.root.children[1].textContent,'重试');await f.control.load();assert.equal(attempt,2);assert.equal(f.root.attributes['aria-busy'],'false');f.control.destroy();
 let resolve,mounted=false;const g=fixture(()=>new Promise(r=>resolve=r));const pending=g.control.load();g.control.destroy();resolve({mount(){mounted=true;return {};}});await pending;assert.equal(mounted,false);
});
test('production lazy boundary has no eager editor import; standalone remains single-file; readable dev entry exists',async()=>{
 const core=await readFile(new URL('../dist/direct.mjs',import.meta.url),'utf8'),html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
 const emitted=(await readdir(new URL('../dist/',import.meta.url))).filter(n=>/^direct-workspace-.+\.mjs$/.test(n));assert.equal(emitted.length,1);const workspace=await readFile(new URL('../dist/'+emitted[0],import.meta.url),'utf8');assert.match(workspace,/import\(["']\.\/direct-optional-editors-[^"']+\.mjs["']\)/);assert.doesNotMatch(core,/^import[^;]*direct-optional-editors[^;]*;/m);assert.doesNotMatch(html,/import\(["']\.\/direct-/);assert.ok(html.includes('WebAssembly'));assert.ok((await readFile(new URL('../dist/direct.dev.mjs',import.meta.url),'utf8')).includes('function mountChart'));
 const names=(await readdir(new URL('../dist/',import.meta.url))).filter(n=>/^direct-(?!dev-).+\.mjs$/.test(n));assert.ok(names.length>=2);const ui=await import('../dist/'+names.find(n=>n.startsWith('direct-optional-editors-')));assert.equal(typeof ui.mountIndicatorPicker,'function');assert.equal(typeof ui.mountWalletFlowControls,'function');
 const assets=await readFile(new URL('../dist/direct-assets.mjs',import.meta.url),'utf8');assert.ok(assets.includes('lumen-workspace lw'),'the original workspace class stays as a compatibility alias');
 assert.ok(assets.includes('.lw'),'compiled root CSS uses the short alias');
});

test('editor opening after model changes sees the latest synchronous model',async()=>{
 const model={value:1},f=fixture(async()=>({mount(args){assert.equal(args.model.value,3);return {};}}),model);model.value=3;f.control.refresh();await f.control.load();f.control.destroy();
});
