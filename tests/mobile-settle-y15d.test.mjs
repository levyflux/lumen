import test from'node:test';import assert from'node:assert/strict';import{mobileSheetLayout}from'../src/mobile-sheet-layout.mjs';import{indicatorPaneLayout}from'../src/indicator-layout.mjs';import{mountMobileSheets}from'../src/mobile-sheets.mjs';import{createCountingDOM}from'../tools/dom-count.mjs';import{countingContext}from'../tools/draw-count.mjs';
function profile(base,reserve,extra,panes){const available=Math.round(base-reserve),layout=indicatorPaneLayout(available,panes,{compact:true,embedded:true,mobile:true,isPublic:n=>n==='PUBLIC'}),height=Math.round(available+layout.extra+extra),paneStart=height-50-layout.total,top=8,volume=Math.min(Math.max(16,(paneStart-top)*.08),Math.max(0,paneStart-top-7-280));return {available,height,top,bottom:paneStart-volume-7};}
test('quantized budgets reach a fixed point with REAL volume clamp/pane allocation and CSS integer clientHeight',()=>{for(const base of [340,400,401,435,499,500,501,555,640])for(const panes of [[],['OI'],['OI','FUNDING'],['WALLET_FLOW'],['PUBLIC']]){let reserve=0,extra=0;for(const requested of [0,379.8,0,141.6,0]){let stable=false;for(let i=0;i<16;i++){const v=profile(base,reserve,extra,panes),next=mobileSheetLayout({viewport:844,...v,priceHeight:v.bottom-v.top,reserve,extra,requested});assert.ok(Number.isInteger(next.height)&&Number.isInteger(next.extra));if(next.height===reserve&&next.extra===extra){assert.ok(v.bottom-v.top>=280-1e-9);assert.deepEqual(mobileSheetLayout({viewport:844,...v,priceHeight:v.bottom-v.top,reserve,extra,requested}),next);stable=true;break;}reserve=next.height;extra=next.extra;}assert.ok(stable,JSON.stringify({base,panes,requested,reserve,extra}));}}});
function fixture(){const d=createCountingDOM([],countingContext),{doc,node}=d,win=doc.defaultView;doc.head=doc.createElement('head');doc.addEventListener=(...a)=>doc.body.addEventListener(...a);doc.removeEventListener=(...a)=>doc.body.removeEventListener(...a);win.innerHeight=844;win.MutationObserver=class{observe(){}disconnect(){}};win.ResizeObserver=class{constructor(fn){this.fn=fn;}observe(){}disconnect(){}};Object.getPrototypeOf(doc.body).prepend=function(...nodes){const first=this.firstChild;for(const n of nodes)this.insertBefore(n,first);};doc.body.dataset.thumb='true';node('plot-scroll').clientHeight=node('plot').clientHeight=500;node('plot').lumenView={height:500,top:8,bottom:315};const parent=node('mobile-sheet');parent.tagName='DIALOG';parent.setAttribute('open','');parent.open=true;doc.body.append(parent);const indicator=doc.createElement('dialog');indicator.className='indicator-modal';indicator.setAttribute('open','');indicator.open=true;parent.append(indicator);const ui=mountMobileSheets({root:doc,body:doc.body,canvas:node('plot')});return {...d,ui,parent,indicator};}
test('closing legacy indicator modal preserves parent and close control; thumb-owned parent closes only once',()=>{const f=fixture();try{f.ui.scan();f.indicator.dispatchEvent({type:'close'});assert.equal(f.parent.open,true);f.parent.dataset.thumbPickerOwner='true';f.indicator.dispatchEvent({type:'close'});assert.equal(f.parent.open,false);assert.equal(f.parent.dataset.thumbPickerOwner,undefined);f.parent.open=true;f.indicator.dispatchEvent({type:'close'});assert.equal(f.parent.open,true);}finally{f.ui.destroy();}});
test('sheet controller schedules no self-perpetuating rAF or DOM writes after layout settles',()=>{const f=fixture();try{f.indicator.removeAttribute('open');f.parent.removeAttribute('open');let reserve=0,extra=0;for(let i=0;i<16;i++){const v=profile(435,reserve,extra,['OI','FUNDING']);f.node('plot-scroll').clientHeight=v.available;f.node('plot').clientHeight=v.height;f.node('plot').lumenView={...v};f.ui.scan();const nextR=Number(f.doc.body.style.getPropertyValue('--thumb-reserve').replace('px','')),nextE=Number(f.doc.body.style.getPropertyValue('--thumb-chart-extra').replace('px',''));if(nextR===reserve&&nextE===extra)break;reserve=nextR;extra=nextE;}
 f.frames.clear();f.reset();for(let i=0;i<30;i++)f.ui.scan();assert.equal(f.frames.size,0);assert.equal(f.stats.writes.style||0,0);f.doc.body.dispatchEvent({type:'lumen:view'});assert.equal(f.frames.size,1);for(const [id,frame]of [...f.frames]){f.frames.delete(id);frame();}assert.equal(f.frames.size,0,'one external notification produces one scan, no idle loop');assert.equal(f.stats.writes.style||0,0);
 }finally{f.ui.destroy();}});

test('a one-pixel canvas resize consumes the previous price correction only once',()=>{
 const f=fixture();
 try{
  f.indicator.removeAttribute('open');f.parent.removeAttribute('open');
  const canvas=f.node('plot');
  canvas.lumenView={height:500,top:8,bottom:287.58};
  const extra=()=>f.doc.body.style.getPropertyValue('--thumb-chart-extra');
  f.ui.scan();
  assert.equal(extra(),'1px');
  canvas.clientHeight=501;
  f.ui.scan();
  assert.equal(extra(),'1px','observer fired before the 501 px canvas was painted');
  canvas.lumenView={height:501,top:8,bottom:288.47};
  f.ui.scan();
  assert.equal(extra(),'1px','the current paint reaches the price reserve');
 }finally{f.ui.destroy();}
});
