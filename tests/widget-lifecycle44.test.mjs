import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext} from '../tools/draw-count.mjs';
import {mountLibraryUI} from '../src/script-library-ui.mjs';
import {placeHoverCard} from '../src/hover-card.mjs';

// Run the production request path with a manually resolved feature import. The
// narrow pane fits the loading text but not the styled, complete preview.
for(const fits of [false,true])test('first hover waits for styled preview geometry, without a loading-card flash; fits='+fits,async()=>{
 const source=await readFile(new URL('../src/markers.js',import.meta.url),'utf8');
 const start=source.indexOf('  function requestWalletUI('),end=source.indexOf('\n  function showMembers(',start);
 let resolve,installed=false;const pending=new Promise(r=>resolve=r),writes=[],detail={textContent:'',dataset:{},_hidden:true,get hidden(){return this._hidden;},set hidden(v){writes.push(v);this._hidden=v;}},group={button:{isConnected:true,hidden:false},hoverPreview:true};
 const bounds={left:0,right:344,top:0,bottom:fits?400:100};
 assert.ok(placeHoverCard({width:280,height:18,bounds}),'provisional loading text would fit');
 const context={detail,selection:null,hovered:group,memberListOpen:false,walletUI:undefined,walletUIPromise:undefined,walletIntent:undefined,__DIRECT_ONLY__:true,loadWalletUI:()=>pending,walletContext:()=>({}),selectPoint(){},positionDetail(){throw Error('Unstyled preview must not be measured');}};
 runInNewContext(source.slice(start,end).replace("import('./wallet-detail-ui.mjs')",'loadWalletUI()')+'\nthis.request=requestWalletUI;',context);
 context.request('previewGroup',[group]);context.request('previewGroup',[group]);
 assert.equal(detail.hidden,true);assert.ok(!writes.includes(false),'no visible interim card while CSS/module is pending');
 resolve({createWalletDetailUI(){installed=true;return {previewGroup(){assert.equal(installed,true);detail.textContent='complete styled preview';detail.hidden=!placeHoverCard({width:280,height:140,bounds});}};}});
 await context.walletUIPromise;
 assert.equal(detail.hidden,!fits);assert.equal(writes.filter(v=>v===false).length,fits?1:0);
});

test('library rows remain attached while late analysis replaces metadata during mobile scroll',()=>{
 const d=createCountingDOM([],countingContext),container=d.doc.createElement('section'),library={namespace:'local',name:'Stats',version:1,source:'library("Stats")\nexport f(x)=>x',exports:[{name:'f',kind:'function'}],usedBy:['script-a']},api={list:()=>[{key:'script-a',name:'Named script'}],libraries:{list:()=>[library]}};
 d.doc.body.append(container);const ui=mountLibraryUI({container,api,getSource:()=>library.source,open(){},showError(e){throw e;},saved(){}});
 try{
  ui.refresh();const row=container.querySelector('.script-library-row'),parent=row.parentNode;let removals=0;
  // Observe actual detach/reinsert, not just the final node's identity.
  const replace=parent.replaceChildren.bind(parent);parent.replaceChildren=(...nodes)=>{if(parent.children.includes(row))removals++;return replace(...nodes);};
  row.scrollTop=17;row.querySelector('button').focus();const focus=d.doc.activeElement;
  ui.refresh({library:{name:'Stats',exports:library.exports},imports:[]});
  ui.refresh({library:{name:'Stats',exports:library.exports},imports:[],infos:[{message:'analysis complete'}]});
  assert.equal(container.querySelector('.script-library-row'),row);
  assert.equal(row.parentNode,parent);assert.equal(removals,0);assert.equal(row.scrollTop,17);assert.equal(d.doc.activeElement,focus);
 }finally{ui.destroy();}
});

test('lazy wallet owner synchronously installs its stylesheet before measuring complete preview content',async()=>{
 const {installWidgetStyles}=await import('../src/widget-styles.mjs'),{css:widgetCSS}=await import('../dist/deferred-widget-css.mjs');
 const d=createCountingDOM([],countingContext),detail=d.node('trade-detail'),make=(tag,cls,text='')=>Object.assign(d.doc.createElement(tag),{className:cls,textContent:text}),trade={wallet:'Local wallet',side:'buy'},group={button:d.doc.createElement('button'),trades:[trade],members:new Map([['wallet',{}]])};let measurements=0;
 const source=(await readFile(new URL('../src/wallet-detail-ui.mjs',import.meta.url),'utf8')).replace(/^import .*;\n/gm,'').replace('export function createWalletDetailUI','function createWalletDetailUI');
 const context={installWidgetStyles,widgetCSS,__DIRECT_ONLY__:true};runInNewContext(source+'\nthis.create=createWalletDetailUI;',context);
 const opts={doc:d.doc,events:d.doc,detail,state:{selection:null},make,avatar:()=>make('span','trade-avatar'),direction:()=>make('span','trade-direction'),formatVolume:String,opts:{formatPrice:String},summarizeWalletEvent:()=>({amount:1,price:2000,count:1,time:0}),positionDetail(){measurements++;assert.equal(d.doc.body.querySelectorAll('.lumen-widget-css').length,1);assert.ok(detail.querySelector('.trade-hover-value'));detail.hidden=!placeHoverCard({width:280,height:140,bounds:{left:0,right:344,top:0,bottom:100}});}};
 const owner=context.create(opts);assert.equal(detail.hidden,true);owner.previewGroup(group);assert.equal(detail.hidden,true);assert.equal(measurements,1);context.create(opts);assert.equal(d.doc.body.querySelectorAll('.lumen-widget-css').length,1);
});
