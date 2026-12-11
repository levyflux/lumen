// Run outside the sandbox after npm start. No live-data service is used here.
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.LUMEN_DEMO_URL||'http://127.0.0.1:4173';
const url=new URL('/examples/indicators/',base).href;
const results={url,consoleErrors:[],pageErrors:[],passed:false};let browser;
try{
 browser=await (await installedPlaywright()).chromium.launch({executablePath:chromiumPath()});
 const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900}});
 page.on('console',m=>{if(m.type()==='error')results.consoleErrors.push(m.text());});page.on('pageerror',e=>results.pageErrors.push(e.message));
 await page.goto(url);
 await page.waitForFunction(()=>{const root=document.querySelector('#chart>div')?.shadowRoot,v=root?.querySelector('#plot')?.lumenView;return v?.count===240&&v.indicators.some(r=>r.id==='CUSTOM_DONCHIAN');});
 const initial=await page.evaluate(()=>chart.indicators.list());assert.ok(initial.some(r=>r.id==='CUSTOM_DONCHIAN'));
 const key=initial.find(r=>r.id==='CUSTOM_DONCHIAN').key;
 await page.evaluate(key=>chart.indicators.update(key,{period:21}),key);assert.equal((await page.evaluate(()=>chart.indicators.list())).find(r=>r.key===key).params.period,21);
 await page.evaluate(key=>chart.indicators.update(key,{period:20}),key);
 const picker=page.locator('#chart .indicator-menu > summary[aria-label="指标"]');await picker.click();
 await page.locator('#chart [data-indicator-tab=custom]').click();await page.locator('#chart [data-indicator-search]').fill('Donchian');assert.equal(await page.locator('#chart [data-add-indicator]').count(),1);
 await page.locator('#chart [data-indicator-close]').click();await page.mouse.move(0,0);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await mkdir('docs',{recursive:true});await page.screenshot({path:'docs/dev1-custom.png'});
 await page.reload();await page.waitForFunction(()=>window.chart?.indicators.list().some(r=>r.id==='CUSTOM_DONCHIAN'&&r.params.period===20));
 assert.deepEqual(results.consoleErrors,[]);assert.deepEqual(results.pageErrors,[]);results.passed=true;
}catch(e){results.failure={message:e.message,stack:e.stack};process.exitCode=1;console.error(e);}
finally{await browser?.close();await writeFile('tools/dev1-custom-results.json',JSON.stringify(results,null,2)+'\n');}
