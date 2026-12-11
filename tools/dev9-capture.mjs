// Run externally with npm start on 4173. No exchange/provider connection.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
const origin=process.env.LUMEN_DEMO_URL||'http://127.0.0.1:4173',results={started:new Date().toISOString(),screenshots:[],pageErrors:[],consoleErrors:[],external:[],passed:false};let browser;
try{
 await mkdir('docs',{recursive:true});const {chromium}=await installedPlaywright();browser=await chromium.launch({executablePath:chromiumPath()});const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900},hasTouch:true});page.setDefaultTimeout(30000);
 page.on('pageerror',e=>results.pageErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')results.consoleErrors.push(m.text());});
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(/^https?:$/.test(url.protocol)&&url.origin!==new URL(origin).origin){results.external.push(url.href);return route.abort();}return route.continue();});
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const shot=async name=>{await page.waitForTimeout(250);await settle();const path='docs/'+name+'.png';await page.screenshot({path});results.screenshots.push(path);};
 const main=()=>page.locator('#chart #plot');
 function safe(v){for(const m of v.markerPlacements.filter(m=>!m.hidden))for(const r of v.protectedRects)assert.ok(!(m.box.left<r.right&&m.box.right>r.left&&m.box.top<r.bottom&&m.box.bottom>r.top),'wallet marker avoids '+r.kind);}
 await page.goto(new URL('/examples/backtest/',origin).href);await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.evaluate(()=>window.demoReady);
 results.backtest=await page.evaluate(()=>runExample());assert.ok(results.backtest.stats.tradeCount>0);
 await page.waitForFunction(()=>chart.indicators.list().some(r=>r.id.startsWith('BACKTEST_EQUITY_'))&&chart.element.shadowRoot.querySelector('#plot')?.lumenView?.protectedRects.some(r=>r.kind==='backtest-event'));
 safe(await main().evaluate(c=>c.lumenView));assert.equal(await page.locator('[data-backtest-tab="0"]').getAttribute('aria-selected'),'true');await shot('dev9-backtest');
 // Trade table and keyboard tabs share the same results.
 await page.locator('[data-backtest-tab="1"]').click();assert.equal(await page.locator('[data-backtest-view="交易"] tr').count(),results.backtest.stats.tradeCount+1);await page.locator('[data-backtest-tab="1"]').press('ArrowRight');assert.equal(await page.locator('[data-backtest-tab="2"]').getAttribute('aria-selected'),'true');
 results.sweep=await page.evaluate(()=>sweepExample());assert.equal(results.sweep.cells.length,12);await page.waitForSelector('[data-sweep-cell]');assert.equal(await page.locator('[data-sweep-cell]').count(),12);assert.equal(await page.locator('[data-sweep-cell]:disabled').count(),1);assert.match(await page.locator('[data-sweep-cell]:disabled').innerText(),/—/);assert.ok(await page.locator('[data-sweep-scale]').isVisible());await shot('dev9-heatmap');
 const params=JSON.parse(await page.locator('[data-sweep-cell][data-valid=true]').first().getAttribute('data-sweep-cell'));await page.locator('[data-sweep-cell][data-valid=true]').first().click();await page.waitForFunction(params=>JSON.stringify(backtestResult.params)===JSON.stringify(params),params);assert.equal(await page.locator('[data-backtest-tab="0"]').getAttribute('aria-selected'),'true');
 const agent=await page.evaluate(()=>chart.exec({cmd:'backtest',strategy:'EMA_CROSS',params:{fast:3,slow:8},fees:{bps:5},slippage:2}));assert.equal(agent.ok,true);assert.ok(agent.data.trades.length>0);
 await page.evaluate(()=>showIchimoku());await page.waitForFunction(()=>Number(chart.element.shadowRoot.querySelector('#plot-stack').dataset.rightMarginBars)===26);await settle();
 results.ichimoku=await main().evaluate(c=>({count:c.lumenView.count,span:c.lumenView.span,margin:Number(c.getRootNode().querySelector('#plot-stack').dataset.rightMarginBars),slot:c.lumenView.slotWidth}));assert.ok(results.ichimoku.count>=150);assert.ok(results.ichimoku.span>=150);assert.equal(results.ichimoku.margin,26);assert.equal(await page.locator('#chart [data-series="WALLET_FLOW"]').count(),0);await shot('dev9-ichimoku');
 await page.evaluate(async()=>{await showLayout();await layout.setLayout(4);layout.setRangeSync(false);for(let i=0;i<4;i++)await layout.setCell(i,{symbol:'ETH · recorded',interval:'1m'});layout.setRangeSync(true);layout.focus(0);layout.charts[0].setVisibleRange({bars:30,end:50});});
 await page.waitForFunction(()=>layout.charts.length===4&&layout.charts.every(c=>c.element.shadowRoot.querySelector('#plot')?.lumenView?.span===30));
 // Keep the original exact 30-bar assertion above. Then restore distinct
 // pairs/timeframes for the shot; 5m targets have their honest >=10-bar bound.
 results.uniformRange=await page.evaluate(()=>layout.charts.map(c=>{const v=c.element.shadowRoot.querySelector('#plot').lumenView;return {span:v.span,first:v.firstTime,last:v.lastTime};}));assert.equal(new Set(results.uniformRange.map(v=>v.first)).size,1);assert.equal(new Set(results.uniformRange.map(v=>v.last)).size,1);
 await page.evaluate(async()=>{layout.setRangeSync(false);for(let i=0;i<4;i++)await layout.setCell(i,dev9Options.gridCells[i]);layout.setRangeSync(true);layout.focus(0);layout.charts[0].setVisibleRange({bars:30,end:55});});await settle();
 assert.equal(await page.evaluate(()=>new Set(layout.state.cells.map(c=>c.symbol+c.interval)).size),4);
 await page.waitForFunction(()=>layout.charts.every(c=>{const canvas=c.element.shadowRoot.querySelector('#plot');return canvas.clientWidth>0&&canvas.lumenView?.count>0;}));
 await page.evaluate(()=>{const c=layout.charts[0],v=c.element.shadowRoot.querySelector('#plot').lumenView,t=v.barTimes.slice(v.start,v.end).find(t=>t%300000===0);if(t===undefined)throw Error('No shared 5m bucket in source range');c.inspectTime(t);});
 await page.waitForFunction(()=>layout.charts.every(c=>c.element.shadowRoot.querySelector('#plot')?.lumenView?.crosshair));
 results.grid=await page.evaluate(()=>layout.charts.map(c=>{const v=c.element.shadowRoot.querySelector('#plot').lumenView;return {symbol:c.info.symbol,interval:c.interval,time:v.barTimes[v.crosshair.index],first:v.firstTime,last:v.lastTime,panes:Number(c.element.shadowRoot.querySelector('#plot-stack').dataset.panes),flow:c.walletFlow.options.enabled};}));assert.equal(new Set(results.grid.map(v=>v.time)).size,1);assert.ok(results.grid.every(v=>v.flow===false));await shot('dev9-grid4');
 // Layout changes cache instances; changing pair/timeframe stays cell-local.
 assert.equal(await page.evaluate(async()=>{const c=layout.charts[0];await layout.setLayout(1);await layout.setLayout(4);return c===layout.charts[0];}),true);
 await page.evaluate(async()=>{layout.setRangeSync(false);await layout.setCell(1,{symbol:'CSV · synthetic',interval:'1m'});});assert.match(await page.evaluate(()=>layout.charts[1].info.symbol),/CSV/);
 await page.evaluate(()=>layout.setCell(1,{symbol:'ETH · recorded',interval:'5m'}));assert.equal(await page.evaluate(()=>layout.charts[1].interval),'5m');
 await page.reload();await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.evaluate(()=>showLayout());assert.equal(await page.evaluate(()=>layout.state.cells[1].interval),'5m');assert.equal(await page.locator('.lumen-layout-cell:not([hidden])').count(),4);
 await page.locator('#backtest-page').click();await page.setViewportSize({width:390,height:844});await page.evaluate(()=>runExample());await settle();await page.waitForFunction(()=>{const c=chart.element.shadowRoot.querySelector('#plot');return c.clientWidth>0&&c.width===Math.round(c.clientWidth*devicePixelRatio)&&c.lumenView.bottom-c.lumenView.top>=280;});
 results.mobile=await main().evaluate(c=>({height:c.lumenView.bottom-c.lumenView.top,count:c.lumenView.count}));safe(await main().evaluate(c=>c.lumenView));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('dev9-mobile');
 assert.deepEqual(results.pageErrors,[]);assert.deepEqual(results.consoleErrors,[]);assert.deepEqual(results.external,[]);results.passed=true;
}catch(error){results.failure={message:error.message,stack:error.stack};console.error(error);process.exitCode=1;}
finally{await browser?.close();results.finished=new Date().toISOString();await writeFile('tools/dev9-results.json',JSON.stringify(results,null,2)+'\n');console.log('Results: tools/dev9-results.json');}
