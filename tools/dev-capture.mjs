// External browser evidence only. Default: npm start (4173), offline demo only.
// Optional extended/live captures retain the reviewer's perp-marker exception.
import assert from 'node:assert/strict';
import {runDev7Checks} from './dev7-checks.mjs';
import {runDev8Checks} from './dev8-checks.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
const playwright=await installedPlaywright();
const results={started:new Date().toISOString(),live:process.env.LUMEN_URL||'http://127.0.0.1:4177',demo:process.env.LUMEN_DEMO_URL||'http://127.0.0.1:4173',screenshots:[],consoleErrors:[],pageErrors:[],passed:false};
let browser;
try{
 await mkdir('docs',{recursive:true});
 browser=await playwright.chromium.launch({executablePath:chromiumPath()});
 const page=await browser.newPage({locale:'zh-CN',viewport:{width:1600,height:900},hasTouch:true});page.setDefaultTimeout(30000);
 await page.addInitScript(()=>Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='denied';static requestPermission(){return Promise.resolve('denied');}}}));
 page.on('console',m=>{if(m.type()==='error')results.consoleErrors.push({page:page.url(),text:m.text(),location:m.location()});});
 page.on('pageerror',e=>results.pageErrors.push({page:page.url(),message:e.message}));
 async function settle(){await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
 async function shot(path){await settle();await page.screenshot({path});results.screenshots.push({path,viewport:page.viewportSize()});}
 const offlineOrigin=new URL(results.demo).origin,externalRequests=[];let offlineOnly=true;
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(offlineOnly&&/^https?:$/.test(url.protocol)&&url.origin!==offlineOrigin){externalRequests.push(url.href);return route.abort();}return route.continue();});
 await page.goto(new URL('/examples/demo/',results.demo).href);
 await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.evaluate(()=>window.demoReady);await page.evaluate(()=>window.chart?.effects?.ready());await settle();
 await page.waitForFunction(()=>{const c=window.chart?.element.shadowRoot.querySelector('#plot'),v=c?.lumenView;return v?.walletFlow.count>0&&c.width===Math.round(c.clientWidth*devicePixelRatio)&&window.chart.element.shadowRoot.querySelector('.trade-marker[data-placement=avatar]:not([hidden])');});
 async function flowView(){await settle();return page.evaluate(()=>{const root=chart.element.shadowRoot,c=root.querySelector('#plot'),v=c.lumenView;return {count:v.count,flow:v.walletFlow,plotHeight:v.bottom-v.top,portraits:root.querySelectorAll('.trade-marker[data-placement=avatar]:not([hidden])').length,markers:v.markerPlacements,protectedRects:v.protectedRects};});}
 function safeMarkers(view){for(const marker of view.markers.filter(m=>!m.hidden))for(const r of view.protectedRects)assert.ok(!(marker.box.left<r.right&&marker.box.right>r.left&&marker.box.top<r.bottom&&marker.box.bottom>r.top),'wallet marker avoids '+r.kind);}
 results.hero={source:'examples/demo/',data:'Recorded package candles + clearly labelled synthetic sample wallets',view:await flowView()};safeMarkers(results.hero.view);assert.ok(results.hero.view.portraits>0);
 await shot('docs/hero.png');
 await page.setViewportSize({width:1440,height:900});await settle();await shot('docs/dev5-avatars.png');await page.locator('#chart [aria-label="数据来源与示例操作"]').click();await page.locator('[data-group=whale]').click();await page.locator('#info-close').click();
 await page.waitForFunction(()=>chart.element.shadowRoot.querySelector('#plot').lumenView.walletFlow.filter.group==='whale');
 const whaleCount=await page.evaluate(()=>chart.walletFlow.filtered().length);assert.ok(whaleCount>0&&whaleCount<results.hero.view.flow.count);results.whaleView=await flowView();safeMarkers(results.whaleView);
 await shot('docs/dev4-wallet-flow.png');
 await page.locator('#chart [aria-label="数据来源与示例操作"]').click();await page.locator('[data-group=all]').click();await page.locator('#info-close').click();await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>{const c=chart.element.shadowRoot.querySelector('#plot');return c.clientWidth>0&&c.width===Math.round(c.clientWidth*devicePixelRatio)&&c.lumenView.width===c.clientWidth;});
 results.mobile=await flowView();assert.ok(results.mobile.plotHeight>=280);safeMarkers(results.mobile);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('docs/dev4-demo-mobile.png');await shot('docs/dev5-mobile.png');
 await page.locator('#chart [aria-label="数据来源与示例操作"]').click();await page.locator('#drawings').click();await page.locator('#info-close').click();await page.waitForFunction(()=>chart.element.shadowRoot.querySelector('#plot').lumenView.drawings.length>0);safeMarkers(await flowView());
 const countBefore=await page.evaluate(()=>chart.element.shadowRoot.querySelector('#plot').lumenView.count);
 await page.locator('#chart [aria-label="数据来源与示例操作"]').click();await page.locator('#alert').click();await page.locator('#info-close').click();await page.locator('#chart #alert-toast').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>chart.element.shadowRoot.querySelector('#plot').lumenView.count),countBefore);assert.ok(await page.evaluate(()=>chart.alerts.list().some(a=>a.status==='triggered')));
 assert.deepEqual(externalRequests,[],'offline demo makes no external request');results.externalDemoRequests=externalRequests;
 await page.setViewportSize({width:1440,height:900});
 await page.goto(new URL('/examples/demo/dense.html',results.demo).href);
 await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.evaluate(()=>window.demoReady);
 await page.waitForFunction(()=>chart.element.shadowRoot.querySelector('#plot')?.lumenView?.span===5000);
 results.dense=await flowView();safeMarkers(results.dense);assert.equal(results.dense.count,10000);assert.equal(await page.evaluate(()=>chart.element.shadowRoot.querySelector('#plot').lumenView.span),5000);assert.ok(await page.evaluate(()=>chart.element.shadowRoot.querySelectorAll('.trade-marker').length<=80));
 await shot('docs/dev5-zoomed-out.png');
 const denseTarget=page.locator('#chart .trade-dense[data-placement=edge]:not([hidden])').first();await denseTarget.click();await page.locator('#chart #trade-detail .wallet-members').waitFor({state:'visible'});results.denseGroupedList=true;
 assert.deepEqual(externalRequests,[],'density fixture also stays offline');
 offlineOnly=false;
 await page.goto(new URL('/examples/embed/',results.demo).href);
 await page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:60000});await page.evaluate(()=>window.demoReady);
 await page.waitForFunction(()=>document.querySelector('#online')?.chart?.element.shadowRoot.querySelector('#plot')?.lumenView?.count>0);
 results.hyperliquid=await page.evaluate(()=>({feed:document.querySelector('#online').dataset.feed,status:document.querySelector('#online-status').textContent}));
 assert.ok(['hyperliquid','csv-fallback'].includes(results.hyperliquid.feed));await shot('docs/dev5-hyperliquid.png');
 if(process.env.LUMEN_CAPTURE_LIVE==='1'){
  await page.setViewportSize({width:1600,height:900});
 await page.goto(results.live);
 await page.waitForFunction(()=>{
  if(document.querySelector('#health')?.dataset.ready!=='true')return false;
  return ['spot','perp'].every(id=>{const r=document.querySelector('#'+id+'>div')?.shadowRoot,v=r?.querySelector('#plot')?.lumenView;return v?.count>=30&&(id==='perp'||r.querySelectorAll('.trade-marker:not([hidden])').length>0);});
 },null,{timeout:240000});
 const picker=page.locator('#spot .indicator-menu');
 if(await picker.getAttribute('open')===null)await picker.locator(':scope > summary[aria-label="指标"]').click();
 for(const id of ['SMA','BOLL']){await page.locator('#spot [data-indicator-search]').fill(id);await page.locator('#spot [data-add-indicator="'+id+'"]').click();}
 await page.locator('#spot [data-indicator-close]').click();await page.mouse.move(0,0);
 await page.waitForFunction(()=>{const v=document.querySelector('#spot>div').shadowRoot.querySelector('#plot').lumenView;return ['SMA','BOLL'].every(id=>v.indicators.some(r=>r.id===id));});
 await shot('docs/live-markets/dev-live.png');
 results.liveWorkspace=await page.evaluate(()=>['spot','perp'].map(id=>{const root=document.querySelector('#'+id+'>div').shadowRoot,v=root.querySelector('#plot').lumenView;return {id,count:v.count,indicators:v.indicators,markers:root.querySelectorAll('.trade-marker:not([hidden])').length};}));
 }
 if(process.env.LUMEN_CAPTURE_EXTENDED==='1'){
  await page.setViewportSize({width:1600,height:900});
 await page.goto(new URL('/examples/plugins/',results.demo).href);
 await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.evaluate(()=>window.demoReady);
 await page.waitForFunction(()=>document.querySelector('#plugin-chart>div')?.shadowRoot.querySelector('#plot')?.lumenView?.protectedRects.some(r=>r.kind.startsWith('plugin-')));
 results.plugins=await page.evaluate(()=>({plugins:chart.plugins.list(),screenshotPrefix:chart.screenshot().slice(0,22),drawings:chart.drawings.export(),gaps:chart.gaps}));
 assert.deepEqual(results.plugins.plugins,['utc-session','event-markers']);assert.match(results.plugins.screenshotPrefix,/^data:image\/png;base64,/);
 await shot('docs/dev2-plugins.png');
 await page.setViewportSize({width:1440,height:900});await page.goto(new URL('/examples/embed/',results.demo).href);
 await page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:60000});await page.evaluate(()=>window.demoReady);
 await page.waitForFunction(()=>['csv','online'].every(id=>document.querySelector('#'+id)?.chart?.element.shadowRoot.querySelector('#plot')?.lumenView?.count>0));
 results.embed=await page.evaluate(()=>({feed:document.querySelector('#online').dataset.feed,status:document.querySelector('#online-status').textContent,csvBars:document.querySelector('#csv').chart.element.shadowRoot.querySelector('#plot').lumenView.count}));
 assert.equal(results.embed.csvBars,240);await shot('docs/dev3-embed.png');
 await page.setViewportSize({width:390,height:844});await settle();
 await page.waitForFunction(()=>['csv','online'].every(id=>{const c=document.querySelector('#'+id)?.chart?.element.shadowRoot.querySelector('#plot');return c?.clientWidth>0&&c.width===Math.round(c.clientWidth*devicePixelRatio);}));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'embed page has no horizontal overflow');
 await shot('docs/dev3-embed-mobile.png');
 }
 results.dev7=await runDev7Checks(page,new URL('/examples/agent/',results.demo).href);
 results.dev8=await runDev8Checks(page,new URL('/examples/demo/',results.demo).href);
 assert.deepEqual(results.pageErrors,[],'no uncaught browser errors');results.passed=true;
}catch(error){results.failure={message:error.message,stack:error.stack};process.exitCode=1;console.error(error);}
finally{await browser?.close();results.finished=new Date().toISOString();await writeFile('tools/dev-capture-results.json',JSON.stringify(results,null,2)+'\n');console.log('Capture results: tools/dev-capture-results.json');}
