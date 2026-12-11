import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {openProviderSettings,loadProviderSample,chartStyle,cleanFrame,contextFor,drawing,frames,go,launch,layoutReady,placeholder,ready,scheme,paintedScheme,clearPointer,checkChartCopy} from './media-demo.mjs';

const tiles=JSON.parse(await readFile('docs/gallery/tiles.json','utf8'));
const report={passed:false,shots:[],skipped:[],errors:[],foreignRequests:0};
const notes={
 provider:{en:'Offline provider fixture · simulated quotes',zh:'离线行情源演示 · 模拟报价'},
 wallet:{en:'Synthetic wallet trades on recorded ETH/USDC bars',zh:'录制 ETH/USDC K 线 · 合成钱包交易样本'},
 crypto:{en:'ETH/USDC · 5m bars from recorded 1m history',zh:'ETH/USDC · 从录制的 1 分钟行情聚合到 5 分钟'},
 dex:{en:'WETH/USDC · Archived Ethereum DEX snapshot',zh:'WETH/USDC · 以太坊 DEX 归档快照'},
 perpetual:{en:'Archived BTCUSDT perpetual snapshot',zh:'BTCUSDT 永续归档快照'}
};
const rawDir='tools/gallery-src';
const viewport={width:960,height:600},manifest={viewport,deviceScaleFactor:1,outputSize:[960,600],tiles:[]};
const stylePaints={en:new Map(),zh:new Map()};
async function scene(page,t,lang){
 if(t.scene==='layout'){
  await go(page,'/examples/demo/');await ready(page,lang);await layoutReady(page,t.value,lang);await checkChartCopy(page,lang);return {preset:t.value};
 }
 if(t.scene==='dex'||t.scene==='perpetual'){
  const market=t.scene==='dex'?'dex':'cex';
  await go(page,'/examples/real-markets/?chartOnly&market='+market);
  await page.waitForFunction(({market,lang})=>{
   const host=document.querySelector('#chart [data-lumen-phase]'),c=host?.shadowRoot?.querySelector('#plot'),v=c?.lumenView;
   const box=document.getElementById('chart').getBoundingClientRect();
   return document.querySelector('#'+market).getAttribute('aria-current')==='page'&&host?.lang===lang&&v?.count>0&&
    document.querySelector('#title').textContent===(market==='dex'?'WETH / USDC':'BTC / USDT')&&
    box.width===innerWidth&&box.height===innerHeight&&document.getElementById('chart').contains(document.elementFromPoint(innerWidth/2,innerHeight/2));
  },{market,lang});
  return {archive:market,bars:await page.locator('#chart #plot').evaluate(c=>c.lumenView.count)};
 }
 if(t.scene==='provider'){
  await go(page,'/examples/market-providers/');await ready(page,lang);
  const panel=await openProviderSettings(page,lang);
  await panel.locator('details').first().locator('summary').click();
  await loadProviderSample(page,panel,lang,t.value);return;

 }
 if(t.scene==='mobile'){
  // Keep the original 960×600 raster while rendering the app at an actual mobile
  // CSS viewport width. No resampling, transforms, or replacement chart UI.
  await page.route('**/__gallery_mobile__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;background:#151b22;display:grid;place-items:center}iframe{width:390px;height:600px;border:0}</style><iframe title="Lumen" src="/examples/demo/"></iframe>'}));
  await go(page,'/__gallery_mobile__');
  const child=page.frameLocator('iframe');await child.locator('.thumb-toolbar').waitFor();
  await ready(page.frames().find(f=>f.url().includes('/examples/demo/')),lang);return;
 }
 await go(page,'/examples/demo/'+(['paper','crypto'].includes(t.scene)?'?crypto':''));
 await ready(page,lang);await page.waitForFunction(()=>!!window.demoData);
 if(['style','indicator','drawing','pine','crypto'].includes(t.scene)){
  await page.evaluate(()=>{
   chart.walletFlow.configure({enabled:false});chart.walletFlow.replaceTrades([]);chart.setTrades([]);
   for(const row of chart.indicators.list())chart.indicators.remove(row.key);
  });
  await frames(page);
 }
 switch(t.scene){
  case 'style':{
   await chartStyle(page,t.value,lang);await clearPointer(page);
   const hash=await page.locator('#chart #plot').evaluate(async c=>{
    const v=c.lumenView,s=c.width/c.clientWidth,left=Math.ceil((v.plotLeft+4)*s),top=Math.ceil((v.top+22)*s);
    const {data}=c.getContext('2d').getImageData(left,top,Math.floor((v.plotWidth-8)*s)-left,Math.floor(v.bottom*s)-top);
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
   });
   assert.ok(!stylePaints[lang].has(hash),t.value+' painted the same price chart as '+stylePaints[lang].get(hash));
   stylePaints[lang].set(hash,t.value);return {symbolStyle:t.value,priceBitmapSha256:hash};
  }
  case 'indicator':{
   const id=t.value,periods=id==='SMA'?[7,30]:id==='EMA'?[5,18]:[null];
   const plot=page.locator('#chart #plot');
   const baseline=await plot.evaluateHandle(c=>c.getContext('2d').getImageData(0,0,c.width,c.height));
   const keys=await page.evaluate(async({id,periods})=>{
    const keys=periods.map(period=>chart.indicators.add(id,period?{period}:{}));
    await chart.indicators.ready();return keys;
   },{id,periods});
   const separate=['VOL','RSI','MACD'].includes(id);
   await page.waitForFunction(({keys,id,separate})=>{
    const root=chart.element.shadowRoot,v=root.querySelector('#plot').lumenView;
    return keys.every(key=>{
     const legend=root.querySelector('[data-series="'+CSS.escape(key)+'"]');
     return v.indicators.some(r=>r.key===key&&r.id===id)&&legend?.getAttribute('aria-pressed')==='true'&&
      legend.hasAttribute('data-pane')===separate&&legend.getBoundingClientRect().width>0&&legend.getBoundingClientRect().bottom<=innerHeight&&/\d/.test(legend.querySelector('.series-readout').textContent);
    });
   },{keys,id,separate});
   await clearPointer(page);
   const pixels=await plot.evaluate((c,{baseline,keys})=>{
    const ctx=c.getContext('2d'),after=ctx.getImageData(0,0,c.width,c.height);
    const probe=document.createElement('canvas').getContext('2d'),v=c.lumenView,scale=c.width/c.clientWidth;
    const colors=keys.flatMap(key=>{
     const dot=c.getRootNode().querySelector('[data-series="'+CSS.escape(key)+'"] .series-color');
     const ink=dot.style.getPropertyValue('--legend-color'),panel=getComputedStyle(dot).getPropertyValue('--panel');
     if(!ink)throw Error('Missing rendered indicator color');
     // VOL paints its histogram at 65% opacity over the theme panel.
     return [1,.65].map(alpha=>{
      probe.globalAlpha=1;probe.fillStyle=panel;probe.fillRect(0,0,1,1);
      probe.globalAlpha=alpha;probe.fillStyle=ink;probe.fillRect(0,0,1,1);
      return probe.getImageData(0,0,1,1).data;
     });
    });
    let changed=0;
    for(let y=Math.ceil((v.top+18)*scale);y<Math.floor((v.height-28)*scale);y++){
     for(let x=Math.ceil((v.plotLeft+4)*scale);x<Math.floor((v.plotWidth-8)*scale);x++){
      const i=4*(y*c.width+x),b=baseline.data,a=after.data;
      if(a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2])continue;
      if(colors.some(rgb=>Math.abs(a[i]-rgb[0])+Math.abs(a[i+1]-rgb[1])+Math.abs(a[i+2]-rgb[2])<95))changed++;
     }
    }
    return changed;
   },{baseline,keys});
   await baseline.dispose();assert.ok(pixels>=24,id+' has only '+pixels+' newly painted study-color pixels');
   return {indicator:id,periods:periods.filter(Boolean),separate,changedStudyPixels:pixels};
  }
  case 'drawing': await drawing(page,t.value);break;
  case 'scheme':
   await scheme(page.locator('#chart'),t.value);await clearPointer(page);
   return {scheme:t.value};
  case 'pine':{
   const key=await page.evaluate(async()=>{
    const key=chart.scripts.add('//@version=5\nindicator("EMA 12", overlay=true)\nplot(ta.ema(close, 12), title="EMA 12")');
    await chart.scripts.ready();return key;
   });
   await page.waitForFunction(key=>{
    const row=chart.scripts.list().find(r=>r.key===key);
    if(row?.error)throw Error(row.error.code+' / '+row.error.message);
    return row?.ready&&row.computedTime===demoData.record.bars.at(-1).time&&row.report?.mode==='pine-compat';
   },key);
   await page.evaluate(key=>chart.scripts.open(key),key);await page.locator('.lumen-script-editor').waitFor();
   assert.match(await page.locator('.lumen-script-editor textarea').first().inputValue(),/ta\.ema/);
   return {script:'EMA 12',computed:true};
  }
  case 'wallet':{
   const marker=page.locator('#chart .trade-marker:visible').first();
   await marker.click();await page.locator('#chart #trade-detail:not([data-preview]) .trade-detail-heading').waitFor();
   const count=await page.evaluate(()=>chart.walletFlow.count);assert.ok(count>0);
   return {syntheticTrades:count};
  }
  case 'alerts': await page.evaluate(()=>chart.alerts.open());await page.locator('.advanced-alert-dialog').waitFor();break;
  case 'paper': await page.evaluate(async locale=>{await chart.configureCrypto({mode:'offline',paper:true,locale});await chart.paper.open();},lang);await page.locator('.paper-dialog').waitFor();break;
  case 'crypto':{
   await page.evaluate(()=>chart.configureCrypto({mode:'offline',bonding:false,intervals:true}));
   const interval=page.locator('[data-crypto-interval="5m"]');
   await interval.click();await page.waitForFunction(()=>chart.interval==='5m'&&chart.element.shadowRoot.querySelector('#plot').lumenView.intervalMs===300000);
   await clearPointer(page);assert.equal(await page.locator('.crypto-intervals small:visible').count(),0);
   assert.ok(await interval.evaluate(button=>{
    const r=button.getBoundingClientRect(),bar=button.closest('.topbar').getBoundingClientRect();
    return r.top>=bar.top-1&&r.bottom<=bar.bottom+1&&button.contains(button.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),'Crypto interval outside the toolbar or obscured');
   return {interval:'5m',source:'local aggregation'};
  }
  default: throw Error('No capture handler for '+t.scene);
 }
}
let browser;
try{
 await mkdir(rawDir,{recursive:true});browser=await launch();
 for(const tile of tiles){
  const row={...tile,variants:{}};manifest.tiles.push(row);
  for(const lang of ['en','zh']){
   const ctx=await contextFor(browser,lang,{viewport,hasTouch:tile.scene==='mobile',reducedMotion:'reduce'},report,{provider:tile.scene==='provider'});
   try{
    const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.name));
    const before=report.foreignRequests;
    const evidence=await scene(page,tile,lang);await clearPointer(page);await cleanFrame(page);
    if(!['pine','paper','alerts','provider'].includes(tile.scene)){
     assert.equal(await page.locator('dialog[open]:visible, #trade-detail[data-preview="true"]:visible').count(),0,'Unexpected dialog or hover preview');
    }
    assert.deepEqual(errors,[]);assert.equal(report.foreignRequests,before,'Unexpected network request');
    const file='gallery-'+tile.id+'.'+lang+'.png',caption=notes[tile.scene]?.[lang];
    // Source captions are outside the app controls. Keep simulated provider
    // responses identifiable even when the PNG is viewed without the manifest.
    const style=caption?`
:root body::after,:fullscreen::after{content:${JSON.stringify(caption)};position:fixed;bottom:4px;right:6px;z-index:2147483647;padding:3px 8px;border-radius:3px;background:#152130;color:white;font:12px/1.4 system-ui;pointer-events:none}`:undefined;
    const buffer=await page.screenshot({animations:'disabled',style});
    assert.equal(buffer.readUInt32BE(16),960);assert.equal(buffer.readUInt32BE(20),600);
    if(tile.scene==='scheme')evidence.brightness=await paintedScheme(page.locator('#chart #plot'),tile.value);
    await writeFile(rawDir+'/'+file,buffer);
    row.variants[lang]={file,width:960,height:600,bytes:buffer.length,evidence,...(caption?{caption}:{})};report.shots.push(rawDir+'/'+file);
   }catch(error){
    const reason=String(error.message).split('\n')[0].replaceAll(placeholder,'[redacted]');
    row.variants[lang]={error:reason};report.errors.push({id:tile.id,lang,reason});
   }finally{await ctx.close();}
  }
 }
 report.passed=!report.errors.length&&!report.foreignRequests&&report.shots.length>0;
}catch(error){report.errors.push({reason:error.name+' during gallery setup'});}
finally{
 await browser?.close();
 await writeFile(rawDir+'/manifest.json',JSON.stringify(manifest,null,2)+'\n');
 await writeFile('tools/gallery-results.json',JSON.stringify(report,null,2)+'\n');
 console.log('Gallery:',report.shots.length,'shots,',report.skipped.length,'skipped,',report.errors.length,'errors');
 if(!report.passed)process.exitCode=1;
}
