import assert from 'node:assert/strict';
import {installedPlaywright,testBrowserOptions} from '../tools/playwright-installed.mjs';
import {preG3cPaneLayout} from './fixtures/pre-g3c-pane-layout.mjs';
const {chromium}=await installedPlaywright();

const url = new URL('../dist/index.html',import.meta.url).href;
const options=testBrowserOptions();
const browser=await chromium.launch(options);
const waitForPaint=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
try {
  for(const [width,height] of [[1440,900],[1280,720],[390,844]]){
    const page=await browser.newPage({locale:'zh-CN',viewport:{width,height},hasTouch:width<500});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url);
    await page.locator('#info time').waitFor();
    const plot=page.locator('#plot');
    const defaultRows=page.locator('#subnote [data-pane]');
    const defaults=['EMA_PANE','RSI','MACD','STOCH','ATR','OBV'];
    assert.deepEqual(await defaultRows.evaluateAll(nodes=>nodes.map(node=>node.dataset.series)),defaults);
    const paneNames=()=>defaultRows.evaluateAll(nodes=>nodes.map(node=>node.dataset.series));
    const readouts=()=>defaultRows.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-description')));
    const lastValues=await readouts();
    assert(lastValues.every(value=>/\d/.test(value)));
    // Read a single painted generation. The mobile sheet controller adjusts
    // its integer overflow after the renderer publishes the net price area.
    const measurement=await page.waitForFunction(touch=>{
      const canvas=document.querySelector('#plot'),view=canvas.lumenView;
      const scroll=document.querySelector('#plot-scroll'),body=document.body;
      if(!view||view.height!==canvas.clientHeight||(body.dataset.thumb==='true')!==touch)return false;
      const thumbExtra=parseFloat(body.style.getPropertyValue('--thumb-chart-extra'))||0;
      const price=view.bottom-view.top;
      if(touch&&Math.max(0,Math.ceil(thumbExtra+280-price-1e-6))!==thumbExtra)return false;
      return {height:scroll.clientHeight,width:scroll.clientWidth,canvas:canvas.clientHeight,
        heightUpper:Number(canvas.parentElement.dataset.pricePaneHeight),top:view.top,bottom:view.bottom,
        reserve:parseFloat(body.style.getPropertyValue('--thumb-reserve'))||0,thumbExtra};
    },width<500);
    const viewport=await measurement.jsonValue();
    await measurement.dispose();
    const {heightUpper,thumbExtra}=viewport;
    const allocation=preG3cPaneLayout(viewport.height,defaults,{compact:viewport.width<600});
    assert.equal(viewport.reserve,0,'the initial page has no open sheet');
    if(width<500){
      assert.ok(Number.isInteger(thumbExtra)&&thumbExtra>=0);
      const net=viewport.bottom-viewport.top;
      assert.ok(net>=280&&(!thumbExtra||net<281),'touch compensation preserves 280 net CSS pixels with integer rounding');
    }else assert.equal(thumbExtra,0);
    assert.equal(viewport.canvas,viewport.height+allocation.extra+thumbExtra,'internal study and touch overflow');
    assert.equal(heightUpper,viewport.canvas-26-24-allocation.total,'six indicator panes, time axis and marker rail');
    // The standalone fixture starts with volume enabled (11% of the region).
    assert.equal(viewport.bottom,heightUpper-Math.max(16,(heightUpper-viewport.top)*.11)-7);
    const initial=await plot.boundingBox();
    await page.mouse.move(initial.x+initial.width*.35,initial.y+heightUpper*.55);
    await waitForPaint(page);
    const historyValues=await readouts();
    assert(historyValues.every((value,i)=>value!==lastValues[i]),'six readouts follow the crosshair');
    const rsi=page.locator('#subnote [data-series="RSI"]');
    await rsi.click();
    await waitForPaint(page);
    assert.deepEqual(await paneNames(),defaults.filter(key=>key!=='RSI'));
    await rsi.click();
    await waitForPaint(page);
    assert.deepEqual(await paneNames(),defaults);

    const symbol=page.locator('#market-pick');
    await symbol.selectOption('1');
    await page.locator('#period').getByRole('button',{name:'15m',exact:true}).click();
    if(width<500)await page.locator('.thumb-toolbar').getByRole('button',{name:'指标',exact:true}).click();
    else await page.locator('.indicator-menu > summary').click();
    await page.locator('.indicator-modal[open] #study').selectOption('RSI');
    await page.keyboard.press('Escape');
    const study=page.getByRole('button',{name:'RSI 14',exact:true});
    await study.click();
    await waitForPaint(page);
    assert.equal(await study.getAttribute('aria-pressed'),'false');
    await study.click();
    const live=await page.locator('#range-date').textContent();
    const box=await plot.boundingBox();
    const cursor={x:box.x+box.width*.42,y:box.y+box.height*.44};
    const range=()=>page.locator('#range-date').textContent();
    await page.mouse.move(cursor.x,cursor.y);
    await page.mouse.down();
    await page.mouse.move(cursor.x+65,cursor.y,{steps:8});
    await page.mouse.up();
    await waitForPaint(page);
    assert.notEqual(await range(),live,'drag exposes older history');
    await page.mouse.move(cursor.x,cursor.y);
    await waitForPaint(page);
    const stamp=await page.locator('#info time').textContent();
    const panned=await range();
    await page.mouse.wheel(0,-100);
    await page.waitForFunction(previous=>document.querySelector('#range-date').textContent!==previous,panned);
    assert.equal(await page.locator('#info time').textContent(),stamp,'zoom keeps the candle under the cursor');
    const historical=await range();
    const quote=await page.locator('#quote').textContent();
    for(const [theme,name] of [['b','行情手札'],['c','夜航'],['a','石墨终端']]){
      await page.locator('#theme > summary[aria-label="外观"]').click();
      await page.getByRole('radio',{name}).check();
      await page.keyboard.press('Escape');
      await waitForPaint(page);
      assert.equal(await page.locator('body').getAttribute('data-theme'),theme);
      assert.equal(await range(),historical);
      assert.equal(await symbol.inputValue(),'1');
      assert.equal(await page.locator('#quote').textContent(),quote);
      assert.equal(await study.getAttribute('aria-pressed'),'true');
      const size=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
      assert.deepEqual(size,[width,height]);
      assert((await plot.boundingBox()).height>=height*.75);
    }
    if(width<500)await page.locator('#plot-scroll').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    const axisPoint=await plot.evaluate(el=>{
      const box=el.getBoundingClientRect(),x=box.left+box.width/2,y=box.bottom-9;
      return {x,y,onPlot:document.elementFromPoint(x,y)===el};
    });
    assert.ok(axisPoint.onPlot,'the time axis is visible and receives the double-click');
    await page.mouse.dblclick(axisPoint.x,axisPoint.y);
    await waitForPaint(page);
    assert.equal(await range(),live,'the time axis restores the default latest range');
    await page.locator('#theme > summary[aria-label="外观"]').click();
    await page.getByRole('radio',{name:'夜航'}).check();
    await page.locator('#theme-scheme').selectOption('light');
    await page.reload();
    await page.locator('#info time').waitFor();
    assert.equal(await page.locator('body').getAttribute('data-theme'),'c');
    assert.equal(await page.locator('body').getAttribute('data-scheme'),'light');
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Workspace interactions passed at '+width+' × '+height);
  }
} finally {await browser.close();}
