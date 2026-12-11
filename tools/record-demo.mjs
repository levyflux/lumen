// Run against an existing loopback preview. Only the browser owner runs this script.
import {mkdir,writeFile,rename,mkdtemp,rm,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {chartStyle,cleanFrame,contextFor,drawing,frames,go,launch,plotPoint,ready,layoutReady,paintedScheme,checkChartCopy,clearPointer} from './media-demo.mjs';

const output='tools/demo-video-raw',takeaway='tools/demo-video';
const report={passed:false,foreignRequests:0,runs:[],errors:[]};
async function bounds(page){
 return page.locator('#chart #plot').evaluate(c=>[c.lumenView.start,c.lumenView.end,c.lumenView.span]);
}
async function pan(page,mobile){
 const before=await bounds(page),a=await plotPoint(page,.35,.56),b=await plotPoint(page,.68,.56);
 if(mobile){
  const cdp=await page.context().newCDPSession(page);
  try{
   for(let i=0;i<=18;i++){
    await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:a.x+(b.x-a.x)*i/18,y:a.y,id:1}]});await pause(22);
   }
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }finally{await cdp.detach();}
 }else{
  await page.mouse.move(a.x,a.y,{steps:12});await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:24});await page.mouse.up();
 }
 await page.waitForFunction(([start,end])=>{const v=chart.element.shadowRoot.querySelector('#plot').lumenView;return v.start!==start||v.end!==end;},before);
}
async function run(browser,mobile,lang,temp){
 const name=(mobile?'mobile':'hero')+'.'+lang+'.webm',viewport=mobile?{width:390,height:844}:{width:1280,height:720};
 const ctx=await contextFor(browser,lang,{viewport,hasTouch:mobile,isMobile:mobile,recordVideo:{dir:temp,size:viewport}},report);
 const item={name,viewport,lang,passed:false,steps:[]};report.runs.push(item);
 const page=await ctx.newPage(),video=page.video(),started=performance.now();
 page.on('pageerror',e=>report.errors.push(name+' / '+e.name));
 async function step(action,fn,hold=720){
  const row={action,startMs:Math.round(performance.now()-started)};item.steps.push(row);
  await fn();await frames(page);await cleanFrame(page);await checkChartCopy(page,lang,{requireCanvas:true});await pause(hold);
  row.endMs=Math.round(performance.now()-started);
 }
 try{
  await step('Open recorded ETH/USDC chart',async()=>{await go(page,'/examples/demo/');await ready(page,lang);await page.waitForFunction(()=>!!window.demoData);});
  await step(mobile?'Touch pan':'Drag to pan',()=>pan(page,mobile));
  if(mobile){
   await step('Select hollow candles',()=>chartStyle(page,'hollow',lang),850);
   await step('Open drawing drawer',async()=>{
    await page.locator('.thumb-toolbar').getByRole('button',{name:lang==='en'?'Drawings':'绘图',exact:true}).click();
    await page.locator('.thumb-dialog [data-touch-tool="趋势线"]').waitFor();
   },850);
  }else{
   await step('Wheel zoom',async()=>{
    const [, ,span]=await bounds(page),p=await plotPoint(page,.58,.48);await page.mouse.move(p.x,p.y,{steps:12});await page.mouse.wheel(0,-180);
    await page.waitForFunction(span=>chart.element.shadowRoot.getElementById('plot').lumenView.span!==span,span);
   });
   await step('Select 5m interval',async()=>{
    await page.locator('[data-demo-interval="5m"]').click();
    await page.waitForFunction(()=>chart.interval==='5m'&&chart.element.shadowRoot.getElementById('plot').lumenView.intervalMs===300000);
   });
   for(const value of ['hollow','heikin-ashi','area','candles'])await step('Select '+value,()=>chartStyle(page,value,lang));
   await step('Draw trend line',()=>drawing(page,'趋势线'));
   await step('Open four-pane workspace',()=>layoutReady(page,'4',lang));
   for(const value of ['light','dark'])await step('Set workspace '+value,async()=>{
    await page.locator('[data-demo-scheme]').selectOption(value);
    await clearPointer(page);
    const panels=page.locator('#demo-layout .lumen-layout-cell:visible #plot');
    assert.equal(await panels.count(),4);await paintedScheme(panels,value);
   },value==='light'?1050:700);
  }
  const remaining=(mobile?6500:13700)-(performance.now()-started);
  if(remaining>0)await pause(remaining);
  item.timelineMs=Math.round(performance.now()-started);
 }finally{await ctx.close();}
 const destination=resolve(output,name);
 const saved=await video.path();assert.ok((await stat(saved)).size>0);
 await rename(saved,destination);
 item.passed=true;
}
let browser,temp;
try{
 await mkdir(output,{recursive:true});await mkdir(takeaway,{recursive:true});temp=await mkdtemp(output+'/.record-');browser=await launch();
 for(const lang of ['en','zh'])for(const mobile of [false,true]){
  try{await run(browser,mobile,lang,temp);}catch(error){report.errors.push((mobile?'mobile':'hero')+'.'+lang+' / '+String(error.message).split('\n')[0]);}
 }
 report.passed=report.runs.length===4&&report.runs.every(r=>r.passed)&&!report.errors.length&&!report.foreignRequests;
}catch(error){report.errors.push(error.name+' during recording setup');}
finally{
 await browser?.close();if(temp)await rm(temp,{recursive:true,force:true});
 await writeFile(takeaway+'/results.json',JSON.stringify(report,null,2)+'\n');
 console.log(takeaway+'/results.json',report.passed);if(!report.passed)process.exitCode=1;
}
