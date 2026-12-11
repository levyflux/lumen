import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceTextbox} from '../tools/dev25-editor-state.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext} from '../tools/draw-count.mjs';
import {mountScriptEditor} from '../src/script-editor.mjs';
import {compileUserDiagnostics} from '../src/script-compile.mjs';

// Model Playwright's accessible-role resolution against the actual editor nodes.
// The mock explicitly rejects a hidden source read (the original dev25 failure).
function fixture(mobile){
 const dom=createCountingDOM([],countingContext),{doc}=dom;
 doc.defaultView.matchMedia=()=>({matches:mobile});
 const ui=mountScriptEditor({root:doc,element:doc.body,api:{list:()=>[],subscribe:()=>()=>{},compile:compileUserDiagnostics,alerts:{list:()=>[]}}});
 ui.open();const dialog=doc.body.querySelector('.lumen-script-editor'),tools=dialog.querySelector('.script-editor-tools'),textarea=dialog.querySelector('textarea'),calls=[];
 const visible=()=>dialog.open&&(!mobile||!tools.open);
 const input={
  async waitFor(options){calls.push('source-visible');assert.equal(options.state,'visible');assert.ok(visible(),'source must be exposed before role-based operations');},
  async inputValue(){assert.ok(visible(),'role-based read cannot resolve hidden source');return textarea.value;},
  async focus(){assert.ok(visible());calls.push('source-focus');textarea.focus();}
 };
 const editor={
  async waitFor(options){calls.push('editor-visible');assert.equal(options.state,'visible');assert.ok(dialog.open);},
  locator(selector){assert.equal(selector,'.script-editor-tools');return {async evaluate(fn){calls.push('close-report');fn(tools);}};},
  getByRole(role,options){calls.push('source-role');assert.equal(role,'textbox');assert.equal(options.exact,true);assert.equal(options.name,textarea.getAttribute('aria-label'));assert.equal(options.name,'Lumen Script 源码');return input;}
 };
 return {ui,tools,textarea,input,editor,calls,doc};
}
for(const length of [15000,21000])test('mobile report → source preserves the full '+length+' character paste and accessible label',async()=>{
 const f=fixture(true);try{
  const source='//@version=5\nindicator("Retained")\nplot(close)\n//'+'.'.repeat(length);
  f.textarea.selectionStart=0;f.textarea.selectionEnd=f.textarea.value.length;
  f.textarea.onpaste({clipboardData:{getData:()=>source},preventDefault(){}});
  f.tools.open=true; // paste() ends here, with the mobile source hidden.
  await assert.rejects(f.input.inputValue(),/hidden source/,'original read order fails');
  const input=await sourceTextbox(f.editor,true);
  assert.equal(await input.inputValue(),source);
  assert.equal(f.tools.open,false);
  assert.deepEqual(f.calls,['editor-visible','close-report','source-role','source-visible']);
  if(length>16384){assert.ok(f.textarea.classList.contains('script-plain'));const result=await compileUserDiagnostics(source);assert.equal(result.ok,false);assert.equal(result.diagnostics[0].code,'LIMIT_SOURCE');}
  await input.focus();assert.equal(f.doc.activeElement,f.textarea);
 }finally{f.ui.destroy();}
});
test('every subsequent mobile read/focus re-establishes source visibility after report reopening',async()=>{
 const f=fixture(true);try{for(let i=0;i<3;i++){f.tools.open=true;await(await sourceTextbox(f.editor,true)).focus();assert.equal(f.tools.open,false);}assert.equal(f.calls.filter(c=>c==='close-report').length,3);}finally{f.ui.destroy();}
});
test('desktop source stays accessible while its report disclosure remains open',async()=>{
 const f=fixture(false);try{f.tools.open=true;const input=await sourceTextbox(f.editor,false);assert.equal(f.tools.open,true);assert.equal(await input.inputValue(),f.textarea.value);assert.deepEqual(f.calls,['editor-visible','source-role','source-visible']);}finally{f.ui.destroy();}
});
