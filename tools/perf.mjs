// Run externally. The selected LUMEN_ROOT is served read-only, including backups.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {resolve,relative,extname,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {cpus,totalmem,platform,release,arch} from 'node:os';
import assert from 'node:assert/strict';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
const packageRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..'),source=await realpath(resolve(process.env.LUMEN_ROOT||packageRoot));
const output=resolve(packageRoot,process.env.LUMEN_PERF_OUT||'tools/perf-results.json');
if(relative(packageRoot,output).startsWith('..'))throw Error('LUMEN_PERF_OUT must stay inside the working Lumen directory');
const corePath=(await import('node:fs')).existsSync(resolve(source,'dist/direct.mjs'))?'/dist/direct.mjs':'/direct.mjs';
await readFile(resolve(source,'.'+corePath));const pkg=JSON.parse(await readFile(resolve(source,'package.json'),'utf8'));
const results={schema:1,root:source,version:pkg.version,started:new Date().toISOString(),machine:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,totalMemoryBytes:totalmem(),reviewerNote:process.env.LUMEN_MACHINE_NOTE||'FILL IN: power mode, foreground applications, display/refresh rate, thermal conditions'},method:{viewport:{width:1600,height:900},deviceScaleFactor:1,reducedMotion:'reduce',initial:'mount + validated setData/setTrades + two qualifying rAFs; module load excluded',markers:'unique synthetic fill identities distributed over last 500 bars, clustered/cull normally',frame:'rAF timestamp deltas during real wheel and drag input; includes browser cadence, not pure canvas CPU',throughput:'2000 last-bar updates, 100 per frame-batched group, two rAFs per group; accepted/coalesced ticks, not separately rendered ticks',mode:process.env.LUMEN_PERF_FLOW==='1'?'walletFlow':'legacy setTrades (comparable to rc.10)'},cases:[],pageErrors:[],consoleErrors:[],passed:false};
const harness='<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#101419}#chart{width:1600px;height:900px}</style><div id="chart"></div><script type="module">import {mountChart} from "'+corePath+'";window.mount=mountChart;</script>';
const server=createServer(async(req,res)=>{try{const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(path==='/__perf__'){res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'}).end(harness);return;}const file=resolve(source,'.'+path);if(relative(source,file).startsWith('..')){res.writeHead(403).end();return;}const data=await readFile(file);res.writeHead(200,{'Content-Type':/\.m?js$/.test(file)?'text/javascript':extname(file)==='.wasm'?'application/wasm':'application/octet-stream','Cache-Control':'no-store'}).end(data);}catch{res.writeHead(404).end();}});
server.listen(0,'127.0.0.1');await once(server,'listening');let browser;
try{
 const {chromium}=await installedPlaywright();browser=await chromium.launch({executablePath:chromiumPath(),args:['--enable-precise-memory-info']});results.browser=browser.version();
 for(const candleCount of [10000,50000,100000])for(const tradeCount of [2000,10000]){
  const context=await browser.newContext({viewport:results.method.viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await context.newPage();
  page.on('pageerror',e=>results.pageErrors.push({candleCount,tradeCount,message:e.message}));page.on('console',m=>{if(m.type()==='error')results.consoleErrors.push(m.text());});
  await page.goto('http://127.0.0.1:'+server.address().port+'/__perf__');await page.waitForFunction(()=>typeof window.mount==='function');
  const initial=await page.evaluate(async({candleCount,tradeCount,flow})=>{
   const start=Date.UTC(2026,0,1),rows=Array.from({length:candleCount},(_,i)=>{const open=100+i*.0001+Math.sin(i/19)*3,close=open+Math.sin(i*.9)*.3;return {time:start+i*60000,open,high:Math.max(open,close)+.5,low:Math.min(open,close)-.5,close,volume:20+i%13};});
   const trades=Array.from({length:tradeCount},(_,i)=>{const index=candleCount-500+i%500,b=rows[index];return {time:b.time+Math.floor(i/500)+1,price:b.close,amount:1+i%7,side:i%2?'buy':'sell',wallet:'SYNTHETIC_PERF_'+i,walletId:'perf:'+i};});
   const before=performance.now();window.chart=mount(document.querySelector('#chart'),{height:900,initialPanes:[],theme:'dark',walletFlow:flow?{enabled:true,unit:'base'}:undefined});chart.setData(rows,'SYNTHETIC PERFORMANCE',{intervalMs:60000});
   if(flow){if(!chart.walletFlow)throw Error('This root does not implement walletFlow; use core mode for the before baseline');chart.walletFlow.addTrades(trades.map((t,i)=>({...t,size:t.amount,chain:'perf',id:i})));}else chart.setTrades(trades);
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await chart.ready;const canvas=chart.element.shadowRoot.querySelector('#plot'),v=canvas.lumenView;if(v?.count!==candleCount)throw Error('Initial view did not qualify');window.last=rows.at(-1);
   return {initialRenderMs:performance.now()-before,visibleBars:v.span,domMarkers:chart.element.shadowRoot.querySelectorAll('.trade-marker:not([hidden])').length,portraitMarkers:chart.element.shadowRoot.querySelectorAll('.trade-marker[data-placement=avatar]:not([hidden])').length,memory:performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize,totalJSHeapSize:performance.memory.totalJSHeapSize,jsHeapSizeLimit:performance.memory.jsHeapSizeLimit}:null};
  },{candleCount,tradeCount,flow:process.env.LUMEN_PERF_FLOW==='1'});
  const point=await page.locator('#chart #plot').evaluate(c=>{const r=c.getBoundingClientRect(),v=c.lumenView;return {x:r.left+v.plotWidth*.55,y:r.top+(v.top+v.bottom)*.5};});
  await page.evaluate(()=>{window.rafTimes=[];window.collectFrames=true;function next(t){rafTimes.push(t);if(collectFrames)requestAnimationFrame(next);}requestAnimationFrame(next);});
  for(let i=0;i<24;i++){await page.mouse.move(point.x,point.y);await page.mouse.wheel(0,i%8<4?-120:120);if(i%4===0){await page.mouse.down();await page.mouse.move(point.x+(i%8?-120:120),point.y,{steps:5});await page.mouse.up();}await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
  const frames=await page.evaluate(()=>{collectFrames=false;const times=rafTimes.slice(1).map((t,i)=>t-rafTimes[i]).sort((a,b)=>a-b),pick=p=>times[Math.min(times.length-1,Math.floor((times.length-1)*p))]??null;return {samples:times.length,medianMs:pick(.5),p95Ms:pick(.95)};});assert.ok(frames.samples>0);
  await page.mouse.move(0,0);
  const updates=await page.evaluate(async()=>{const start=performance.now();for(let batch=0;batch<20;batch++){for(let i=0;i<100;i++){const close=last.open+Math.sin((batch*100+i)/7)*.1;chart.update({...last,close,high:Math.max(last.high,close),low:Math.min(last.low,close)});}await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}const elapsedMs=performance.now()-start;return {acceptedTicks:2000,renderBatches:20,elapsedMs,acceptedTicksPerSecond:2000000/elapsedMs,renderBatchesPerSecond:20000/elapsedMs,memory:performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize,totalJSHeapSize:performance.memory.totalJSHeapSize}:null};});
  const row={candles:candleCount,trades:tradeCount,...initial,frames,updates};results.cases.push(row);console.log(JSON.stringify(row));await page.evaluate(()=>chart.destroy());await context.close();
 }
 assert.deepEqual(results.pageErrors,[]);results.passed=true;
}catch(error){results.failure={message:error.message,stack:error.stack};process.exitCode=1;console.error(error);}
finally{await browser?.close();await new Promise(r=>server.close(r));results.finished=new Date().toISOString();results.tableMarkdown='| Candles | Input trades | Initial ms | rAF median / p95 ms | Accepted ticks/s | Visible DOM markers |\n|---:|---:|---:|---:|---:|---:|\n'+results.cases.map(r=>'| '+[r.candles,r.trades,r.initialRenderMs.toFixed(2),r.frames.medianMs.toFixed(2)+' / '+r.frames.p95Ms.toFixed(2),r.updates.acceptedTicksPerSecond.toFixed(0),r.domMarkers].join(' | ')+' |').join('\n');await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(results,null,2)+'\n');console.log('Results: '+output);}
