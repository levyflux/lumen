import {chromium} from 'playwright';
import {cpus} from 'node:os';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {directEntry,siblingChunks} from '../runtime-files.mjs';
import {testBrowserOptions} from '../../tools/playwright-installed.mjs';
import {install} from './fixture.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const pkg=JSON.parse(await readFile(root+'package.json'));
const libraryPath='https://charting-library.tradingview-widget.com/charting_library/';
const starter='https://jsfiddle.net/TradingView/8301r7nc/';
const local='http://127.0.0.1:4173/';
const entry=directEntry(root);
const files=new Map([['direct.mjs',entry],...siblingChunks(entry),
  ['lwc.js',root+'benchmarks/node_modules/lightweight-charts/dist/lightweight-charts.standalone.production.js']]);
const width=1440,height=900;
const sha=b=>createHash('sha256').update(b).digest('hex');
const engines=['lumen','lwc','advanced'];
const probe=process.argv.includes('--smoke');
const browser=await chromium.launch(testBrowserOptions());
const meta={startedUTC:new Date().toISOString(),cpu:cpus()[0].model,browser:browser.version(),node:process.version,width,height,
  runner:sha(await readFile(new URL(import.meta.url))),
  fixture:sha(await readFile(new URL('./fixture.mjs',import.meta.url))),versions:{lumen:pkg.version},assets:{}};
const sessions={},samples=[];
async function open(engine){
  const page=await browser.newPage({viewport:{width,height},locale:'en-US',deviceScaleFactor:1,serviceWorkers:'block'});
  const advanced=engine==='advanced',assets=new Map(),errors=[];
  const prefix=advanced?libraryPath:local;
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',response=>{
    const url=response.url();
    if(!url.startsWith(prefix)||response.request().resourceType()!=='script'||!response.ok())return;
    if(!assets.has(url))assets.set(url,response.body().then(body=>({bytes:gzipSync(body,{level:9}).length,hash:sha(body)})).catch(()=>null));
  });
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()!=='GET')return route.abort();
    if(advanced){
      if(url.protocol==='https:'&&(/(^|\.)(jsfiddle\.net|jshell\.net|jsfiddlecdn\.net)$/.test(url.hostname)
        ||url.origin==='https://charting-library.tradingview-widget.com'))return route.continue();
    }else if(req.url().startsWith(local)){
      const file=files.get(url.pathname.slice(1));
      if(file)return route.fulfill({path:file,contentType:'text/javascript'});
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'});
    }
    return route.abort();
  });
  await page.goto(advanced?starter:local,{waitUntil:'domcontentloaded'});
  let frame=page.mainFrame();
  if(advanced){
    const pane=await page.waitForSelector('iframe[src*="fiddle.jshell.net"]',{state:'attached'});
    frame=await pane.contentFrame();
    await frame.waitForFunction(()=>window.TradingView&&window.tvWidget);
    await pane.evaluate(el=>{el.style.cssText='position:fixed;inset:0;width:1440px;height:900px;border:none;z-index:10000';});
  }else if(engine==='lwc')await page.addScriptTag({url:local+'lwc.js'});
  console.log('Preparing',engine);
  const version=await frame.evaluate(install,{engine,libraryPath,width,height});
  if(version)meta.versions[engine]=version;
  const cdp=await page.context().newCDPSession(advanced?frame:page).catch(()=>page.context().newCDPSession(page));
  async function heap(){
    await cdp.send('HeapProfiler.collectGarbage');
    const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage');
    return {js:usedSize,buffers:backingStorageSize};
  }
  const loaded=await Promise.all(assets.values());
  if(!loaded.length||loaded.includes(null)||errors.length)throw Error(JSON.stringify({engine,errors,scripts:loaded.length,missing:loaded.filter(x=>!x).length}));
  meta.assets[engine]={scripts:loaded.length,gzip:loaded.reduce((s,a)=>s+a.bytes,0),
    digest:sha(loaded.map(row=>row.hash).sort().join('\n'))};
  console.log('Ready',engine,meta.versions[engine],meta.assets[engine].gzip);
  return async count=>{
    await page.bringToFront();
    await frame.evaluate(n=>window.sample.prepare(n),count);
    const before=await heap();
    const row=await frame.evaluate(()=>window.sample.run());
    const after=await heap();
    if(errors.length)throw Error(errors.join('\n'));
    await frame.evaluate(()=>window.sample.reset());
    return {...row,before,after};
  };
}
const deadline=setTimeout(()=>browser.close(),probe?100000:280000);
try{
  for(const name of engines)sessions[name]=await open(name);
  for(const count of probe?[10000]:[10000,100000,1000000]){
    for(let rep=0;rep<(probe?1:3);rep++)for(let j=0;j<3;j++){
      const engine=engines[(j+rep)%3];
      const row={engine,count,rep:rep+1,...await sessions[engine](count)};
      samples.push(row);
      console.log(engine,count,rep+1,row.load.toFixed(1),'ms',row.oldest.toFixed(1),'ms oldest',((row.after.js+row.after.buffers-row.before.js-row.before.buffers)/1e6).toFixed(1),'MB',JSON.stringify(row.requests));
    }
  }
  const path=new URL('../local-history-'+Date.now()+'.json',import.meta.url);
  await writeFile(path,JSON.stringify({meta,samples},null,2)+'\n',{flag:'wx'});
  console.log(fileURLToPath(path));
}finally{clearTimeout(deadline);await browser.close();}
