import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
export async function runDev7Checks(page,url,{capture=true}={}){
 const result={screenshots:[],passed:false};await mkdir('docs',{recursive:true});
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const shot=async name=>{await settle();if(capture){const path='docs/'+name+'.png';await page.screenshot({path});result.screenshots.push(path);}};
 async function snapshot(){await settle();return page.evaluate(()=>{const root=chart.element.shadowRoot,c=root.querySelector('#plot'),v=c.lumenView;return {count:v.count,span:v.span,plotHeight:v.bottom-v.top,markers:v.markerPlacements,protectedRects:v.protectedRects,labels:[...root.querySelectorAll('.trade-value-label')].filter(n=>!n.hidden&&n.getBoundingClientRect().width>0).length};});}
 function safe(v){for(const marker of v.markers.filter(m=>!m.hidden))for(const r of v.protectedRects)assert.ok(!(marker.box.left<r.right&&marker.box.right>r.left&&marker.box.top<r.bottom&&marker.box.bottom>r.top),'marker/label avoids '+r.kind);}
 await page.setViewportSize({width:1440,height:900});await page.goto(url);await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.evaluate(()=>window.demoReady);
 await page.waitForFunction(()=>chart.element.shadowRoot.querySelector('#plot')?.lumenView?.count>0);await page.mouse.move(0,0);
 const initial=await page.evaluate(()=>chart.exec({cmd:'getState'}));assert.equal(initial.ok,true);assert.ok(initial.data.lastPrice>0);result.initial=initial.data;
 for(const bars of [30,45,20]){await page.evaluate(bars=>chart.exec({cmd:'setRange',bars}),bars);if((await snapshot()).labels)break;}
 const labels=await snapshot();safe(labels);assert.ok(labels.labels>0,'at least one real trade label fits');result.labels=labels.labels;await shot('dev7-labels');
 await page.evaluate(()=>chart.walletFlow.configure({unit:'base'}));await settle();
 assert.ok(await page.locator('#chart .series-readout').filter({hasText:'ETH'}).count(),'flow legend names the actual base asset');
 result.digits=await page.locator('#chart #plot').evaluate(c=>{const ctx=c.getContext('2d');return [...'0123456789'].map(s=>ctx.measureText(s).width);});assert.ok(Math.max(...result.digits)-Math.min(...result.digits)<.05,'canvas digits align');await shot('dev7-numbers');
 await page.locator('[data-watchlist-open]').click();await page.locator('[data-watchlist-symbol=eth]').waitFor({state:'visible'});await shot('dev7-watchlist');
 await page.locator('[data-watchlist-symbol=eth]').click();assert.equal(await page.evaluate(()=>chart.element.shadowRoot.activeElement?.id),'plot');
 await page.locator('#chart .indicator-menu > summary[aria-label="指标"]').click();await page.locator('#chart .indicator-modal').waitFor({state:'visible'});await page.locator('#chart [data-indicator-tab=custom]').click();
 assert.equal(await page.locator('#chart [data-add-indicator=CUSTOM_DONCHIAN]').count(),1);await page.locator('#chart [data-indicator-search]').fill('Donchian');await page.locator('#chart [data-indicator-search]').press('ArrowDown');assert.equal(await page.evaluate(()=>chart.element.shadowRoot.activeElement?.dataset.addIndicator),'CUSTOM_DONCHIAN');await shot('dev7-picker');
 await page.keyboard.press('Escape');await page.locator('#chart .indicator-modal').waitFor({state:'hidden'});
 await page.evaluate(()=>chart.walletFlow.configure({unit:'usd'}));const state=await page.evaluate(()=>runAgentSequence());assert.equal(state.ok,true);assert.equal(state.data.interval,'5m');assert.ok(state.data.indicators.some(i=>i.id==='SMA'&&i.params.period===20));assert.ok(state.data.drawings.drawings.some(d=>d[0]==='水平线'));assert.ok(state.data.alerts.length>0);safe(await snapshot());result.sequence=state.data;await shot('dev7-agent');
 const invalid=await page.evaluate(()=>chart.exec({cmd:'eval',code:'document.body.remove()'}));assert.equal(invalid.error.code,'UNKNOWN_COMMAND');
 await page.locator('[data-watchlist-open]').click();await page.setViewportSize({width:390,height:844});await page.mouse.move(0,0);await settle();
 await page.waitForFunction(()=>{const c=chart.element.shadowRoot.querySelector('#plot');return c.width===Math.round(c.clientWidth*devicePixelRatio)&&c.clientWidth>0;});
 result.mobile=await snapshot();assert.ok(result.mobile.plotHeight>=280,'visible mobile price pane >=280px');safe(result.mobile);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('dev7-mobile');
 // The mobile watchlist lives in the existing settings sheet, not over an axis.
 await page.locator('#chart summary[aria-label="外观"]').click();await page.locator('#chart #mobile-sheet').waitFor({state:'visible'});assert.equal(await page.locator('#chart #mobile-sheet .lumen-watchlist').count(),1);
 await page.locator('#chart #menu-close').click();result.passed=true;return result;
}
