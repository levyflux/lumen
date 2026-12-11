import {captureReadiness} from './capture-readiness.mjs';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await (await installedPlaywright()).chromium.launch({executablePath:chromiumPath()});
const measurements=[],results={url:process.env.LUMEN_URL||'http://127.0.0.1:4177',passed:false,readiness:null};
try {
 const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900},hasTouch:true});
 await page.goto(process.env.LUMEN_URL||'http://127.0.0.1:4177');
 // Start on desktop, where both live charts are visible. No fixtures or synthetic bars.
 try{await page.waitForFunction(captureReadiness,null,{timeout:240000});results.readiness=await page.evaluate(captureReadiness,'snapshot');}
 catch(error){const current=await page.evaluate(captureReadiness,'snapshot').catch(e=>({unmet:['diagnostic-unavailable'],error:e.message})),lastWait=await page.evaluate(()=>globalThis.__lumenCaptureReadiness||null).catch(()=>null);results.readiness={unmet:lastWait?.unmet||current.unmet,lastWait,current};console.error('Live readiness timeout:',JSON.stringify(results.readiness,null,2));throw error;}
 async function settle(){
  // ResizeObserver and the canvas renderer each schedule a frame. Require two stable frames.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.waitForFunction(()=>[...document.querySelectorAll('article[data-market]')].filter(a=>!a.hidden).every(a=>{
   const r=a.querySelector('.chart>div')?.shadowRoot,c=r?.querySelector('#plot'),p=r?.querySelector('#plot-stack');
   return c?.clientWidth>0&&c.width===Math.round(c.clientWidth*devicePixelRatio)&&c.height===Math.round(c.clientHeight*devicePixelRatio)&&Number(p.dataset.plotBottom)>Number(p.dataset.plotTop);
  }));
 }
 async function capture(width,height,name,segment){
  await settle();
  await page.mouse.move(0,0);await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:'docs/live-markets/'+name+'.png'});
  const values=await page.evaluate(()=>[...document.querySelectorAll('article[data-market]')].filter(a=>!a.hidden).map(a=>{
   const host=a.querySelector('.chart'),r=host.firstElementChild.shadowRoot,p=r.querySelector('#plot-stack'),c=r.querySelector('#plot');
   return {chart:host.id,cardTopToPlot:c.getBoundingClientRect().top+Number(p.dataset.plotTop)-a.getBoundingClientRect().top,plotHeight:Number(p.dataset.plotBottom)-Number(p.dataset.plotTop),bars:Number(p.dataset.visibleCandles),rightMarginBars:Number(p.dataset.rightMarginBars),axisChips:c.lumenView.tags.filter(t=>['oi','funding'].includes(t.kind))};
  }));
  measurements.push({width,height,segment,values});
  // Save diagnostics even when an acceptance assertion fails.
  await writeFile('tools/measurements.json',JSON.stringify(measurements,null,2));
  if(width===1280)assert.ok(values.every(v=>v.cardTopToPlot<=96),JSON.stringify(values));
  if(width<=390){assert.equal(values.length,1);assert.ok(values[0].plotHeight>=280,JSON.stringify(values));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&[...document.querySelectorAll('article[data-market]:not([hidden]) .tape,article[data-market]:not([hidden]) .card-footer,footer')].every(n=>n.getBoundingClientRect().bottom<=innerHeight)), 'mobile tape/status must fit the viewport');}
  const old=await readFile('../Lumen-0.6.2-rc.6.bak-20261202-222335/docs/live-markets/'+name+'.png').catch(()=>null);
  if(old){
   const after=await readFile('docs/live-markets/'+name+'.png');
   const comparison=await page.evaluate(async({old,after,width,height})=>{
    const imgs=await Promise.all([old,after].map(src=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.src='data:image/png;base64,'+src;})));
    const c=document.createElement('canvas');c.width=width*2;c.height=height;const g=c.getContext('2d');imgs.forEach((i,n)=>g.drawImage(i,n*width,0,width,height));return c.toDataURL().split(',')[1];
   },{old:old.toString('base64'),after:after.toString('base64'),width,height});
   await writeFile('docs/live-markets/'+name+'-comparison.png',Buffer.from(comparison,'base64'));
  }
 }
 for(const [width,height,name] of [[1440,900,'desktop'],[1280,720,'desktop-1280'],[390,844,'mobile'],[360,800,'mobile-360']]){
  await page.setViewportSize({width,height});
  if(width<=390){
   await page.locator('[data-segment=spot]').click();await capture(width,height,name,'spot');
   await page.locator('[data-segment=perp]').click();
   await capture(width,height,width===390?'mobile-perp':'mobile-360-perp','perp');
   await page.locator('[data-segment=spot]').click();
  }else await capture(width,height,name,'both');
 }
 // Interaction evidence uses the same live page and actual wallet receipt path.
 await page.setViewportSize({width:1440,height:900});await settle();await page.evaluate(()=>scrollTo(0,0));
 const hoverPoint=await page.evaluate(()=>{
  const r=document.querySelector('#spot>div').shadowRoot,c=r.querySelector('#plot'),p=r.querySelector('#plot-stack'),box=c.getBoundingClientRect();
  return {x:box.left+(box.width-72)*.48,y:box.top+Number(p.dataset.plotTop)+(Number(p.dataset.plotBottom)-Number(p.dataset.plotTop))*.43,latest:r.querySelector('#info time').textContent};
 });
 await page.mouse.move(hoverPoint.x,hoverPoint.y);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.notEqual(await page.locator('#spot #info time').textContent(),hoverPoint.latest,'legend should follow the middle candle');
 await page.screenshot({path:'docs/live-markets/desktop-hover.png'});
 await page.locator('#spot .trade-marker').first().click();
 const member=page.locator('#spot #trade-detail .wallet-member').first();
 if(await member.isVisible())await member.click();
 await page.locator('#spot #trade-detail a.trade-source').waitFor({state:'visible'});
 await page.screenshot({path:'docs/live-markets/desktop-wallet-card.png'});
 await page.locator('#spot #trade-detail .trade-dismiss').click();
 results.passed=true;console.log(JSON.stringify(measurements,null,2));
}catch(error){results.failure={message:error.message,stack:error.stack};throw error;}finally{await writeFile('tools/capture-results.json',JSON.stringify({...results,measurements},null,2)+'\n');await browser.close();}
