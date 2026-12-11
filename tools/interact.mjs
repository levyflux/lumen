import {installLiveTailGate} from './live-tail-gate.mjs';
import {sameBarOrOneRollover,walletCandidateBars,wheelPathTo,WHEEL_QUIET_MS} from './interact-invariants.mjs';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const results={url:process.env.LUMEN_URL||'http://127.0.0.1:4177',started:new Date().toISOString(),diagnosticSource:'canvas.lumenView drawing coordinates and DOM bounding rectangles',steps:[],consoleErrors:[],pageErrors:[],pageErrorStacks:[],diagnostics:[],passed:false};
let browser,page,liveTailGate,market='spot';
const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
try {
 browser=await (await installedPlaywright()).chromium.launch({executablePath:chromiumPath()});
 page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900},hasTouch:true});
 page.on('console',message=>{if(message.type()==='error'){results.consoleErrors.push(message.text());console.error(message.text());}});
 page.on('pageerror',error=>{results.pageErrors.push(error.message);results.pageErrorStacks.push(error.stack||error.message);console.error(error.stack||error.message);});
 const testUrl=new URL(results.url);testUrl.searchParams.set('test','1');results.url=testUrl.href;
 await page.addInitScript(()=>{if(new URLSearchParams(location.search).get('test')==='1')Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='denied';static requestPermission(){return Promise.resolve('denied');}}});});
 liveTailGate=await installLiveTailGate(page);
 await page.goto(results.url);
 await page.waitForFunction(()=>document.querySelector('#health')?.dataset.ready==='true'&&document.querySelector('#spot>div')?.shadowRoot?.querySelector('#plot')?.lumenView?.count>=20,null,{timeout:240000});
 const view=()=>page.evaluate(id=>{
  const root=document.querySelector('#'+id+'>div').shadowRoot,c=root.querySelector('#plot'),rect=c.getBoundingClientRect();
  return {...c.lumenView,rect:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},ohlc:[...root.querySelectorAll('#info>span')].slice(0,4).map(n=>n.textContent).join(' ')};
 },market);
 async function settle(){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.waitForFunction(()=>{
   const cards=[...document.querySelectorAll('article[data-market]')].filter(card=>!card.hidden&&card.getClientRects().length);
   return cards.length>0&&cards.every(card=>{
    const c=card.querySelector('.chart>div')?.shadowRoot?.querySelector('#plot'),v=c?.lumenView;
    return c?.clientWidth>0&&c.clientHeight>0&&c.width===Math.round(c.clientWidth*devicePixelRatio)&&c.height===Math.round(c.clientHeight*devicePixelRatio)&&v?.width===c.clientWidth&&v.height===c.clientHeight;
   });
  });
 }
 async function closeSettings(id){
  if(await page.locator('#'+id+' .indicator-modal').isVisible())await page.locator('#'+id+' [data-indicator-close]').click();
  const close=page.locator('#'+id+' #menu-close');
  if(await close.isVisible())await close.click();
  else if(await page.evaluate(id=>!!document.querySelector('#'+id+'>div')?.shadowRoot?.querySelector('#theme')?.open,id))await page.locator('#'+id+' #theme > summary[aria-label="外观"]').click();
  await page.locator('#'+id+' #mobile-sheet').waitFor({state:'hidden'});
  await page.waitForFunction(id=>!document.querySelector('#'+id+'>div')?.shadowRoot?.querySelector('#theme')?.open,id);
 }
 async function selectMarket(id){
  market=id;const tab=page.locator('[data-segment='+id+']');
  if(await tab.isVisible()&&await tab.getAttribute('aria-selected')!=='true'){
   for(const other of ['spot','perp'])if(other!==id)await closeSettings(other);
   await tab.click();
  }
  await page.waitForFunction(id=>{const card=document.querySelector('#'+id+'-card');return card&&!card.hidden&&card.getClientRects().length>0;},id);
  await settle();
 }
 async function openSettings(id){
  await selectMarket(id);
  for(const other of ['spot','perp'])if(other!==id)await closeSettings(other);
  const menu=page.locator('#'+id+' #theme');
  if(await menu.getAttribute('open')===null)await page.locator('#'+id+' #theme > summary[aria-label="外观"]').click();
  if(await page.evaluate(()=>matchMedia('(max-width:800px)').matches))await page.locator('#'+id+' #mobile-sheet').waitFor({state:'visible'});
  if(await page.evaluate(()=>matchMedia('(max-width:800px)').matches))await page.locator('#'+id+' #menu-close').waitFor({state:'visible'});
  else await page.locator('#'+id+' #theme .menu-card').waitFor({state:'visible'});
 }
 async function setSubmenu(id,name,open){
  const details=page.locator('#'+id+' #'+name);
  if((await details.getAttribute('open')!==null)!==open)await details.locator(':scope > summary').click();
  await page.waitForFunction(({id,name,open})=>document.querySelector('#'+id+'>div')?.shadowRoot?.getElementById(name)?.open===open,{id,name,open});
 }
 async function waitChartReady(id,interval){
  await page.waitForFunction(({id,interval})=>{
   const root=document.querySelector('#'+id+'>div')?.shadowRoot,v=root?.querySelector('#plot')?.lumenView;
   return v?.count>0&&!root.querySelector('.lumen-workspace').classList.contains('loading')&&(!interval||v.intervalMs===interval);
  },{id,interval},{timeout:90000});
 }
 async function waitLiveReady(minCount=1){
  await page.waitForFunction(min=>document.querySelector('#health')?.dataset.ready==='true'&&(document.querySelector('#spot>div')?.shadowRoot?.querySelector('#plot')?.lumenView?.count??0)>=min,minCount,{timeout:240000});
  await settle();
 }
 async function log(phase){
  await settle();const v=await view();
  const gutter=await page.locator('#'+market+' #plot').evaluate(c=>{
   const root=c.getRootNode(),workspace=root.querySelector('.workspace'),rail=root.querySelector('#chart-tools');
   return {left:c.getBoundingClientRect().left-workspace.getBoundingClientRect().left,railRight:rail.getBoundingClientRect().right,plotLeft:c.getBoundingClientRect().left};
  });
  assert.ok(Math.abs(gutter.left-v.gutter)<=1,'canvas starts after the desktop gutter, without a mobile gutter');
  if(v.gutter)assert.ok(gutter.railRight<=gutter.plotLeft,'tool rail stays outside plot/candles');
  assert.ok(v.span>=Math.min(10,v.count)&&v.span<=v.count,'zoom bounds');
  assert.ok(v.start>=0&&v.end<=v.count&&v.end>v.start,'pan bounds');
  const entry={phase,market,bars:v.span,first:new Date(v.firstTime).toISOString(),last:new Date(v.lastTime).toISOString(),atOldest:v.start===0,atLatest:v.end===v.count};
  results.steps.push(entry);console.log(entry);
  for(const tag of v.tags){
   assert.ok(tag.left>=-1&&tag.top>=-1&&tag.right<=v.width+1&&tag.bottom<=v.height+1,'axis tag inside pane');
   for(const tick of v.ticks)if(overlap(tag,tick)){results.diagnostics.push({phase,type:'axis-tag/tick',tag,tick});assert.fail('axis tag overlaps a tick label');}
  }
  for(const marker of v.markerPlacements||[])if(!marker.hidden){
    for(const rect of v.protectedRects||[])assert.ok(!overlap(marker.box,rect),'marker layout avoids '+rect.kind);
  }
  const markerCollisions=await page.evaluate(()=>{
    const problems=[];
    for(const card of document.querySelectorAll('article[data-market]:not([hidden])')){
      const root=card.querySelector('.chart>div').shadowRoot,canvas=root.querySelector('#plot'),origin=canvas.getBoundingClientRect(),view=canvas.lumenView;
      const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      for(const button of root.querySelectorAll('.trade-marker:not([hidden])')){
        const nodes=[button,...button.querySelectorAll('.trade-avatar,.trade-marker-more,.trade-side-badge')];
        const boxes=nodes.map(node=>{const r=node.getBoundingClientRect();return {left:r.left-origin.left,right:r.right-origin.left,top:r.top-origin.top,bottom:r.bottom-origin.top};}).filter(r=>r.right>r.left&&r.bottom>r.top);

        for(const box of boxes)for(const rect of view.protectedRects||[])if(intersects(box,rect))problems.push({market:card.dataset.market,label:button.getAttribute('aria-label'),box,protected:rect});
      }
    }
    return problems;
  });
  if(markerCollisions.length)results.diagnostics.push(...markerCollisions.map(problem=>({phase,type:'marker/protected',...problem})));
  assert.deepEqual(markerCollisions,[],'no marker bounds intersect protected information');
  const hoverCards=await page.evaluate(()=>[...document.querySelectorAll('article[data-market]:not([hidden])')].flatMap(card=>{
   const root=card.querySelector('.chart>div')?.shadowRoot,detail=root?.querySelector('#trade-detail'),canvas=root?.querySelector('#plot');
   if(!detail||detail.hidden||detail.dataset.preview!=='true'||getComputedStyle(detail).visibility==='hidden')return [];
   const c=canvas.getBoundingClientRect(),r=detail.getBoundingClientRect(),v=canvas.lumenView;
   return [{market:card.dataset.market,anchor:detail.dataset.hoverPlacement,box:{left:r.left-c.left,right:r.right-c.left,top:r.top-c.top,bottom:r.bottom-c.top},bounds:{width:v.plotWidth,top:v.top,bottom:v.bottom},pointerEvents:getComputedStyle(detail).pointerEvents,protectedRects:v.protectedRects,markers:[...root.querySelectorAll('.trade-marker:not([hidden])')].filter(n=>n.matches(':hover')).map(n=>{const r=n.getBoundingClientRect();return {left:r.left-c.left,right:r.right-c.left,top:r.top-c.top,bottom:r.bottom-c.top};})}];
  }));
  for(const hover of hoverCards){
   assert.ok(['top-left','bottom-left'].includes(hover.anchor),'preview uses a plot corner');
   assert.equal(hover.pointerEvents,'none','preview passes pointer input to the avatar');
   for(const marker of hover.markers)assert.ok(!overlap(hover.box,marker),'preview avoids the hovered avatar');
   assert.ok(hover.box.left>=0&&hover.box.right<=hover.bounds.width+1&&hover.box.top>=hover.bounds.top-1&&hover.box.bottom<=hover.bounds.bottom+1,'preview stays inside the price pane');
   for(const rect of hover.protectedRects)assert.ok(!overlap(hover.box,rect),'wallet hover card avoids '+rect.kind);
  }
  if(hoverCards.length){results.hoverCards??=[];results.hoverCards.push({phase,cards:hoverCards});}

  const issues=await page.evaluate(()=>{
   const issues=[];
   const box=n=>{const b=n.getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
   const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
   for(const card of document.querySelectorAll('article[data-market]:not([hidden])')){
    const root=card.querySelector('.chart>div').shadowRoot,bounds=box(card);
    const nodes=[...root.querySelectorAll('*'),...card.querySelectorAll('*')].filter(n=>n.namespaceURI==='http://www.w3.org/1999/xhtml'&&(n.childElementCount===0||n.matches('button,.chart-legend,.legend-item,.trade-detail,.chart-tool,.pane-chips,.tape')));
    for(const n of nodes){const r=box(n);if(!r.width||!r.height||getComputedStyle(n).visibility==='hidden')continue;
     if(r.left<bounds.left-1||r.right>bounds.right+1||r.top<bounds.top-1||r.bottom>bounds.bottom+1)issues.push({type:'clipped-by-card',market:card.dataset.market,element:n.className,box:r,card:bounds});
    }
    const legend=root.querySelector('.chart-legend'),l=box(legend);
    for(const n of root.querySelectorAll('.trade-marker,.trade-marker-more')){const r=box(n);if(r.width&&r.height&&intersects(l,r))issues.push({type:'legend/wallet-marker',market:card.dataset.market,element:n.className,legend:l,marker:r});}
    for(const item of root.querySelectorAll('.legend-item')){
     const labels=[...item.children].filter(n=>n.matches('.series-name,.series-readout,.series-annualized')&&box(n).width&&box(n).height);
     for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)if(intersects(box(labels[i]),box(labels[j])))issues.push({type:'overlapping-labels',market:card.dataset.market,first:labels[i].textContent,second:labels[j].textContent});
    }
   }
   return issues;
  });
  for(const issue of issues){results.diagnostics.push({phase,...issue});console.warn(phase,issue);}
  return v;
 }
 async function point(fraction=.48){const v=await view();return {x:v.rect.left+v.plotWidth*fraction,y:v.rect.top+v.top+(v.bottom-v.top)*.48};}
 // Wait past the full kinetic duration, not just its first rounded target frame.
 async function quietWheel(id,span,direction){
  try{await page.waitForFunction(({id,span,direction,quiet})=>{
   const canvas=document.querySelector('#'+id+'>div').shadowRoot.querySelector('#plot'),v=canvas.lumenView;
   const probe=window.__lumenWheelProbe?.diagnostic,before=id==='spot'&&probe?.events.length===1?probe.before:undefined;
   const base=before?.span??span,expected=direction===undefined?v.span:Math.max(Math.min(10,v.count),Math.min(v.count,Math.round(base*(direction<0?.87:1.15))));
   const now=performance.now(),last=canvas.__wheelQuiet;
   if(!last||last.span!==v.span||v.span!==expected){canvas.__wheelQuiet={span:v.span,at:now};return false;}
   return now-last.at>=quiet;
  },{id,span,direction,quiet:WHEEL_QUIET_MS});}catch(error){const state=await page.evaluate(id=>{const c=document.querySelector('#'+id+'>div')?.shadowRoot?.querySelector('#plot'),v=c?.lumenView;return {view:v&&{span:v.span,count:v.count,start:v.start,end:v.end,lastTime:v.defaultLastTime},quiet:c?.__wheelQuiet,probe:window.__lumenWheelProbe?.diagnostic};},id).catch(()=>null);results.diagnostics.push({kind:'wheel-timeout',id,span,direction,state});console.error('Wheel did not settle:',JSON.stringify({id,span,direction,state}));throw error;}
 }
 async function wheel(direction,steps,prefix){
  const p=await point();await page.mouse.move(p.x,p.y);
  for(let i=1;i<=steps;i++){await liveTailGate.measure(async()=>{
   await settle();await quietWheel(market);const before=await view();
   const localX=p.x-before.rect.left,anchorTime=before.visibleTimes[Math.min(before.span-1,Math.floor(localX/before.slotWidth))];
   await page.mouse.wheel(0,direction*120);
   await quietWheel(market,before.span,direction);
   const after=await log(prefix+'-'+i),anchorIndex=after.visibleTimes.indexOf(anchorTime);assert.deepEqual(after.barTimes,before.barTimes,'wheel measurement source timestamps stay frozen');assert.equal(after.count,before.count);
   assert.ok(anchorIndex>=0&&Math.abs((anchorIndex+.5)*after.slotWidth-localX)<=after.slotWidth,'wheel zoom preserves the bar under the cursor within one slot');
  });}
 }
 async function resetChart(phase){
  const p=await point();await page.mouse.dblclick(p.x,p.y);await settle();
  const v=await log(phase);
  assert.equal(v.span,v.defaultBars,'reset default bar count');
  assert.equal(v.firstTime,v.defaultFirstTime,'reset default first candle');assert.equal(v.lastTime,v.defaultLastTime,'reset default last candle');
  return v;
 }
 async function dragPan(deltaX,phase){return liveTailGate.measure(async()=>{
  await settle();await quietWheel(market);const before=await view();assert.ok(before.span<before.count,'pan requires a zoomed subset');
  const p=await point(deltaX<0?.8:.2);
  const expectedEnd=Math.max(before.span,Math.min(before.count,Math.round(before.end-deltaX/before.slotWidth)));
  const expectedShift=expectedEnd-before.end;assert.notEqual(expectedShift,0,'test drag needs room to move');
  await page.mouse.move(p.x,p.y);await page.mouse.down();await settle();
  assert.equal(await page.locator('#'+market+' #plot').evaluate(c=>getComputedStyle(c).cursor),'grabbing');
  assert.ok(await page.locator('#'+market+' .trade-marker').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).opacity==='0.2'&&getComputedStyle(n).pointerEvents==='none')),'markers fade and stop receiving pointer events during a pan');
  await page.mouse.move(p.x+deltaX,p.y,{steps:16});await page.mouse.up();
  const after=await log(phase),shift=after.end-before.end;assert.deepEqual(after.barTimes,before.barTimes,'pan measurement source timestamps stay frozen');assert.equal(after.count,before.count);
  assert.ok(Math.abs(shift-expectedShift)<=1,'pan displacement matches pixels / slot with boundary clamping');
  assert.ok(expectedShift>0?after.firstTime>before.firstTime&&after.lastTime>before.lastTime:after.firstTime<before.firstTime&&after.lastTime<before.lastTime,'first and last times move in the correct direction');
  assert.equal(after.span,before.span,'drag does not zoom');
  if(Math.abs(shift)<before.span){
   const barEqual=(actual,expected,label)=>assert.equal(actual,expected,label+': exact frozen-source identity');
   if(shift>0){barEqual(after.firstTime,before.visibleTimes[shift],'pan first candle');barEqual(before.lastTime,after.visibleTimes[before.span-1-shift],'pan last candle');}
   else {barEqual(before.firstTime,after.visibleTimes[-shift],'pan first candle');barEqual(after.lastTime,before.visibleTimes[before.span-1+shift],'pan last candle');}
  }
  results.steps.at(-1).pan={pixels:deltaX,expectedShift,actualShift:shift};
  assert.equal(await page.locator('#'+market+' #plot').evaluate(c=>getComputedStyle(c).cursor),'grab');
 });}
 async function assertAvatarSize(expected){
  const portraits=page.locator('#spot .trade-marker[data-placement=avatar]:not([hidden]) > .trade-avatar');
  await page.waitForFunction(()=>{const root=document.querySelector('#spot>div').shadowRoot,c=root.querySelector('#plot'),pane=c.getBoundingClientRect(),v=c.lumenView;return [...root.querySelectorAll('.trade-marker[data-placement=avatar]:not([hidden]) > .trade-avatar')].some(n=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>pane.left&&r.left<pane.left+v.plotWidth&&r.bottom>pane.top&&r.top<pane.top+v.height;});});
  const boxes=await portraits.evaluateAll(nodes=>nodes.flatMap(n=>{
   const r=n.getBoundingClientRect(),button=n.parentElement,canvas=button.getRootNode().querySelector('#plot'),pane=canvas.getBoundingClientRect(),v=canvas.lumenView;
   if(!r.width||!r.height||button.hidden||r.right<=pane.left||r.left>=pane.left+v.plotWidth||r.bottom<=pane.top||r.top>=pane.top+v.height)return [];
   const badge=button.querySelector('.trade-side-badge').getBoundingClientRect();return [{primary:button.dataset.primary==='true',whale:button.dataset.whale==='true',width:r.width,height:r.height,opacity:getComputedStyle(button).opacity,badge:{width:badge.width,height:badge.height}}];
  }));
  assert.equal(await page.locator('#spot .trade-marker[hidden][data-placement=avatar]').count(),0,'suppressed markers must not advertise avatar placement');
  assert.ok(boxes.length>0,'real live wallet portraits are visible');
  for(const box of boxes){const size=box.whale?(expected===22?26:30):expected;assert.equal(box.width,size);assert.equal(box.height,size);assert.equal(box.opacity,'1');assert.equal(box.badge.width,12);assert.equal(box.badge.height,12);}
  results.avatarSizes??=[];results.avatarSizes.push({viewport:page.viewportSize(),expected,count:boxes.length});
 }
 // Use real collected fills, not a fabricated wallet/receipt or a forced layout.
 async function ensureMobileAvatar(){
  await selectMarket('spot');await closeSettings('spot');
  const shown=()=>page.locator('#spot .trade-marker[data-placement=avatar]:not([hidden]) > .trade-avatar').evaluateAll(nodes=>nodes.some(n=>{const r=n.getBoundingClientRect(),c=n.getRootNode().querySelector('#plot'),p=c.getBoundingClientRect(),v=c.lumenView;return r.width>0&&r.height>0&&r.right>p.left&&r.left<p.left+v.plotWidth&&r.bottom>p.top&&r.top<p.top+v.height;}));
  if(await shown())return;
  if(await page.locator('#markers').getAttribute('data-value')!=='all'){await page.locator('#markers').click();await page.locator('#wallet-window-menu [data-window=all]').click();await settle();}
  if(await shown())return;
  const res=await page.request.get(new URL('/api/live',results.url).href);assert.ok(res.ok(),'read real collected wallet fills');const swaps=(await res.json()).swaps;assert.ok(Array.isArray(swaps)&&swaps.length,'live server has actual wallet trades');
  async function zoom(direction,fraction=.5){const before=await view(),p=await point(fraction),factor=direction>0?1.15:.87,target=Math.max(Math.min(10,before.count),Math.min(before.count,Math.round(before.span*factor)));await page.mouse.move(p.x,p.y);await page.mouse.wheel(0,direction*120);await page.waitForFunction(target=>{const v=document.querySelector('#spot>div').shadowRoot.querySelector('#plot').lumenView;return Math.abs(v.span-target)<=1;},target);await settle();}
  for(let i=0;i<30;i++){const v=await view();if(v.span>=v.count-1)break;await zoom(1);}
  const whole=await view(),candidates=walletCandidateBars(swaps,whole.barTimes,whole.intervalMs);assert.ok(candidates.length,'a collected wallet trade maps to a real loaded candle');
  for(const candidate of candidates.slice(0,8)){
   for(let n=0;n<20;n++){const v=await view();if(v.span<=30)break;const index=v.barTimes.indexOf(candidate.time);if(index<0)break;const fraction=Math.max(.1,Math.min(.9,(index-v.start+.5)*v.slotWidth/v.plotWidth));await zoom(-1,fraction);}
   await page.locator('#spot #plot').focus();
   for(let n=0;n<Math.ceil(whole.count/5)+5;n++){const v=await view(),index=v.barTimes.indexOf(candidate.time);if(index<0)break;const target=Math.max(v.span,Math.min(v.count,index+Math.ceil(v.span/2))),delta=target-v.end;if(!delta)break;const key=(Math.abs(delta)>=5?'Shift+':'')+(delta<0?'ArrowLeft':'ArrowRight');await page.keyboard.press(key);await settle();}
   await page.mouse.move(0,0);await settle();if(await shown()){results.mobileAvatarWindow={source:'collected live swaps',time:candidate.time,view:await view()};return;}
  }
  assert.fail('No rendered mobile portrait after centering collected wallet candles: '+JSON.stringify({candidates:candidates.slice(0,8),view:await view()}));
 }
 async function verifyAvatarSettings(){
  market='spot';
  const primary=page.locator('#spot .trade-marker[data-placement=avatar][data-primary=true]');
  const marker=await primary.count()?primary.first():page.locator('#spot .trade-marker[data-placement=avatar]').first();
  await marker.hover();await settle();
  const detail=page.locator('#spot #trade-detail');await detail.locator('.trade-hover-value').waitFor({state:'visible'});
  assert.equal(await detail.getAttribute('data-preview'),'true');assert.match(await detail.locator('.trade-hover-value').textContent(),/(买入|卖出).*@/);
  await log('g1-hover');await page.screenshot({path:'docs/live-markets/g1-hover.png'});
  await marker.click();assert.notEqual(await detail.getAttribute('data-preview'),'true','click pins the interactive detail');
  if(await detail.locator('.wallet-member').count())await detail.locator('.wallet-member').first().click();
  const who=await detail.locator('.trade-wallet').textContent();
  assert.equal(new URL(await detail.locator('.trade-source').getAttribute('href')).hostname,'etherscan.io');
  await detail.getByRole('button',{name:'在图上隐藏该地址',exact:true}).click();await settle();
  const hidden=await page.evaluate(()=>JSON.parse(localStorage.getItem('lumen.avatar-display.v1:spot')).hidden);
  assert.ok(hidden.length>0);const target=hidden.find(r=>r.label===who);assert.ok(target,'the actual selected wallet is persisted as hidden');
  assert.ok(await page.locator('#spot .trade-marker').evaluateAll((nodes,id)=>nodes.every(n=>n.dataset.wallet!==id),target.walletId||target.label));
  // Reload verifies that this is address-level state, independent of view/marker visibility.
  await page.reload();await waitLiveReady(20);
  assert.ok(await page.locator('#spot .trade-marker').evaluateAll((nodes,id)=>nodes.every(n=>n.dataset.wallet!==id),target.walletId||target.label));
  await openSettings('spot');await setSubmenu('spot','avatar-display',true);
  await page.locator('#spot #hidden-wallets button').filter({hasText:who}).first().click();
  for(const side of ['buy','sell']){
   await page.locator('#spot [data-avatar-side='+side+']').click();await settle();
   assert.ok(await page.locator('#spot .trade-marker').evaluateAll((nodes,side)=>nodes.every(n=>n.classList.contains('trade-'+side)),side));
  }
  await page.locator('#spot [data-avatar-side=all]').click();await setSubmenu('spot','avatar-display',false);await closeSettings('spot');await page.mouse.move(0,0);await settle();
  await assertAvatarSize(24);await log('g1-address-restored');results.avatarSettings={hidden:who,restored:true,sides:['buy','sell','all']};
 }
 await log('desktop-default');await assertAvatarSize(24);await page.mouse.move(0,0);await settle();await page.screenshot({path:'docs/live-markets/g1-markers.png'});
 await wheel(-1,5,'zoom-in');await page.screenshot({path:'docs/live-markets/interact-zoom-in.png'});
 await wheel(1,5,'zoom-out');await page.screenshot({path:'docs/live-markets/interact-zoom-out.png'});
 // Pan is tested after a fresh five-step zoom, never against the all-history view.
 await resetChart('pan-default');await wheel(-1,5,'pan-zoom-in');
 await dragPan(-300,'pan-left-300');await dragPan(300,'pan-right-300');await page.screenshot({path:'docs/live-markets/interact-pan.png'});
 await resetChart('crosshair-default');
 const legends=new Set();
 for(let i=0;i<8;i++){
  const before=await view(),column=Math.floor((before.span-1)*(.05+.9*i/7));
  const localX=before.plotLeft+(column+.5)*before.slotWidth;
  const localY=await page.locator('#'+market+' #plot').evaluate((c,x)=>{
   const v=c.lumenView,r=c.getBoundingClientRect(),root=c.getRootNode();
   for(const fraction of [.48,.38,.58,.28,.68,.78]){const y=v.top+(v.bottom-v.top)*fraction;if(root.elementFromPoint(r.left+x,r.top+y)===c)return y;}
   throw Error('No unobstructed candle-column point for crosshair');
  },localX);
  await page.mouse.move(before.rect.left+localX,before.rect.top+localY);await settle();
  const current=await log('crosshair-'+(i+1));
  assert.ok(current.crosshair&&Math.abs(current.crosshair.x-localX)<=current.slotWidth,'crosshair tracks mouse within one candle slot');legends.add(current.ohlc);
 }
 assert.ok(legends.size>1,'OHLC legend changes with the selected candle');await page.screenshot({path:'docs/live-markets/interact-crosshair.png'});
 await resetChart('double-click-reset');await page.screenshot({path:'docs/live-markets/interact-reset.png'});
 market='perp';await resetChart('perp-default');await wheel(-1,5,'perp-zoom-in');
 await dragPan(-300,'perp-pan-left-300');await dragPan(300,'perp-pan-right-300');await page.screenshot({path:'docs/live-markets/interact-perp-pan.png'});
 await resetChart('perp-reset');await page.setViewportSize({width:1280,height:720});await settle();
 const desktopMeasurements=await page.evaluate(()=>[...document.querySelectorAll('article[data-market]')].map(a=>{const c=a.querySelector('.chart>div').shadowRoot.querySelector('#plot');return {market:a.dataset.market,top:c.getBoundingClientRect().top+c.lumenView.top-a.getBoundingClientRect().top};}));
 results.desktopMeasurements=desktopMeasurements;assert.ok(desktopMeasurements.every(v=>v.top<=96));
 market='spot';await page.setViewportSize({width:390,height:844});await selectMarket('spot');
 await resetChart('mobile-reset');await wheel(-1,5,'mobile-zoom-in');const p=await point(.42);await page.mouse.move(p.x,p.y);await settle();
 const mobile=await log('mobile-hover');assert.ok(mobile.crosshair);assert.ok(mobile.bottom-mobile.top>=280);await page.screenshot({path:'docs/live-markets/interact-mobile.png'});
 await selectMarket('perp');
 const funding=page.locator('[data-pane-toggle=FUNDING]');if(await funding.getAttribute('aria-pressed')==='false')await funding.click();
 for(const [width,height] of [[390,844],[360,800]]){
  await page.setViewportSize({width,height});const current=await log('mobile-perp-'+width);assert.ok(current.bottom-current.top>=280);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.querySelector('#perp-card .tape').getBoundingClientRect().bottom<=innerHeight));
 }
 // V1: recognizable markers, non-occlusion, per-card visibility and native touch events.
 market='spot';await page.setViewportSize({width:1440,height:900});await settle();
 if(!(await view()).markersVisible){await page.locator('#spot #plot').focus();await page.keyboard.press('w');}
 await page.locator('#spot-card [data-range=reset]').click();await page.locator('#perp-card [data-range=reset]').click();await page.mouse.move(0,0);await settle();
 for(const id of ['spot','perp']){const close=page.locator('#'+id+' #trade-detail .trade-dismiss');if(await close.isVisible())await close.click();}
 await page.mouse.click(8,8);await page.mouse.move(0,0);await settle();
 await log('v1-markers');await page.screenshot({path:'docs/live-markets/v1-markers.png'});
 // Find an actual wheel sequence to exactly 30 bars, without injecting market fixtures.
 const initial=await view(),target=Math.min(30,initial.count);
 // Replan from observed state: history/count can grow during this live test.
 for(let attempt=0;attempt<80;attempt++){
  const done=await liveTailGate.measure(async()=>{await settle();await quietWheel('spot');const current=await view();if(current.span===target)return true;
  const path=wheelPathTo(current.span,target,current.count);assert.ok(path?.length,'a wheel path to 30 visible bars exists');const direction=path[0];
  const before=await view(),p=await point(.999);await page.mouse.move(p.x,p.y);
  // Keep the exact factor assertion. Capture the real hit target/event route so
  // an overlay interception cannot hide behind a wheel-settle timeout.
  const probe=await page.locator('#spot #plot').evaluate((canvas,p)=>{
   const root=canvas.getRootNode(),stack=root.querySelector('#plot-stack'),hit=root.elementFromPoint(p.x,p.y);
   const diagnostic={x:p.x,y:p.y,hit:hit?{id:hit.id,className:hit.className,tag:hit.tagName}:null,events:[]};
   window.__lumenWheelProbe?.stop();
   const capture=()=>{const v=canvas.lumenView;diagnostic.before={span:v.span,count:v.count,lastTime:v.lastTime};};
   const record=e=>diagnostic.events.push({target:e.target.id||e.target.className,deltaY:e.deltaY,prevented:e.defaultPrevented});
   stack.addEventListener('wheel',capture,true);stack.addEventListener('wheel',record);window.__lumenWheelProbe={diagnostic,stop:()=>{stack.removeEventListener('wheel',capture,true);stack.removeEventListener('wheel',record);}};
   return diagnostic;
  },p);
  try{await page.mouse.wheel(0,direction*120);await quietWheel('spot',before.span,direction);await settle();const after=await view();assert.deepEqual(after.barTimes,before.barTimes,'right-edge wheel source timestamps stay frozen');assert.equal(after.count,before.count);}
  finally{results.diagnostics.push({kind:'right-edge-wheel',span:before.span,direction,probe,...await page.evaluate(()=>{const p=window.__lumenWheelProbe;p?.stop();window.__lumenWheelProbe=null;return {eventView:p?.diagnostic.before,events:p?.diagnostic.events||[]};})});}
  return false;});if(done)break;
 }
 let zoomed=await log('v1-last-30');assert.equal(zoomed.span,target);assert.equal(zoomed.end,zoomed.count);await page.mouse.move(0,0);await settle();await log('v1-zoom-clear');
 await page.screenshot({path:'docs/live-markets/v1-markers-zoom.png'});await assertAvatarSize(24);await page.screenshot({path:'docs/live-markets/g1-markers-zoom.png'});
 await verifyAvatarSettings();
 const perpShown=await page.locator('#perp #wallet-markers-toggle').getAttribute('aria-pressed');
 await page.locator('#spot #plot').focus();await page.keyboard.press('w');await settle();
 assert.equal((await view()).markersVisible,false);assert.equal(await page.locator('#spot .trade-marker').count(),0);
 assert.equal(await page.locator('#perp #wallet-markers-toggle').getAttribute('aria-pressed'),perpShown,'visibility is per card');
 await log('v1-markers-hidden');await page.screenshot({path:'docs/live-markets/v1-markers-hidden.png'});
 await page.reload();await waitLiveReady(20);
 assert.equal((await view()).markersVisible,false,'W preference survives reload');
 await page.locator('#spot #plot').focus();await page.keyboard.press('w');await settle();assert.equal((await view()).markersVisible,true);
 await page.setViewportSize({width:390,height:844});await selectMarket('spot');
 await page.locator('#spot-card [data-range=reset]').click();await settle();
 const beforePinch=await view(),center={x:beforePinch.rect.left+beforePinch.plotWidth*.5,y:beforePinch.rect.top+beforePinch.top+(beforePinch.bottom-beforePinch.top)*.5};
 const cdp=await page.context().newCDPSession(page);
 const touches=distance=>[{id:1,x:center.x-distance/2,y:center.y,radiusX:1,radiusY:1,force:1},{id:2,x:center.x+distance/2,y:center.y,radiusX:1,radiusY:1,force:1}];
 try{
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touches(60)});await settle();
  assert.ok((await view()).markersFaded,'touch drag fades markers');
  for(let n=1;n<=6;n++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touches(60+n*15)});await settle();const current=await view();assert.ok(current.span>=Math.min(10,current.count)&&current.span<=current.count,'pinch-out respects 10–whole-series/data bounds');}
  const pinched=await log('v1-pinch');assert.ok(pinched.span<beforePinch.span,'two-finger expansion zooms in');
  for(let n=1;n<=6;n++){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touches(150-n*15)});await settle();
   const current=await view();assert.ok(current.span>=Math.min(10,current.count)&&current.span<=current.count,'pinch-in respects 10–whole-series/data bounds');
  }
  const pinchedBack=await log('v1-pinch-in');assert.ok(pinchedBack.span>pinched.span,'two-finger contraction zooms out');assert.equal(pinchedBack.span,beforePinch.span,'pinch-in restores the starting bar count');

  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await settle();assert.equal((await view()).markersFaded,false);
  await page.locator('#spot-card [data-range=reset]').click();await settle();const restored=await log('v1-pinch-reset');
  assert.equal(restored.span,restored.defaultBars);assert.equal(restored.firstTime,restored.defaultFirstTime);assert.equal(restored.lastTime,restored.defaultLastTime);
  results.pinch={before:beforePinch.span,after:pinched.span,pinchIn:pinchedBack.span,reset:restored.span};
 }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}).catch(()=>{});await cdp.detach();}
 await page.mouse.move(0,0);await settle();await ensureMobileAvatar();const phone=await log('v1-mobile');assert.ok(phone.bottom-phone.top>=280);await page.screenshot({path:'docs/live-markets/v1-mobile.png'});await assertAvatarSize(22);
 const mobileChips=await page.evaluate(()=>{
  const card=document.querySelector('#spot-card'),active=getComputedStyle(card.querySelector('.timeframes [aria-pressed=true]'));
  return [...card.querySelectorAll('.range-presets button')].filter(b=>!b.hidden).map(b=>{const style=getComputedStyle(b);return {height:b.getBoundingClientRect().height,active:b.getAttribute('aria-pressed')==='true',color:style.color,background:style.backgroundColor,radius:style.borderRadius,expectedColor:active.color,expectedBackground:active.backgroundColor,expectedRadius:active.borderRadius};});
 });
 assert.ok(mobileChips.length);for(const chip of mobileChips){assert.ok(chip.height>=32);assert.equal(chip.color,chip.expectedColor);if(chip.active){assert.equal(chip.background,chip.expectedBackground);assert.equal(chip.radius,chip.expectedRadius);}}
 results.mobileRangeChips=mobileChips;await page.screenshot({path:'docs/live-markets/g1-mobile.png'});
 // F1: actual source buckets on each card; real gaps remain multiples of the interval.
 results.timeframes=[];
 const intervals={'1m':60000,'5m':300000,'15m':900000,'1h':3600000,'4h':14400000,'1d':86400000};
 async function chooseTimeframe(id,interval){
  await selectMarket(id);await closeSettings(id);
  const intervalButton=page.locator('#'+id+'-card [data-timeframe="'+interval+'"]');
  if(await intervalButton.getAttribute('aria-pressed')==='true')await page.locator('#'+id+'-card [data-range=reset]').click();
  else await intervalButton.click();
  await waitChartReady(id,intervals[interval]);
  const v=await log('timeframe-'+id+'-'+interval),times=v.barTimes;
  assert.ok(v.count>0&&times.length===v.count,'selected timeframe has source bars');
  assert.ok(times.every(t=>t%intervals[interval]===0),'UTC bucket alignment');
  for(let i=1;i<times.length;i++){
   const spacing=times[i]-times[i-1];
   assert.ok(spacing>=intervals[interval]&&spacing%intervals[interval]===0,'bucket spacing is one interval or a real empty-bucket gap');
  }
  assert.equal(v.span,v.defaultBars,'timeframe switch resets view');
  const note=await page.locator('#'+id+' #history-note').textContent();
  if(v.count<30)assert.match(note,new RegExp('仅有 '+v.count+' 根历史 K 线'));
  results.timeframes.push({market:id,interval,count:v.count,first:times[0],last:times.at(-1),note:v.count<30?note:null});
  return v;
 }
 await page.setViewportSize({width:1440,height:900});await settle();
 for(const interval of Object.keys(intervals)){
  for(const id of ['spot','perp'])await chooseTimeframe(id,interval);
  if(['5m','1h','1d'].includes(interval)){await page.mouse.move(0,0);await settle();await page.screenshot({path:'docs/live-markets/tf-'+interval+'.png'});}
 }
 // Per-card preferences survive a reload, independently of the visible mobile segment.
 await page.reload();
 for(const id of ['spot','perp']){
  await waitChartReady(id,86400000);
  assert.equal(await page.locator('#'+id+'-card [data-timeframe="1d"]').getAttribute('aria-pressed'),'true');
 }
 await page.setViewportSize({width:390,height:844});await selectMarket(market);
 for(const id of ['spot','perp']){
  const v=await chooseTimeframe(id,'15m');assert.ok(v.bottom-v.top>=280,'mobile selected-timeframe plot >=280px');
 }
 await page.mouse.move(0,0);await settle();await page.screenshot({path:'docs/live-markets/tf-mobile-15m.png'});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight),'timeframe controls keep mobile within viewport');
 await page.setViewportSize({width:1280,height:720});await settle();
 const tfMeasurements=await page.evaluate(()=>[...document.querySelectorAll('article[data-market]')].map(card=>{const c=card.querySelector('.chart>div').shadowRoot.querySelector('#plot');return {market:card.dataset.market,top:c.getBoundingClientRect().top+c.lumenView.top-card.getBoundingClientRect().top};}));
 results.timeframeMeasurements=tfMeasurements;assert.ok(tfMeasurements.every(v=>v.top<=96),'timeframe toolbar keeps plot start <=96px');
 // F2: exercise real canvas gestures, data-coordinate persistence and wallet protection.
 results.drawings={};await page.setViewportSize({width:1440,height:900});await settle();
 for(const id of ['spot','perp'])await chooseTimeframe(id,'1m');
 async function activateDrawing(id,kind){
  await selectMarket(id);const group=['趋势线','水平线','垂直线','射线','延长线'].includes(kind)?'lines':['斐波那契','平行通道'].includes(kind)?'fib':kind==='文字'?'annotation':kind==='箭头'?'icons':kind==='矩形'?'shapes':'measure';
  if(await page.evaluate(()=>matchMedia('(max-width:800px)').matches))await openSettings(id);
  else await closeSettings(id);
  await page.locator('#'+id+' [data-drawing-group='+group+']').click();await page.locator('#'+id+' [data-drawing-tool="'+kind+'"]').click();await page.locator('#'+id+' #mobile-sheet').waitFor({state:'hidden'});await settle();assert.equal((await view()).tool,kind);
 }
 async function drawPoint(fx,fy){const v=await view();return {x:v.rect.left+v.plotWidth*fx,y:v.rect.top+v.top+(v.bottom-v.top)*fy};}
 async function canvasDrag(from,to){await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:12});await page.mouse.up();await settle();}
 async function selectTool(){await page.locator('#'+market+' #plot').focus();await page.keyboard.press('Escape');await settle();assert.equal((await view()).tool,'平移');}
 function checkDrawingProtection(v){
  for(const drawing of v.drawings)for(const box of drawing.boxes)assert.ok(v.protectedRects.some(r=>r.left===box.left&&r.right===box.right&&r.top===box.top&&r.bottom===box.bottom),'each drawing/position zone is registered for wallet protection');
  for(const marker of v.markerPlacements)if(!marker.hidden)for(const box of v.protectedRects)assert.ok(!overlap(marker.box,box),'wallet marker avoids drawings/position zones');
 }
 market='spot';const spotBefore=(await view()).drawings.length;
 await page.locator('#spot #plot').focus();await page.keyboard.press('Alt+t');await settle();assert.equal((await view()).tool,'趋势线');
 assert.ok((await view()).markersFaded,'drawing tool fades markers');
 await canvasDrag(await drawPoint(.25,.35),await drawPoint(.68,.56));
 assert.equal((await view()).drawings.length,spotBefore+1);
 await activateDrawing('spot','水平线');const hp=await drawPoint(.47,.72);await page.mouse.click(hp.x,hp.y);await selectTool();
 let spotDrawings=await log('f2-spot-drawings');assert.equal(spotDrawings.drawings.length,spotBefore+2);checkDrawingProtection(spotDrawings);
 results.drawings.spot=spotDrawings.drawings.map(d=>d.anchors);await page.mouse.move(0,0);await settle();await page.screenshot({path:'docs/live-markets/f2-drawings.png'});
 await activateDrawing('perp','多头仓位');const entryPoint=await drawPoint(.34,.53);await page.mouse.click(entryPoint.x,entryPoint.y);await settle();
 let positionView=await view(),position=positionView.drawings.find(d=>d.kind==='多头仓位');assert.ok(position);assert.equal(positionView.tool,'平移');
 const originalTP=position.anchors[3].tp,originalSL=position.anchors[3].sl;
 for(const [handle,dy] of [[3,-18],[4,14]]){
  const v=await view(),d=v.drawings.find(d=>d.index===position.index),h=d.handles.find(h=>h.handle===handle);assert.ok(h,'position handle is visible');
  const from={x:v.rect.left+h.x,y:v.rect.top+h.y},to={x:from.x,y:v.rect.top+Math.max(v.top+20,Math.min(v.bottom-20,h.y+dy))};
  await canvasDrag(from,to);
 }
 position=(await view()).drawings.find(d=>d.index===position.index);assert.ok(position.anchors[3].tp>originalTP);assert.ok(position.anchors[3].sl<originalSL);
 await page.locator('#perp #drawing-settings').click();await page.locator('#perp #position-account').fill('20000');await page.locator('#perp #position-risk').fill('2');await settle();
 position=(await view()).drawings.find(d=>d.index===position.index);assert.equal(position.anchors[3].account,20000);assert.equal(position.anchors[3].risk,2);
 assert.match(await page.locator('#perp #position-size').textContent(),/ETH.*USDC/);
 results.drawings.perp=(await view()).drawings.map(d=>d.anchors);checkDrawingProtection(await log('f2-position'));
 await page.mouse.move(0,0);await settle();await page.screenshot({path:'docs/live-markets/f2-position.png'});
 for(const id of ['spot','perp']){
  const v=await chooseTimeframe(id,'5m');assert.deepEqual(v.drawings.map(d=>d.anchors),results.drawings[id],'timeframe switches preserve exact anchor prices/timestamps and position inputs');checkDrawingProtection(v);
 }
 await page.reload();
 for(const id of ['spot','perp']){
  await waitChartReady(id,300000);
  market=id;const v=await log('f2-reload-'+id);assert.deepEqual(v.drawings.map(d=>d.anchors),results.drawings[id],'reload restores versioned symbol drawings');checkDrawingProtection(v);
 }
 market='spot';let beforeDelete=await view(),horizontal=beforeDelete.drawings.find(d=>d.kind==='水平线'),handle=horizontal.handles[0];assert.ok(handle);
 await page.mouse.click(beforeDelete.rect.left+handle.x,beforeDelete.rect.top+handle.y);await settle();assert.equal(await page.locator('#spot #drawing-kind').textContent(),'水平线');
 await page.keyboard.press('Delete');await settle();assert.equal((await view()).drawings.length,beforeDelete.drawings.length-1);results.drawings.deleted='水平线';
 for(const id of ['spot','perp'])await chooseTimeframe(id,'1m');
 market='spot';await page.setViewportSize({width:390,height:844});await selectMarket('spot');
 await activateDrawing('spot','矩形');const mobileStart=await drawPoint(.22,.35),mobileEnd=await drawPoint(.58,.6),mobileCount=(await view()).drawings.length;
 const drawingTouch=await page.context().newCDPSession(page);
 try{
  const touchPoint=(x,y)=>[{id:1,x,y,radiusX:1,radiusY:1,force:1}];
  await drawingTouch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touchPoint(mobileStart.x,mobileStart.y)});
  for(let n=1;n<=8;n++){await drawingTouch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touchPoint(mobileStart.x+(mobileEnd.x-mobileStart.x)*n/8,mobileStart.y+(mobileEnd.y-mobileStart.y)*n/8)});await settle();}
  await drawingTouch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await settle();
 }finally{await drawingTouch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}).catch(()=>{});await drawingTouch.detach();}
 await selectTool();const mobileDrawing=await log('f2-mobile');assert.equal(mobileDrawing.drawings.length,mobileCount+1);checkDrawingProtection(mobileDrawing);
 assert.ok(mobileDrawing.bottom-mobileDrawing.top>=280);await page.mouse.move(0,0);await settle();await page.screenshot({path:'docs/live-markets/f2-mobile.png'});
 results.drawings.mobileTouch=true;
 // F3: test-only tick injection drives alert logic, never the market/drawing data.
 results.alerts={};market='spot';await page.setViewportSize({width:1440,height:900});await settle();
 await chooseTimeframe('spot','1m');await selectTool();
 assert.equal(await page.evaluate(()=>typeof window.__lumenTest?.pushTick),'function','injection hook is present only in the opted-in test page');
 const alertBase=(await view()).alertCurrentPrice;assert.ok(Number.isFinite(alertBase));
 await page.evaluate(price=>window.__lumenTest.pushTick('spot',price),alertBase);
 function atPrice(v,price,fraction=.5){
  const scale=v.priceBounds.log?Math.log:x=>x;
  const py=v.top+(scale(v.priceBounds.high)-scale(price))/(scale(v.priceBounds.high)-scale(v.priceBounds.low))*(v.bottom-v.top);
  return {x:v.rect.left+v.plotWidth*fraction,y:v.rect.top+Math.max(v.top+32,Math.min(v.bottom-24,py))};
 }
 const beforeAlerts=(await view()).alerts.length,av=await view(),sign=alertBase>(av.priceBounds.low+av.priceBounds.high)/2?-1:1;
 const wanted=alertBase+sign*(av.priceBounds.high-av.priceBounds.low)*.07;
 const cp=atPrice(av,wanted);await page.mouse.move(cp.x,cp.y);await settle();
 const chosen=(await view()).crosshair.price;assert.ok(Math.abs(chosen-alertBase)>.001,'alert price differs from current price');
 await page.locator('#spot #plot').focus();await page.keyboard.press('Alt+a');await settle();
 let armed=(await view()).alerts;assert.equal(armed.length,beforeAlerts+1);const firstAlert=armed.at(-1);
 assert.equal(firstAlert.price,Number(chosen.toFixed(2)));assert.equal(firstAlert.condition,firstAlert.price>alertBase?'up':firstAlert.price<alertBase?'down':'touch');
 const beforeLines=(await view()).drawings.length;await activateDrawing('spot','水平线');
 const lp=atPrice(await view(),alertBase-sign*(av.priceBounds.high-av.priceBounds.low)*.015,.63);await page.mouse.click(lp.x,lp.y);await selectTool();
 const lineView=await view();assert.equal(lineView.drawings.length,beforeLines+1);const line=lineView.drawings.at(-1),lh=line.handles[0];assert.ok(lh);
 await page.mouse.click(lineView.rect.left+lh.x,lineView.rect.top+lh.y);await settle();
 await page.locator('#spot #drawing-alert').click();await settle();armed=(await view()).alerts;assert.equal(armed.length,beforeAlerts+2);const secondAlert=armed.at(-1);
 assert.equal(secondAlert.price,Number(line.anchors[1][1].toFixed(2)),'horizontal-line action uses the same displayed price precision');
 async function openAlerts(){
  await openSettings('spot');await setSubmenu('spot','price-alerts',true);
 }
 await openAlerts();const secondRow=page.locator('#spot .alert-row[data-alert-id="'+secondAlert.id+'"]');
 await secondRow.locator('select').selectOption(firstAlert.condition==='up'?'down':'up');
 await closeSettings('spot');await selectTool();await page.mouse.move(0,0);await settle();
 const setView=await log('f3-alert-set');assert.ok(setView.protectedRects.some(r=>r.kind==='alert-line'));assert.ok(setView.protectedRects.some(r=>r.kind==='alert-chip'));
 await page.screenshot({path:'docs/live-markets/f3-alert-set.png'});
 const firePrice=firstAlert.price+(firstAlert.condition==='up'?1:-1)*Math.max(.02,Math.abs(firstAlert.price-alertBase)*.2);
 const fired=await page.evaluate(price=>window.__lumenTest.pushTick('spot',price),firePrice);assert.equal(fired.length,1);assert.equal(fired[0].id,firstAlert.id);
 await page.locator('#spot #alert-toast').waitFor({state:'visible'});await settle();
 const triggered=(await view()).alerts.find(row=>row.id===firstAlert.id);assert.equal(triggered.status,'triggered');assert.ok(triggered.triggeredAt);assert.equal(triggered.triggeredPrice,firePrice);
 assert.equal((await page.evaluate(price=>window.__lumenTest.pushTick('spot',price),firePrice)).length,0,'an armed cycle fires only once');
 await log('f3-alert-fired');await page.screenshot({path:'docs/live-markets/f3-alert-fired.png'});results.alerts={first:firstAlert,second:secondAlert,triggered};
 await page.reload();await waitLiveReady();
 await page.setViewportSize({width:390,height:844});await selectMarket('spot');await openAlerts();
 const restored=page.locator('#spot .alert-row[data-alert-id="'+firstAlert.id+'"]');await restored.waitFor({state:'visible'});assert.equal(await restored.getAttribute('data-status'),'triggered');
 assert.match(await restored.innerText(),/已触发/);const phoneAlerts=await log('f3-alerts-mobile');assert.ok(phoneAlerts.bottom-phoneAlerts.top>=280);
 await restored.scrollIntoViewIfNeeded();await page.screenshot({path:'docs/live-markets/f3-alerts-mobile.png'});
 await restored.getByRole('button',{name:'重新启用',exact:true}).click();
 await page.waitForFunction(id=>[...document.querySelector('#spot>div').shadowRoot.querySelectorAll('.alert-row')].find(row=>row.dataset.alertId===id)?.dataset.status==='armed',firstAlert.id);
 await settle();assert.equal(await page.locator('#spot .alert-row[data-alert-id="'+firstAlert.id+'"]').getAttribute('data-status'),'armed');
 await page.locator('#spot .alert-row[data-alert-id="'+secondAlert.id+'"]').getByRole('button',{name:/删除提醒/}).click();
 await page.locator('#spot .alert-row[data-alert-id="'+secondAlert.id+'"]').waitFor({state:'detached'});assert.equal(await page.locator('#spot .alert-row[data-alert-id="'+secondAlert.id+'"]').count(),0);
 // DEV1: use the real picker, including parameter editing and mobile sheet placement.
 await closeSettings('spot');await page.setViewportSize({width:1440,height:900});await selectMarket('spot');
 await chooseTimeframe('spot','1m');await closeSettings('spot');
 async function openIndicatorPicker(){
  if(await page.evaluate(()=>matchMedia('(max-width:800px)').matches))await openSettings('spot');
  const picker=page.locator('#spot .indicator-menu');
  if(await picker.getAttribute('open')===null)await picker.locator(':scope > summary[aria-label="指标"]').click();
  await page.locator('#spot [data-indicator-search]').waitFor({state:'visible'});
 }
 await openIndicatorPicker();
 for(const id of ['SMA','BOLL','RSI']){
  await page.locator('#spot [data-indicator-search]').fill(id);
  await page.locator('#spot [data-add-indicator="'+id+'"]').click();
 }
 const smaRow=page.locator('#spot .indicator-instance[data-indicator-id="SMA"]').last();
 await smaRow.locator(':scope > summary').click();await smaRow.locator('[data-param="period"]').fill('20');await smaRow.locator('[data-param="period"]').press('Tab');
 await page.locator('#spot [data-indicator-search]').fill('');await settle();
 await page.waitForFunction(()=>{const v=document.querySelector('#spot>div').shadowRoot.querySelector('#plot').lumenView;return ['SMA','BOLL','RSI'].every(id=>v.indicators.some(r=>r.id===id));});
 await page.screenshot({path:'docs/live-markets/dev1-picker.png'});
 await page.locator('#spot [data-indicator-close]').click();await page.mouse.move(0,0);await settle();
 const devDesktop=await log('dev1-indicators');assert.equal(devDesktop.indicators.find(r=>r.id==='SMA').params.period,20);
 await page.screenshot({path:'docs/live-markets/dev1-indicators.png'});
 await page.setViewportSize({width:390,height:844});await selectMarket('spot');await page.mouse.move(0,0);await settle();
 const devMobile=await log('dev1-mobile');assert.ok(devMobile.bottom-devMobile.top>=280);await page.screenshot({path:'docs/live-markets/dev1-mobile.png'});
 await openIndicatorPicker();assert.equal(await page.locator('#spot #mobile-sheet .indicator-menu').count(),1,'mobile picker lives in the settings sheet');
 if(await page.locator('#spot .indicator-modal').isVisible())await page.locator('#spot [data-indicator-close]').click();
 await closeSettings('spot');await page.reload();await waitLiveReady();await selectMarket('spot');
 assert.deepEqual((await view()).indicators.map(r=>({id:r.id,params:r.params})),devDesktop.indicators.map(r=>({id:r.id,params:r.params})),'registered selections persist on reload');
 await page.setViewportSize({width:1280,height:720});await settle();
 const devTop=await page.locator('#spot #plot').evaluate(c=>c.getBoundingClientRect().top+c.lumenView.top-c.getRootNode().host.closest('article').getBoundingClientRect().top);assert.ok(devTop<=96,'registered indicators preserve the toolbar plot-start budget');
 results.indicators={desktop:devDesktop.indicators,mobilePlot:devMobile.bottom-devMobile.top,plotStart:devTop,customCapture:'node tools/dev1-capture.mjs'};
 assert.deepEqual(results.pageErrors,[],'uncaught browser errors');results.passed=true;
}catch(error){results.failure={message:error.message,stack:error.stack};process.exitCode=1;console.error(error);}
finally{
 results.finished=new Date().toISOString();
 try{await liveTailGate?.dispose();await browser?.close();}catch(error){results.closeError=error.message;}
 await writeFile('tools/interact-results.json',JSON.stringify(results,null,2));
 console.log('Interaction results: tools/interact-results.json');
}
