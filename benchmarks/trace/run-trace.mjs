import {sdkRoutes,standalonePage} from '../runtime-files.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { cpus, platform, release, totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const here=dirname(fileURLToPath(import.meta.url)), fixture=resolve(here,'..');
const out=resolve(process.env.TRACE_OUT??here);
const lumen=resolve(process.env.LUMEN_DIR??join(fixture,'../../Lumen'));
const deps=resolve(process.env.BENCH_DEPS??join(fixture,'../../../work/bench'));
const trials=Number(process.env.TRACE_TRIALS??3);
const { chromium }=await import(pathToFileURL(join(deps,'node_modules/playwright/index.mjs')));
const baseline=JSON.parse(await readFile(join(fixture,'raw.json'),'utf8'));
const routes={
  '/browser.mjs':join(fixture,'browser.mjs'),
  '/feed-worker.mjs':join(fixture,'feed-worker.mjs'),
  '/lwc-adapter.mjs':join(fixture,'lwc-adapter.mjs'),
  '/lumen-adapter.mjs':join(fixture,'lumen-adapter.mjs'),
  ...sdkRoutes(lumen),
  '/lumen/index.html':standalonePage(lumen),
  '/lwc/standalone.js':join(deps,'node_modules/lightweight-charts/dist/lightweight-charts.standalone.production.js'),
};
const assets=new Map();
for(const [path,filename] of Object.entries(routes)){
  const body=await readFile(filename);
  assert.equal(createHash('sha256').update(body).digest('hex'),baseline.assets[path].sha256,path);
  assets.set(path,gzipSync(body,{level:9}));
}
assets.set('/',gzipSync('<!doctype html><html><head><meta charset="utf-8"><title>Chart benchmark</title></head><body><div id="surface"></div><a href="https://www.tradingview.com/" style="font:11px system-ui">TradingView Lightweight Charts</a><script type="module" src="/browser.mjs"></script></body></html>',{level:9}));
const server=createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const body=assets.get(pathname);
  if(!body){res.writeHead(404);res.end();return;}
  res.writeHead(200,{
    'Content-Type':pathname.endsWith('.mjs')||pathname.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',
    'Content-Encoding':'gzip','Content-Length':body.length,'Cache-Control':'no-store',
  });
  res.end(body);
});
await mkdir(out,{recursive:true});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port;
let browser;
try { browser=await chromium.launch({channel:process.env.BENCH_CHROME??'chrome',headless:true}); }
catch(error){server.close();throw error;}
const cdp=await browser.newBrowserCDPSession();
const browserInfo=async()=>(await cdp.send('SystemInfo.getProcessInfo')).processInfo;
const browserPid=(await browserInfo()).find(process=>process.type==='browser').id;
const categories=['toplevel','devtools.timeline','disabled-by-default-devtools.timeline','disabled-by-default-devtools.timeline.frame','cc'];
const environment={time:new Date().toISOString(),platform:platform(),kernel:release(),cpu:cpus()[0].model,ramBytes:totalmem(),
  node:process.versions.node,chrome:browser.version(),browserPid};
if(platform()==='darwin')environment.macOS=execFileSync('sw_vers',['-productVersion'],{encoding:'utf8'}).trim();
const output={environment,protocol:baseline.protocol,assets:baseline.assets,categories,trials,samples:[]};

function osRss(processes){
  const all=new Map(execFileSync('ps',['-axo','pid=,ppid=,rss='],{encoding:'utf8'})
    .trim().split('\n').map(line=>line.trim().split(/\s+/).map(Number)).map(([pid,ppid,rssKiB])=>[pid,{pid,ppid,rssKiB}]));
  function descendant(pid){
    while(pid>1&&pid!==browserPid&&all.has(pid))pid=all.get(pid).ppid;
    return pid===browserPid;
  }
  return processes.filter(process=>process.type==='renderer'&&descendant(process.id))
    .map(process=>all.get(process.id)).sort((a,b)=>a.pid-b.pid);
}
async function rss(){return {time:new Date().toISOString(),renderers:osRss(await browserInfo())};}
async function startTrace() {
  await cdp.send('Tracing.start',{transferMode:'ReturnAsStream',streamFormat:'json',streamCompression:'gzip',
    traceConfig:{includedCategories:categories,recordMode:'recordAsMuchAsPossible'}});
}
async function stopTrace(){
  const promise=once(cdp,'Tracing.tracingComplete');
  await cdp.send('Tracing.end');
  const [reply]=await promise;
  const chunks=[];
  try{
    while(true){
      const item=await cdp.send('IO.read',{handle:reply.stream,size:1048576});
      chunks.push(Buffer.from(item.data,item.base64Encoded?'base64':'utf8'));
      if(item.eof)break;
    }
  }finally{await cdp.send('IO.close',{handle:reply.stream});}
  const data=Buffer.concat(chunks);
  return {data, lost:reply.dataLossOccurred??false, events:JSON.parse(reply.streamCompression==='gzip'?gunzipSync(data):data).traceEvents};
}
async function mark(page,phase){
  await page.evaluate(phase=>console.timeStamp('chart-bench:'+phase),phase);
  const frame=page.frames().find(candidate=>candidate.parentFrame()===page.mainFrame());
  if(frame)await frame.evaluate(phase=>console.timeStamp('chart-bench-iframe:'+phase),phase);
}
const twoFrames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
async function interaction(page,engine,plotWidth){
  const locator=engine==='lumen'?page.frameLocator('iframe').locator('#plot'):page.locator('#surface');
  const box=await locator.boundingBox();
  const x=box.x+plotWidth*.52,y=box.y+box.height*.30;
  await page.mouse.move(x,y);
  await page.evaluate(()=>window.bench.prepare());
  await mark(page,'interaction:start');
  await page.evaluate(()=>window.bench.startInteraction());
  await page.mouse.down();
  await page.mouse.move(x+132,y,{steps:12});
  await page.mouse.up();
  await page.mouse.move(x,y);
  const dragged=await page.evaluate(()=>window.bench.range());
  for(let i=0;i<4;i++)await page.mouse.wheel(0,-100);
  await twoFrames(page);
  const zoomedIn=await page.evaluate(()=>window.bench.range());
  for(let i=0;i<4;i++)await page.mouse.wheel(0,100);
  await twoFrames(page);
  const observation=await page.evaluate(()=>window.bench.stopInteraction());
  await mark(page,'interaction:end');
  const pixels=await page.evaluate(()=>window.bench.pixels());
  return {dragged,zoomedIn,...observation,pixels};
}
async function mount(page){
  await page.waitForFunction(()=>window.bench);
  const result=await page.evaluate(()=>window.bench.mount());
  assert.deepEqual(result.size,[1000,480]);
  assert.equal(result.plotWidth,928);
  return result;
}

function analyzeTrace(events){
  const messages=events.filter(e=>e.name==='TimeStamp'&&e.args?.data?.message?.startsWith('chart-bench'));
  const hostMarkers=messages.filter(e=>e.args.data.message.startsWith('chart-bench:'));
  assert.equal(hostMarkers.length,4,JSON.stringify(messages));
  const {pid,tid}=hostMarkers[0];
  assert(hostMarkers.every(e=>e.pid===pid&&e.tid===tid),'host renderer changed during sample');
  const iframeMarkers=messages.filter(e=>e.args.data.message.startsWith('chart-bench-iframe:'));
  assert(iframeMarkers.every(e=>e.pid===pid&&e.tid===tid),'iframe did not share main renderer');
  const main=events.filter(e=>e.pid===pid&&e.tid===tid);
  const intervals={};
  for(const phase of ['interaction','feed']){
    const start=hostMarkers.find(e=>e.args.data.message==='chart-bench:'+phase+':start').ts;
    const end=hostMarkers.find(e=>e.args.data.message==='chart-bench:'+phase+':end').ts;
    const inPhase=main.filter(e=>e.ts>=start&&e.ts<=end);
    const catalog={};
    for(const e of inPhase){
      if(/frame|draw|paint|composit|runtask/i.test(e.name)){
        const key=e.name+':'+e.ph;
        const count=catalog[key]??{count:0,threadDurCount:0};
        count.count++;
        if(Number.isFinite(e.tdur))count.threadDurCount++;
        catalog[key]=count;
      }
    }
    intervals[phase]={start,end,catalog};
  }
  const relevant=events.filter(e=>e.ph==='M'||(e.pid===pid&&(
    e.tid===tid||/frame|draw|composit/i.test(e.name))));
  return {pid,tid,iframeMarkers:iframeMarkers.length,intervals,relevant};
}
async function sample(round,engine,count){
  const page=await browser.newPage({viewport:{width:1500,height:1080},deviceScaleFactor:1,locale:'en-US'});
  const record={round,engine,count,status:'failed',errors:[]};
  page.on('pageerror',error=>record.errors.push(error.message));
  let tracing=false;
  try{
    const pageCDP=await page.context().newCDPSession(page);
    await pageCDP.send('Network.enable');
    await pageCDP.send('Network.setCacheDisabled',{cacheDisabled:true});
    await page.goto(url+'/?engine='+engine+'&count='+count);
    await page.waitForFunction(()=>window.bench);
    record.rssBeforeMount=await rss();
    record.mount=await mount(page);
    await page.evaluate(()=>window.bench.prepare());
    record.rssAfterMount=await rss();

    await startTrace();tracing=true;
    record.interaction=await interaction(page,engine,record.mount.plotWidth);
    await page.reload({waitUntil:'load'});
    await mount(page);
    await page.evaluate(()=>window.bench.prepareFeed());
    await mark(page,'feed:start');
    record.feed=await page.evaluate(()=>window.bench.updateFeed());
    await mark(page,'feed:end');
    record.feed.pixels=await page.evaluate(()=>window.bench.pixels());
    const trace=await stopTrace();tracing=false;
    record.rssAfterTrace=await rss();
    record.traceDataLoss=trace.lost;
    assert(!trace.lost,'Chrome trace lost events');
    const {pid,tid,iframeMarkers,intervals,relevant}=analyzeTrace(trace.events);
    record.renderer={pid,tid,iframeMarkers};
    record.intervals=intervals;
    for(const stage of ['rssBeforeMount','rssAfterMount','rssAfterTrace']){
      const active=record[stage].renderers.find(process=>process.pid===pid);
      assert(active,stage+' missing traced active renderer');
      record[stage].activeKiB=active.rssKiB;
      record[stage].allRendererKiB=record[stage].renderers.reduce((total,process)=>total+process.rssKiB,0);
    }
    assert.equal(record.feed.delivered,36);
    assert(record.feed.pixels.every(count=>count>=50));
    assert(record.interaction.pixels.every(count=>count>=50));
    assert(!record.errors.length,record.errors.join(' | '));
    const filename=`sample-${round}-${engine}-${count}.trace.json.gz`;
    const compact=gzipSync(JSON.stringify({traceEvents:relevant}),{level:9});
    await writeFile(join(out,filename),compact);
    record.trace={filename,rawCompressedBytes:trace.data.length,compactBytes:compact.length,
      originalEventCount:trace.events.length,compactEventCount:relevant.length,sha256:createHash('sha256').update(compact).digest('hex')};
    record.status='ok';
  }catch(error){
    record.failure=error.message;
    if(tracing) try {await stopTrace();} catch {}
  }finally{await page.close();}
  return record;
}
const orderings=[
  [['lumen',10000],['lwc',10000],['lwc',100000],['lumen',100000]],
  [['lwc',100000],['lumen',100000],['lumen',10000],['lwc',10000]],
  [['lumen',100000],['lwc',100000],['lwc',10000],['lumen',10000]],
];
try{
  for(let round=0;round<trials;round++){
    for(const [engine,count] of orderings[round%orderings.length]){
      const row=await sample(round+1,engine,count);
      output.samples.push(row);
      await writeFile(join(out,'trace-raw.json'),JSON.stringify(output,null,2)+'\n');
      console.log({round:row.round,engine,count,status:row.status,renderer:row.renderer,failure:row.failure});
    }
  }
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
if(output.samples.some(sample=>sample.status==='failed'))process.exitCode=1;
