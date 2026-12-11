import assert from 'node:assert/strict';
// Called by dev-capture outside the sandbox. Only recorded demo inputs; no feed.
export async function runDev8Checks(page,url){
 const result={screenshots:[],passed:false};await page.setViewportSize({width:1440,height:900});await page.goto(url);
 await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.evaluate(()=>window.demoReady);
 await page.mouse.move(0,0);
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const shot=async path=>{await settle();await page.screenshot({path});result.screenshots.push(path);};
 async function assertModal(){
  const measured=await page.locator('#chart .indicator-modal').evaluate(dialog=>{
   const fixed=dialog.querySelector('.indicator-fixed'),scroll=dialog.querySelector('.indicator-scroll'),nodes=[...dialog.querySelector('.indicator-catalog').children],b=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};},overlaps=[];
   for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=b(nodes[i]),c=b(nodes[j]);if(a.left<c.right-.5&&a.right>c.left+.5&&a.top<c.bottom-.5&&a.bottom>c.top+.5)overlaps.push([i,j]);}
   const clipped=[];for(const card of nodes.filter(n=>n.matches('button,.indicator-choice'))){const box=b(card);for(const child of card.children){const r=b(child);if(r.left<box.left-1||r.right>box.right+1||r.top<box.top-1||r.bottom>box.bottom+1)clipped.push(card.dataset.addIndicator);}}
   for(const card of dialog.querySelectorAll('[data-add-indicator]')){const box=b(card);for(const child of card.children){const r=b(child);if(r.left<box.left-1||r.right>box.right+1||r.top<box.top-1||r.bottom>box.bottom+1)clipped.push(card.dataset.addIndicator);}}
   const contentHeight=scroll.scrollHeight,viewportHeight=scroll.clientHeight,range=Math.max(0,contentHeight-viewportHeight),overflowY=getComputedStyle(scroll).overflowY;
   const before=b(fixed);scroll.scrollTop=range;const reached=scroll.scrollTop,after=b(fixed),active=b(dialog.querySelector('.indicator-active')),legacy=b(dialog.querySelector('.legacy-study-controls')),scroller=b(scroll),last=nodes.at(-1)&&b(nodes.at(-1));
   const activeOverlap=last&&last.bottom>active.top+1,legacyOverlap=active.bottom>legacy.top+1;
   scroll.scrollTop=0;return {overlaps,clipped,before,after,activeOverlap,legacyOverlap,scroller,dialog:b(dialog),contentHeight,viewportHeight,range,reached,overflowY};
  });
  assert.deepEqual(measured.overlaps,[],'cards and category headings never overlap');assert.deepEqual(measured.clipped,[],'three-line card contents stay inside auto-height card');
  assert.equal(measured.activeOverlap,false);assert.equal(measured.legacyOverlap,false);assert.deepEqual(measured.before,measured.after,'header remains fixed while modal body scrolls');
  assert.ok(['auto','scroll'].includes(measured.overflowY),'modal body enables scrolling');
  if(measured.range>1)assert.ok(measured.reached>0&&Math.abs(measured.reached-measured.range)<=1,'overflowing content can scroll to the end');
  else assert.ok(measured.reached<=1,'fitting content does not require scrolling');
  assert.ok(measured.dialog.left>=-1&&measured.dialog.right<=page.viewportSize().width+1,'dialog fits viewport');return measured;
 }
 async function select(ids){
  await page.evaluate(async ids=>{for(const row of chart.indicators.list())chart.indicators.remove(row.key);chart.walletFlow.configure({enabled:false});for(const id of ids)chart.indicators.add(id);await chart.indicators.ready();chart.setVisibleRange('reset');},ids);
  await page.waitForFunction(ids=>{const v=chart.element.shadowRoot.querySelector('#plot')?.lumenView;return v?.count>52&&ids.every(id=>v.indicators.some(r=>r.id===id));},ids);
  await settle();assert.deepEqual(await page.evaluate(()=>chart.indicators.list().map(r=>r.id)),ids);
  // Price pane and the newly-added panes have actual numeric readouts.
  for(const id of ids){const key=await page.evaluate(id=>chart.indicators.list().find(r=>r.id===id).key,id);const row=page.locator('#chart [data-series="'+key+'"]');await row.waitFor({state:'visible'});assert.match(await row.textContent(),/\d/,id+' has a numeric legend');}
 }
 await select(['ICHIMOKU','SUPER','VOL']);await shot('docs/dev8-indicators-a.png');
 await select(['ADX','STOCHRSI','MFI']);
 result.panes=await page.locator('#chart #plot').evaluate(c=>{const root=c.getRootNode(),rows=[...root.querySelectorAll('.legend-item[data-pane]')].map(n=>n.getBoundingClientRect().top).sort((a,b)=>a-b),end=c.getBoundingClientRect().top+c.clientHeight-50;return rows.map((top,i)=>(rows[i+1]??end)-top);});
 assert.equal(result.panes.length,3);assert.ok(result.panes.every(h=>h>=95),'three panes include >=64px data + legend/insets');
 await shot('docs/dev8-indicators-b.png');
 await page.locator('#chart .indicator-menu > summary[aria-label="指标"]').click();
 const dialog=page.locator('#chart .indicator-modal');await dialog.waitFor({state:'visible'});
 await page.locator('#chart [data-indicator-tab=builtin]').click();
 await page.locator('#chart [data-indicator-search]').fill('');
 await page.locator('#chart .indicator-catalog[aria-busy=false]').waitFor();
 await page.locator('#chart [data-indicator-category="全部类别"]').click();
 assert.equal(await page.locator('#chart .indicator-catalog').getAttribute('data-catalog-count'),'100','registry has 100 distinct algorithms');
 assert.ok(await page.locator('#chart [data-add-indicator]').count()<=24,'initial catalog is chunked');
 while(await page.locator('#chart [data-indicator-more]').isVisible())await page.locator('#chart [data-indicator-more]').click();
 assert.equal(await page.locator('#chart [data-add-indicator]').count(),100,'all chunks include every algorithm, not output lines');
 assert.equal(await page.locator('#chart [data-indicator-tab=builtin]').getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#chart [data-indicator-category]').count(),8,'seven populated categories + all');
 await assertModal();await shot('docs/dev8-picker.png');
 // Search by category and algorithm, then inspect parameter controls.
 await page.locator('#chart [data-indicator-search]').fill('历史波动');assert.equal(await page.locator('#chart [data-add-indicator=HV]').count(),1);
 await page.locator('#chart .legacy-study-controls').evaluate(n=>{n.open=false;});result.filteredModal=await assertModal();
 await page.locator('#chart .legacy-study-controls').evaluate(n=>{n.open=true;});
 await page.locator('#chart [data-indicator-search]').fill('');await page.locator('#chart [data-indicator-category="趋势"]').click();
 assert.equal(await page.locator('#chart [data-add-indicator=ADX]').count(),1);assert.equal(await page.locator('#chart [data-add-indicator=WMA]').count(),0);
 await page.locator('#chart [data-indicator-category="全部类别"]').click();
 await page.setViewportSize({width:390,height:844});await settle();await assertModal();await shot('docs/dev8-picker-mobile.png');
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 result.count=100;result.passed=true;return result;
}
