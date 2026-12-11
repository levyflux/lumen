import {sdkRoutes,standalonePage} from '../runtime-files.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { fixture, expectedStudies } from './oracle.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const product=resolve(process.argv[2] || join(here,'../..'));
const outputPath=join(here,'raw.json');
const commonBenchmark=resolve(process.argv[3] || join(here,'..'));
const harness=await readFile(join(commonBenchmark,'browser.mjs'),'utf8');
const keys=['EMA_PANE','RSI','MACD','STOCH','ATR','OBV'];
const exposure='window.bench={ mount, prepare, prepareFeed, updateFeed,';
assert(harness.includes(exposure),'The reference mount/feed harness public API changed');
const browserJS=harness.replace(exposure,exposure+' studySnapshot:()=>adapter.studies(),');
const feed=await readFile(join(commonBenchmark,'feed-worker.mjs'));
const pageHTML='<!doctype html><html><head><meta charset="utf-8"><title>Lumen six-study benchmark</title></head><body><div id="surface"></div><script type="module" src="/browser.mjs"></script></body></html>';
const source={
  '/':Buffer.from(pageHTML),
  '/browser.mjs':Buffer.from(browserJS),
  '/lumen-adapter.mjs':await readFile(join(here,'lumen-adapter.mjs')),
  '/feed-worker.mjs':feed,
  '/lumen/index.html':await readFile(standalonePage(product)),
  ...Object.fromEntries(await Promise.all(Object.entries(sdkRoutes(product)).map(async ([route,file])=>[route,await readFile(file)]))),
};
const assets=Object.fromEntries(Object.entries(source).map(([path,bytes])=>[path,gzipSync(bytes,{level:9})]));
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const server=createServer((request,response)=>{
  const pathname=new URL(request.url,'http://127.0.0.1').pathname;
  const bytes=assets[pathname];
  if(!bytes){response.writeHead(404);response.end();return;}
  response.writeHead(200,{'Content-Type':pathname.endsWith('.mjs')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',
    'Content-Encoding':'gzip','Content-Length':bytes.length,'Cache-Control':'no-store'});
  response.end(bytes);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;

const sizes=[10000,100000];
const trials=5;
const expected=new Map(sizes.map(count=>{
  const first=fixture(count);
  const updated=fixture(count,true);
  return [count,{first:first.at(-1),last:updated.at(-1),firstStudies:expectedStudies(first),lastStudies:expectedStudies(updated)}];
}));
const raw={
  checkedAt:new Date().toISOString(),product,commonBenchmark,trials,
  referenceFixtureSHA256:sha256(harness),
  assets:Object.fromEntries(Object.entries(source).map(([path,data])=>[path,{
    sha256:sha256(data),rawBytes:data.length,gzipBytes:assets[path].length,
  }])),
  protocol:{
    purpose:'Independent Lumen-only supplemental six-default-study measurement',
    dataSeed:'0x4d724971',intervalMs:60000,rendererViewport:[1500,1080],deviceScaleFactor:1,
    chartViewport:[1000,480],pricePlotWidth:928,initialVisibleCandles:116,
    wasmDemo:false,studies:keys,feedRate:30,updates:36,replacements:24,appends:12,
    display:'Use the production default six panes. Fixed visible plot viewport; production vertical overflow and actual canvas height are measured.',
    firstPaint:'Published fixture qualification: initial price and range; next rAF; candle pixel count, dimensions and candle timestamp. Independent study endpoint checks after timing.',
  },
  expected:Object.fromEntries(expected),samples:[],
};

const comparableReadout=text=>text?.trim().replace(/\s+/g,' ');
function verifyStudies(snapshot, numerical){
  assert.equal(snapshot.paneCount,6);
  assert.deepEqual(snapshot.viewport,[1000,480]);
  assert.equal(snapshot.fullCanvas[0],1000);
  assert(snapshot.fullCanvas[1]>=480);
  assert.deepEqual(snapshot.labels.map(item=>item.key),keys);
  for(const item of snapshot.labels){
    const [x,y,w,h]=item.geometry;
    assert(item.shown&&w>0&&h>0&&x>=0&&y>=0&&y+h<=snapshot.fullCanvas[1],JSON.stringify(item));
    assert.equal(comparableReadout(item.readout),comparableReadout(numerical[item.key]),item.key);
    assert(/\d/.test(item.compactValue),item.key+' does not have a numeric label');
  }
}
const measure=async cdp=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
const browser=await chromium.launch({channel:'chrome',headless:true});
raw.chrome=browser.version();
try{
 for(let round=0;round<trials;round++){
  for(const count of round%2?sizes.slice().reverse():sizes){
   const sample={round:round+1,count,errors:[]};
   const page=await browser.newPage({viewport:{width:1500,height:1080},deviceScaleFactor:1,locale:'en-US'});
   page.on('pageerror',error=>sample.errors.push(error.message));
   const unexpected=[];
   page.on('request',request=>{
    if(!request.url().startsWith(origin+'/'))unexpected.push(request.url());
   });
   try{
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
    await page.goto(origin+'/?engine=lumen&count='+count,{waitUntil:'load'});
    await page.waitForFunction(()=>window.bench);
    sample.first=await page.evaluate(()=>window.bench.mount());
    assert.equal(sample.first.plotWidth,928);
    assert.deepEqual(sample.first.range,{from:count-116,to:count-1});
    assert.deepEqual(sample.first.initial,expected.get(count).first);
    sample.firstStudies=await page.evaluate(()=>window.bench.studySnapshot());
    verifyStudies(sample.firstStudies,expected.get(count).firstStudies);

    await page.reload({waitUntil:'load'});
    await page.waitForFunction(()=>window.bench);
    sample.feedMount=await page.evaluate(()=>window.bench.mount());
    assert.deepEqual(sample.feedMount.range,sample.first.range);
    await page.evaluate(()=>window.bench.prepareFeed());
    const cpuStart=await measure(cdp), wallStart=performance.now();
    sample.feed=await page.evaluate(()=>window.bench.updateFeed());
    const wallElapsed=performance.now()-wallStart, cpuEnd=await measure(cdp);
    sample.feed.mainCpuPercent=100_000*(cpuEnd.TaskDuration-cpuStart.TaskDuration)/wallElapsed;
    assert.equal(sample.feed.delivered,36);
    assert.equal(sample.feed.appended,12);
    assert.deepEqual(sample.feed.last,expected.get(count).last);
    assert.deepEqual(sample.feed.range,{from:count+12-116,to:count+11});
    sample.feed.pixelCounts=await page.evaluate(()=>window.bench.pixels());
    assert(sample.feed.pixelCounts.every(count=>count>=50));
    sample.lastStudies=await page.evaluate(()=>window.bench.studySnapshot());
    verifyStudies(sample.lastStudies,expected.get(count).lastStudies);
    let reachable=new Set(sample.lastStudies.labels.filter(item=>item.inViewport).map(item=>item.key));
    if(reachable.size<keys.length){
      await page.frameLocator('iframe').locator('#browse-studies').click();
      sample.scrolledStudies=await page.evaluate(()=>window.bench.studySnapshot());
      assert(sample.scrolledStudies.scrollTop>0);
      for(const item of sample.scrolledStudies.labels)if(item.inViewport)reachable.add(item.key);
    }
    assert.deepEqual([...reachable].sort(),keys.slice().sort(),'The rendered default studies must be readable through normal viewport scroll');
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(sample.errors,[]);
    sample.status='ok';
   }catch(error){sample.status='failed';sample.failure=String(error);}
   finally{await page.close();}
   raw.samples.push(sample);
   await writeFile(outputPath,JSON.stringify(raw,null,2)+'\n');
   console.log({round:sample.round,count,status:sample.status,firstMs:sample.first?.ms,lastMs:sample.feed?.settleMs,
     feedObserved:sample.feed?.observedQuoteValues,firstCanvas:sample.firstStudies?.fullCanvas,error:sample.failure});
  }
 }
}finally{
 await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
if(raw.samples.some(sample=>sample.status!=='ok'))process.exitCode=1;
