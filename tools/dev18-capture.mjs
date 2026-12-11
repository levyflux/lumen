import {assertCurveDiagnostic} from './curve-capture-check.mjs';
// Run outside the sandbox against npm start. All input is local recorded demo data.
import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
const origin=process.env.LUMEN_DEMO_URL||'http://127.0.0.1:4173',results={version:'0.6.2-rc.30',screenshots:[],errors:[],passed:false};let browser;
try{
 await mkdir('docs',{recursive:true});const {chromium}=await installedPlaywright();browser=await chromium.launch({executablePath:chromiumPath()});const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900}});page.setDefaultTimeout(30000);page.on('pageerror',e=>results.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')results.errors.push(m.text());});
 await page.route('**/*',r=>{const u=new URL(r.request().url());return /^https?:$/.test(u.protocol)&&u.origin!==new URL(origin).origin?r.abort():r.continue();});
 const ready=async()=>{await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.evaluate(async()=>{await demoReady;await chart.effects.configure({effects:false,animations:false});});await page.waitForFunction(()=>{const c=chart.element.shadowRoot.querySelector('#plot');return c.clientWidth>0&&c.width===Math.round(c.clientWidth*devicePixelRatio);});};
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const view=()=>page.locator('#chart #plot').evaluate(c=>c.lumenView);
 const shot=async name=>{await settle();await page.screenshot({path:'docs/'+name+'.png'});results.screenshots.push('docs/'+name+'.png');};
 const point=async(fx,fy)=>{const b=await page.locator('#chart #plot').boundingBox(),v=await view();return {x:b.x+v.plotWidth*fx,y:b.y+v.top+(v.bottom-v.top)*fy};};
 const click=async(x,y)=>{const p=await point(x,y);await page.mouse.click(p.x,p.y);await settle();};
 const choose=async(group,kind)=>{await page.locator('[data-drawing-group='+group+']').click();const menu=page.locator('.drawing-flyout');await menu.waitFor();const collisions=await menu.evaluate(m=>{const root=m.getRootNode(),a=m.getBoundingClientRect();return [...root.querySelectorAll('.chart-legend,.legend-row')].filter(n=>{const b=n.getBoundingClientRect();return b.width&&b.height&&getComputedStyle(n).visibility!=='hidden'&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;}).length;});assert.equal(collisions,0,'flyout avoids every visible legend row');await page.locator('[data-drawing-tool="'+kind+'"]').click();await settle();};
 const curveExpectations=[];
 const checkCurves=async()=>{const v=await view();return curveExpectations.map(c=>assertCurveDiagnostic(v.drawings.find(d=>d.kind===c.kind),c.points,v));};
 const draw=async(group,kind,points)=>{await choose(group,kind);const v=await view(),expected=points.map(([x,y])=>({x:v.plotWidth*x,y:v.top+(v.bottom-v.top)*y}));for(const [x,y]of points)await click(x,y);await page.keyboard.press('Escape');await settle();assert.ok(await page.evaluate(kind=>chart.drawings.export().drawings.some(r=>r[0]===kind),kind));if(['曲线','双曲线'].includes(kind)){curveExpectations.push({kind,points:expected});results.curves=await checkCurves();}};
 await page.goto(new URL('/examples/demo/',origin).href);await ready();await page.evaluate(()=>chart.drawings.import({version:3,drawings:[]}));
 await draw('fib','江恩箱',[[.12,.54],[.34,.84]]);
 await draw('patterns','艾略特推动浪',[[.35,.72],[.4,.52],[.45,.64],[.5,.32],[.55,.46],[.6,.22]]);
 await draw('patterns','XABCD谐波',[[.65,.32],[.7,.6],[.75,.42],[.8,.55],[.86,.34]]);
 await draw('lines','曲线',[[.13,.36],[.28,.18],[.4,.32]]);
 await draw('lines','双曲线',[[.13,.45],[.23,.24],[.34,.52],[.41,.43]]);
 // Paths use Enter/double-click rather than guessing a fixed number of anchors.
 await choose('lines','折线');for(const p of [[.4,.82],[.48,.86],[.55,.78]])await click(...p);await page.keyboard.press('Enter');await page.keyboard.press('Escape');await settle();
 const harmonic=(await view()).drawings.find(d=>d.kind==='XABCD谐波');assert.equal(harmonic.handles.length,5);const b=await page.locator('#chart #plot').boundingBox(),h=harmonic.handles[2];await page.mouse.click(b.x+h.x,b.y+h.y);await settle();await page.locator('#drawing-selection').waitFor({state:'visible'});
 await page.mouse.move(b.x+h.x,b.y+h.y);await page.mouse.down();await page.mouse.move(b.x+h.x+18,b.y+h.y-12,{steps:8});await page.mouse.up();await settle();const moved=await page.evaluate(()=>chart.drawings.export());await page.keyboard.press('ControlOrMeta+z');await settle();assert.notDeepEqual(await page.evaluate(()=>chart.drawings.export()),moved);await page.keyboard.press('ControlOrMeta+Shift+z');await settle();assert.deepEqual(await page.evaluate(()=>chart.drawings.export()),moved);
 // Re-select after history navigation so the screenshot includes real edit handles.
 const select=(await view()).drawings.find(d=>d.kind==='XABCD谐波').handles[0];await page.mouse.click(b.x+select.x,b.y+select.y);await settle();await page.locator('#drawing-selection').waitFor({state:'visible'});results.curves=await checkCurves();await shot('dev18-drawings');
 await page.reload();await ready();assert.deepEqual(await page.evaluate(()=>chart.drawings.export()),moved,'all extra-anchor tuples survive reload exactly');
 await page.evaluate(()=>chart.drawings.import({version:3,drawings:[]}));await draw('measure','多头仓位',[[.2,.65]]);await draw('measure','空头仓位',[[.64,.35]]);const positions=await page.evaluate(()=>chart.drawings.export());assert.equal(positions.drawings.length,2);for(const d of (await view()).drawings)assert.equal(d.handles.length,4);await shot('dev18-position');
 for(const p of (await view()).markerPlacements.filter(p=>!p.hidden))for(const r of (await view()).protectedRects)assert.ok(!(p.box.left<r.right&&p.box.right>r.left&&p.box.top<r.bottom&&p.box.bottom>r.top),'wallet avoids drawing/position zones');
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>chart.element.shadowRoot.querySelector('.lumen-workspace').dataset.mobile==='true');await page.locator('#theme > summary[aria-label="外观"]').click();await page.locator('#mobile-sheet').waitFor({state:'visible'});await page.locator('[data-drawing-group=patterns]').click();await page.locator('[data-drawing-tool="XABCD谐波"]').waitFor({state:'visible'});await page.keyboard.press('Escape');assert.deepEqual(results.errors,[]);results.passed=true;
}catch(e){results.failure={message:e.message,stack:e.stack};console.error(e);process.exitCode=1;}finally{await browser?.close();await writeFile('tools/dev18-results.json',JSON.stringify(results,null,2)+'\n');console.log('Results: tools/dev18-results.json');}
