import assert from 'node:assert/strict';
import {once} from 'node:events';
import {installedPlaywright,testBrowserOptions} from '../tools/playwright-installed.mjs';
const {chromium}=await installedPlaywright();
import {liveServer} from '../examples/live-markets/serve.mjs';
const minute=60000, t=Math.floor(Date.now()/minute)*minute;
const bar={time:t,open:2000,high:2010,low:1990,close:2005,volume:12};
const swap={time:t+1,tx:'0x'+'cf'.repeat(32),logIndex:4,address:'0x'+'fa'.repeat(20),side:'buy',amount:1.25,price:2005.123456,block:10};
const view={revision:1,status:{dex:'已连接',perp:'已连接',history:'已同步',disk:'正常'},cursor:{height:12,time:t},swaps:[swap],
  spot:[bar],bars:[bar],ticks:[{time:t+2,tid:44,side:'sell',price:2004,amount:2}],contexts:[{time:t,observed:t,oi:150,funding:.01}],
  settlements:[{time:t,value:.02}],gaps:[]};
const older={time:t-1,tid:20,side:'buy',amount:1,price:1999};
view.ticks=Array.from({length:100},(_,i)=>({...view.ticks[0],tid:44+i}));
const server=liveServer({view:()=>({...view,ticks:view.ticks.slice(-100)}),older:(time,tid)=>time===t+2&&tid>=44?[older]:[]});server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try{
  browser=await chromium.launch(testBrowserOptions());
  for(const [width,height] of [[1440,900],[1280,720],[390,844],[360,800],[320,740]]){
    const context=await browser.newContext({locale:'zh-CN',viewport:{width,height},hasTouch:width<400});
    const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto('http://127.0.0.1:'+server.address().port);await p.waitForSelector('#health[data-ready=true]');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && (innerWidth<801||document.documentElement.scrollHeight<=innerHeight)));
    if(width<801){
      assert.equal(await p.locator('#spot-card').isVisible(),true);
      assert.equal(await p.locator('#perp-card').isVisible(),false);
      await p.locator('[data-segment=perp]').click();
      await p.waitForFunction(()=>document.querySelector('#perp>div').shadowRoot.querySelectorAll('[data-pane]').length===1);
      assert.equal(await p.locator('[data-pane-toggle=OI]').getAttribute('aria-pressed'),'true');
      assert.equal(await p.locator('[data-pane-toggle=FUNDING]').getAttribute('aria-pressed'),'false');
      await p.locator('[data-pane-toggle=FUNDING]').click();
    }
    await p.waitForFunction(()=>document.querySelector('#perp>div').shadowRoot.querySelectorAll('[data-pane]').length===2);
    assert.equal(await p.locator('#perp [data-pane]').count(),2);
    // Both pane toggles remain usable through minimal mode and the mobile sheet.
    await p.locator('#perp #theme > summary[aria-label="外观"]').click();
    if(width<801)await p.locator('#perp #mobile-sheet').waitFor({state:'visible'});
    await p.locator('#perp #minimal-mode').check();
    await p.waitForFunction(()=>document.querySelector('#perp>div').shadowRoot.querySelectorAll('[data-pane]').length===0);
    await p.locator('#perp #minimal-mode').uncheck();
    await p.waitForFunction(()=>document.querySelector('#perp>div').shadowRoot.querySelectorAll('[data-pane]').length===2);
    if(width<801){
      await p.waitForFunction(()=>{const r=document.querySelector('#perp>div').shadowRoot,c=r.querySelector('#plot'),s=r.querySelector('#plot-stack');return c.height===Math.round(c.clientHeight*devicePixelRatio)&&Number(s.dataset.plotBottom)-Number(s.dataset.plotTop)>=280;});
      await p.locator('#perp #menu-close').click();
      assert.ok(await p.evaluate(()=>document.querySelector('#perp-card .tape').getBoundingClientRect().bottom<=innerHeight));
      await p.locator('[data-segment=spot]').click();
      const info=p.locator('#spot #info');
      assert.equal(await info.getAttribute('aria-expanded'),'false');
      await info.tap();assert.equal(await info.getAttribute('aria-expanded'),'true');
      await info.tap();assert.equal(await info.getAttribute('aria-expanded'),'false');
    }else await p.locator('#perp #theme > summary[aria-label="外观"]').click();
    await p.waitForFunction(()=>[...document.querySelectorAll('article[data-market]')].filter(a=>!a.hidden).every(a=>{const c=a.querySelector('.chart>div').shadowRoot.querySelector('#plot');return c.clientHeight>0&&c.height===Math.round(c.clientHeight*devicePixelRatio);}));
    const geometry=await p.evaluate(()=>[...document.querySelectorAll('article[data-market]')].filter(a=>!a.hidden).map(a=>{
      const r=a.querySelector('.chart>div').shadowRoot,c=r.querySelector('#plot'),s=r.querySelector('#plot-stack');
      return {top:c.getBoundingClientRect().top+Number(s.dataset.plotTop)-a.getBoundingClientRect().top,height:Number(s.dataset.plotBottom)-Number(s.dataset.plotTop)};
    }));
    assert.ok(geometry.every(g=>width<801?g.height>=280:g.top<=96));
    if(width<801)assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&[...document.querySelectorAll('article[data-market]:not([hidden]) .tape,footer')].every(n=>n.getBoundingClientRect().bottom<=innerHeight)));
    assert.equal(await p.locator('#spot-card [data-range=\"30\"]').isVisible(),false);
    assert.equal(await p.locator('#spot-card [data-range=\"60\"]').isVisible(),false);
    await p.locator('#spot-card [data-range=reset]').click();
    assert.equal(await p.locator('#spot-card [data-range=reset]').getAttribute('aria-pressed'),'true');
    assert.equal(await p.locator('#perp #browse-studies').isVisible(),false);
    const marker=p.locator('#spot .trade-marker').first(),detail=p.locator('#spot #trade-detail');
    await marker.hover();
    if(await detail.isVisible()&&await detail.getAttribute('data-preview')==='true'){
      assert.equal(await detail.evaluate(n=>getComputedStyle(n).pointerEvents),'none');
      const a=await marker.boundingBox(),b=await detail.boundingBox();assert.ok(!(a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y),'hover preview avoids its own marker');
    }
    await marker.click();assert.notEqual(await detail.getAttribute('data-preview'),'true');assert.equal(await p.locator('#spot a.trade-source').getAttribute('href'),'https://etherscan.io/tx/'+swap.tx+'#eventlog');
    assert.equal(await p.locator('#spot .trade-field').filter({hasText:'成交价'}).locator('.trade-value').textContent(),'2,005.12');
    assert.equal(await p.locator('#spot .trade-log').textContent(),'日志 4');
    assert.equal(await p.locator('#spot .trade-detail-footer .trade-source').textContent(),'Etherscan ↗');
    assert.equal(await p.locator('#spot .trade-detail-heading .trade-avatar').textContent(),'');
    if(width<600){assert.equal(await p.locator('footer').evaluate(n=>n.getBoundingClientRect().height),28);assert.match(await p.locator('#spot-card .chart-clock').textContent(),/^\d{2}:\d{2}:\d{2} UTC$/);assert.equal(await p.locator('.footer-zone').count(),0);}
    await p.locator('#markers').focus();await p.locator('#markers').press('ArrowDown');
    await p.getByRole('menuitemradio',{name:'3 分钟钱包',exact:true}).press('ArrowDown');
    assert.equal(await p.getByRole('menuitemradio',{name:'全部钱包',exact:true}).evaluate(n=>n===document.activeElement),true);
    await p.getByRole('menuitemradio',{name:'全部钱包',exact:true}).press('Escape');
    assert.equal(await p.locator('#markers').getAttribute('aria-expanded'),'false');
    await p.locator('#markers').click();await p.getByRole('menuitemradio',{name:'隐藏钱包标记',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('#spot>div').shadowRoot.querySelector('.trade-marker'));
    await p.locator('[data-open=dex]').click();assert.ok((await p.locator('#rows').innerText()).includes('Log 4'));
    await p.locator('[data-filter=funding]').click();assert.match(await p.locator('#rows').innerText(),/0.02000%/);
    await p.locator('#ledger .close').click();
    await context.setOffline(true);await p.waitForFunction(()=>document.querySelector('#sync').textContent.includes('连接中断'));
    const dropped=view.ticks.at(-1).tid+1;view.revision++;view.ticks.push({...view.ticks.at(-1),tid:dropped,price:2022,amount:3});
    await context.setOffline(false);await p.waitForFunction(()=>document.querySelector('#perp-price').value==='2,022.00'&&document.querySelector('#health').dataset.ready==='true');
    if(width<801)await p.locator('[data-segment=perp]').click();
    await p.locator('[data-open=perp]').click();assert.match(await p.locator('#rows li').first().innerText(),new RegExp(String(dropped)));
    await p.locator('#older').click();await p.locator('#rows li').filter({hasText:'成交 ID 20'}).waitFor();assert.match(await p.locator('#rows li').last().innerText(),/成交 ID 20/);
    assert.deepEqual(errors,[]);await context.close();
  }
  console.log('Live workspace passed: five viewports, segmented charts, pane chips, minimal mode, mobile sheet, wallet receipt, markers, OI/funding panes, settlement and browser reconnect.');
}finally{await browser?.close();server.close();}
