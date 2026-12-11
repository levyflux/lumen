// Shared capture setup. A fresh context has no credentials or persisted chart state.
import assert from 'node:assert/strict';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
import {leakedCopy} from './i18n-copy-check.mjs';
import {providerFixture33} from './dev33-fixtures.mjs';

export const origin=new URL(process.env.LUMEN_DEMO_URL||'http://127.0.0.1:4173');
if(!['localhost','127.0.0.1','[::1]'].includes(origin.hostname)||!['http:','https:'].includes(origin.protocol)||origin.username||origin.password)throw Error('Use a credential-free loopback preview');
export const placeholder='GALLERY-FIXTURE-0000';
const mockHosts=new Set(['api.twelvedata.com','www.alphavantage.co','api.massive.com','finnhub.io']);
export async function launch(){
 const {chromium}=await installedPlaywright();
 return chromium.launch({executablePath:chromiumPath()});
}
export async function contextFor(browser,lang,options,report,{provider=false}={}){
 const ctx=await browser.newContext({locale:lang==='zh'?'zh-CN':'en-US',deviceScaleFactor:1,serviceWorkers:'block',...options});
 await ctx.routeWebSocket('**/*',socket=>{report.foreignRequests++;socket.close();});
 await ctx.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin===origin.origin)return route.continue();
  if(provider&&mockHosts.has(u.hostname)&&route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  if(provider&&mockHosts.has(u.hostname)&&u.pathname==='/symbol_search'){
   return route.fulfill({json:{data:[{symbol:'EUR/USD',instrument_name:'EUR/USD (fixture)',instrument_type:'Physical Currency'},{symbol:'AAPL',instrument_name:'Apple (fixture)',instrument_type:'Common Stock'}]},headers:{'access-control-allow-origin':'*'}});
  }
  if(provider&&mockHosts.has(u.hostname)&&u.pathname==='/time_series'){
   return route.fulfill({json:providerFixture33(u.searchParams.get('symbol'),Date.now()),headers:{'access-control-allow-origin':'*'}});
  }
  report.foreignRequests++;return route.abort();
 });
 if(options.recordVideo)await observePlotText(ctx);
 ctx.setDefaultTimeout(7000);return ctx;
}
export async function observePlotText(ctx){
 await ctx.addInitScript(()=>{
  // Observe the last plot repaint for the recording language check. Forward the
  // original canvas calls, including the optional maxWidth overload.
  const key=Symbol.for('lumen.recordedPlotText'),proto=CanvasRenderingContext2D.prototype;
  const fill=proto.fillRect,text=proto.fillText;
  proto.fillRect=function(x,y,w,h){
   if(this.canvas.id==='plot'&&x===0&&y===0&&w*devicePixelRatio>=this.canvas.width-1&&h*devicePixelRatio>=this.canvas.height-1)this.canvas[key]=new Set();
   return fill.apply(this,arguments);
  };
  proto.fillText=function(label){
   this.canvas[key]?.add(String(label));return text.apply(this,arguments);
  };
 });
}
export async function openProviderSettings(page,lang){
 const en=lang==='en';
 await page.locator('#providers-open').click();
 const panel=page.locator('.market-provider-panel');
 await panel.getByRole('heading',{name:en?'Market data sources':'行情源',exact:true}).waitFor();
 const key=panel.locator('[data-provider-key="twelve"]');
 await key.fill(placeholder);
 await key.locator('xpath=ancestor::fieldset').getByRole('button',{name:en?'Save key':'保存 key',exact:true}).click();
 assert.equal(await key.inputValue(),'');
 return panel;
}
export async function loadProviderSample(page,panel,lang,asset){
 const en=lang==='en',symbol=asset==='forex'?'EUR/USD':'AAPL';
 await panel.getByLabel(en?'Market data provider':'数据提供商',{exact:true}).selectOption('twelve');
 await panel.getByLabel(en?'Asset class':'资产类别',{exact:true}).selectOption(asset);
 const field=panel.getByLabel(en?'Market symbol':'行情代码',{exact:true});
 await field.fill(symbol);await panel.getByRole('button',{name:en?'Load market data':'加载行情',exact:true}).click();
 await page.waitForFunction(({symbol,asset})=>chart.info?.symbol===symbol&&
  document.querySelector('#provider-badge').dataset.assetClass===asset&&chart.element.shadowRoot.querySelector('#plot').lumenView?.count>0,{symbol,asset});
 await field.scrollIntoViewIfNeeded();await frames(page);
}
export async function frames(page){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
export async function go(page,path){
 await page.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded'});
}
export async function ready(page,lang){
 await page.waitForFunction(lang=>window.chart?.element?.lang===lang&&window.chart.element.shadowRoot?.getElementById('plot')?.lumenView?.count>0,lang);
 await frames(page);
}
export async function chartStyle(page,value,lang){
 const settings=page.locator('#chart-settings').first();
 if(await settings.isVisible())await settings.click();
 else{
  await page.locator('.thumb-toolbar').getByRole('button',{name:lang==='en'?'More':'更多',exact:true}).click();
  await page.locator('.thumb-dialog').getByRole('button',{name:lang==='en'?'Appearance settings':'外观设置',exact:true}).click();
 }
 const field=page.locator('[data-appearance-field="symbol.style"]');
 await field.selectOption(value);assert.equal(await field.inputValue(),value);
 await page.locator('[data-settings-ok]').click();
 await page.locator('.appearance-dialog').waitFor({state:'detached'});await frames(page);
}
export async function scheme(host,value){
 await host.locator('#theme > summary').click();
 await host.locator('#theme-scheme').selectOption(value);
 if(await host.locator('#mobile-sheet[open]').count())await host.locator('#menu-close').click();
 else if(await host.locator('#theme[open]').count())await host.locator('#theme > summary').click();
 await host.locator('.lw[data-scheme="'+value+'"]').waitFor({state:'attached'});
}
export async function plotPoint(page,fx,fy){
 const canvas=page.locator('#chart #plot'),box=await canvas.boundingBox();
 const p=await canvas.evaluate((n,[x,y])=>{const v=n.lumenView;return {x:v.plotLeft+v.plotWidth*x,y:v.top+(v.bottom-v.top)*y};},[fx,fy]);
 return {x:box.x+p.x,y:box.y+p.y};
}
export async function drawing(page,kind){
 const group=kind==='趋势线'?'lines':kind==='矩形'?'shapes':'fib';
 await page.locator('[data-drawing-group="'+group+'"]').click();
 await page.locator('[data-drawing-tool="'+kind+'"]').click();
 for(const [fx,fy] of [[.28,.67],[.73,.34]]){
  const p=await plotPoint(page,fx,fy);await page.mouse.move(p.x,p.y,{steps:14});await page.mouse.click(p.x,p.y);
 }
 await page.waitForFunction(kind=>chart.element.shadowRoot.getElementById('plot').lumenView.drawings.some(d=>d.kind===kind&&d.handles.length>=2),kind);
}
export async function layoutReady(page,id,lang){
 await page.getByRole('button',{name:lang==='en'?'Chart layouts':'多图布局',exact:true}).click();
 const stage=page.locator('#demo-layout');
 await stage.getByRole('button',{name:lang==='en'?'Layout…':'布局…',exact:true}).click();
 await stage.locator('[data-layout-preset="'+id+'"]').click();
 await stage.locator('.lumen-layout-dialog[open]').waitFor({state:'hidden'});
 await page.waitForFunction(({id,lang})=>{
  const root=document.querySelector('#demo-layout .lumen-layout'),cells=[...root.querySelectorAll('article:not([hidden])')];
  return root.dataset.preset===id&&cells.length===(id==='4'?4:3)&&cells.every(cell=>{
   const host=cell.querySelector('[data-lumen-phase]'),v=host?.shadowRoot?.querySelector('#plot')?.lumenView,r=cell.getBoundingClientRect();
   return host?.lang===lang&&v?.count>0&&v.bottom>v.top&&r.width>120&&r.height>120&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
  });
 },{id,lang});
 assert.equal(new URL(page.url()).pathname,'/examples/demo/');
 await frames(page);
}
// Sample the painted bitmap, away from the toolbar and axes. A median rejects
// candles, labels and gridlines without assuming an exact theme RGB value.
export async function paintedScheme(plots,value){
 const samples=[];
 for(const canvas of await plots.all()){
  const median=await canvas.evaluate(c=>{
   const v=c.lumenView,ctx=c.getContext('2d'),sx=c.width/c.clientWidth,sy=c.height/c.clientHeight,light=[];
   for(let i=1;i<=7;i++)for(let j=1;j<=5;j++){
    const [r,g,b,a]=ctx.getImageData(Math.floor((v.plotLeft+(v.plotWidth-v.plotLeft)*i/8)*sx),Math.floor((v.top+(v.bottom-v.top)*j/6)*sy),1,1).data;
    if(a===255)light.push((.2126*r+.7152*g+.0722*b)/255);
   }
   return light.sort((a,b)=>a-b)[Math.floor(light.length/2)];
  });
  assert.ok(value==='light'?median>.72:median<.3,'Painted '+value+' brightness: '+median);samples.push(median);
 }
 assert.ok(samples.length,'Missing theme canvas');return samples;
}
export async function clearPointer(page){
 await page.mouse.move(-2,-2);
 await frames(page);
 for(const frame of page.frames())assert.equal(await frame.locator('.drawing-flyout:visible,.plot-context-menu:visible,[role="tooltip"]:visible').count(),0,'Unexpected menu or tooltip');
}
export async function checkChartCopy(page,lang,{requireCanvas=false}={}){
 // Host symbols, raw wallet IDs, script source and custom annotations are data.
 // Inspect chart-owned controls plus the wallet title drawn over the plot.
 const controls=page.locator([
  '.topbar button','.topbar summary','.thumb-toolbar button','.thumb-dialog button',
  '.lumen-layout>nav>button','.lumen-layout-cell>header>button',
  '.series-name','.series-short-name','.series-readout','.series-annualized'
 ].map(selector=>selector+':visible').join(','));
 const labels=await controls.evaluateAll(nodes=>nodes.flatMap(el=>[el.innerText,el.title,el.getAttribute('aria-label')]).filter(Boolean));
 assert.ok(labels.length,'Missing localized chart controls');
 const painted=await page.locator('#plot:visible').evaluateAll(nodes=>nodes.flatMap(c=>Array.from(c[Symbol.for('lumen.recordedPlotText')]||[])));
 if(requireCanvas)assert.ok(painted.length,'No text captured from the plotted frame');
 for(const label of [...labels,...painted])assert.deepEqual(leakedCopy(label,lang),[],lang+' / '+label);
}
// Inspect chart and host DOM, including Shadow DOM and form values. Do not log captured copy.
export async function cleanFrame(page){
 const deny=String.fromCharCode(105,103,110,105,120);
 for(const frame of page.frames()){
  const safe=await frame.evaluate(({deny,placeholder})=>{
   const risk=new RegExp(deny+'|/(?:Users|home)/[^/\\s]+/|[A-Z]:\\\\Users\\\\','i');
   function scan(root){
    for(const el of root.querySelectorAll('*')){
     if(el.shadowRoot&&!scan(el.shadowRoot))return false;
     if(!el.getClientRects().length||['SCRIPT','STYLE','SVG'].includes(el.tagName))continue;
     const content=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.data).concat(el.title||'',el.alt||'',el.placeholder||'');
     if(el.matches('input,textarea'))content.push(el.value);
     if(content.some(t=>risk.test(t)||t.includes(placeholder))||el.matches('input[type=password]')&&el.value)return false;
    }
    return true;
   }
   return scan(document);
  },{deny,placeholder});
  assert.ok(safe,'Sensitive or prohibited display content detected');
 }
}
