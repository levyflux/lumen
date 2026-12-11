import {directEntry,siblingChunks} from '../runtime-files.mjs';
import {deepStrictEqual} from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [basePath,candidatePath,reportPath]=process.argv.slice(2);
if(!basePath||!candidatePath){
  console.error('node pixel-regression.mjs BASE_DIR_OR_DIRECT_MJS CANDIDATE_DIR_OR_DIRECT_MJS [REPORT_JSON]');
  process.exit(2);
}
async function moduleAsset(input){
  const location=resolve(input);
  const path=(await stat(location)).isDirectory()?directEntry(location):location;
  const bytes=await readFile(path);
  return {path,bytes,sha256:createHash('sha256').update(bytes).digest('hex')};
}
const [baseline,candidate,fixture]=await Promise.all([
  moduleAsset(basePath),moduleAsset(candidatePath),readFile(new URL('./pixel-fixture.mjs',import.meta.url)),
]);
const {chromium}=process.env.PLAYWRIGHT_MODULE
  ?await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href)
  :await import('playwright');

const [width,height]=(process.env.LUMEN_PIXEL_SIZE??'1000x720').split('x').map(Number);
const recordedDpr=Number(process.env.LUMEN_PIXEL_DPR??1);
const screenshotDirectory=process.env.LUMEN_PIXEL_COMPOSED;
if(!Number.isInteger(width)||width<320||!Number.isInteger(height)||height<420||!Number.isFinite(recordedDpr)||recordedDpr<1){
  throw new RangeError('Use LUMEN_PIXEL_SIZE like 1000x720 and LUMEN_PIXEL_DPR >= 1');
}
const html=Buffer.from(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0}#surface{width:${width}px;height:${height}px}</style>
<div id="surface"></div><script type="module" src="/fixture.mjs"></script></html>`);
const assets=new Map([
  ['/',[html,'text/html']],
  ['/fixture.mjs',[fixture,'text/javascript']],
  ['/base/direct.mjs',[baseline.bytes,'text/javascript']],
  ['/candidate/direct.mjs',[candidate.bytes,'text/javascript']],
]);
for(const [variant,entry] of [['base',baseline],['candidate',candidate]]){
  for(const [name,file] of siblingChunks(entry.path))assets.set('/'+variant+'/'+name,[await readFile(file),'text/javascript']);
}
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  const file=assets.get(path);
  if(!file){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':file[1]+'; charset=utf-8','Cache-Control':'no-store'}).end(file[0]);
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;

let browser, runTimer;
const report={
  products:{base:{path:baseline.path,sha256:baseline.sha256},candidate:{path:candidate.path,sha256:candidate.sha256}},
  width,height,deviceScaleFactor:recordedDpr,cases:{},mismatches:[],
};
async function run(build,mode){
  const context=await browser.newContext({
    viewport:{width,height},isMobile:width<=480,hasTouch:width<=480,
    deviceScaleFactor:recordedDpr,colorScheme:'dark',locale:'en-US',
    timezoneId:'UTC',reducedMotion:'reduce',serviceWorkers:'block',
  });
  const errors=[], external=[];
  try{
    await context.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/')||url.startsWith('data:'))return route.continue();
      external.push(url);return route.abort();
    });
    const page=await context.newPage();
    if(screenshotDirectory){
      const directory=resolve(screenshotDirectory,mode,build);
      await mkdir(directory,{recursive:true});
      await page.exposeFunction('captureComposed',name=>page.screenshot({
        path:join(directory,name+'.png'),animations:'disabled',caret:'hide',
      }).then(()=>undefined));
    }
    page.on('pageerror',error=>errors.push(String(error)));
    await page.goto(origin+'/?build='+build+'&mode='+mode);
    await page.waitForFunction(()=>typeof window.runPixelFixture==='function',{},{timeout:4000});
    const result=await page.evaluate(()=>window.runPixelFixture());
    deepStrictEqual(errors,[],'Browser script failure');
    deepStrictEqual(external,[],'Unexpected access outside fixture');
    return result;
  }finally{await context.close();}
}
function compare(mode,oldFrames,newFrames){
  if(oldFrames.length!==newFrames.length){
    report.mismatches.push({mode,property:'length',base:oldFrames.length,candidate:newFrames.length});
  }
  for(let i=0;i<Math.min(oldFrames.length,newFrames.length);i++){
    const before=oldFrames[i],after=newFrames[i], fields=new Set([...Object.keys(before),...Object.keys(after)]);
    for(const field of fields){
      try{deepStrictEqual(before[field],after[field]);}
      catch{report.mismatches.push({mode,index:i,frame:before.name,property:field,base:before[field],candidate:after[field]});}
    }
  }
}

try{
  browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});
  report.chrome=browser.version();
  runTimer=setTimeout(()=>void browser.close().catch(()=>{}),55_000);
  for(const mode of ['price','six']){
    const oldFrames=await run('base',mode);
    const newFrames=await run('candidate',mode);
    report.cases[mode]={base:oldFrames,candidate:newFrames};
    compare(mode,oldFrames,newFrames);
    console.log(mode+': '+oldFrames.length+'/'+newFrames.length+' captured checkpoints, '+
      report.mismatches.filter(row=>row.mode===mode).length+' differing fields');
  }
}catch(error){
  process.exitCode=1;
  report.error=error.stack??String(error);
  console.error(report.error);
}finally{
  clearTimeout(runTimer);
  await browser?.close();
  await new Promise(done=>server.close(done));
}
if(reportPath)await writeFile(resolve(reportPath),JSON.stringify(report,null,2)+'\n');
if(report.mismatches.length){
  process.exitCode=1;
  console.error(JSON.stringify(report.mismatches.slice(0,6),null,2));
}
