import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {installedPlaywright,testBrowserOptions} from '../tools/playwright-installed.mjs';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {readFile, realpath, stat} from 'node:fs/promises';
import {extname, isAbsolute, join, relative, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const product=await realpath(resolve(process.argv[2]??fileURLToPath(new URL('../',import.meta.url))));
const driver=process.env.PLAYWRIGHT_MODULE;
const productDriver=join(product,'node_modules/playwright/index.mjs');
const {chromium}=driver||existsSync(productDriver)
  ? await import(pathToFileURL(resolve(driver||productDriver)).href)
  : await installedPlaywright();
const assets=new Map();
const hostHtml=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lumen direct mounting fixture</title>
<style>
body{margin:0;font:14px system-ui;background:#eaeaea}
.controls,.host-box{margin:12px}
.host-box{width:min(894px,calc(100% - 24px))}
.host-box>*{width:100%}
button{font-size:40px;color:rgb(251,0,87)}
</style>
<div class="controls"><label for="host-input">Host input</label> <input id="host-input"> <button id="outside-button">Host action</button> <span id="quote">host quote</span></div>
<div class="host-box"><div id="first"></div></div>
<div class="host-box"><div id="second"></div></div>
<script type="module" src="/fixture.mjs"></script></html>`;
const fixture=await readFile(new URL('./direct-fixture.mjs',import.meta.url));
function offer(response,status,type,body) {
 response.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});
 response.end(body);
}
const contentTypes={'.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.wasm':'application/wasm','.svg':'image/svg+xml','.html':'text/html; charset=utf-8'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/')return offer(res,200,'text/html; charset=utf-8',hostHtml);
  if(url.pathname==='/fixture.mjs')return offer(res,200,'text/javascript; charset=utf-8',fixture);
  if(!url.pathname.startsWith('/product/'))return offer(res,404,'text/plain','Not in fixture');
  const name=decodeURIComponent(url.pathname.slice('/product/'.length));
  const type=contentTypes[extname(name)];
  if(!type)return offer(res,404,'text/plain','Unsupported asset');
  if(!assets.has(name)){
    const file=await realpath(resolve(product,name));
    const inside=relative(product,file);
    if(inside.startsWith('..')||isAbsolute(inside)||!(await stat(file)).isFile()){
      return offer(res,404,'text/plain','Not in fixture');
    }
    assets.set(name,await readFile(file));
  }
  offer(res,200,type,assets.get(name));
 }catch(error){offer(res,404,'text/plain',String(error));}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const selector=(id,part)=>`#${id} >> ${part}`;
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
async function expectQuote(page,id,value,{latestReadout=false}={}){
 const exact=new RegExp('^'+value.replace('.','\\.')+'$');
 await page.locator(selector(id,'#quote')).filter({hasText:exact}).waitFor({state:'attached'});
 if(latestReadout)await page.locator(selector(id,'#info > span:nth-child(4) b')).filter({hasText:exact}).waitFor({state:'visible'});
}
const chartKeys=['EMA_PANE','RSI','MACD','STOCH','ATR','OBV'];
let browser;
async function isolated(viewport,fn,{mobile=false}={}){
 const context=await browser.newContext({locale:'zh-CN',viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
 const page=await context.newPage();
 const external=[], errors=[];
 await context.route('**/*',route=>{
  const url=route.request().url();
  if(url.startsWith(origin+'/')||url.startsWith('data:'))return route.continue();
  external.push(url);return route.abort();
 });
 page.on('pageerror',error=>errors.push(String(error)));
 page.setDefaultTimeout(5000);
 const deadline=setTimeout(()=>void context.close().catch(()=>{}),22_000);
 try{
  await page.goto(origin);
  await page.waitForFunction(()=>!!window.harness);
  await fn(page);
  assert.deepEqual(errors,[],'no browser errors');
  assert.deepEqual(external,[],'no real services accessed');
 }finally{
  clearTimeout(deadline);await context.close();
 }
}

async function checkNoIframe(page){
 const state=await page.evaluate(()=>['first','second'].map(id=>{
   const host=document.getElementById(id), chart=harness.chartElement(id);
   return {shadow:!!chart?.shadowRoot&&host.contains(chart),frame:!!host.querySelector('iframe')||!!chart?.shadowRoot?.querySelector('iframe')};
 }));
 assert.deepEqual(state,[{shadow:true,frame:false},{shadow:true,frame:false}]);
 assert.equal(page.frames().length,1);
}

async function desktop(page){
 await page.evaluate(()=>harness.mountTwo());
 await expectQuote(page,'first','180.25',{latestReadout:true});
 await expectQuote(page,'second','580.25',{latestReadout:true});
 await checkNoIframe(page);
 const local=(id,part)=>page.locator(selector(id,part));
 const toolNames=await local('first','#tool option').evaluateAll(options=>options.map(option=>option.value));
 assert.deepEqual(await local('first','#tool-rail button').evaluateAll(buttons=>buttons.map(button=>button.getAttribute('aria-label'))),toolNames,
   'tool rail buttons follow the numbered keyboard shortcuts');
 assert.equal(await page.locator('body > .controls #quote').textContent(),'host quote');
 assert.equal(await page.locator('#outside-button').evaluate(el=>getComputedStyle(el).fontSize),'40px');
 assert.notEqual(await local('first','#panels').evaluate(el=>getComputedStyle(el).fontSize),'40px','host styles do not leak into local chart controls');
 const firstPlot=local('first','#plot'),secondPlot=local('second','#plot');
 const firstTime=()=>local('first','#info time').textContent();
 const secondTime=()=>local('second','#info time').textContent();
 const firstBefore=await firstTime(), secondBefore=await secondTime();
 const panes=async id=>local(id,'[data-study-labels="panes"] [data-series][data-pane]').evaluateAll(nodes=>
   nodes.map(node=>[node.dataset.series,node.getAttribute('aria-description'),node.getAttribute('aria-pressed')]));
 for(const id of ['first','second']){
  const labels=await panes(id);
  assert.deepEqual(labels.map(([key])=>key),chartKeys);
  assert.ok(labels.every(([,readout,pressed])=>pressed==='true'&&/\d/.test(readout)));
 }
 const firstRsi=local('first','[data-series="RSI"]');
 await firstRsi.click();
 await settle(page);
 await firstRsi.waitFor({state:'detached'});
 assert.equal((await panes('first')).length,5);
 assert.equal((await panes('second')).length,6);
 await local('first','.indicator-menu > summary').click();
 const dialog=local('first','.indicator-modal[open]');
 const toggleRsi=dialog.locator('input[data-indicator="RSI"]');
 // The picker owns membership. Hiding a plotted series keeps it in the selected preset.
 assert.equal(await toggleRsi.isChecked(),true);
 await toggleRsi.uncheck();
 assert.equal(await toggleRsi.isChecked(),false);
 await dialog.locator('#study-preset').click();
 assert.equal(await toggleRsi.isChecked(),true);
 await dialog.getByRole('button',{name:'关闭指标',exact:true}).click();
 await firstRsi.waitFor();
 assert.equal(await firstRsi.getAttribute('aria-pressed'),'true');
 assert.deepEqual((await panes('first')).map(([key])=>key),chartKeys);

 // A host editing shortcut should retain normal browser input behavior.
 const outside=page.locator('#host-input');
 await outside.fill('outside');
 await outside.press('End');
 await outside.press('ArrowLeft');
 assert.equal(await outside.evaluate(el=>el.selectionStart),6);
 const outsideKeys=await page.evaluate(()=>harness.unhandledKeys());
 assert.ok(outsideKeys.some(key=>key==='ArrowLeft'));
 assert.equal(await firstTime(),firstBefore);
 assert.equal(await secondTime(),secondBefore);
 await page.evaluate(()=>harness.resetKeyLog());
 await firstPlot.focus();
 await firstPlot.press('ArrowLeft');
 await settle(page);
 const historicalFirst=await firstTime();
 assert.notEqual(historicalFirst,firstBefore,'keyboard inspects only the focused chart');
 assert.equal(await secondTime(),secondBefore);
 assert.deepEqual(await page.evaluate(()=>harness.unhandledKeys()),[],'host shortcut layer sees no unhandled chart key');

 // Same-candle mutation does not affect the other direct chart.
 await page.evaluate(()=>harness.updateFirst());
 await expectQuote(page,'first','181.41');
 assert.equal(await local('second','#quote').textContent(),'580.25');
 assert.equal(await firstTime(),historicalFirst,'a live tail replacement preserves a historical cursor');
 await page.evaluate(()=>harness.appendFirst());
 await expectQuote(page,'first','181.72');
 assert.equal(await local('second','#quote').textContent(),'580.25');

 // Public wallet and metric routes populate only their owner instance.
 await page.evaluate(()=>harness.addFirstWalletAndMetric());
 const buy=local('first','.trade-marker.trade-buy'),sold=local('first','.trade-marker.trade-sell');
 await buy.waitFor();await sold.waitFor();
 assert.equal(await local('second','.trade-marker').count(),0);
 await buy.click();
 const detail=local('first','#trade-detail');
 await detail.waitFor();
 await detail.locator('.trade-wallet').waitFor({state:'visible'});
 assert.match(await detail.textContent(),/Followed Alpha/);
 assert.equal(await local('second','#trade-detail').isVisible(),false);
 await detail.getByRole('button',{name:'关闭成交详情',exact:true}).click();
 await local('first','.indicator-menu > summary').click();
 await local('first','.indicator-modal[open] #study').selectOption('OI');
 await page.keyboard.press('Escape');
 const oi=local('first','[data-series="OI"]').locator('.series-readout');
 await oi.filter({hasText:/^1\.2K$/}).waitFor();
 assert.equal((await panes('second')).length,6);
 assert.equal(await local('second','[data-series="OI"]').count(),0);
 // Other market panes retain the exact magnitude and host-supplied unit in their readout.
 await local('first','.indicator-menu > summary').click();
 await dialog.locator('#study').selectOption('LIQUIDITY');
 await dialog.getByRole('button',{name:'关闭指标',exact:true}).click();
 await local('first','[data-series="LIQUIDITY"] .series-readout').filter({hasText:/^1,234\.50 contracts$/}).waitFor();

 // Resize the owner, keep the chart contents and both canvas DPR dimensions.
 const secondWidth=(await secondPlot.boundingBox()).width;
 const oldWidth=(await firstPlot.boundingBox()).width;
 const oldFirstQuote=await local('first','#quote').textContent();
 await page.evaluate(()=>harness.resizeFirst(620));
 await page.waitForFunction(width=>{
  return harness.chartElement('first').shadowRoot.getElementById('plot').clientWidth<width;
 },oldWidth);
 await settle(page);
 const firstBitmap=await firstPlot.evaluate(el=>[el.clientWidth,el.width,Math.round(el.clientWidth*devicePixelRatio)]);
 assert.equal(firstBitmap[1],firstBitmap[2]);
 assert.ok(firstBitmap[0]<oldWidth);
 assert.equal((await secondPlot.boundingBox()).width,secondWidth);
 assert.equal(await local('first','#quote').textContent(),oldFirstQuote);

 // Destroy detaches the chart and its interactions; the same host can be reused.
 await page.evaluate(()=>harness.destroyFirst());
 await firstPlot.waitFor({state:'detached'});
 await outside.fill('after dispose');await outside.press('ArrowLeft');
 assert.equal(await secondTime(),secondBefore);
 await expectQuote(page,'second','580.25',{latestReadout:true});
 await page.evaluate(()=>harness.remountFirst());
 await expectQuote(page,'first','980.25',{latestReadout:true});
 assert.equal(await page.locator(selector('first','#plot')).count(),1);
 assert.equal(await page.locator(selector('first','.trade-marker')).count(),0);
 await checkNoIframe(page);
 await page.evaluate(()=>harness.destroyAll());
 await secondPlot.waitFor({state:'detached'});
 console.log('PASS direct two instances, keyboard scope, studies, wallet/metrics, resize and remount');
}

async function touch(page){
 await page.evaluate(()=>harness.mountOne());
 await expectQuote(page,'first','180.25',{latestReadout:true});
 await page.locator('#first').scrollIntoViewIfNeeded();
 const plot=page.locator(selector('first','#plot'));
 const bounds=await plot.boundingBox();
 const range=page.locator(selector('first','#range-date'));
 const before=await range.textContent();
 const originalSpan=await plot.evaluate(el=>el.lumenView.span);
 const y=Math.round(bounds.y+185),x=Math.round(bounds.x+bounds.width*.5);
 assert.ok(y>0&&y<844,'touch points lie in viewport');
 const client=await page.context().newCDPSession(page);
 const dispatch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
 await dispatch('touchStart',[{x:x-35,y,id:0},{x:x+35,y,id:1}]);
 for(const delta of [8,16,28,42]){
  await dispatch('touchMove',[{x:x-35-delta,y,id:0},{x:x+35+delta,y,id:1}]);
 }
 await dispatch('touchEnd',[]);
 await page.waitForFunction(previous=>harness.chartElement('first').shadowRoot.getElementById('range-date').textContent!==previous,before);
 assert.notEqual(await range.textContent(),before);
 const latest=page.locator(selector('first','#latest'));
 // Touch zoom keeps easing after touchEnd; sample the span once it has stopped changing.
 await page.waitForFunction(()=>new Promise(resolve=>{const view=()=>harness.chartElement('first').shadowRoot.getElementById('plot').lumenView;let previous=view().span,stable=0;const tick=()=>{const span=view().span;stable=span===previous?stable+1:0;previous=span;if(stable>=8)resolve(true);else requestAnimationFrame(tick);};requestAnimationFrame(tick);}));
 const pinchSpan=await plot.evaluate(el=>el.lumenView.span);
 assert.ok(pinchSpan<originalSpan,'spreading two fingers shows fewer candles');
 // On touch screens the enabled Latest button lives in the appearance sheet.
 if(!await latest.evaluate(el=>el.hidden)){
  await page.locator(selector('first','#theme > summary')).tap();
  await latest.tap();
 }
 await page.waitForFunction(()=>{
  const view=harness.chartElement('first').shadowRoot.getElementById('plot').lumenView;
  return view.end===view.count;
 });
 const zoomed=await range.textContent();
 const tradeBar=await page.evaluate(()=>harness.addFirstWalletAndMetric());
 const visible=await plot.evaluate(el=>el.lumenView.visibleTimes);
 assert.equal(visible.length,pinchSpan,'Latest retains the pinch zoom');
 assert.ok(visible.includes(tradeBar),'the fixture trade belongs to a visible candle');
 const marker=page.locator(selector('first','.trade-marker.trade-buy'));
 await marker.tap();
 await page.locator(selector('first','#trade-detail')).getByText('Followed Alpha',{exact:true}).waitFor();
 await page.locator(selector('first','#trade-detail')).getByRole('button',{name:'关闭成交详情',exact:true}).tap();
 await page.locator(selector('first','#trade-detail')).waitFor({state:'hidden'});
 await page.setViewportSize({width:360,height:780});
 await settle(page);
 const math=await plot.evaluate(el=>[el.clientWidth,el.width,Math.round(el.clientWidth*devicePixelRatio)]);
 assert.ok(math[0]<=360);
 assert.equal(math[1],math[2]);
 assert.equal(await range.textContent(),zoomed,'resize kept selected window');
 console.log('PASS direct mobile pinch, touch wallet detail and viewport resize');
}

async function updateWithoutHistory(page){
 const observed=await page.evaluate(async()=>{
  const {mountChart}=await import('/product/dist/direct.mjs');
  const host=document.getElementById('first');
  const chart=mountChart(host,{label:'Live-only',height:480,intervalMs:5000});
  const root=chart.element.shadowRoot;
  const row={time:1700000000000,open:100,high:104,low:99,close:103,volume:5};
  const initialTitle=root.querySelector('header button').textContent;
  chart.update(row);
  // The SDK owns the data even if its caller reuses the same object.
  row.close=102;
  chart.update(row);
  row.close=100;
  let rejected=false;
  try{chart.setData([row,{...row,time:row.time-1}]);}catch(error){rejected=error instanceof RangeError;}
  await chart.ready;
  const state={initialTitle,title:root.getElementById('title').textContent,
    quote:root.getElementById('quote').textContent,rejected,bars:root.getElementById('stats').textContent};
  chart.destroy();
  return state;
 });
 assert.deepEqual(observed,{initialTitle:'Live-only',title:'Live-only',quote:'102.00',rejected:true,bars:'共 1 根 K 线'});
 console.log('PASS live-only first update, ownership and invalid replacement rollback');
}

async function initialFrame(page){
 const observed=await page.evaluate(async()=>{
  const {mountChart}=await import('/product/dist/direct.mjs');
  const first=document.getElementById('first'),second=document.getElementById('second');
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const options={label:'First frame fixture',height:480,intervalMs:60_000};
  const makeRow=index=>({
   time:Date.UTC(2025,10,1,12,0,0)+index*options.intervalMs,
   open:100+index,high:102+index,low:99+index,close:101+index,volume:5,
  });
  const candles=Array.from({length:160},(_,index)=>makeRow(index));
  const replacement=[makeRow(-1),...candles,makeRow(160)];
  const mount=host=>mountChart(host,options);
  const field=(chart,id)=>chart.element.shadowRoot.getElementById(id);
  const state=chart=>({
   quote:field(chart,'quote').textContent,range:field(chart,'range-date').textContent,
   cursor:field(chart,'info').querySelector('time')?.textContent??null,
   stats:field(chart,'stats').textContent,atLatest:field(chart,'latest').hidden,
  });
  const act=chart=>{
   const plot=field(chart,'plot');
   // Dispatch all three events in one task so none can wait for a paint.
   plot.focus();
   return [
    ['ArrowLeft',true],['+',false],['ArrowLeft',false],
   ].map(([key,shiftKey])=>!plot.dispatchEvent(new KeyboardEvent('keydown',{
    key,shiftKey,bubbles:true,cancelable:true,
   })));
  };
  const host=document.createElement('div');
  const detachedMount=mount(host);
  detachedMount.setData(candles);
  const reference=mount(second);
  reference.setData(candles);
  await reference.ready;
  first.append(host);
  await detachedMount.ready;
  await nextFrame();
  await nextFrame();
  const reattached=[state(detachedMount),state(reference)];
  detachedMount.destroy();reference.destroy();host.remove();

  const coalesced=mount(first),fresh=mount(second);
  coalesced.setData(candles);
  coalesced.setData(replacement,options.label,{preserveView:true});
  fresh.setData(replacement);
  const foundation=field(coalesced,'first-chart-canvas');
  const beforeFrame={quote:field(coalesced,'quote')?.textContent??null,range:field(coalesced,'range-date')?.textContent??null,
    hasPaint:!!foundation.lumenFoundationView};
  await nextFrame();
  const firstView=foundation.lumenFoundationView;
  const firstCanvas={count:firstView.count,price:firstView.priceText,end:firstView.lastTime};
  await Promise.all([coalesced.ready,fresh.ready]);
  const firstPaint=[state(coalesced),state(fresh)];
  coalesced.destroy();fresh.destroy();

  const early=mount(first),painted=mount(second);
  // The full keyboard controls exist at ready. Exercise them in the same task
  // as setData, before the workspace can draw its first nonempty snapshot.
  await Promise.all([early.ready,painted.ready]);
  early.setData(candles);
  const beforeDataFrame=state(early);
  const keys=act(early);
  early.setData(replacement,options.label,{preserveView:true});
  painted.setData(candles);
  await nextFrame();
  const keyboardKeys=act(painted);
  painted.setData(replacement,options.label,{preserveView:true});
  await nextFrame();
  const panned=[state(early),state(painted)];
  early.destroy();painted.destroy();

  // Exercise both cancellation paths: the interactive workspace can have a
  // pending quote update, and a cold mount can be destroyed before hydration.
  const hydrated=mount(first);
  await hydrated.ready;
  hydrated.setData(candles);
  hydrated.update(makeRow(160));
  const oldQuote=field(hydrated,'quote'),oldPlot=field(hydrated,'plot');
  const canceledWorkspace=()=>[oldQuote.textContent,oldPlot.width,oldPlot.height];
  const beforeDispose=canceledWorkspace();
  hydrated.destroy();
  const destroyed=mount(first);
  destroyed.setData(candles);
  destroyed.update(makeRow(160));
  const detachedCanvas=field(destroyed,'first-chart-canvas');
  const canceledState=()=>({painted:!!detachedCanvas.lumenFoundationView,width:detachedCanvas.width,height:detachedCanvas.height});
  const detached=canceledState();
  destroyed.destroy();
  const remount=mount(first);
  remount.setData([makeRow(12)]);
  await remount.ready;
  const afterDestroy=canceledState();
  const remounted={ ...state(remount), hostChildren:first.children.length };
  remount.destroy();
  return {beforeDispose,afterDispose:canceledWorkspace(),reattached,beforeFrame,beforeDataFrame,firstCanvas,firstPaint,keys,keyboardKeys,panned,detached,afterDestroy,remounted};
 });
 assert.deepEqual(observed.reattached[0],observed.reattached[1],'detached host picks its actual initial range when attached');
 assert.deepEqual(observed.beforeFrame,{quote:null,range:null,hasPaint:false});
 assert.deepEqual(observed.firstCanvas,{count:162,price:'261.00',end:Date.UTC(2025,10,1,14,40)},'first painted canvas follows the latest coalesced snapshot');
 assert.equal(observed.beforeDataFrame.quote,'—','snapshot quote waits for its chart frame');
 assert.equal(observed.beforeDataFrame.range,'','range also waits for its chart frame');
 assert.deepEqual(observed.firstPaint[0],observed.firstPaint[1],'latest snapshot wins before its first frame');
 assert.equal(observed.firstPaint[0].quote,'261.00');
 assert.equal(observed.firstPaint[0].stats,'共 162 根 K 线');
 assert.ok(observed.firstPaint[0].atLatest);
 assert.ok(observed.firstPaint[0].range.endsWith('14:40 UTC'));
 assert.deepEqual(observed.keys,[true,true,true],'early keyboard pan, zoom and inspection are handled');
 assert.deepEqual(observed.keyboardKeys,observed.keys);
 assert.deepEqual(observed.panned[0],observed.panned[1],'preserveView retains early pan, zoom and inspection');
 assert.equal(observed.panned[0].quote,'261.00','quote shows the latest price while the plot is panned');
 assert.ok(!observed.panned[0].atLatest);
 assert.ok(observed.panned[0].cursor);
 assert.deepEqual(observed.beforeDispose,observed.afterDispose,'disposed workspace cannot update its quote or bitmap');
 assert.deepEqual(observed.detached,observed.afterDestroy,'destroy cancels both initial paint and pending live data');
 assert.equal(observed.remounted.quote,'113.00');
 assert.equal(observed.remounted.hostChildren,1);
 console.log('PASS direct asynchronous first snapshot, preserveView, early controls, quote, destroy and remount');
}

async function inspectorLive(page){
 await page.evaluate(()=>harness.mountTwo());
 await expectQuote(page,'first','180.25',{latestReadout:true});
 const host=page.locator('#first');
 const toggle=host.locator('#panels');
 const openInspector=async()=>{
  await host.locator('#theme > summary').click();
  await toggle.click();
  const menu=host.locator('#theme[open] > summary');
  if(await menu.isVisible())await menu.click();
 };
 const close=host.locator('#fields dd').nth(3);
 await page.evaluate(()=>harness.updateFirst());
 await expectQuote(page,'first','181.41');
 await openInspector();
 await close.filter({hasText:'181.41'}).waitFor();
 await host.locator('#panel-close').click();
 await page.evaluate(()=>harness.appendFirst());
 await expectQuote(page,'first','181.72');
 await openInspector();
 await close.filter({hasText:'181.72'}).waitFor();
 assert.equal(await host.locator('#fields dd').count(),5);
 await page.evaluate(()=>harness.destroyAll());
 console.log('PASS opening the inspector shows the latest replaced and appended candle');
}

async function quickActions(page){
 await page.evaluate(()=>harness.mountTwo());
 await expectQuote(page,'first','180.25');
 await expectQuote(page,'second','580.25');
 const local=(id,part)=>page.locator(selector(id,part));
 const first=local('first','#plot'),second=local('second','#plot');
 await page.locator('#host-input').press('Control+k');
 assert.equal(await page.locator('.quick-dialog').count(),0);
 await first.press('Meta+k');
 const search=local('first','.quick-dialog input');
 await search.fill('EMA 37');
 await local('first','#quick-results [role=option]').filter({hasText:'EMA 37'}).waitFor();
 assert.equal(await local('second','.quick-dialog').count(),0);
 await search.press('Enter');
 await page.waitForFunction(()=>harness.chartElement('first').shadowRoot.getElementById('plot').lumenView.indicators.some(row=>row.params.period===37));
 assert.deepEqual(await second.evaluate(p=>p.lumenView.indicators),[]);
 await second.press('Control+k');
 const other=local('second','.quick-dialog input');
 await other.fill('trend line');
 await local('second','#quick-results [role=option]').first().waitFor();
 await other.press('Escape');
 assert.ok(await second.evaluate(p=>p.getRootNode().activeElement===p));
 await first.press('Alt+Enter');await settle(page);
 assert.equal(await local('first','[data-legend-pane]').count(),0);
 assert.equal(await local('second','[data-legend-pane]').count(),6);
 await first.press('Control+k');
 await search.waitFor();
 await page.evaluate(()=>harness.destroyFirst());
 await page.locator('.quick-dialog').waitFor({state:'detached'});
 await second.press('Control+k');
 await other.waitFor();
 await other.press('Escape');
 console.log('PASS quick actions stay with the focused chart, restore focus and dispose on unmount');
}

async function crowdedSearch(page){
 await page.evaluate(()=>{harness.mountOne();harness.addCrowdedTrades();});
 const local=part=>page.locator(selector('first',part));
 await local('#trade-count').filter({hasText:'10000'}).waitFor({state:'attached'});
 await local('#plot').press('Control+k');
 const input=local('.quick-dialog input'),items=local('#quick-results [role=option]');
 await local('[data-group=wallet]').click();
 await items.first().waitFor();
 assert.equal(await items.count(),40);
 assert.equal(await items.first().getAttribute('aria-setsize'),'10000');
 for(let i=0;i<41;i++)await input.press('ArrowDown');
 assert.equal(await input.getAttribute('aria-activedescendant'),'quick-option-41');
 await input.fill('acct-82');
 assert.equal(await items.first().getAttribute('aria-setsize'),'100');
 await input.press('Escape');
 await local('#trade-side').evaluate(el=>{el.value='buy';el.dispatchEvent(new Event('change'));});
 await local('#quick-search').click();
 await input.fill('acct-82');
 await local('.quick-dialog [role=status]').waitFor();
 assert.equal(await items.count(),0);
 await input.fill('acct-99');
 assert.equal(await items.first().getAttribute('aria-setsize'),'100');
 await input.press('Enter');
 const detail=local('#trade-detail');
 await detail.locator('.trade-wallet').waitFor();
 // Another layout pass must keep the receipt even if the badge cannot fit.
 await page.evaluate(()=>harness.resizeFirst(500));await settle(page);
 assert.ok(await detail.isVisible());
 assert.equal(await detail.locator('.trade-wallet').textContent(),'Index 99');
 assert.equal(await detail.locator('time').getAttribute('datetime'),'2026-12-03T11:14:59.550Z');
 console.log('PASS paged wallet search, side filter and exact receipt after a crowded redraw');
}

async function walletBadge(page){
 await page.goto(origin+'/product/examples/direct.html');
 const group=page.locator('.trade-marker.trade-cluster[data-primary="true"]');
 await group.waitFor();
 for(const width of [390,375,600,390]){
   await page.setViewportSize({width,height:844});
   await settle(page);
   const bounds=await group.evaluate(marker=>{
     const root=marker.getRootNode(),legend=root.getElementById('chart-legend');
     const badge=marker.querySelector('.trade-marker-more');
     const top=badge.hidden?marker.getBoundingClientRect().top:Math.min(marker.getBoundingClientRect().top,badge.getBoundingClientRect().top);
     return {clearance:top-legend.getBoundingClientRect().bottom,summary:root.getElementById('study-values').getBoundingClientRect().height,
       count:marker.dataset.count,name:marker.getAttribute('aria-label')};
   });
   assert.equal(bounds.count,'2');
   assert.match(bounds.name,/2 个关注钱包 · 2 笔成交/);
   if(bounds.summary>0)assert.ok(bounds.clearance>=2,'Wallet marker overlaps the plotted legend at '+width+': '+bounds.clearance);
 }
 await group.tap();
 const detail=page.locator('#trade-detail');
 await detail.getByRole('button',{name:'返回钱包列表'}).tap();
 const members=detail.locator('.wallet-member');
 assert.equal(await members.count(),2);
 for(const name of ['Orbit','Sable'])await members.getByText(name,{exact:true}).waitFor();
 console.log('PASS mobile group badge clears the wrapping legend and opens the wallet list');
}

try{
 browser=await chromium.launch(testBrowserOptions());
 await isolated({width:1440,height:900},desktop);
 await isolated({width:1440,height:900},quickActions);
 await isolated({width:1280,height:800},crowdedSearch);
 await isolated({width:390,height:844},touch,{mobile:true});
 await isolated({width:390,height:844},walletBadge,{mobile:true});
 await isolated({width:1440,height:900},inspectorLive);
 await isolated({width:1280,height:720},initialFrame);
 await isolated({width:1280,height:720},updateWithoutHistory);
}finally{
 await browser?.close();
 await new Promise(resolveClose=>server.close(resolveClose));
}
