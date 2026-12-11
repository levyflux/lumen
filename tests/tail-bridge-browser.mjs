import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {installedPlaywright,testBrowserOptions} from '../tools/playwright-installed.mjs';
const {chromium}=await installedPlaywright();

const product = resolve(process.argv[2] ?? fileURLToPath(new URL('../', import.meta.url)));
const legacy = process.argv[3] ? resolve(process.argv[3]) : undefined;
const variants = [{ name:'ordered/ordered', sdk:product, frame:product }];
if(legacy) variants.push(
  {name:'legacy/ordered',sdk:legacy,frame:product},
  {name:'ordered/legacy',sdk:product,frame:legacy}
);
const host = `<!doctype html><meta charset="utf-8"><main id="host"></main>
<script type="module">
import {createChart} from './sdk.mjs';
window.start=1760000040000;
window.historyRows=Array.from({length:240},(_,i)=>({time:start+i*60000,open:100,high:190,low:95,close:100+i/10,volume:i+1}));
window.at=(index, close)=>({time:start+index*60000,open:100,high:190,low:95,close,volume:100});
window.chart=createChart(document.querySelector('#host'),{url:'./index.html',label:'ALPHA',intervalMs:60000});
chart.setData(historyRows);
</script>`;
const browser = await chromium.launch(testBrowserOptions());
try {
  for (const {name,sdk,frame} of variants) {
    const page = await browser.newPage({locale:'zh-CN',viewport:{width:1500,height:1080} });
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const url='http://lumen-ordered.test';
    const lib=existsSync(resolve(sdk,'lib/sdk.mjs'))?'lib/':'';
    const dist=existsSync(resolve(sdk,'dist/direct.mjs'))?'dist/':'';
    const sdkPath=lib+'sdk.mjs';
    const framePath=existsSync(resolve(frame,'dist/index.html'))?'dist/index.html':'index.html';
    const route={ '/host':host.replace('./sdk.mjs','./'+sdkPath).replace('./index.html','./'+framePath), ['/'+sdkPath]:await readFile(resolve(sdk,sdkPath)),
      ['/'+framePath]:await readFile(resolve(frame,framePath)),
      ['/'+lib+'market-metrics.mjs']:await readFile(resolve(sdk,lib+'market-metrics.mjs')) };
    if(route['/'+sdkPath].includes('src/indicator-registry.mjs'))for(const path of ['src/indicator-registry.mjs','src/indicator-builtins.mjs','src/studies.js',...(await readdir(resolve(sdk,'src'))).filter(n=>/^(study-core|indicator-extended|indicator-math|indicator-step-line|ichimoku-display|dense-series|legacy-studies)\.mjs$/.test(n)).map(n=>'src/'+n),'src/data-validation.mjs','src/chart-facade.mjs',lib+'lumen.mjs',dist+'direct.mjs',...(await readdir(resolve(sdk,dist))).filter(n=>/^direct-(?!dev-).+\.mjs$/.test(n)).map(n=>dist+n)])route['/'+path]=await readFile(resolve(sdk,path));
    await page.route(url+'/**',request=>{
      const filename=new URL(request.request().url()).pathname;
      return request.fulfill({body:route[filename],contentType:/\.m?js$/.test(filename)?'text/javascript':'text/html'});
    });
    await page.goto(url+'/host');
    const iframe=page.frameLocator('iframe');
    const quote=iframe.locator('#quote');
    const expectQuote=async value=>{
      const exact=new RegExp('^'+value.replace('.','\\.')+'$');
      await quote.filter({hasText:exact}).waitFor({state:'attached'});
      await iframe.locator('#info > span:nth-child(4) b').filter({hasText:exact}).waitFor({state:'visible'});
    };
    await expectQuote('123.90');
    if(name==='ordered/ordered'){
      await page.evaluate(()=>{
        const child=document.querySelector('iframe').contentWindow;
        const nativePost=child.postMessage;
        window.orderedHeld=[];
        window.holdOrdered=true;
        window.releaseOrdered=()=>{holdOrdered=false; for(const args of orderedHeld.splice(0))nativePost.apply(child,args);};
        child.postMessage=(...args)=>{
          if(holdOrdered&&args[0].sequence)orderedHeld.push(args);
          else nativePost.apply(child,args);
        };
      });
      await page.evaluate(()=>{
        chart.update(at(239,130));
        chart.setMetrics({TAKER_BUY:{unit:'BTC',points:[{time:at(239,130).time,value:6}]}});
        chart.setTrades([]);
      });
      await page.waitForFunction(()=>orderedHeld.length===3);
      await page.evaluate(()=>chart.update(at(239,132)));
      await page.waitForFunction(()=>orderedHeld.length===4);
      assert.deepEqual(await page.evaluate(()=>orderedHeld.map(([m])=>[m.type,m.sequence])),[
        ['lumen:tail',2],['lumen:metrics',3],['lumen:trades',4],['lumen:tail',5]
      ]);
      assert.match(await quote.textContent(),/123\.90/);
      await page.evaluate(()=>releaseOrdered());
      await expectQuote('132.00');
      await page.evaluate(()=>{
        holdOrdered=true;
        const child=document.querySelector('iframe').contentWindow;
        const actual=child.lumenApplyTail;
        child.lumenApplyTail=()=>false;
        chart.update(at(240,133));
        requestAnimationFrame(()=>{child.lumenApplyTail=actual;});
      });
      await page.waitForFunction(()=>orderedHeld.length===1);
      await page.evaluate(()=>chart.update(at(241,134)));
      await page.waitForFunction(()=>orderedHeld.length===2);
      assert.match(await quote.textContent(),/132\.00/);
      await page.evaluate(()=>releaseOrdered());
      await expectQuote('134.00');
      assert.match(await iframe.locator('#stats').innerText(),/242/);
      await page.evaluate(()=>{holdOrdered=true;chart.update(at(241,146));chart.setTrades([]);});
      await page.waitForFunction(()=>orderedHeld.length===2);
      await page.evaluate(()=>{
        chart.setData([...historyRows,at(240,147),at(241,148)],'BETA');
        holdOrdered=false;
      });
      await expectQuote('148.00');
      await page.evaluate(()=>releaseOrdered());
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.match(await quote.textContent(),/148\.00/);
      await page.evaluate(()=>chart.update(at(241,149)));
      await expectQuote('149.00');
    }
    if(name!=='ordered/ordered'){
      await page.evaluate(()=>{chart.update(at(240,147));chart.update(at(241,149));});
      await expectQuote('149.00');
    }
    await page.evaluate(()=>{chart.update(at(242,150));chart.update(at(242,151));});
    await expectQuote('151.00');
    await iframe.locator('#stats').filter({hasText:'243'}).waitFor({state:'attached'});
    await page.locator('iframe').evaluate(frame=>new Promise((resolve,reject)=>{
      const deadline=setTimeout(()=>reject(new Error('iframe load did not resume')),3000);
      frame.addEventListener('load',()=>{clearTimeout(deadline);resolve();},{once:true});
      const url=new URL(frame.src);
      url.searchParams.set('smoke-reload','1');
      frame.src=url.href;
    }));
    await expectQuote('151.00');
    await iframe.locator('#stats').filter({hasText:'243'}).waitFor({state:'attached'});
    await page.evaluate(()=>chart.update(at(243,152)));
    await expectQuote('152.00');
    await iframe.locator('#stats').filter({hasText:'244'}).waitFor({state:'attached'});
    await page.evaluate(()=>chart.setData([]));
    await iframe.locator('#info').filter({hasText:'暂无行情'}).waitFor({state:'attached'});
    await page.evaluate(()=>chart.setData(historyRows));
    await expectQuote('123.90');
    const lastTime=await page.evaluate(()=>new Date(historyRows.at(-1).time).toISOString().slice(5,19).replace('T',' ')+' UTC');
    assert.equal(await iframe.locator('#info time').textContent(),lastTime);
    assert.deepEqual(errors,[]);
    console.log(name,'verified replacement, append, reload and readouts after an empty snapshot');
    await page.close();
  }
}finally {
  await browser.close();
}
