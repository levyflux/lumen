import {siblingChunks} from '../runtime-files.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdtemp} from 'node:fs/promises';
import {createServer} from 'node:http';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';

const here=dirname(fileURLToPath(import.meta.url));
const fixture=join(here,'runner');
const benchmarks=resolve(here,'..');
const destination=await mkdtemp(join(benchmarks,'local-feed-'));
console.log('Feed evidence:',destination);
const profile=process.env.FEED_PROFILE==='1';
const rounds=Number(process.env.FEED_TRIALS??12);
if(!Number.isInteger(rounds)||rounds<=0)throw Error('Expected a positive trial count');
const {chromium}=await import(pathToFileURL(join(benchmarks,'node_modules/playwright/index.mjs')));
const read=name=>readFile(join(fixture,name),'utf8');
const hash=text=>createHash('sha256').update(text).digest('hex');
function inject(text,anchor,next){
  assert.equal(text.split(anchor).length,2,anchor);
  return text.replace(anchor,next);
}
const original=inject(await read('browser.mjs'),"import(engine==='lumen'?", "import(engine==='prior'?'/prior-adapter.mjs':engine==='lumen'?");
let harness=inject(original,'async function updateFeed() {','let feedInputs;\nasync function updateFeed(draw=true) {');
harness=inject(harness,'  const stop=startFrames(true);','  feedInputs=[];\n  const stop=startFrames(draw);');
harness=inject(harness,'      adapter.update(row);','      feedInputs.push(row);\n      if(draw)adapter.update(row);');
harness=inject(harness,'  const end=performance.timeOrigin+await qualifyingFrame(()=>adapter.last()===adapter.expected(last)&&adapter.timeCheck(last));',
  '  const end=performance.timeOrigin+await qualifyingFrame(()=>!draw||(adapter.last()===adapter.expected(last)&&adapter.timeCheck(last)));');
harness=inject(harness,'appended:Math.floor(planned/3), planned, last, range:adapter.range()', 'appended:Math.floor(planned/3), planned, last, range:draw?adapter.range():null');
harness+=`
async function idleFeed(){
  const stop=startFrames(false);
  const start=performance.timeOrigin+performance.now();
  await sleep(1200);
  const end=performance.timeOrigin+await qualifyingFrame(()=>true);
  return {feedMs:end-start,...stop()};
}
window.bench.idleFeed=idleFeed;
window.bench.feedInputs=()=>feedInputs;
`;
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Chart benchmark</title></head><body><div id="surface"></div><a href="https://www.tradingview.com/" style="font:11px system-ui">TradingView Lightweight Charts</a><script type="module" src="/browser.mjs"></script></body></html>';
const adapter=await read('direct-adapter.mjs');
const sources=new Map([
  ['/',html],['/browser.mjs',harness],['/feed-worker.mjs',await read('feed-worker.mjs')],
  ['/direct-adapter.mjs',adapter],['/prior-adapter.mjs',adapter.replace('/lumen/direct.mjs','/prior/direct.mjs')]
]);
for(const [prefix,file] of [
  ['/lumen/',process.argv[2]??join(benchmarks,'../dist/direct.mjs')],
  ['/prior/',process.argv[3]??join(here,'reference-0.6.2-rc.1/direct.mjs')]
]){
  sources.set(prefix+'direct.mjs',await readFile(file,'utf8'));
  for(const [name,path] of siblingChunks(file))sources.set(prefix+name,await readFile(path,'utf8'));
}
const assets=new Map([...sources].map(([route,src])=>[route,{gzip:gzipSync(src,{level:9}),sha256:hash(src),rawBytes:Buffer.byteLength(src)}]));
const server=createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  const value=assets.get(route);
  if(!value){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':route==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8',
    'Content-Encoding':'gzip','Content-Length':value.gzip.length,'Cache-Control':'no-store'});
  res.end(value.gzip);
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true});
const browserCdp=await browser.newBrowserCDPSession();
const arms=['prior','direct','worker','idle'];
const orders=[arms,[arms[1],arms[3],arms[0],arms[2]],[arms[2],arms[0],arms[3],arms[1]],[arms[3],arms[2],arms[1],arms[0]]];
const raw={chrome:browser.version(),profile,rounds,fixtureSHA256:hash(original),count:100000,
  assets:Object.fromEntries([...assets].map(([name,v])=>[name,{sha256:v.sha256,rawBytes:v.rawBytes,gzipBytes:v.gzip.length}])),samples:[]};
const save=()=>writeFile(join(destination,profile?'profile-raw.json':'paired-raw.json'),JSON.stringify(raw,null,2)+'\n');
async function snapshot(cdp){
  const [metrics,{processInfo}]=await Promise.all([cdp.send('Performance.getMetrics'),browserCdp.send('SystemInfo.getProcessInfo')]);
  return {main:Object.fromEntries(metrics.metrics.map(({name,value})=>[name,value])),processes:processInfo};
}
function measuredCPU(before,after,wallMs){
  const {main:a,processes:start}=before,{main:b,processes:end}=after;
  const diff=key=>1000*(b[key]-a[key]);
  const rendererTaskMs=diff('TaskDuration');
  const initial=new Map(start.map(p=>[p.id,p.cpuTime]));
  const common=end.filter(p=>initial.has(p.id));
  const cpu=type=>1000*common.filter(p=>p.type===type)
    .reduce((total,p)=>total+Math.max(0,p.cpuTime-initial.get(p.id)),0);
  const rendererProcessMs=cpu('renderer');
  return {rendererTaskMs,wallMs,rendererMainSingleCorePct:100*rendererTaskMs/wallMs,scriptMs:diff('ScriptDuration'),
    layoutMs:diff('LayoutDuration'),layoutCount:b.LayoutCount-a.LayoutCount,styleMs:diff('RecalcStyleDuration'),
    styleCount:b.RecalcStyleCount-a.RecalcStyleCount,rendererProcessMs,rendererProcessSingleCorePct:100*rendererProcessMs/wallMs,
    gpuProcessMs:cpu('GPU'),processIdChanges:start.length+end.length-2*common.length};
}
let expectedHash,expectedLast;
try{
  for(let round=0;round<rounds;round++)for(const variant of orders[round%orders.length].filter(v=>!profile||v==='prior'||v==='direct')){
    const sample={round:round+1,variant,errors:[]};
    const page=await browser.newPage({viewport:{width:1500,height:1080},deviceScaleFactor:1,locale:'en-US'});
    page.on('pageerror',e=>sample.errors.push(e.message));
    const full=variant==='direct'||variant==='prior';
    try{
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
      await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
      await page.goto(origin+'/?engine='+variant+'&count=100000',{waitUntil:'load'});
      await page.waitForFunction(()=>window.bench);
      if(full){
        sample.mount=await page.evaluate(()=>bench.mount());
        assert.equal(sample.mount.plotWidth,928);
        assert.deepEqual(sample.mount.range,{from:99884,to:99999});
      }
      if(variant==='idle')await page.evaluate(()=>bench.prepare());
      else await page.evaluate(()=>bench.prepareFeed());
      if(profile){
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.setSamplingInterval',{interval:250});
        await cdp.send('Profiler.start');
      }
      const before=await snapshot(cdp), start=performance.now();
      sample.feed=await page.evaluate(({full,variant})=>variant==='idle'?bench.idleFeed():bench.updateFeed(full),{full,variant});
      const after=await snapshot(cdp);
      sample.feed.cpu=measuredCPU(before,after,performance.now()-start);
      if(profile){
        const result=await cdp.send('Profiler.stop');
        await writeFile(join(destination,`sample-${sample.round}-${variant}.cpuprofile`),JSON.stringify(result.profile));
      }
      if(variant!=='idle'){
        const inputs=await page.evaluate(()=>bench.feedInputs());
        assert.equal(inputs.length,36);
        assert.equal(sample.feed.delivered,36);
        sample.feed.inputsSHA256=hash(JSON.stringify(inputs));
        expectedHash??=sample.feed.inputsSHA256;
        assert.equal(sample.feed.inputsSHA256,expectedHash);
        expectedLast??=sample.feed.last;
        assert.deepEqual(sample.feed.last,expectedLast);
      }
      if(full){
        sample.feed.pixelCounts=await page.evaluate(()=>bench.pixels());
        assert(sample.feed.pixelCounts.every(n=>n>=50));
        assert.deepEqual(sample.feed.range,{from:99896,to:100011});
        assert.equal(sample.feed.observedQuoteValues,37);
      }
      assert.deepEqual(sample.errors,[]);
      sample.status='ok';
    }catch(error){
      sample.status='failed';sample.failure=error.message;
    }finally{
      await page.close();
    }
    raw.samples.push(sample);
    await save();
    console.log(sample.round,variant,sample.status,sample.feed?.cpu.rendererTaskMs,sample.failure??'');
  }
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
if(raw.samples.some(s=>s.status!=='ok'))process.exitCode=1;
