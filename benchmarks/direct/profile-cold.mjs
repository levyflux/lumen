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
const {chromium}=await import(pathToFileURL(join(benchmarks,'node_modules/playwright/index.mjs')));
const destination=await mkdtemp(join(benchmarks,'local-phases-'));
console.log('Phase evidence:',destination);
const tracing=process.env.PHASE_TRACE==='1';
const empty=process.env.PHASE_EMPTY==='1';
const canvasDiagnostic=process.env.PHASE_CANVAS==='1';
const rounds=Number(process.env.PHASE_TRIALS??18);
if(!Number.isInteger(rounds)||rounds<=0)throw Error('Expected a positive trial count');
const read=path=>readFile(path,'utf8');
const asset=value=>({sha256:createHash('sha256').update(value).digest('hex'),rawBytes:Buffer.byteLength(value),gzip:gzipSync(value,{level:9})});
function inject(text,anchor,replacement){
  assert.equal(text.split(anchor).length,2,'diagnostic anchor: '+anchor);
  return text.replace(anchor,replacement);
}
const browserJs=await read(join(fixture,'browser.mjs'));
const directAdapter=await read(join(fixture,'direct-adapter.mjs'));
const lwcAdapter=await read(join(fixture,'lwc-adapter.mjs'));
const timing=tracing
  ?"globalThis.phase=(name,stamp=performance.now())=>{(globalThis.phases??=[]).push([name,stamp]);console.timeStamp('direct10:'+name);};"
  :"globalThis.phase=(name,stamp=performance.now())=>(globalThis.phases??=[]).push([name,stamp]);";
let browserMarked=timing+(canvasDiagnostic?await read(join(here,'canvas-hooks.js')):'')+browserJs;
browserMarked=inject(browserMarked,'  const t0=performance.now();','  const t0=performance.now();phase("mount",t0);');
browserMarked=inject(browserMarked,'  if (engine===\'lwc\') {','  if (engine===\'lwc\') {\n    phase("engine-script:start");');
browserMarked=inject(browserMarked,'  const module=await import','  phase("import:start");\n  const module=await import');
browserMarked=inject(browserMarked,'  adapter=module.mount(root,rows,settings);','  phase("import:end");\n  adapter=module.mount(root,rows,settings);\n  phase("adapter:return");');
browserMarked=inject(browserMarked,'  const t1=await qualifyingFrame','  phase("await-qualification");\n  const t1=await qualifyingFrame');
browserMarked=inject(browserMarked,'    await frame();\n    if (predicate()) { const timestamp=await frame(); return timestamp; }',`    const candidate=await frame();
    phase("predicate:callback");
    if (predicate()) {
      phase("qualifying:first:wall");phase("qualifying:first:raf",candidate);
      const timestamp=await frame();
      phase("qualifying:next:wall");phase("qualifying:next:raf",timestamp);
      return timestamp;
    }`);
browserMarked=inject(browserMarked,'  const colors=verifyPixels();','  phase("verify:start");\n  const colors=verifyPixels();');
browserMarked=inject(browserMarked,'  return { ms:t1-t0','  phase("verify:end");\n  return { ms:t1-t0');
let dm=inject(directAdapter,'  const chart = mountChart(root,','  phase("construct:start");\n  const chart = mountChart(root,');
dm=inject(dm,'  const workspaceRoot =','  phase("construct:end");\n  const workspaceRoot =');
dm=inject(dm,'  const computed = getComputedStyle(workspace);','  phase("adapter-controls:end");\n  const computed = getComputedStyle(workspace);');
dm=inject(dm,'  chart.setData(rows);','  phase("set-data:start");\n  chart.setData(rows);\n  phase("set-data:end");');
dm=inject(dm,'  const l10n = new Intl.NumberFormat','  phase("adapter-Intl:start");\n  const l10n = new Intl.NumberFormat');
dm=inject(dm,'  const getRowIndex =','  phase("adapter-Intl:end");\n  const getRowIndex =');
let lm=inject(lwcAdapter,'  const chart = createChart(root,','  phase("construct:start");\n  const chart = createChart(root,');
lm=inject(lm,'  const series = chart.addSeries','  phase("construct:end");\n  const series = chart.addSeries');
lm=inject(lm,'  series.setData(rows.map(candles));','  phase("set-data:start");\n  series.setData(rows.map(candles));');
lm=inject(lm,'  const adapter = {','  phase("set-data:end");\n  const adapter = {');

const pageHTML='<!doctype html><html><head><meta charset="utf-8"><title>Chart benchmark</title></head><body><div id="surface"></div><a href="https://www.tradingview.com/" style="font:11px system-ui">TradingView Lightweight Charts</a><script type="module" src="/browser.mjs"></script></body></html>';
const lmSource=await read(join(benchmarks,'node_modules/lightweight-charts/dist/lightweight-charts.standalone.production.js'));
const entries={html:asset(pageHTML),browser:asset(browserMarked),directAdapter:asset(dm),lwcAdapter:asset(lm),lwc:asset(lmSource)};
entries.candidate=asset(await read(resolve(process.argv[2]??join(benchmarks,'../dist/direct.mjs'))));
entries.previous=asset(await read(resolve(process.argv[3]??join(here,'reference-0.6.2-rc.1/direct.mjs'))));
const runAssets=new Map([
  ['/browser.mjs',entries.browser],['/direct-adapter.mjs',entries.directAdapter],
  ['/lwc-adapter.mjs',entries.lwcAdapter],['/lwc/standalone.js',entries.lwc]]);
const servers={};
for(const variant of ['candidate','previous','lwc']){
  const chunks=new Map();
  const modulePath=variant==='candidate'?(process.argv[2]??join(benchmarks,'../dist/direct.mjs')):(process.argv[3]??join(here,'reference-0.6.2-rc.1/direct.mjs'));
  if(variant!=='lwc')for(const [name,file] of siblingChunks(modulePath))chunks.set('/lumen/'+name,asset(await read(file)));
  const server=createServer((req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    const entry=path==='/'?entries.html:path==='/lumen/direct.mjs'?entries[variant]:chunks.get(path)??runAssets.get(path);
    if(!entry){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':path==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8',
      'Content-Encoding':'gzip','Content-Length':entry.gzip.length,'Cache-Control':'no-store'});
    res.end(entry.gzip);
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  servers[variant]=server;
}
const browser=await chromium.launch({channel:'chrome',headless:true});
const browserTrace=tracing?await browser.newBrowserCDPSession():null;
async function stopTrace(path){
  const done=new Promise(resolve=>browserTrace.once('Tracing.tracingComplete',resolve));
  await browserTrace.send('Tracing.end');
  const {stream,dataLossOccurred}=await done;
  const chunks=[];
  let eof=false;
  while(!eof){
    const chunk=await browserTrace.send('IO.read',{handle:stream});
    chunks.push(Buffer.from(chunk.data,chunk.base64Encoded?'base64':'utf8'));
    eof=chunk.eof;
  }
  await browserTrace.send('IO.close',{handle:stream});
  await writeFile(path,Buffer.concat(chunks));
  return {file:path.split('/').at(-1),loss:dataLossOccurred??false};
}
const permutations=[['candidate','previous','lwc'],['candidate','lwc','previous'],['previous','candidate','lwc'],['previous','lwc','candidate'],['lwc','candidate','previous'],['lwc','previous','candidate']];
let random=0x17a3f62e;
function shuffle(items){
  const out=items.slice();
  for(let i=out.length-1;i>0;i--){
    random=(Math.imul(random,1664525)+1013904223)>>>0;
    const j=random%(i+1);
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
const sequence=[];
while(sequence.length<rounds)sequence.push(...shuffle(permutations));
const raw={chrome:browser.version(),tracing,empty,canvasDiagnostic,rounds,assets:Object.fromEntries(Object.entries(entries).map(([name,e])=>[name,
  {sha256:e.sha256,rawBytes:e.rawBytes,gzipBytes:e.gzip.length}])),sequence:sequence.slice(0,rounds),samples:[]};
const save=()=>writeFile(join(destination,tracing?'trace-raw.json':empty?'empty-control.json':'paired-raw.json'),JSON.stringify(raw,null,2)+'\n');
try{
  for(const [round,order] of raw.sequence.entries())for(const variant of order){
    const sample={round:round+1,variant,errors:[]};
    const page=await browser.newPage({viewport:{width:1500,height:1080},deviceScaleFactor:1,locale:'en-US'});
    page.on('pageerror',e=>sample.errors.push(e.message));
    const cdp=await page.context().newCDPSession(page);
    let active=false;
    try{
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
      await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
      await page.goto('http://127.0.0.1:'+servers[variant].address().port+'/?engine='+(variant==='lwc'?'lwc':'direct')+'&count=10000');
      await page.waitForFunction(()=>window.bench);
      await cdp.send('HeapProfiler.collectGarbage');
      await cdp.send('Runtime.getHeapUsage');
      if(browserTrace){
        await browserTrace.send('Tracing.start',{transferMode:'ReturnAsStream',streamCompression:'gzip',
          traceConfig:{includedCategories:['toplevel','devtools.timeline','disabled-by-default-devtools.timeline','disabled-by-default-devtools.timeline.frame','blink','v8','cc','disabled-by-default-v8.cpu_profiler'],recordMode:'recordAsMuchAsPossible'}});
        active=true;
      }
      if(empty){
        sample.empty=await page.evaluate(async()=>{
          const t0=performance.now();
          const first=await new Promise(requestAnimationFrame), firstWall=performance.now();
          const second=await new Promise(requestAnimationFrame), secondWall=performance.now();
          return {t0,first,firstWall,second,secondWall};
        });
      }else{
        sample.mount=await page.evaluate(()=>bench.mount());
        assert.equal(sample.mount.plotWidth,928);
        assert.deepEqual(sample.mount.range,{from:9884,to:9999});
      }
      assert.deepEqual(sample.errors,[]);
      sample.status='ok';
      sample.diagnostics=await page.evaluate(()=>({
        phases:globalThis.phases??[],canvas:globalThis.canvasDiagnostic??null,
        resources:performance.getEntriesByType('resource').map(r=>({path:new URL(r.name).pathname,start:r.startTime,
          responseEnd:r.responseEnd,transferSize:r.transferSize,encodedBodySize:r.encodedBodySize}))
      }));
    }catch(e){
      sample.status='failed';sample.error=e.message;
    }finally{
      if(active)sample.trace=await stopTrace(join(destination,`sample-${round+1}-${variant}.trace.json.gz`));
      await page.close();
    }
    raw.samples.push(sample);
    await save();
    console.log(sample.round,variant,sample.status,sample.mount?.ms,sample.error??'');
  }
}finally{
  await browser.close();
  await Promise.all(Object.values(servers).map(server=>new Promise(resolve=>server.close(resolve))));
}
if(raw.samples.some(s=>s.status!=='ok'||s.trace?.loss))process.exitCode=1;
