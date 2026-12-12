import assert from 'node:assert/strict';
import {installedPlaywright,testBrowserOptions} from '../tools/playwright-installed.mjs';

const {chromium}=await installedPlaywright();
const browser=await chromium.launch(testBrowserOptions());
const url=new URL('../dist/index.html',import.meta.url).href;
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));

try{
  for(const [width,height,locale,touch] of [[1440,900,'en-US',false],[860,740,'zh-CN',false],[390,844,'zh-CN',true]]){
    const page=await browser.newPage({locale,viewport:{width,height},hasTouch:touch,isMobile:touch});
    page.setDefaultTimeout(4500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    const plot=page.locator('#plot'),input=page.locator('.quick-dialog input');
    const view=()=>plot.evaluate(p=>{
      const {start,end,count,span,bottom,indicators,drawings,tool}=p.lumenView;
      return {start,end,count,span,bottom,indicators,drawings,tool};
    });
    await page.locator('#info time').waitFor();
    if(touch)await page.locator('.thumb-toolbar').waitFor();
    await settle(page);
    const initial=await view();
    assert.equal(initial.span,90);
    await page.locator('#range-day').click();await settle(page);
    assert.equal((await view()).span,288);
    const slider=page.locator('#scrub');
    await slider.press('ArrowLeft');await settle(page);
    assert.equal((await view()).end,initial.count-1);
    assert.ok(await page.locator('#latest').isVisible());
    if(width===860){
      for(const w of [320,390,701,768,860,889,953,1041,1081,1201,1281,1351]){
        await page.setViewportSize({width:w,height});await settle(page);
        const fits=await page.locator('.topbar').evaluate(header=>{
          const [symbol,source,period,actions]=['.market-group','#status','#period','.top-actions'].map(q=>header.querySelector(q).getBoundingClientRect());
          return header.scrollWidth<=header.clientWidth+1&&symbol.right<=source.left+1&&period.right<=actions.left+1;
        });
        assert.ok(fits,'Panned toolbar fits at '+w);
      }
      await page.setViewportSize({width,height});await settle(page);
    }
    assert.equal(await page.locator('#range-day').getAttribute('aria-pressed'),'false');
    const box=await slider.boundingBox();
    await page.mouse.move(box.x+box.width*.9,box.y+box.height/2);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.5,box.y+box.height/2,{steps:6});
    await page.mouse.up();await settle(page);
    assert.ok((await view()).end<initial.count*.75);
    assert.equal((await view()).span,288);
    assert.equal(Number(await slider.inputValue()),(await view()).start);
    await page.locator('#latest').click();await settle(page);
    assert.equal((await view()).end,initial.count);
    assert.equal((await view()).span,288);
    await page.locator('#range-all').click();await settle(page);
    assert.equal((await view()).span,initial.count);
    assert.equal(await slider.isDisabled(),true);
    await page.locator('#reset').click();await settle(page);
    assert.equal((await view()).span,90);
    await page.locator('#range-six').click();await settle(page);
    assert.equal((await view()).span,72);
    await page.locator('#subnote [data-series="RSI"]').click();await settle(page);
    const panes=()=>page.locator('#subnote [data-pane]').evaluateAll(nodes=>nodes.map(n=>n.dataset.series));
    const previousPanes=await panes(),beforeFocus=await view();
    assert.equal(previousPanes.length,5);
    await plot.press('Alt+Enter');await settle(page);
    assert.ok((await view()).bottom>beforeFocus.bottom);
    assert.deepEqual(await panes(),[]);
    await page.keyboard.press('Escape');await settle(page);
    assert.deepEqual(await panes(),previousPanes);
    assert.equal((await view()).start,beforeFocus.start);
    const open=async()=>{
      if(touch)await page.locator('#quick-search').tap();
      else await plot.press('Control+k');
      await input.waitFor();
      await page.locator('#quick-results [role=option]').first().waitFor();
      assert.ok(await input.evaluate(el=>el.matches(':focus')));
    };
    await open();
    await input.fill('nothing_found_xyz');
    assert.equal(await page.locator('#quick-results [role=option]').count(),0);
    await input.fill('EMA 0');
    assert.equal(await page.locator('#quick-results [role=option]').count(),0);
    await input.press('Escape');
    await page.locator('.quick-dialog').waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>document.activeElement.id),touch?'quick-search':'plot');
    await open();
    await input.fill('ema 50');
    await input.press('Enter');await settle(page);
    assert.ok((await view()).indicators.some(row=>row.id==='EMA'&&row.params.period===50));
    await open();
    await input.fill('Orbit');
    assert.ok(await page.locator('#quick-results [role=option]').count()>=2);
    await input.press('ArrowDown');
    const selected=page.locator('#quick-results [aria-selected=true]');
    assert.equal(await input.getAttribute('aria-activedescendant'),await selected.getAttribute('id'));
    await input.press('Enter');
    await page.locator('#trade-detail').waitFor();
    assert.ok((await page.locator('#trade-detail').innerText()).includes('Orbit'));
    await page.locator('#reset').click();
    await open();
    await input.fill(locale==='zh-CN'?'trend line':'趋势线');
    await input.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#plot').lumenView.tool==='趋势线');
    if(touch)assert.equal(await page.locator('body').getAttribute('data-touch-placement'),'thumb');
    await settle(page);
    const bounds=await plot.boundingBox(),top=await plot.evaluate(p=>p.lumenView.top);
    for(const x of [.28,.6]){
      const y=bounds.y+top+((await view()).bottom-top)*.52;
      const px=bounds.x+(bounds.width-72)*x;
      if(touch)await page.touchscreen.tap(px,y);else await page.mouse.click(px,y);
    }
    await settle(page);
    assert.equal((await view()).drawings.length,1);
    if(touch){
      const toolbar=page.locator('.thumb-toolbar');
      await toolbar.getByRole('button',{name:'品种'}).tap();
      await page.locator('[data-touch-symbol]').filter({hasText:'ETH'}).tap();
      assert.equal(await page.locator('#market-pick').inputValue(),'1');
      await toolbar.getByRole('button',{name:'周期'}).tap();
      await page.locator('.thumb-dialog').getByRole('button',{name:'15m'}).tap();
      assert.equal(await page.locator('#period [aria-pressed=true]').textContent(),'15m');
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('History, focus, search, wallet jumps and drawing passed at '+width);
  }
}finally{await browser.close();}
