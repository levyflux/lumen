// Run against the project's local static checkout with its existing Playwright.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {installedPlaywright, chromiumPath} from './playwright-installed.mjs';

const origin = new URL(process.env.LUMEN_DEMO_URL || 'http://127.0.0.1:4173');
const report = {passed:false, checks:[], errors:[]};
let browser;
const focused = locator => locator.evaluate(n => n.getRootNode().activeElement === n);

async function tabTo(page, target) {
  await target.waitFor({state:'visible'});
  for (let i=0; i<240; i++) {
    if (await focused(target)) return;
    await page.keyboard.press('Tab');
  }
  throw Error('Tab did not reach '+target);
}
async function keyboardRing(target) {
  const ring=await target.evaluate(n=>{
    const style=getComputedStyle(n);
    return {keyboard:n.matches(':focus-visible'),width:parseFloat(style.outlineWidth),style:style.outlineStyle};
  });
  assert.ok(ring.keyboard && ring.width>=2 && ring.style!=='none', target+' '+JSON.stringify(ring));
}
async function auditState(page, cdp, name) {
  const {nodes}=await cdp.send('Accessibility.getFullAXTree');
  const focusable=nodes.filter(n=>!n.ignored && n.properties?.some(p=>p.name==='focusable' && p.value.value));
  assert.ok(focusable.length,name+' missing accessibility tree');
  const unnamed=focusable.filter(n=>!n.name?.value?.trim());
  assert.deepEqual(unnamed.map(n=>({role:n.role.value,backendNode:n.backendDOMNodeId})),[],name+' unnamed controls');
  const animations=await page.evaluate(()=>{
    function running(root) {
      const own=root.getAnimations().filter(a=>a.playState==='running' || a.pending);
      return own.length+[...root.querySelectorAll('*')].reduce((sum,n)=>sum+(n.shadowRoot?running(n.shadowRoot):0),0);
    }
    return running(document);
  });
  assert.equal(animations,0,name+' active animations under reduced motion');
  report.checks.push({state:name,focusable:focusable.length,animations});
}
async function openAndClose(page,cdp,name,opener,panel,onOpen) {
  await tabTo(page,opener);
  await keyboardRing(opener);
  await page.keyboard.press('Enter');
  await panel.waitFor({state:'visible'});
  const ownsFocus=()=>panel.evaluate(n=>n.contains(n.getRootNode().activeElement));
  assert.ok(await ownsFocus(),name+' initial focus');
  await auditState(page,cdp,name);
  if(onOpen) await onOpen();
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  await page.waitForFunction(n=>n.getRootNode().activeElement===n,await opener.elementHandle());
  await keyboardRing(opener);
  report.checks.push({state:name+' dismissed',focusReturned:true});
}
async function scenario(name,path,mobile,run) {
  const context=await browser.newContext({locale:'zh-CN',
    viewport:mobile?{width:390,height:844}:{width:1440,height:900},
    hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',serviceWorkers:'block'
  });
  try {
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin.origin?route.continue():route.abort());
    await context.routeWebSocket('**/*',socket=>socket.close());
    const page=await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>report.errors.push(name+': '+e.message));
    const cdp=await context.newCDPSession(page);
    await cdp.send('Accessibility.enable');
    await page.goto(new URL(path,origin).href);
    await page.waitForFunction(()=>document.body.dataset.ready==='true'||document.body.dataset.rendered==='true');
    await auditState(page,cdp,name+' loaded');
    await run(page,cdp);
  } catch(e) { report.errors.push(name+': '+e.message); }
  finally { await context.close(); }
}
try {
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname),'Use a loopback URL');
  const {chromium}=await installedPlaywright();
  browser=await chromium.launch({executablePath:chromiumPath()});
  await scenario('toolbar','/examples/demo/',false,async(page,cdp)=>{
    for(const [name,trigger,panel] of [
      ['indicators','.indicator-menu > summary','.indicator-modal'],
      ['appearance','#chart-settings','.appearance-dialog'],
      ['drawing group','[data-drawing-group="lines"]','.drawing-flyout']
    ]) await openAndClose(page,cdp,name,page.locator(trigger),page.locator(panel),async()=>{
      await page.keyboard.press(name==='drawing group'?'ArrowDown':'Tab');
      const active=page.locator(panel).locator(':focus-visible');
      await keyboardRing(active);
    });
    // Exercise the chart's normal price update path while animation is enabled
    // in chart settings, but suppressed by the user's system preference.
    await page.evaluate(()=>{const last=demoData.record.bars.at(-1);chart.update({...last,close:last.high});});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await auditState(page,cdp,'price update');
  });
  await scenario('layout','/examples/layouts/?perf=1&layout=1',false,(page,cdp)=>
    openAndClose(page,cdp,'layout picker',page.getByRole('button',{name:'布局…',exact:true}),page.locator('.lumen-layout-dialog')));
  await scenario('mobile','/examples/demo/',true,async(page,cdp)=>{
    const panel=page.getByRole('dialog',{name:'触摸绘图工具',exact:true});
    await openAndClose(page,cdp,'mobile drawing sheet',page.locator('.thumb-toolbar').getByRole('button',{name:'绘图',exact:true}),panel,async()=>{
      const grip=panel.locator('.thumb-sheet-grip');
      await tabTo(page,grip);
      await keyboardRing(grip);
      const height=()=>panel.evaluate(n=>n.getBoundingClientRect().height);
      const initial=await height();
      for(let i=0;i<8 && await height()>=initial;i++) await page.keyboard.press('ArrowDown');
      const small=await height();
      await page.keyboard.press('ArrowUp');
      assert.ok(small<initial && await height()>small,'grip should shrink and expand the sheet');
    });
  });
} catch(e) { report.errors.push(e.message); }
finally {
  await browser?.close();
  report.passed=report.errors.length===0;
  await writeFile(new URL('./a11y-browser-results.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
  if(!report.passed)process.exitCode=1;
}
