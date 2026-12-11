import {sdkRoutes,standalonePage} from './runtime-files.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { arch, cpus, platform, release, totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const here=dirname(fileURLToPath(import.meta.url));
const lumen=resolve(process.env.LUMEN_DIR??join(here,'../../Lumen'));
const deps=resolve(process.env.BENCH_DEPS??join(here,'../../../work/bench'));
const trials=Number(process.env.BENCH_TRIALS??5);
const filePrefix=process.env.BENCH_PREFIX??'';
const { chromium }=await import(pathToFileURL(join(deps,'node_modules/playwright/index.mjs')));
const lwcRoot=join(deps,'node_modules/lightweight-charts');
const lwcMeta=JSON.parse(await readFile(join(lwcRoot,'package.json')));
const playwrightMeta=JSON.parse(await readFile(join(deps,'node_modules/playwright/package.json')));
assert.equal(lwcMeta.version,'5.3.0');
assert.equal(playwrightMeta.version,'1.60.0');

const routes={
  '/browser.mjs':join(here,'browser.mjs'),
  '/feed-worker.mjs':join(here,'feed-worker.mjs'),
  '/lwc-adapter.mjs':join(here,'lwc-adapter.mjs'),
  '/lumen-adapter.mjs':join(here,'lumen-adapter.mjs'),
  ...sdkRoutes(lumen),
  '/lumen/index.html':standalonePage(lumen),
  '/lwc/standalone.js':join(lwcRoot,'dist/lightweight-charts.standalone.production.js'),
};
const assets={};
const bytes={};
for(const [path, filename] of Object.entries(routes)){
  const raw=await readFile(filename);
  const gzip=gzipSync(raw,{level:9});
  assets[path]={rawBytes:raw.length,gzipBytes:gzip.length,sha256:createHash('sha256').update(raw).digest('hex')};
  bytes[path]={raw,gzip};
}
const pageHTML='<!doctype html><html><head><meta charset="utf-8"><title>Chart benchmark</title></head><body><div id="surface"></div><a href="https://www.tradingview.com/" style="font:11px system-ui">TradingView Lightweight Charts</a><script type="module" src="/browser.mjs"></script></body></html>';
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const asset=bytes[path];
  const payload=asset?.gzip??(path==='/'?gzipSync(pageHTML,{level:9}):null);
  if(!payload){res.writeHead(404);res.end();return;}
  res.writeHead(200,{
    'Content-Type':path.endsWith('.js')||path.endsWith('.mjs')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',
    'Content-Encoding':'gzip','Content-Length':payload.length,'Cache-Control':'no-store',
  });
  res.end(payload);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const channel=process.env.BENCH_CHROME??'chrome';
let browser;
try{
  browser=await chromium.launch({channel,headless:true});
}catch(error){
  await new Promise(resolve=>server.close(resolve));
  throw error;
}
const browserCdp=await browser.newBrowserCDPSession();
const environment={
  collectedAt:new Date().toISOString(), platform:platform(), kernel:release(), architecture:arch(),
  cpu:cpus()[0].model, logicalCpuCount:cpus().length, ramBytes:totalmem(),
  node:process.versions.node, chrome:browser.version(), channel, playwright:playwrightMeta.version,
  lightweightCharts:lwcMeta.version, viewport:[1500,1080], deviceScaleFactor:1, headless:true,
};
if(platform()==='darwin')environment.macOS=execFileSync('sw_vers',['-productVersion'],{encoding:'utf8'}).trim();
const raw={
  environment,assets,trials,
  protocol:{
    dataset:{seed:'0x4d724971',startUnixMs:1760000040000,intervalMs:60000,counts:[10000,100000]},
    surface:{width:1000,height:480,plotWidth:928,initialCandles:116},
    interaction:{dragCssPx:132,dragSteps:12,wheelInDeltaY:-100,wheelOutDeltaY:100,wheelEventsPerDirection:4},
    feed:{sourceRateHz:30,plannedEvents:36,appendEvery:3},
  },
  samples:[],
};
const save=()=>writeFile(join(here,filePrefix+'raw.json'),JSON.stringify(raw,null,2)+'\n');

const task=async cdp=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
async function processCPUs(){
  try { return (await browserCdp.send('SystemInfo.getProcessInfo')).processInfo; }
  catch { return null; }
}
function measuredCPU(before,after,wallMs){
  const {main:a,processes:start}=before,{main:b,processes:end}=after;
  const rendererTaskMs=1000*(b.TaskDuration-a.TaskDuration);
  const result={rendererTaskMs,wallMs,rendererMainSingleCorePct:100*rendererTaskMs/wallMs,
    scriptMs:1000*(b.ScriptDuration-a.ScriptDuration),layoutMs:1000*(b.LayoutDuration-a.LayoutDuration)};
  if(start&&end){
    const initial=new Map(start.map(process=>[process.id,process.cpuTime]));
    const measured=end.filter(process=>initial.has(process.id));
    const cpu=type=>1000*measured.filter(process=>process.type===type)
      .reduce((total,process)=>total+Math.max(0,process.cpuTime-initial.get(process.id)),0);
    result.rendererProcessMs=cpu('renderer');
    result.rendererProcessSingleCorePct=100*result.rendererProcessMs/wallMs;
    result.gpuProcessMs=cpu('GPU');
    result.processIdChanges=start.length+end.length-2*measured.length;
  }
  return result;
}
async function cpuSnapshot(cdp){
  const [main,processes]=await Promise.all([task(cdp),processCPUs()]);
  return {main,processes};
}
const heap=async cdp=>{
  await cdp.send('HeapProfiler.collectGarbage');
  const {usedSize,totalSize,embedderHeapUsedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage');
  return {usedSize,totalSize,embedderHeapUsedSize,backingStorageSize};
};
const sameRange=(a,b)=>a?.from===b?.from&&a?.to===b?.to;
const span=range=>range.to-range.from+1;
const positive=counts=>counts.every(count=>count>=50);
const pointer=(box,plotWidth)=>([box.x+plotWidth*.52,box.y+box.height*.30]);
async function interaction(page,cdp,engine,initial){
  const locator=engine==='lumen'?page.frameLocator('iframe').locator('#plot'):page.locator('#surface');
  const box=await locator.boundingBox();
  const [x,y]=pointer(box,initial.plotWidth);
  await page.mouse.move(x,y);
  await page.evaluate(()=>window.bench.prepare());
  const before=await cpuSnapshot(cdp);
  const started=performance.now();
  await page.evaluate(()=>window.bench.startInteraction());
  // A rightward pointer drag exposes earlier bars, making zoom symmetric about
  // the pointer rather than clamped against the live edge.
  await page.mouse.down();
  await page.mouse.move(x+132,y,{steps:12});
  await page.mouse.up();
  await page.mouse.move(x,y);
  const dragged=await page.evaluate(()=>window.bench.range());
  for(let i=0;i<4;i++)await page.mouse.wheel(0,-100);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const zoomedIn=await page.evaluate(()=>window.bench.range());
  for(let i=0;i<4;i++)await page.mouse.wheel(0,100);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const after=await cpuSnapshot(cdp);
  const wallMs=performance.now()-started;
  const observed=await page.evaluate(()=>window.bench.stopInteraction());
  assert(dragged?.to<initial.range.to, JSON.stringify({dragged,initial:initial.range,box}));
  assert(span(zoomedIn)<span(dragged), JSON.stringify({dragged,zoomedIn}));
  assert(span(observed.range)>span(zoomedIn), JSON.stringify({zoomedIn,final:observed.range}));
  observed.pixels=await page.evaluate(()=>window.bench.pixels());
  assert(positive(observed.pixels));
  return {...observed,wallMs,dragged,zoomedIn,cpu:measuredCPU(before,after,wallMs)};
}
async function sample(round,engine,count){
  const result={round,engine,count,startedAt:new Date().toISOString(),errors:[], requests:[]};
  const page=await browser.newPage({viewport:{width:1500,height:1080},deviceScaleFactor:1,locale:'en-US'});
  page.on('pageerror',error=>result.errors.push(error.message));
  page.on('response',response=>{
    const url=new URL(response.url());
    if(url.origin===origin)result.requests.push({path:url.pathname,status:response.status()});
  });
  try{
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
    await page.goto(origin+'/?engine='+engine+'&count='+count,{waitUntil:'load'});
    await page.waitForFunction(()=>window.bench);
    result.baselineHeap=await heap(cdp);
    result.first=await page.evaluate(()=>window.bench.mount());
    assert.equal(result.first.plotWidth,raw.protocol.surface.plotWidth);
    result.retainedHeap=await heap(cdp);
    result.interaction=await interaction(page,cdp,engine,result.first);
    // remount the identical initial dataset in a fresh document for the
    // streaming phase. This ensures both charts begin at the live edge.
    await page.reload({waitUntil:'load'});
    await page.waitForFunction(()=>window.bench);
    result.feedMount=await page.evaluate(()=>window.bench.mount());
    assert(sameRange(result.first.range,result.feedMount.range));
    await page.evaluate(()=>window.bench.prepareFeed());
    const before=await cpuSnapshot(cdp);
    const start=performance.now();
    result.feed=await page.evaluate(()=>window.bench.updateFeed());
    const after=await cpuSnapshot(cdp);
    result.feed.cpu=measuredCPU(before,after,performance.now()-start);
    result.feed.pixelCounts=await page.evaluate(()=>window.bench.pixels());
    assert(result.feed.delivered===result.feed.planned && positive(result.feed.pixelCounts),JSON.stringify(result.feed));
    assert.equal(result.feed.range.to,count-1+result.feed.appended);
    if(result.errors.length)throw Error(result.errors.join(' | '));
    result.status='ok';
  }catch(error){
    result.status='failed';
    result.failure=error.message;
  }finally{
    await page.close();
  }
  return result;
}
const orderings=[
  [['lumen',10000],['lwc',10000],['lwc',100000],['lumen',100000]],
  [['lwc',100000],['lumen',100000],['lumen',10000],['lwc',10000]],
  [['lumen',100000],['lwc',100000],['lwc',10000],['lumen',10000]],
  [['lwc',10000],['lumen',10000],['lumen',100000],['lwc',100000]],
];
try{
  for(let round=0;round<trials;round++){
    for(const [engine,count] of orderings[round%orderings.length]){
      const result=await sample(round+1,engine,count);
      raw.samples.push(result);
      await save();
      console.log({round:round+1,engine,count,status:result.status,firstMs:result.first?.ms,
        delivered:result.feed?.delivered,interaction:result.interaction?.zoomedIn,failure:result.failure});
    }
  }
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
if(raw.samples.some(result=>result.status!=='ok'))process.exitCode=1;
