// External Chromium only. No writes to LUMEN_ROOT, no market/network requests.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {resolve,relative,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {cpus,totalmem,platform,release,arch} from 'node:os';
import {createHash} from 'node:crypto';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
import {buildPerfRoot} from './perf2-build.mjs';
export function cpuSummary(profile){
 const nodes=new Map(profile.nodes.map(n=>[n.id,n.callFrame])),totals=new Map();
 for(let i=0;i<(profile.samples?.length||0);i++){const f=nodes.get(profile.samples[i]);if(!f)continue;const key=JSON.stringify([f.functionName,f.url,f.lineNumber]);const row=totals.get(key)||{function:f.functionName||'(anonymous)',url:f.url,line:f.lineNumber+1,selfMs:0,samples:0};row.selfMs+=(profile.timeDeltas?.[i]||0)/1000;row.samples++;totals.set(key,row);}
 const rows=[...totals.values()].sort((a,b)=>b.selfMs-a.selfMs),total=rows.reduce((s,r)=>s+r.selfMs,0);return {sampledSelfMs:total,topSelfTime:rows.slice(0,40).map(r=>({...r,percent:total?r.selfMs/total*100:0}))};
}
async function main(){
 const packageRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..'),root=await realpath(resolve(process.env.LUMEN_ROOT||packageRoot));
 const output=resolve(packageRoot,process.env.LUMEN_PERF_OUT||'tools/perf2-results.json');
 if(!output.endsWith('.json'))throw Error('LUMEN_PERF_OUT must end in .json');
 if(relative(packageRoot,output).startsWith('..'))throw Error('LUMEN_PERF_OUT must remain inside working package');
 const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8')),built=await buildPerfRoot(root),hooks=await readFile(resolve(packageRoot,'src/perf-hooks.mjs'),'utf8');
 const result={schema:2,root,bundleInputs:Object.entries(built.metafile.inputs).map(([path,row])=>({path,bytes:row.bytes})).sort((a,b)=>b.bytes-a.bytes),version:pkg.version,started:new Date().toISOString(),machine:{os:platform(),release:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,totalMemoryBytes:totalmem(),note:process.env.LUMEN_MACHINE_NOTE||'REVIEWER: fill power mode, thermal/background conditions'},method:{build:built.mode,sourceSha256:createHash('sha256').update(built.code).digest('hex'),viewport:{width:1600,height:900},drawsPerCase:120,phases:'performance.now CPU submission; inclusive nested phases, not GPU time or rAF cadence',distribution:'trades spread uniformly across entire source history',baselineBounds:'unchanged: rc.11 caps at 500; actual visible span always reported',forcedSyncLayouts:null,forcedSyncLayoutsNote:'Not reliably attributable; CDP LayoutCount is all layouts, not forced-sync layout count'},cases:[],pageErrors:[],consoleErrors:[],passed:false};
 const entry=existsSync(resolve(root,'dist/direct.mjs'))?'/dist/direct.mjs':'/direct.mjs';
 const harness='<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>html,body{margin:0;background:#101419}#chart{width:1600px;height:900px}</style><div id="chart"></div><script type="module">import {createPerfRecorder} from "/__hooks__.mjs";window.__lumenPerf=createPerfRecorder();const {mountChart}=await import('+JSON.stringify(entry)+');window.mount=mountChart;</script>';
 const server=createServer(async(req,res)=>{try{const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let data;if(path==='/__perf__')data=harness;else if(path==='/__hooks__.mjs')data=hooks;else if(path===entry)data=built.code;else{const file=resolve(root,'.'+path);if(relative(root,file).startsWith('..')){res.writeHead(403).end();return;}data=await readFile(file);}res.writeHead(200,{'Content-Type':path==='/__perf__'?'text/html':'text/javascript','Cache-Control':'no-store'}).end(data);}catch{res.writeHead(404).end();}});
 let browser;const profiles={version:pkg.version,root,cases:[],note:'V8 sampled leaf self-time (not inclusive). Instrumented source names retained. No timings are invented.'},profileOn=process.env.LUMEN_PERF_PROFILE==='1';
 await mkdir(dirname(output),{recursive:true});server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const {chromium}=await installedPlaywright();browser=await chromium.launch({executablePath:chromiumPath(),args:['--enable-precise-memory-info']});result.browser=browser.version();
  for(const candles of [10000,50000,100000])for(const trades of [2000,10000])for(const requested of [...[2000,5000],...(candles===10000?['all']:[])]){
   const context=await browser.newContext({viewport:result.method.viewport,deviceScaleFactor:1,reducedMotion:'reduce'}),page=await context.newPage();
   try{
    page.on('pageerror',e=>result.pageErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')result.consoleErrors.push(m.text());});
    await page.goto('http://127.0.0.1:'+server.address().port+'/__perf__?perf=1');await page.waitForFunction(()=>typeof mount==='function');
    const initial=await page.evaluate(async({candles,trades,requested})=>{
     const epoch=Date.UTC(2026,0,1),bars=Array.from({length:candles},(_,i)=>{const open=100+Math.sin(i/30)*3,close=open+Math.sin(i)*.2;return {time:epoch+i*60000,open,high:Math.max(open,close)+.3,low:Math.min(open,close)-.3,close,volume:20+i%10};});
     const fills=Array.from({length:trades},(_,i)=>{const index=Math.floor(i*(candles-1)/(trades-1)),b=bars[index];return {time:b.time+1,price:b.close,size:1+i%8,side:i%2?'buy':'sell',wallet:'SYNTHETIC_PERF_'+i,id:String(i),chain:'synthetic',usd:b.close*(1+i%8)};});
     const mountStart=performance.now();window.chart=mount(document.querySelector('#chart'),{height:900,initialPanes:[],theme:'dark',walletFlow:{enabled:true,unit:'usd'}});chart.setData(bars,'SYNTHETIC BENCHMARK',{intervalMs:60000});chart.walletFlow.addTrades(fills);chart.indicators.add('SMA',{period:20});chart.indicators.add('BOLL',{period:20});
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const initialRenderMs=performance.now()-mountStart;await chart.ready;const workspaceReadyMs=performance.now()-mountStart,hook=__lumenPerf.charts[0],before=performance.now();
     chart.setVisibleRange(requested==='all'?'all':{bars:requested});hook.redraw();
     let actual=hook.view().span;const target=requested==='all'?candles:requested;
     // Older API silently ignores objects; exercise its own zoom path and keep
     // the real clamp. Never patch rc.11 to pretend it displayed 2k/5k bars.
     if(actual!==target){hook.zoom(target/actual);hook.redraw();actual=hook.view().span;}
     window.perfCanvas=chart.element.shadowRoot.querySelector('#plot');window.lastBar=bars.at(-1);
     return {initialRenderMs,workspaceReadyMs,requestedBars:target,actualVisibleBars:actual,capped:actual!==target,rangeSetupMs:performance.now()-before,sourceTradeFirst:fills[0].time,sourceTradeLast:fills.at(-1).time};
    },{candles,trades,requested});
    const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');const before=(await cdp.send('Performance.getMetrics')).metrics;
    if(profileOn){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});await cdp.send('Profiler.start');await cdp.send('Tracing.start',{categories:'devtools.timeline,v8,blink.user_timing',transferMode:'ReturnAsStream'});}
    const measures=await page.evaluate(async()=>{
     const longTasks=[],observer=typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes.includes('longtask')?new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(e=>({startTime:e.startTime,duration:e.duration})))):null;observer?.observe({type:'longtask'});
     const hook=__lumenPerf.charts[0],initial=hook.view(),spans=[];__lumenPerf.reset();
     // Forced actual renderer calls. rAF yields let browser layout/GC settle;
     // only synchronous phases are measured, never the inter-frame interval.
     for(let i=0;i<120;i++){if(i%20===0)hook.zoom(i%40===0?.98:1/.98);hook.pan(i%24<12?-Math.max(1,Math.round(initial.span/80)):Math.max(1,Math.round(initial.span/80)));hook.redraw();spans.push(hook.view().span);await new Promise(r=>requestAnimationFrame(r));}
     await new Promise(r=>setTimeout(r,0));if(observer){longTasks.push(...observer.takeRecords().map(e=>({startTime:e.startTime,duration:e.duration})));observer.disconnect();}
     const phases=__lumenPerf.snapshot();return {phases,visibleBarsDuringRun:{min:Math.min(...spans),max:Math.max(...spans),last:spans.at(-1)},longTasks,heap:performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize,limit:performance.memory.jsHeapSizeLimit}:null,domMarkerNodes:chart.element.shadowRoot.querySelectorAll('.trade-marker').length,visibleMarkerTargets:chart.element.shadowRoot.querySelectorAll('.trade-marker:not([hidden])').length,portraitNodes:chart.element.shadowRoot.querySelectorAll('.trade-avatar').length,lod:perfCanvas.lumenView.lod??false};
    });
    assert.ok(measures.phases.draw?.count>=100,'100+ actual redraws');
    const after=(await cdp.send('Performance.getMetrics')).metrics,metric=(rows,name)=>rows.find(r=>r.name===name)?.value??null;
    const l0=metric(before,'LayoutCount'),l1=metric(after,'LayoutCount');
    const row={candles,trades,...initial,...measures,layoutCount:l0!==null&&l1!==null?l1-l0:null,forcedSyncLayoutCount:null};
    if(profileOn){const {profile}=await cdp.send('Profiler.stop');const completed=once(cdp,'Tracing.tracingComplete');await cdp.send('Tracing.end');const [{stream}]=await completed;let trace='';for(;;){const chunk=await cdp.send('IO.read',{handle:stream});trace+=chunk.data;if(chunk.eof)break;}await cdp.send('IO.close',{handle:stream});const prefix='tools/perf2-'+pkg.version+'-'+candles+'-'+trades+'-'+requested;await writeFile(resolve(packageRoot,prefix+'-trace.json'),trace);await writeFile(resolve(packageRoot,prefix+'-cpu.json'),JSON.stringify(profile));profiles.cases.push({candles,trades,requested,actualVisibleBars:row.actualVisibleBars,trace:prefix+'-trace.json',cpu:prefix+'-cpu.json',...cpuSummary(profile)});}
    result.cases.push(row);console.log(`${candles} × ${trades} | requested ${row.requestedBars}, actual ${row.actualVisibleBars} | draw median ${row.phases.draw.medianMs.toFixed(2)} / p95 ${row.phases.draw.p95Ms.toFixed(2)} ms | marker DOM ${row.domMarkerNodes}`);
    await page.evaluate(()=>chart.destroy());
   }finally{await context.close();}
  }
  assert.deepEqual(result.pageErrors,[]);assert.deepEqual(result.consoleErrors,[]);result.passed=true;
 }catch(error){result.failure={message:error.message,stack:error.stack};process.exitCode=1;console.error(error);}
 finally{
  await browser?.close();await new Promise(r=>server.close(r));result.finished=new Date().toISOString();
  result.tableMarkdown='| Candles | Trades | Requested / actual | Draw median / p95 / max ms | Markers median ms | Indicator median ms | Flow median ms | DOM |\n|---:|---:|---:|---|---:|---:|---:|---:|\n'+result.cases.map(r=>'| '+[r.candles,r.trades,r.requestedBars+' / '+r.actualVisibleBars,[r.phases.draw.medianMs,r.phases.draw.p95Ms,r.phases.draw.maxMs].map(n=>n.toFixed(2)).join(' / '),r.phases.markers?.medianMs?.toFixed(2)??'n/a',r.phases.indicators?.medianMs?.toFixed(2)??'n/a',r.phases.walletFlow?.medianMs?.toFixed(2)??'n/a',r.domMarkerNodes].join(' | ')+' |').join('\n');
  await writeFile(output,JSON.stringify(result,null,2)+'\n');await writeFile(output.replace(/\.json$/,'.md'),result.tableMarkdown+'\n');
  if(result.passed){
   const docPath=resolve(packageRoot,'docs/performance.md'),id=pkg.version.replace(/[^a-zA-Z0-9.-]/g,'-')+(profileOn?'-profiled':'-unprofiled'),start='<!-- perf2-'+id+'-start -->',end='<!-- perf2-'+id+'-end -->';
   const block=start+'\n\n### Measured '+pkg.version+(profileOn?' (profiled; tracing overhead)':' (unprofiled)')+'\n\nRoot: `'+root.split('/').pop()+'` · '+result.finished+' · '+result.machine.cpu+' · '+result.machine.note+'\n\n'+result.tableMarkdown+'\n\n'+end;
   let doc=await readFile(docPath,'utf8');const a=doc.indexOf(start),b=doc.indexOf(end,a);
   doc=a>=0&&b>=0?doc.slice(0,a)+block+doc.slice(b+end.length):doc+'\n\n'+block+'\n';await writeFile(docPath,doc);
  }
  if(profileOn)await writeFile(resolve(packageRoot,'tools/perf2-profile.json'),JSON.stringify(profiles,null,2)+'\n');
  console.log('Results: '+output);
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
